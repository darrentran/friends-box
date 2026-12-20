import {
  TYPING_PASSAGES,
  evaluateTypingSubmission,
  generateTypingWordStream,
  type BenchmarkKind,
  type BenchmarkPhase,
  type BenchmarkPlayerState,
  type BenchmarkState,
  type Player,
  type ReactionRoundResultEntry,
  type ReactionRoundState,
} from '@friends-box/shared';

export interface BenchmarkConfig {
  countdownMs?: number;
  typingDurationMs?: number;
  memoryDurationMs?: number;
  reactionRounds?: number;
  reactionResultMs?: number;
  reactionWindowMs?: number;
  rng?: () => number;
  now?: () => number;
  onStateChange?: () => void;
}

const DEFAULT_COUNTDOWN_MS = 3000;
const DEFAULT_TYPING_DURATION_MS = 45_000;
const DEFAULT_MEMORY_DURATION_MS = 90_000;
const DEFAULT_REACTION_ROUNDS = 5;
const DEFAULT_REACTION_RESULT_MS = 2400;
const DEFAULT_REACTION_WINDOW_MS = 3500;
const REACTION_FALSE_START_PENALTY_MS = 650;
const REACTION_TIMEOUT_PENALTY_MS = 1000;
const MEMORY_MAX_LIVES = 3;

export class BenchmarkGame {
  readonly kind: BenchmarkKind;
  private readonly countdownMs: number;
  private readonly typingDurationMs: number;
  private readonly memoryDurationMs: number;
  private readonly reactionTotalRounds: number;
  private readonly reactionResultMs: number;
  private readonly reactionWindowMs: number;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;

  private readonly seed: number;
  private readonly passage: string | null;

  private phase: BenchmarkPhase = 'countdown';
  private phaseStartedAt: number;
  private phaseEndsAt: number;
  private phaseDurationMs: number;

  private readonly players = new Map<string, BenchmarkPlayerState>();
  private reactionRoundNumber = 0;
  private reactionGoAt = 0;
  private reactionRoundEndsAt = 0;
  private reactionRoundEntries = new Map<string, ReactionRoundResultEntry>();
  private lastReactionSummary: ReactionRoundResultEntry[] = [];
  private winnerIds: string[] = [];

  private timer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(
    kind: BenchmarkKind,
    initialPlayers: Player[],
    config: BenchmarkConfig = {}
  ) {
    this.kind = kind;
    this.countdownMs = config.countdownMs ?? DEFAULT_COUNTDOWN_MS;
    this.typingDurationMs = config.typingDurationMs ?? DEFAULT_TYPING_DURATION_MS;
    this.memoryDurationMs = config.memoryDurationMs ?? DEFAULT_MEMORY_DURATION_MS;
    this.reactionTotalRounds = config.reactionRounds ?? DEFAULT_REACTION_ROUNDS;
    this.reactionResultMs = config.reactionResultMs ?? DEFAULT_REACTION_RESULT_MS;
    this.reactionWindowMs = config.reactionWindowMs ?? DEFAULT_REACTION_WINDOW_MS;
    this.rng = config.rng ?? Math.random;
    this.now = config.now ?? (() => Date.now());
    this.onStateChange = config.onStateChange;

    this.seed = Math.floor(this.rng() * 0x7ffffffe) + 1;
    this.passage =
      kind === 'typing-test'
        ? this.rng() < 0.65
          ? TYPING_PASSAGES[
              Math.min(
                TYPING_PASSAGES.length - 1,
                Math.floor(this.rng() * TYPING_PASSAGES.length)
              )
            ]
          : generateTypingWordStream(this.rng, 19)
        : null;

    const t = this.now();
    for (const p of initialPlayers) {
      this.players.set(p.id, this.createPlayerState(p, t));
    }

    this.phase = 'countdown';
    this.phaseStartedAt = t;
    this.phaseDurationMs = this.countdownMs;
    this.phaseEndsAt = t + this.countdownMs;

    this.scheduleNext(this.countdownMs, () => this.beginPlay());
  }

  private isMemoryGame(): boolean {
    return (
      this.kind === 'visual-memory' ||
      this.kind === 'chimp-test' ||
      this.kind === 'number-memory' ||
      this.kind === 'sequence-memory'
    );
  }

