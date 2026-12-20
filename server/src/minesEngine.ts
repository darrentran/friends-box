import type {
  GamblingSubMode,
  MinesPlayerState,
  MinesState,
  Player,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

const GRID_SIZE = 25;
const STARTING_BANKROLL = 1000;
const TARGET_BANKROLL = 2000;
const FIXED_SHOWDOWN_BET = 200;
const MAX_SHOWDOWN_BOARDS = 3;

export function computeMinesMultiplier(mineCount: number, gemsRevealed: number): number {
  if (gemsRevealed <= 0) return 1;
  const safeTotal = GRID_SIZE - mineCount;
  if (gemsRevealed > safeTotal) return 1;

  let prob = 1;
  for (let i = 0; i < gemsRevealed; i++) {
    prob *= (safeTotal - i) / (GRID_SIZE - i);
  }
  const raw = 0.97 / prob;
  return Math.max(1.01, Math.round(raw * 100) / 100);
}

interface InternalMinesPlayer extends MinesPlayerState {
  mineIndices: Set<number>;
}

export class MinesGame implements ManagedMinigameEngine {
  readonly kind = 'mines' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly timerMultiplier: number;
  private readonly players = new Map<string, InternalMinesPlayer>();

  private phase: MinesState['phase'] = 'mode_select';
  private mode: GamblingSubMode = 'target_race';
  private phaseStartedAt = 0;
  private phaseEndsAt = 0;
  private phaseDurationMs = 0;
  private winnerIds: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pendingNext: (() => void) | null = null;
  private disposed = false;

  constructor(players: Player[], options: EngineCallbacks = {}) {
    this.rng = options.rng ?? Math.random;
    this.now = options.now ?? Date.now;
    this.onStateChange = options.onStateChange;
    this.timerMultiplier = options.timerMultiplier ?? 1;

    for (const p of players) {
      this.players.set(p.id, {
        playerId: p.id,
        name: p.name,
        avatarId: p.avatarId,
        connected: p.connected,
        bankroll: STARTING_BANKROLL,
        profit: 0,
        bestMultiplier: 0,
        roundsCashedOut: 0,
        roundsBusted: 0,
        boardsUsed: 0,
        mineIndices: new Set(),
        board: {
          mineCount: 3,
          bet: 100,
          revealedSafe: [],
          revealedMines: [],
          currentMultiplier: 1,
          nextMultiplier: computeMinesMultiplier(3, 1),
          potentialPayout: 0,
          status: 'idle',
          lastDelta: 0,
        },
      });
    }

    this.phaseStartedAt = this.now();
    this.emit();
  }

  private getCurrentMinBet(): number {
    if (this.mode === 'pot_showdown') return FIXED_SHOWDOWN_BET;
    if (this.mode === 'turbo_knockout') {
      const elapsed = Math.max(0, this.now() - this.phaseStartedAt);
      if (elapsed >= 40_000) return 500;
      if (elapsed >= 20_000) return 350;
      return 200;
    }
    return 50;
  }

  private getMinMines(): number {
    return this.mode === 'turbo_knockout' ? 3 : 1;
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.pendingNext = null;
  }

  private schedule(ms: number, fn: () => void): void {
    this.clearTimer();
    const now = this.now();
    this.phaseStartedAt = now;
    this.phaseDurationMs = ms;
    this.phaseEndsAt = now + ms;
    this.pendingNext = fn;
    this.timer = setTimeout(() => {
      if (this.disposed) return;
      const next = this.pendingNext;
      this.pendingNext = null;
      next?.();
    }, ms);
  }

  skipRound(): void {
    if (this.disposed || this.phase === 'game_over') return;
    if (this.phase === 'mode_select') {
      this.startSelectedMode(this.mode);
      return;
    }
    const next = this.pendingNext;
    this.clearTimer();
    next?.();
  }

  private emit(): void {
    if (!this.disposed) this.onStateChange?.();
  }

  private startSelectedMode(mode: GamblingSubMode): void {
    this.mode = mode;
    const baseMs = mode === 'turbo_knockout' ? 60_000 : 75_000;
    const durationMs = Math.round(baseMs * this.timerMultiplier);
    this.phase = 'countdown';
    this.schedule(2400, () => {
      this.phase = 'playing';
      this.schedule(durationMs, () => this.finishGame());
      this.emit();
    });
    this.emit();
  }

  private generateMinePositions(mineCount: number): Set<number> {
    const indices = Array.from({ length: GRID_SIZE }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    return new Set(indices.slice(0, mineCount));
  }

  private checkEarlyMatchFinish(): boolean {
    if (this.mode === 'target_race') {
      const hitTarget = Array.from(this.players.values()).some(
        (p) => p.bankroll >= TARGET_BANKROLL
      );
      if (hitTarget) {
        this.finishGame();
        return true;
      }
    }
    if (this.mode === 'pot_showdown') {
      const active = Array.from(this.players.values()).filter((p) => p.connected);
      const allDone =
        active.length > 0 &&
        active.every(
          (p) => p.boardsUsed >= MAX_SHOWDOWN_BOARDS && p.board.status !== 'active'
        );
      if (allDone) {
        this.finishGame();
        return true;
      }
    }
    return false;
  }

  private cashoutPlayer(player: InternalMinesPlayer): void {
    if (player.board.status !== 'active' || player.board.revealedSafe.length === 0) return;
    const payout = Math.round(player.board.bet * player.board.currentMultiplier);
    player.bankroll += payout;
    player.profit = player.bankroll - STARTING_BANKROLL;
    player.roundsCashedOut += 1;
    player.bestMultiplier = Math.max(player.bestMultiplier, player.board.currentMultiplier);
    player.board.status = 'cashed_out';
    player.board.lastDelta = payout - player.board.bet;
    player.board.revealedMines = Array.from(player.mineIndices);
  }

  private finishGame(): void {
    this.clearTimer();
    for (const p of this.players.values()) {
      if (p.board.status === 'active') {
        if (p.board.revealedSafe.length > 0) {
          this.cashoutPlayer(p);
        } else {
          p.bankroll += p.board.bet;
          p.profit = p.bankroll - STARTING_BANKROLL;
          p.board.status = 'idle';
        }
      }
    }

    this.phase = 'game_over';
    const sorted = this.getSortedPlayers();
    if (sorted.length > 0) {
      const top = sorted[0].profit;
      this.winnerIds = sorted.filter((p) => p.profit === top).map((p) => p.playerId);
    }
    this.phaseStartedAt = this.now();
    this.phaseDurationMs = 0;
    this.phaseEndsAt = this.phaseStartedAt;
    this.emit();
  }

  private getSortedPlayers(): MinesPlayerState[] {
    return Array.from(this.players.values())
      .map(({ mineIndices: _m, ...rest }) => ({
        ...rest,
        board: {
          ...rest.board,
          revealedSafe: [...rest.board.revealedSafe],
          revealedMines: [...rest.board.revealedMines],
        },
      }))
      .sort(
        (a, b) =>
          b.profit - a.profit ||
          b.bestMultiplier - a.bestMultiplier ||
          a.name.localeCompare(b.name)
      );
  }

  handleAction(
    playerId: string | null,
    isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string } {
    if (action === 'select_mode') {
      if (!isHostOrVip) return { ok: false, error: 'Only Host or VIP can choose mode.' };
      if (this.phase !== 'mode_select') return { ok: false, error: 'Match already started.' };
      const m = data?.mode;
      if (m === 'target_race' || m === 'turbo_knockout' || m === 'pot_showdown') {
        this.mode = m;
        this.emit();
        return { ok: true };
      }
      return { ok: false, error: 'Invalid mode.' };
    }

    if (action === 'start') {
      if (!isHostOrVip) return { ok: false, error: 'Only Host or VIP can start.' };
      if (this.phase !== 'mode_select') return { ok: false, error: 'Match already started.' };
      const m = data?.mode;
      const chosen: GamblingSubMode =
        m === 'target_race' || m === 'turbo_knockout' || m === 'pot_showdown' ? m : this.mode;
      this.startSelectedMode(chosen);
      return { ok: true };
    }

    if (!playerId) return { ok: false, error: 'Player required.' };
    if (this.phase !== 'playing') return { ok: false, error: 'Mines match is not active.' };

    const player = this.players.get(playerId);
    if (!player) return { ok: false, error: 'Player not in match.' };

    if (action === 'start_board') {
      if (player.board.status === 'active') {
        return { ok: false, error: 'Finish or cash out your current board first.' };
      }
      if (this.mode === 'pot_showdown' && player.boardsUsed >= MAX_SHOWDOWN_BOARDS) {
        return { ok: false, error: `All ${MAX_SHOWDOWN_BOARDS} showdown boards complete!` };
      }

      const minMines = this.getMinMines();
      const mineCount = Math.max(minMines, Math.min(20, Math.round(Number(data?.mineCount ?? 3))));
      const minBet = Math.min(player.bankroll, this.getCurrentMinBet());
      const bet =
        this.mode === 'pot_showdown'
          ? Math.min(player.bankroll, FIXED_SHOWDOWN_BET)
          : Math.round(Number(data?.bet ?? minBet));

      if (!Number.isFinite(bet) || bet < minBet || bet > player.bankroll) {
        return { ok: false, error: `Wager must be between $${minBet} and $${player.bankroll}.` };
      }

      player.bankroll -= bet;
      player.profit = player.bankroll - STARTING_BANKROLL;
      player.boardsUsed += 1;
      player.mineIndices = this.generateMinePositions(mineCount);
      player.board = {
        mineCount,
        bet,
        revealedSafe: [],
        revealedMines: [],
        currentMultiplier: 1,
        nextMultiplier: computeMinesMultiplier(mineCount, 1),
        potentialPayout: bet,
        status: 'active',
        lastDelta: 0,
      };
      this.emit();
      return { ok: true };
    }

    if (action === 'reveal') {
      if (player.board.status !== 'active') return { ok: false, error: 'Start a board first.' };
      const idx = Math.round(Number(data?.index));
      if (!Number.isInteger(idx) || idx < 0 || idx >= GRID_SIZE) {
        return { ok: false, error: 'Invalid tile.' };
      }
      if (player.board.revealedSafe.includes(idx)) {
        return { ok: false, error: 'Tile already revealed.' };
      }

      if (player.mineIndices.has(idx)) {
        player.board.status = 'busted';
        player.board.revealedMines = Array.from(player.mineIndices);
        player.board.potentialPayout = 0;
        player.board.lastDelta = -player.board.bet;
        player.roundsBusted += 1;
        if (!this.checkEarlyMatchFinish()) {
          this.emit();
        }
        return { ok: true, data: { hitMine: true } };
      }

      player.board.revealedSafe.push(idx);
      const count = player.board.revealedSafe.length;
      const mult = computeMinesMultiplier(player.board.mineCount, count);
      player.board.currentMultiplier = mult;
      player.board.potentialPayout = Math.round(player.board.bet * mult);
      player.board.nextMultiplier = computeMinesMultiplier(player.board.mineCount, count + 1);

      if (count >= GRID_SIZE - player.board.mineCount) {
        this.cashoutPlayer(player);
        if (this.checkEarlyMatchFinish()) return { ok: true, data: { hitMine: false, multiplier: mult } };
      }
      this.emit();
      return { ok: true, data: { hitMine: false, multiplier: mult } };
    }

    if (action === 'cashout') {
      if (player.board.status !== 'active' || player.board.revealedSafe.length === 0) {
        return { ok: false, error: 'Reveal at least 1 gem before cashing out!' };
      }
      this.cashoutPlayer(player);
      const payout = player.board.bet + player.board.lastDelta;
      if (!this.checkEarlyMatchFinish()) {
        this.emit();
      }
      return { ok: true, data: { payout } };
    }

    return { ok: false, error: 'Unknown action.' };
  }

  syncPlayers(players: Player[]): void {
    const map = new Map(players.map((p) => [p.id, p]));
    for (const [id, existing] of this.players.entries()) {
      const live = map.get(id);
      if (live) {
        existing.name = live.name;
        existing.avatarId = live.avatarId;
        existing.connected = live.connected;
      } else {
        existing.connected = false;
      }
    }
    this.emit();
  }

  getState(): MinesState {
    return {
      phase: this.phase,
      mode: this.mode,
      targetBankroll: this.mode === 'target_race' ? TARGET_BANKROLL : null,
      minBet: this.getCurrentMinBet(),
      minMines: this.getMinMines(),
      fixedBet: this.mode === 'pot_showdown' ? FIXED_SHOWDOWN_BET : null,
      maxBoards: this.mode === 'pot_showdown' ? MAX_SHOWDOWN_BOARDS : null,
      startingBankroll: STARTING_BANKROLL,
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      phaseDurationMs: this.phaseDurationMs,
      serverNow: this.now(),
      players: this.getSortedPlayers(),
      winnerIds: [...this.winnerIds],
    };
  }

  getCompletionOutcome(): MinigameCompletionOutcome | null {
    if (this.phase !== 'game_over') return null;
    const sorted = this.getSortedPlayers();
    const top = sorted[0];
    return {
      winnerIds: [...this.winnerIds],
      orderedPlayers: sorted.map((p) => ({
        playerId: p.playerId,
        name: p.name,
        avatarId: p.avatarId,
        score: p.bankroll,
      })),
      winningDetail: top
        ? `${top.profit >= 0 ? '+' : ''}$${top.profit.toLocaleString()} profit`
        : null,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimer();
  }
}
