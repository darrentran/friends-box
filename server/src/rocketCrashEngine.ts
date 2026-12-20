import type {
  GamblingSubMode,
  Player,
  RocketBailEvent,
  RocketCrashState,
  RocketPlayerState,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

const STARTING_BANKROLL = 1000;
const TARGET_BANKROLL = 2000;
const POT_ANTE = 200;
const GROWTH_RATE = 0.135;
export const MAX_ROCKET_MULTIPLIER = 10;

export function sampleCrashMultiplier(rng: () => number): number {
  const u = Math.min(0.9999, Math.max(0.0001, rng()));
  if (u < 0.04) return 1.0;
  const raw = 0.97 / (1 - u);
  return Math.min(MAX_ROCKET_MULTIPLIER, Math.max(1.01, Math.floor(raw * 100) / 100));
}

export function multiplierAtElapsedMs(elapsedMs: number): number {
  if (elapsedMs <= 0) return 1.0;
  const sec = elapsedMs / 1000;
  return Math.max(1.0, Math.floor(Math.exp(GROWTH_RATE * sec) * 100) / 100);
}

export class RocketCrashGame implements ManagedMinigameEngine {
  readonly kind = 'rocket-crash' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly timerMultiplier: number;
  private readonly players = new Map<string, RocketPlayerState>();

  private phase: RocketCrashState['phase'] = 'mode_select';
  private mode: GamblingSubMode = 'target_race';
  private totalRounds = 4;
  private roundNumber = 0;
  private pot = 0;
  private launchStartedAt: number | null = null;
  private currentMultiplier = 1.0;
  private secretCrashPoint = 1.0;
  private crashHistory: number[] = [];
  private roundBails: RocketBailEvent[] = [];
  private roundWinnerNames: string[] = [];

  private phaseStartedAt = 0;
  private phaseEndsAt = 0;
  private phaseDurationMs = 0;
  private winnerIds: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pendingNext: (() => void) | null = null;
  private flightInterval: ReturnType<typeof setInterval> | null = null;
  private emptyFinishTimer: ReturnType<typeof setTimeout> | null = null;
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
        bet: 0,
        autoBailAt: null,
        status: 'waiting',
        bailedMultiplier: null,
        lastPayout: 0,
        lastDelta: 0,
        bestMultiplier: 0,
      });
    }

    this.phaseStartedAt = this.now();
    this.emit();
  }

  private getCurrentMinBetForPlayer(bankroll: number): number {
    if (this.mode === 'pot_showdown') return Math.min(bankroll, POT_ANTE);
    if (this.mode === 'turbo_knockout') {
      if (this.roundNumber <= 1) return Math.min(bankroll, 200);
      if (this.roundNumber === 2) return Math.min(bankroll, 400);
      return Math.min(bankroll, Math.max(10, Math.ceil(bankroll * 0.5)));
    }
    return Math.min(bankroll, 50);
  }

  private getDisplayedMinBet(): number {
    if (this.mode === 'pot_showdown') return POT_ANTE;
    if (this.mode === 'turbo_knockout') {
      if (this.roundNumber <= 1) return 200;
      if (this.roundNumber === 2) return 400;
      return 500;
    }
    return 50;
  }

  private clearTimers(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.pendingNext = null;
    if (this.flightInterval) {
      clearInterval(this.flightInterval);
      this.flightInterval = null;
    }
    if (this.emptyFinishTimer) {
      clearTimeout(this.emptyFinishTimer);
      this.emptyFinishTimer = null;
    }
  }

  private schedule(ms: number, fn: () => void): void {
    this.clearTimers();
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
    if (this.phase === 'flying') {
      this.crashRocket();
      return;
    }
    const next = this.pendingNext;
    this.clearTimers();
    next?.();
  }

  private checkEmptyRocketFinish(): void {
    if (this.phase !== 'flying' || this.emptyFinishTimer) return;
    const anyRiding = Array.from(this.players.values()).some((p) => p.status === 'riding');
    if (!anyRiding) {
      // Everyone bailed — resolve shortly so the lobby doesn't wait 15s watching an empty rocket!
      this.emptyFinishTimer = setTimeout(() => {
        this.emptyFinishTimer = null;
        if (!this.disposed && this.phase === 'flying') {
          this.crashRocket();
        }
      }, 1200);
    }
  }

  private emit(): void {
    if (!this.disposed) this.onStateChange?.();
  }

  private startSelectedMode(mode: GamblingSubMode): void {
    this.mode = mode;
    this.totalRounds = mode === 'target_race' ? 4 : 3;
    this.roundNumber = 0;
    this.startBettingRound();
  }

  private startBettingRound(): void {
    if (this.mode === 'target_race') {
      const hitTarget = Array.from(this.players.values()).some(
        (p) => p.bankroll >= TARGET_BANKROLL
      );
      if (hitTarget) {
        this.finishGame();
        return;
      }
    }

    if (this.roundNumber >= this.totalRounds) {
      this.finishGame();
      return;
    }

    this.roundNumber += 1;
    this.phase = 'betting';
    this.launchStartedAt = null;
    this.currentMultiplier = 1.0;
    this.roundBails = [];
    this.roundWinnerNames = [];
    this.pot = 0;

    let anyCanBet = false;
    for (const p of this.players.values()) {
      p.bet = 0;
      p.autoBailAt = null;
      p.status = 'waiting';
      p.bailedMultiplier = null;
      p.lastPayout = 0;
      p.lastDelta = 0;
      if (p.bankroll > 0) anyCanBet = true;
    }

    if (!anyCanBet) {
      this.finishGame();
      return;
    }

    // In Pot Showdown, auto-ante $200 from every player into the shared pot, quick 5s countdown
    if (this.mode === 'pot_showdown') {
      for (const p of this.players.values()) {
        if (p.bankroll > 0) {
          const ante = Math.min(p.bankroll, POT_ANTE);
          p.bet = ante;
          p.bankroll -= ante;
          p.profit = p.bankroll - STARTING_BANKROLL;
          this.pot += ante;
          p.status = 'riding';
        }
      }
      this.schedule(4500, () => this.launchRocket());
      this.emit();
      return;
    }

    this.schedule(Math.round(10_000 * this.timerMultiplier), () => this.launchRocket());
    this.emit();
  }

  private bailOutPlayer(p: RocketPlayerState, mult: number): void {
    if (p.status !== 'riding') return;
    const locked = Math.min(mult, this.secretCrashPoint);
    p.status = 'bailed';
    p.bailedMultiplier = locked;
    p.bestMultiplier = Math.max(p.bestMultiplier, locked);

    if (this.mode === 'pot_showdown') {
      // Pot payout is awarded once the launch ends to whoever bailed highest!
      this.roundBails.unshift({
        playerId: p.playerId,
        playerName: p.name,
        multiplier: locked,
        profit: 0,
      });
      this.checkEmptyRocketFinish();
      return;
    }

    const payout = Math.round(p.bet * locked);
    const profit = payout - p.bet;
    p.bankroll += payout;
    p.profit = p.bankroll - STARTING_BANKROLL;
    p.lastPayout = payout;
    p.lastDelta = profit;
    this.roundBails.unshift({
      playerId: p.playerId,
      playerName: p.name,
      multiplier: locked,
      profit,
    });
    this.checkEmptyRocketFinish();
  }

  private launchRocket(): void {
    this.clearTimers();
    for (const p of this.players.values()) {
      if (p.status === 'waiting' && p.connected && p.bankroll > 0) {
        const auto = this.getCurrentMinBetForPlayer(p.bankroll);
        p.bet = auto;
        p.bankroll -= auto;
        p.profit = p.bankroll - STARTING_BANKROLL;
        p.status = 'riding';
      }
    }

    this.secretCrashPoint = sampleCrashMultiplier(this.rng);
    this.launchStartedAt = this.now();
    this.currentMultiplier = 1.0;
    this.phase = 'flying';
    this.phaseStartedAt = this.launchStartedAt;
    this.phaseDurationMs = 0;
    this.phaseEndsAt = this.launchStartedAt;

    if (this.secretCrashPoint <= 1.0) {
      this.crashRocket();
      return;
    }

    this.emit();
    this.flightInterval = setInterval(() => {
      if (this.disposed || this.phase !== 'flying' || !this.launchStartedAt) return;
      const mult = multiplierAtElapsedMs(this.now() - this.launchStartedAt);
      this.currentMultiplier = Math.min(mult, this.secretCrashPoint);

      for (const p of this.players.values()) {
        if (
          p.status === 'riding' &&
          p.autoBailAt !== null &&
          p.autoBailAt <= this.currentMultiplier &&
          p.autoBailAt <= this.secretCrashPoint
        ) {
          this.bailOutPlayer(p, p.autoBailAt);
        }
      }
      this.checkEmptyRocketFinish();

      if (mult >= this.secretCrashPoint) {
        this.crashRocket();
      } else {
        this.emit();
      }
    }, 100);
  }

  private crashRocket(): void {
    this.clearTimers();
    this.currentMultiplier = this.secretCrashPoint;
    this.crashHistory.unshift(this.secretCrashPoint);
    if (this.crashHistory.length > 10) this.crashHistory.length = 10;

    for (const p of this.players.values()) {
      if (p.status === 'riding') {
        p.status = 'crashed';
        p.lastPayout = 0;
        p.lastDelta = -p.bet;
      }
    }

    if (this.mode === 'pot_showdown') {
      const survivors = Array.from(this.players.values()).filter(
        (p) => p.status === 'bailed' && p.bailedMultiplier !== null
      );
      if (survivors.length === 0) {
        // Everyone blew up — refund antes
        for (const p of this.players.values()) {
          if (p.bet > 0) {
            p.bankroll += p.bet;
            p.profit = p.bankroll - STARTING_BANKROLL;
            p.lastDelta = 0;
          }
        }
      } else {
        const bestMult = Math.max(...survivors.map((p) => p.bailedMultiplier ?? 0));
        const winners = survivors.filter((p) => p.bailedMultiplier === bestMult);
        const share = Math.floor(this.pot / winners.length);
        const winnerSet = new Set(winners.map((w) => w.playerId));
        this.roundWinnerNames = winners.map((w) => w.name);

        for (const p of this.players.values()) {
          if (winnerSet.has(p.playerId)) {
            p.bankroll += share;
            p.profit = p.bankroll - STARTING_BANKROLL;
            p.lastPayout = share;
            p.lastDelta = share - p.bet;
          } else if (p.bet > 0) {
            p.lastPayout = 0;
            p.lastDelta = -p.bet;
          }
        }
      }
    }

    this.phase = 'crashed';
    this.schedule(4200, () => this.startBettingRound());
    this.emit();
  }

  private finishGame(): void {
    this.clearTimers();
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

  private getSortedPlayers(): RocketPlayerState[] {
    return Array.from(this.players.values())
      .map((p) => ({ ...p }))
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
    const player = this.players.get(playerId);
    if (!player) return { ok: false, error: 'Player not in match.' };

    if (action === 'bet') {
      if (this.phase !== 'betting') return { ok: false, error: 'Launch already in progress.' };
      if (player.status !== 'waiting') return { ok: false, error: 'Wager already locked!' };
      const minBet = this.getCurrentMinBetForPlayer(player.bankroll);
      const amount = Math.round(Number(data?.amount));
      if (!Number.isFinite(amount) || amount < minBet || amount > player.bankroll) {
        return { ok: false, error: `Wager must be between $${minBet} and $${player.bankroll}.` };
      }
      const rawAuto =
        data?.autoBailAt !== undefined && data?.autoBailAt !== null
          ? Number(data.autoBailAt)
          : null;
      const autoBailAt =
        rawAuto !== null &&
        Number.isFinite(rawAuto) &&
        rawAuto >= 1.1 &&
        rawAuto <= MAX_ROCKET_MULTIPLIER
          ? Math.round(rawAuto * 100) / 100
          : null;

      player.bet = amount;
      player.autoBailAt = autoBailAt;
      player.bankroll -= amount;
      player.profit = player.bankroll - STARTING_BANKROLL;
      player.status = 'riding';

      const allReady = Array.from(this.players.values())
        .filter((p) => p.connected && p.bankroll + p.bet > 0)
        .every((p) => p.status === 'riding');
      if (allReady) {
        this.launchRocket();
      } else {
        this.emit();
      }
      return { ok: true };
    }

    if (action === 'bail') {
      if (this.phase !== 'flying' || !this.launchStartedAt) {
        return { ok: false, error: 'Rocket is not flying.' };
      }
      if (player.status !== 'riding') {
        return { ok: false, error: 'Already bailed out or not riding.' };
      }
      const mult = multiplierAtElapsedMs(this.now() - this.launchStartedAt);
      if (mult >= this.secretCrashPoint) {
        this.crashRocket();
        return { ok: false, error: 'Too late — rocket exploded!' };
      }
      this.bailOutPlayer(player, mult);
      this.emit();
      return {
        ok: true,
        data: { multiplier: player.bailedMultiplier, payout: player.lastPayout },
      };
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

  getState(): RocketCrashState {
    return {
      phase: this.phase,
      mode: this.mode,
      targetBankroll: this.mode === 'target_race' ? TARGET_BANKROLL : null,
      minBet: this.getDisplayedMinBet(),
      pot: this.pot,
      roundNumber: this.roundNumber,
      totalRounds: this.totalRounds,
      startingBankroll: STARTING_BANKROLL,
      launchStartedAt: this.launchStartedAt,
      currentMultiplier: this.currentMultiplier,
      crashMultiplier:
        this.phase === 'crashed' || this.phase === 'game_over'
          ? this.secretCrashPoint
          : null,
      crashHistory: [...this.crashHistory],
      roundBails: [...this.roundBails],
      roundWinnerNames: [...this.roundWinnerNames],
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
    this.clearTimers();
  }
}
