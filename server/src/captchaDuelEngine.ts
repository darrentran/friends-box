import crypto from 'node:crypto';
import type {
  CaptchaBracketMatch,
  CaptchaChallenge,
  CaptchaDuelMode,
  CaptchaDuelPlayerState,
  CaptchaDuelState,
  CaptchaModifier,
  Player,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

/** Readable yet tricky alphanumeric set (no confusing 0/O/I/l/1) */
const CAPTCHA_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const ALL_MODIFIERS: CaptchaModifier[] = [
  'rotated',
  'noise',
  'moving',
  'low_contrast',
  'tiny',
  'dark',
];

export class CaptchaDuelGame implements ManagedMinigameEngine {
  readonly kind = 'captcha-duel' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly timerMultiplier: number;
  private readonly players = new Map<string, CaptchaDuelPlayerState>();

  private phase: CaptchaDuelState['phase'] = 'mode_select';
  private mode: CaptchaDuelMode = 'ffa';
  private phaseStartedAt = 0;
  private phaseEndsAt = 0;
  private phaseDurationMs = 0;

  private bracket: CaptchaBracketMatch[] = [];
  private activeMatchId: string | null = null;
  private bracketRoundLabel: string | null = null;
  private lastMatchWinnerId: string | null = null;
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
        solvedCount: 0,
        mistakes: 0,
        eliminated: false,
        currentChallenge: null,
        lastSolvedAt: null,
      });
    }

    // Default to bracket if >= 2 players, else FFA
    this.mode = players.length >= 2 ? 'bracket' : 'ffa';
    this.phaseStartedAt = this.now();
    this.emit();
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
      const effective: CaptchaDuelMode = this.mode === 'bracket' && this.players.size >= 2 ? 'bracket' : 'ffa';
      this.handleAction(null, true, 'start', { mode: effective });
      return;
    }
    const next = this.pendingNext;
    this.clearTimer();
    next?.();
  }

  private emit(): void {
    if (!this.disposed) this.onStateChange?.();
  }

  private generateChallenge(difficulty: number): CaptchaChallenge {
    const length = Math.min(8, 4 + Math.floor(difficulty / 2));
    let prompt = '';
    for (let i = 0; i < length; i++) {
      prompt += CAPTCHA_CHARS[Math.floor(this.rng() * CAPTCHA_CHARS.length)];
    }

    // Escalate chaos modifiers with difficulty!
    const modifiers: CaptchaModifier[] = [];
    if (difficulty >= 1) modifiers.push('rotated');
    if (difficulty >= 2) modifiers.push('noise');
    if (difficulty >= 3) modifiers.push('moving');
    if (difficulty >= 4) modifiers.push('low_contrast');
    if (difficulty >= 5) modifiers.push('tiny');
    if (difficulty >= 6) modifiers.push('dark');
    if (difficulty >= 7) {
      // Ensure full chaos set at high levels
      for (const m of ALL_MODIFIERS) {
        if (!modifiers.includes(m)) modifiers.push(m);
      }
    }

    return {
      id: crypto.randomUUID(),
      prompt,
      difficulty,
      modifiers,
      seed: Math.floor(this.rng() * 1_000_000),
    };
  }

  private buildBracket(): void {
    const ids = Array.from(this.players.keys());
    // Shuffle seed order
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }

    // Next power of 2 >= max(2, ids.length)
    let size = 2;
    while (size < ids.length) size *= 2;
    const totalRounds = Math.log2(size);

    const matches: CaptchaBracketMatch[] = [];
    // Round 0
    for (let slot = 0; slot < size / 2; slot++) {
      const p1 = ids[slot * 2] ?? null;
      const p2 = ids[slot * 2 + 1] ?? null;
      const autoWinner = p1 && !p2 ? p1 : !p1 && p2 ? p2 : null;
      matches.push({
        matchId: `r0-m${slot}`,
        roundIndex: 0,
        slotIndex: slot,
        player1Id: p1,
        player2Id: p2,
        player1Score: 0,
        player2Score: 0,
        winnerId: autoWinner,
        status: autoWinner || (!p1 && !p2) ? 'done' : 'pending',
      });
    }

    // Subsequent rounds
    for (let r = 1; r < totalRounds; r++) {
      const count = size / Math.pow(2, r + 1);
      for (let slot = 0; slot < count; slot++) {
        matches.push({
          matchId: `r${r}-m${slot}`,
          roundIndex: r,
          slotIndex: slot,
          player1Id: null,
          player2Id: null,
          player1Score: 0,
          player2Score: 0,
          winnerId: null,
          status: 'pending',
        });
      }
    }

    this.bracket = matches;
    this.propagateByes();
  }

  private propagateByes(): void {
    for (const m of this.bracket) {
      if (m.status === 'done' && m.winnerId) {
        const nextRound = m.roundIndex + 1;
        const nextSlot = Math.floor(m.slotIndex / 2);
        const nextMatch = this.bracket.find(
          (nm) => nm.roundIndex === nextRound && nm.slotIndex === nextSlot
        );
        if (nextMatch) {
          if (m.slotIndex % 2 === 0) {
            nextMatch.player1Id = m.winnerId;
          } else {
            nextMatch.player2Id = m.winnerId;
          }
        }
      }
    }
    // Check if any upper round has a single bye
    for (const m of this.bracket) {
      if (m.status === 'pending' && m.roundIndex > 0) {
        const feeders = this.bracket.filter(
          (f) => f.roundIndex === m.roundIndex - 1 && Math.floor(f.slotIndex / 2) === m.slotIndex
        );
        if (feeders.every((f) => f.status === 'done')) {
          if (m.player1Id && !m.player2Id) {
            m.winnerId = m.player1Id;
            m.status = 'done';
            this.propagateByes();
            return;
          }
          if (!m.player1Id && m.player2Id) {
            m.winnerId = m.player2Id;
            m.status = 'done';
            this.propagateByes();
            return;
          }
        }
      }
    }
  }

  private labelForRound(roundIndex: number): string {
    const maxRound = Math.max(...this.bracket.map((m) => m.roundIndex), 0);
    const remaining = maxRound - roundIndex;
    if (remaining === 0) return 'GRAND FINAL';
    if (remaining === 1) return 'SEMIFINAL';
    if (remaining === 2) return 'QUARTERFINAL';
    return `ROUND ${roundIndex + 1}`;
  }

  private startNextBracketMatch(): void {
    this.propagateByes();
    const nextMatch = this.bracket.find(
      (m) => m.status === 'pending' && m.player1Id && m.player2Id
    );
    if (!nextMatch) {
      // Tournament complete!
      const finalMatch = this.bracket[this.bracket.length - 1];
      const champId = finalMatch?.winnerId ?? Array.from(this.players.keys())[0];
      this.winnerIds = champId ? [champId] : [];
      this.finishGame();
      return;
    }

    this.activeMatchId = nextMatch.matchId;
    this.bracketRoundLabel = this.labelForRound(nextMatch.roundIndex);
    nextMatch.status = 'active';
    nextMatch.player1Score = 0;
    nextMatch.player2Score = 0;

    for (const p of this.players.values()) {
      p.currentChallenge = null;
    }

    this.phase = 'countdown';
    this.schedule(2800, () => {
      this.phase = 'active';
      const p1 = nextMatch.player1Id ? this.players.get(nextMatch.player1Id) : null;
      const p2 = nextMatch.player2Id ? this.players.get(nextMatch.player2Id) : null;
      if (p1) {
        p1.lastSolvedAt = null;
        p1.mistakes = 0;
        p1.currentChallenge = this.generateChallenge(1);
      }
      if (p2) {
        p2.lastSolvedAt = null;
        p2.mistakes = 0;
        p2.currentChallenge = this.generateChallenge(1);
      }
      // 35-second intense 1v1 duel!
      this.schedule(Math.round(35_000 * this.timerMultiplier), () => this.resolveActiveBracketMatch());
      this.emit();
    });
    this.emit();
  }

  private resolveActiveBracketMatch(): void {
    this.clearTimer();
    const match = this.bracket.find((m) => m.matchId === this.activeMatchId);
    if (!match) {
      this.finishGame();
      return;
    }

    let winnerId: string;
    if (match.player1Score > match.player2Score) {
      winnerId = match.player1Id!;
    } else if (match.player2Score > match.player1Score) {
      winnerId = match.player2Id!;
    } else {
      // Tie-break: whoever solved their last captcha faster, or fewer mistakes
      const p1 = this.players.get(match.player1Id!);
      const p2 = this.players.get(match.player2Id!);
      const t1 = p1?.lastSolvedAt ?? Infinity;
      const t2 = p2?.lastSolvedAt ?? Infinity;
      if (t1 !== t2) {
        winnerId = t1 < t2 ? match.player1Id! : match.player2Id!;
      } else {
        winnerId = (p1?.mistakes ?? 0) <= (p2?.mistakes ?? 0) ? match.player1Id! : match.player2Id!;
      }
    }

    const loserId = winnerId === match.player1Id ? match.player2Id : match.player1Id;
    if (loserId) {
      const loser = this.players.get(loserId);
      if (loser) loser.eliminated = true;
    }

    match.winnerId = winnerId;
    match.status = 'done';
    this.lastMatchWinnerId = winnerId;
    this.propagateByes();

    this.phase = 'match_result';
    this.schedule(3800, () => this.startNextBracketMatch());
    this.emit();
  }

  private startFfaMatch(): void {
    this.phase = 'countdown';
    this.schedule(2800, () => {
      this.phase = 'active';
      for (const p of this.players.values()) {
        p.solvedCount = 0;
        p.mistakes = 0;
        p.currentChallenge = this.generateChallenge(1);
      }
      // 60-second escalating free-for-all rush!
      this.schedule(60_000, () => this.finishGame());
      this.emit();
    });
    this.emit();
  }

  private getSortedPlayers(): CaptchaDuelPlayerState[] {
    return Array.from(this.players.values())
      .map((p) => ({
        ...p,
        currentChallenge: p.currentChallenge ? { ...p.currentChallenge, modifiers: [...p.currentChallenge.modifiers] } : null,
      }))
      .sort((a, b) => {
        if (this.mode === 'bracket') {
          if (this.winnerIds.includes(a.playerId) !== this.winnerIds.includes(b.playerId)) {
            return this.winnerIds.includes(a.playerId) ? -1 : 1;
          }
          if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
        }
        if (b.solvedCount !== a.solvedCount) return b.solvedCount - a.solvedCount;
        return a.mistakes - b.mistakes;
      });
  }

  private finishGame(): void {
    this.clearTimer();
    this.phase = 'game_over';
    for (const p of this.players.values()) {
      p.currentChallenge = null;
    }
    if (this.mode === 'ffa') {
      const sorted = this.getSortedPlayers();
      if (sorted.length > 0) {
        const top = sorted[0].solvedCount;
        this.winnerIds = sorted.filter((p) => p.solvedCount === top).map((p) => p.playerId);
      }
    }
    this.phaseStartedAt = this.now();
    this.phaseDurationMs = 0;
    this.phaseEndsAt = this.phaseStartedAt;
    this.emit();
  }

  handleAction(
    playerId: string | null,
    isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string } {
    if (action === 'select_mode') {
      if (!isHostOrVip) return { ok: false, error: 'Only Host or VIP can choose the Captcha mode.' };
      if (this.phase !== 'mode_select') return { ok: false, error: 'Game already started.' };
      const chosen = data?.mode === 'bracket' ? 'bracket' : 'ffa';
      this.mode = chosen;
      this.emit();
      return { ok: true };
    }

    if (action === 'start') {
      if (!isHostOrVip) return { ok: false, error: 'Only Host or VIP can start.' };
      if (this.phase !== 'mode_select') return { ok: false, error: 'Game already started.' };
      const chosen = data?.mode === 'bracket' || data?.mode === 'ffa' ? data.mode : this.mode;
      // Fallback to FFA if only 1 player is in the room
      this.mode = chosen === 'bracket' && this.players.size >= 2 ? 'bracket' : 'ffa';
      if (this.mode === 'bracket') {
        this.buildBracket();
        this.startNextBracketMatch();
      } else {
        this.startFfaMatch();
      }
      return { ok: true };
    }

    if (action === 'submit') {
      if (!playerId) return { ok: false, error: 'Player required.' };
      if (this.phase !== 'active') return { ok: false, error: 'No active captcha round.' };

      const player = this.players.get(playerId);
      if (!player || !player.currentChallenge) {
        return { ok: false, error: 'Wait for your duel turn!' };
      }

      const raw = String(data?.answer ?? '').trim().toUpperCase();
      if (!raw) return { ok: false, error: 'Type the captcha characters!' };

      if (raw !== player.currentChallenge.prompt) {
        player.mistakes += 1;
        this.emit();
        return { ok: false, error: 'Wrong characters — look closer!' };
      }

      player.solvedCount += 1;
      player.lastSolvedAt = this.now();

      if (this.mode === 'bracket') {
        const match = this.bracket.find((m) => m.matchId === this.activeMatchId);
        if (match) {
          if (match.player1Id === playerId) match.player1Score += 1;
          else if (match.player2Id === playerId) match.player2Score += 1;
          const matchScore =
            match.player1Id === playerId ? match.player1Score : match.player2Score;
          player.currentChallenge = this.generateChallenge(matchScore + 1);
          // First to 8 captchas wins the 1v1 duel early!
          if (matchScore >= 8) {
            this.resolveActiveBracketMatch();
            return { ok: true, data: { solved: true, matchWon: true } };
          }
        }
      } else {
        player.currentChallenge = this.generateChallenge(player.solvedCount + 1);
      }

      this.emit();
      return { ok: true, data: { solved: true } };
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

  getState(): CaptchaDuelState {
    return {
      phase: this.phase,
      mode: this.mode,
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      phaseDurationMs: this.phaseDurationMs,
      serverNow: this.now(),
      bracket: this.bracket.map((m) => ({ ...m })),
      activeMatchId: this.activeMatchId,
      bracketRoundLabel: this.bracketRoundLabel,
      lastMatchWinnerId: this.lastMatchWinnerId,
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
        score: p.solvedCount,
      })),
      winningDetail: top ? `${top.solvedCount} captchas solved` : null,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimer();
  }
}