  private createPlayerState(p: Player, t: number): BenchmarkPlayerState {
    const maxLives = this.isMemoryGame() ? MEMORY_MAX_LIVES : 0;
    return {
      playerId: p.id,
      name: p.name,
      avatarId: p.avatarId,
      connected: p.connected,
      score: 0,
      level: 0,
      bestMetric: null,
      secondaryMetric: null,
      lives: maxLives,
      maxLives,
      progressPct: 0,
      finished: false,
      reactionTimes: [],
      reactionFalseStarts: 0,
      typingAccuracy: null,
      typingGrossWpm: null,
      lastUpdateAt: t,
    };
  }

  private pendingNext: (() => void) | null = null;

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.pendingNext = null;
  }

  private scheduleNext(delayMs: number, fn: () => void): void {
    this.clearTimer();
    if (this.disposed || delayMs <= 0) return;
    this.pendingNext = fn;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.pendingNext = null;
      if (!this.disposed) fn();
    }, delayMs);
    this.timer.unref?.();
  }

  skipCurrentRound(): void {
    if (this.disposed || !this.pendingNext) return;
    const fn = this.pendingNext;
    this.clearTimer();
    fn();
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimer();
  }

  syncPlayers(roomPlayers: Player[]): void {
    const byId = new Map(roomPlayers.map((p) => [p.id, p]));
    const t = this.now();

    for (const [id, state] of this.players.entries()) {
      const live = byId.get(id);
      if (live) {
        state.name = live.name;
        state.avatarId = live.avatarId;
        state.connected = live.connected;
      } else {
        state.connected = false;
        state.finished = true;
      }
    }

    if (this.phase === 'countdown') {
      for (const live of roomPlayers) {
        if (!this.players.has(live.id)) {
          this.players.set(live.id, this.createPlayerState(live, t));
        }
      }
    }

    if (this.phase === 'playing') {
      if (this.kind === 'reaction-time') {
        const active = this.getActiveConnectedPlayers();
        if (
          active.length > 0 &&
          active.every((p) => this.reactionRoundEntries.has(p.playerId))
        ) {
          this.finishReactionRound();
        }
      } else {
        this.checkAllFinished();
      }
    }
  }

  private getActiveConnectedPlayers(): BenchmarkPlayerState[] {
    return Array.from(this.players.values()).filter((p) => p.connected);
  }

  /** Exposed for deterministic tests and timer callbacks. */
  beginPlay(): void {
    if (this.disposed) return;

    if (this.players.size === 0) {
      this.enterGameOver();
      return;
    }

    if (this.kind === 'reaction-time') {
      this.startNextReactionRound();
      return;
    }

    const durationMs =
      this.kind === 'typing-test' ? this.typingDurationMs : this.memoryDurationMs;
    const t = this.now();
    this.phase = 'playing';
    this.phaseStartedAt = t;
    this.phaseDurationMs = durationMs;
    this.phaseEndsAt = t + durationMs;

    this.scheduleNext(durationMs, () => this.enterGameOver());
    this.onStateChange?.();
  }

  /** Exposed for deterministic tests and timer callbacks. */
  startNextReactionRound(): void {
    if (this.disposed) return;

    this.reactionRoundNumber += 1;
    this.reactionRoundEntries.clear();
    this.lastReactionSummary = [];

    const waitMs = 1800 + Math.floor(this.rng() * 2700); // 1.8s .. 4.5s
    const totalRoundMs = waitMs + this.reactionWindowMs;
    const t = this.now();

    this.reactionGoAt = t + waitMs;
    this.reactionRoundEndsAt = t + totalRoundMs;
    this.phase = 'playing';
    this.phaseStartedAt = t;
    this.phaseDurationMs = totalRoundMs;
    this.phaseEndsAt = this.reactionRoundEndsAt;

    this.scheduleNext(totalRoundMs, () => this.finishReactionRound());
    this.onStateChange?.();
  }

  submitReactionTap(
    playerId: string,
    payload: { roundNumber: number; reactionMs: number | null; falseStart?: boolean }
  ): { ok: true } | { ok: false; error: string } {
    if (this.kind !== 'reaction-time') {
      return { ok: false, error: 'Not a reaction time match.' };
    }
    if (this.phase !== 'playing') {
      return { ok: false, error: 'Round is not active.' };
    }
    if (payload.roundNumber !== this.reactionRoundNumber) {
      return { ok: false, error: 'Stale reaction round.' };
    }
    const player = this.players.get(playerId);
    if (!player) {
      return { ok: false, error: 'You are spectating this match.' };
    }
    if (this.reactionRoundEntries.has(playerId)) {
      return { ok: false, error: 'Already tapped this round.' };
    }

    const falseStart = Boolean(payload.falseStart || payload.reactionMs === null);
    let cleanMs: number | null = null;
    if (!falseStart && typeof payload.reactionMs === 'number' && Number.isFinite(payload.reactionMs)) {
      cleanMs = Math.max(60, Math.min(this.reactionWindowMs, Math.round(payload.reactionMs)));
    }

    const entry: ReactionRoundResultEntry = {
      playerId: player.playerId,
      playerName: player.name,
      avatarId: player.avatarId,
      reactionMs: falseStart ? null : cleanMs,
      falseStart,
      timedOut: false,
    };
    this.reactionRoundEntries.set(playerId, entry);
    player.lastUpdateAt = this.now();

    if (falseStart) {
      player.reactionFalseStarts += 1;
    }

    // Check if all connected players have responded
    const connected = this.getActiveConnectedPlayers();
    const targets = connected.length > 0 ? connected : Array.from(this.players.values());
    if (targets.every((p) => this.reactionRoundEntries.has(p.playerId))) {
      this.finishReactionRound();
    } else {
      this.onStateChange?.();
    }

    return { ok: true };
  }

  /** Exposed for deterministic tests and timer callbacks. */
  finishReactionRound(): void {
    if (this.disposed || this.kind !== 'reaction-time' || this.phase !== 'playing') {
      return;
    }
    this.clearTimer();

    const results: ReactionRoundResultEntry[] = [];
    for (const player of this.players.values()) {
      const existing = this.reactionRoundEntries.get(player.playerId);
      if (existing) {
        results.push(existing);
        player.reactionTimes.push(existing.reactionMs);
      } else {
        results.push({
          playerId: player.playerId,
          playerName: player.name,
          avatarId: player.avatarId,
          reactionMs: null,
          falseStart: false,
          timedOut: true,
        });
        player.reactionTimes.push(null);
      }

      this.recomputeReactionMetrics(player);
    }

    results.sort((a, b) => {
      if (a.reactionMs !== null && b.reactionMs !== null) {
        return a.reactionMs - b.reactionMs;
      }
      if (a.reactionMs !== null) return -1;
      if (b.reactionMs !== null) return 1;
      if (a.falseStart !== b.falseStart) return a.falseStart ? -1 : 1;
      return 0;
    });
    this.lastReactionSummary = results;

    const isLastRound = this.reactionRoundNumber >= this.reactionTotalRounds;
    const t = this.now();
    this.phase = 'round_result';
    this.phaseStartedAt = t;
    this.phaseDurationMs = this.reactionResultMs;
    this.phaseEndsAt = t + this.reactionResultMs;

    this.scheduleNext(this.reactionResultMs, () => {
      if (isLastRound) {
        this.enterGameOver();
      } else {
        this.startNextReactionRound();
      }
    });
    this.onStateChange?.();
  }

  private recomputeReactionMetrics(player: BenchmarkPlayerState): void {
    const valid = player.reactionTimes.filter((v): v is number => v !== null);
    player.level = valid.length;

    if (player.reactionTimes.length === 0) {
      player.bestMetric = null;
      player.secondaryMetric = null;
      player.score = 0;
      return;
    }

    let penaltySum = 0;
    let misses = 0;
    for (const v of player.reactionTimes) {
      if (v !== null) {
        penaltySum += v;
      } else {
        misses++;
      }
    }
    const falseStarts = Math.min(misses, player.reactionFalseStarts);
    const timeouts = Math.max(0, misses - falseStarts);
    const effectiveTotal =
      penaltySum +
      falseStarts * REACTION_FALSE_START_PENALTY_MS +
      timeouts * REACTION_TIMEOUT_PENALTY_MS;
    const avgMs = Math.round(effectiveTotal / player.reactionTimes.length);

    player.bestMetric = avgMs;
    // Higher score = faster reaction (used for consistent sorting)
    player.score = valid.length === 0 ? 0 : Math.max(1, 2000 - avgMs);

    if (valid.length > 0) {
      const best = Math.min(...valid);
      player.secondaryMetric = `best ${best}ms`;
    } else {
      player.secondaryMetric =
        player.reactionFalseStarts > 0 ? 'false starts' : 'no taps yet';
    }
  }

  updateTypingProgress(
    playerId: string,
    payload: { typedText: string; elapsedMs: number; final?: boolean }
  ): { ok: true } | { ok: false; error: string } {
    if (this.kind !== 'typing-test' || !this.passage) {
      return { ok: false, error: 'Not a typing sprint match.' };
    }
    if (this.phase !== 'playing') {
      return { ok: false, error: 'Typing sprint is not active.' };
    }
    const player = this.players.get(playerId);
    if (!player) {
      return { ok: false, error: 'You are spectating this match.' };
    }
    if (player.finished) {
      return { ok: true };
    }

    const t = this.now();
    const typed = String(payload.typedText ?? '').slice(0, this.passage.length + 32);
    const serverElapsed = Math.max(1000, t - this.phaseStartedAt);
    // Prevent spoofed/paste 1000ms submits (hard ceiling ~280 WPM = ~23.3 chars/sec)
    const minPlausibleMs = Math.max(1000, Math.round((typed.length / 23.5) * 1000));
    const clientElapsed = Number.isFinite(payload.elapsedMs) ? Math.round(payload.elapsedMs) : serverElapsed;
    const safeElapsed = Math.min(
      this.typingDurationMs,
      Math.max(serverElapsed, minPlausibleMs, clientElapsed)
    );

    const evalResult = evaluateTypingSubmission(this.passage, typed, safeElapsed);

    player.bestMetric = evalResult.netWpm;
    player.typingAccuracy = evalResult.accuracy;
    player.typingGrossWpm = evalResult.grossWpm;
    player.progressPct = Math.min(
      100,
      Math.round((evalResult.correctChars / Math.max(1, evalResult.totalChars)) * 100)
    );
    player.score = evalResult.netWpm * 100 + evalResult.accuracy;
    player.secondaryMetric = `${evalResult.accuracy}% acc`;
    player.lastUpdateAt = t;

    if (payload.final || evalResult.completed) {
      player.finished = true;
      if (evalResult.completed) {
        player.progressPct = 100;
      }
    }

    if (!this.checkAllFinished()) {
      this.onStateChange?.();
    }
    return { ok: true };
  }

  updateMemoryProgress(
    playerId: string,
    payload: {
      levelCleared: number;
      bestMetric: number;
      lives: number;
      score: number;
      finished?: boolean;
      detail?: string;
    }
  ): { ok: true } | { ok: false; error: string } {
    if (!this.isMemoryGame()) {
      return { ok: false, error: 'Not a memory benchmark match.' };
    }
    if (this.phase !== 'playing') {
      return { ok: false, error: 'Match is not active.' };
    }
    const player = this.players.get(playerId);
    if (!player) {
      return { ok: false, error: 'You are spectating this match.' };
    }
    if (player.finished) {
      return { ok: true };
    }

    const safeLevel = Math.max(0, Math.min(99, Math.floor(payload.levelCleared || 0)));
    const safeMetric = Math.max(0, Math.min(99, Math.floor(payload.bestMetric || 0)));
    const safeLives = Math.max(0, Math.min(player.maxLives, Math.floor(payload.lives)));
    const safeScore = Math.max(0, Math.min(100_000, Math.floor(payload.score || 0)));

    player.level = Math.max(player.level, safeLevel);
    player.bestMetric =
      player.bestMetric === null ? safeMetric : Math.max(player.bestMetric, safeMetric);
    player.lives = safeLives;
    player.score = Math.max(player.score, safeScore);
    player.secondaryMetric = payload.detail ? payload.detail.slice(0, 32) : null;
    player.lastUpdateAt = this.now();

    if (payload.finished || safeLives <= 0) {
      player.finished = true;
    }

    if (!this.checkAllFinished()) {
      this.onStateChange?.();
    }
    return { ok: true };
  }

  private checkAllFinished(): boolean {
    const active = this.getActiveConnectedPlayers();
    const list = active.length > 0 ? active : Array.from(this.players.values());
    if (list.length > 0 && list.every((p) => p.finished)) {
      this.enterGameOver();
      return true;
    }
    return false;
  }

  private comparePlayers(a: BenchmarkPlayerState, b: BenchmarkPlayerState): number {
    if (this.kind === 'reaction-time') {
      const aHasValid = a.level > 0;
      const bHasValid = b.level > 0;
      if (aHasValid !== bHasValid) return aHasValid ? -1 : 1;
      if (a.bestMetric !== null && b.bestMetric !== null && a.bestMetric !== b.bestMetric) {
        return a.bestMetric - b.bestMetric; // Lower avg ms wins!
      }
      return b.level - a.level;
    }

    if (this.kind === 'typing-test') {
      const aWpm = a.bestMetric ?? -1;
      const bWpm = b.bestMetric ?? -1;
      if (bWpm !== aWpm) return bWpm - aWpm;
      const aAcc = a.typingAccuracy ?? -1;
      const bAcc = b.typingAccuracy ?? -1;
      if (bAcc !== aAcc) return bAcc - aAcc;
      return b.progressPct - a.progressPct;
    }

    // Memory games: highest bestMetric, then lives remaining, then score, then earliest achiever
    const aMet = a.bestMetric ?? 0;
    const bMet = b.bestMetric ?? 0;
    if (bMet !== aMet) return bMet - aMet;
    if (b.lives !== a.lives) return b.lives - a.lives;
    if (b.score !== a.score) return b.score - a.score;
    return a.lastUpdateAt - b.lastUpdateAt;
  }

  /** Exposed for deterministic tests and timer callbacks. */
  enterGameOver(): void {
    if (this.disposed) return;
    this.clearTimer();

    const ordered = Array.from(this.players.values()).sort((a, b) =>
      this.comparePlayers(a, b)
    );

    if (ordered.length > 0) {
      const top = ordered[0];
      this.winnerIds = ordered
        .filter((p) => {
          if (this.kind === 'reaction-time') {
            return p.level > 0 && p.bestMetric === top.bestMetric && top.level > 0;
          }
          if (this.kind === 'typing-test') {
            return (
              (p.bestMetric ?? -1) === (top.bestMetric ?? -1) &&
              (p.typingAccuracy ?? -1) === (top.typingAccuracy ?? -1)
            );
          }
          return (
            (p.bestMetric ?? 0) === (top.bestMetric ?? 0) &&
            p.lives === top.lives &&
            p.score === top.score
          );
        })
        .map((p) => p.playerId);

      if (this.winnerIds.length === 0) {
        this.winnerIds = [top.playerId];
      }
    } else {
      this.winnerIds = [];
    }

    const t = this.now();
    this.phase = 'game_over';
    this.phaseStartedAt = t;
    this.phaseDurationMs = 0;
    this.phaseEndsAt = t;
    this.onStateChange?.();
  }

  getState(): BenchmarkState {
    const orderedPlayers = Array.from(this.players.values())
      .sort((a, b) => this.comparePlayers(a, b))
      .map((p) => ({ ...p, reactionTimes: [...p.reactionTimes] }));

    const reaction: ReactionRoundState | null =
      this.kind === 'reaction-time' && this.reactionRoundNumber > 0
        ? {
            roundNumber: this.reactionRoundNumber,
            totalRounds: this.reactionTotalRounds,
            goAt: this.reactionGoAt,
            roundEndsAt: this.reactionRoundEndsAt,
            tappedPlayerIds: Array.from(this.reactionRoundEntries.keys()),
            results:
              this.phase === 'round_result' || this.phase === 'game_over'
                ? this.lastReactionSummary.map((r) => ({ ...r }))
                : [],
          }
        : null;

    return {
      kind: this.kind,
      phase: this.phase,
      seed: this.seed,
      passage: this.passage,
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      phaseDurationMs: this.phaseDurationMs,
      serverNow: this.now(),
      reaction,
      players: orderedPlayers,
      winnerIds: [...this.winnerIds],
    };
  }
}
