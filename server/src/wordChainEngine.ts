import type {
  Player,
  WordChainHistoryEntry,
  WordChainPhase,
  WordChainPlayerState,
  WordChainPrompt,
  WordChainPromptKind,
  WordChainRoundSummary,
  WordChainState,
  WordChainSubmission,
  WordChainSubmitAck,
} from '@friends-box/shared';
import { CHAOS_CLUSTERS, SEED_WORDS, isValidEnglishWord } from './wordDictionary.js';

export interface WordChainConfig {
  maxLives?: number;
  countdownMs?: number;
  resultMs?: number;
  baseWordMs?: number;
  minWordMs?: number;
  baseMathMs?: number;
  minMathMs?: number;
  rng?: () => number;
  now?: () => number;
  onStateChange?: () => void;
}

interface InternalSubmission extends WordChainSubmission {
  normalized: string;
}

interface InternalMathQuestion {
  expression: string;
  answer: number;
}

const DEFAULT_MAX_LIVES = 3;
const DEFAULT_COUNTDOWN_MS = 3000;
const DEFAULT_RESULT_MS = 3800;
const DEFAULT_BASE_WORD_MS = 14000;
const DEFAULT_MIN_WORD_MS = 7500;
const DEFAULT_BASE_MATH_MS = 11000;
const DEFAULT_MIN_MATH_MS = 6500;

export class WordChainGame {
  private readonly maxLives: number;
  private readonly countdownMs: number;
  private readonly resultMs: number;
  private readonly baseWordMs: number;
  private readonly minWordMs: number;
  private readonly baseMathMs: number;
  private readonly minMathMs: number;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;

  private phase: WordChainPhase = 'countdown';
  private roundNumber = 0;
  private currentWord: string;
  private chainHistory: WordChainHistoryEntry[] = [];
  private prompt: WordChainPrompt | null = null;
  private currentMathAnswer: number | null = null;
  private lastSpecialKind: WordChainPromptKind | null = null;
  private roundsSinceTwist = 0;

  private phaseStartedAt: number;
  private phaseEndsAt: number;
  private phaseDurationMs: number;

  private readonly players = new Map<string, WordChainPlayerState>();
  private readonly usedWords = new Set<string>();
  private currentSubmissions: InternalSubmission[] = [];
  private lastRoundSummary: WordChainRoundSummary | null = null;
  private winnerIds: string[] = [];
  private soloMode: boolean;

  private timer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(initialPlayers: Player[], config: WordChainConfig = {}) {
    // At 10+ players, start with 2 hearts so matches resolve in ~7-9 punchy rounds instead of dragging 16+ rounds.
    this.maxLives = config.maxLives ?? (initialPlayers.length >= 10 ? 2 : DEFAULT_MAX_LIVES);
    this.countdownMs = config.countdownMs ?? DEFAULT_COUNTDOWN_MS;
    this.resultMs = config.resultMs ?? DEFAULT_RESULT_MS;
    this.baseWordMs = config.baseWordMs ?? DEFAULT_BASE_WORD_MS;
    this.minWordMs = config.minWordMs ?? DEFAULT_MIN_WORD_MS;
    this.baseMathMs = config.baseMathMs ?? DEFAULT_BASE_MATH_MS;
    this.minMathMs = config.minMathMs ?? DEFAULT_MIN_MATH_MS;
    this.rng = config.rng ?? Math.random;
    this.now = config.now ?? (() => Date.now());
    this.onStateChange = config.onStateChange;

    for (const p of initialPlayers) {
      this.players.set(p.id, {
        playerId: p.id,
        name: p.name,
        avatarId: p.avatarId,
        connected: p.connected,
        lives: this.maxLives,
        maxLives: this.maxLives,
        eliminated: false,
        score: 0,
        streak: 0,
        wordsSubmitted: 0,
        fastestMs: null,
      });
    }

    this.soloMode = this.players.size <= 1;

    const seed = this.pickRandom(SEED_WORDS);
    this.currentWord = seed;
    this.usedWords.add(seed.toLowerCase());
    this.chainHistory.push({
      roundNumber: 0,
      word: seed,
      playerName: null,
      kind: 'last_letter',
    });

    const t = this.now();
    this.phase = 'countdown';
    this.phaseStartedAt = t;
    this.phaseDurationMs = this.countdownMs;
    this.phaseEndsAt = t + this.countdownMs;

    this.scheduleNext(this.countdownMs, () => this.startNextRound());
  }

  private pickRandom<T>(list: readonly T[]): T {
    const idx = Math.floor(this.rng() * list.length);
    return list[Math.min(idx, list.length - 1)];
  }

  private randInt(min: number, max: number): number {
    return min + Math.floor(this.rng() * (max - min + 1));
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
    if (this.disposed) return;
    if (delayMs <= 0) return;
    this.pendingNext = fn;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.pendingNext = null;
      if (!this.disposed) {
        fn();
      }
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
    for (const [id, state] of this.players.entries()) {
      const live = byId.get(id);
      if (live) {
        state.name = live.name;
        state.avatarId = live.avatarId;
        state.connected = live.connected;
      } else {
        // Player left or was kicked from the room
        state.connected = false;
        state.eliminated = true;
        state.lives = 0;
      }
    }

    // If a player joined during initial countdown, let them in!
    if (this.phase === 'countdown') {
      for (const live of roomPlayers) {
        if (!this.players.has(live.id)) {
          this.players.set(live.id, {
            playerId: live.id,
            name: live.name,
            avatarId: live.avatarId,
            connected: live.connected,
            lives: this.maxLives,
            maxLives: this.maxLives,
            eliminated: false,
            score: 0,
            streak: 0,
            wordsSubmitted: 0,
            fastestMs: null,
          });
        }
      }
      if (this.players.size > 1) {
        this.soloMode = false;
      }
    }

    // If active round now has all remaining alive players locked in, resolve immediately
    if (this.phase === 'active') {
      const alive = this.getAlivePlayers();
      if (alive.length === 0) {
        this.finishRound();
      } else if (alive.every((p) => this.hasSubmitted(p.playerId))) {
        this.finishRound();
      }
    }
  }

  private getAlivePlayers(): WordChainPlayerState[] {
    return Array.from(this.players.values()).filter((p) => !p.eliminated);
  }

  private hasSubmitted(playerId: string): boolean {
    return this.currentSubmissions.some((s) => s.playerId === playerId);
  }

  private choosePromptKind(): WordChainPromptKind {
    // Rounds 1 & 2 establish the classic last-letter chain
    if (this.roundNumber <= 2) {
      this.roundsSinceTwist++;
      return 'last_letter';
    }

    // Guarantee a twist (math or chaos) at least every 2 normal rounds
    const forceTwist = this.roundsSinceTwist >= 2;
    const roll = this.rng();

    if (forceTwist || roll < 0.48) {
      this.roundsSinceTwist = 0;
      const twistRoll = this.rng();

      // Rotate twists so math & chaos both appear regularly without back-to-back repeats
      const candidates: WordChainPromptKind[] = ['math', 'chaos_cluster', 'chaos_length'];
      const filtered = this.lastSpecialKind
        ? candidates.filter((k) => k !== this.lastSpecialKind)
        : candidates;

      let chosen: WordChainPromptKind;
      if (filtered.includes('math') && twistRoll < 0.48) {
        chosen = 'math';
      } else {
        const nonMath = filtered.filter((k) => k !== 'math');
        chosen =
          nonMath.length > 0
            ? this.pickRandom(nonMath)
            : this.pickRandom(filtered);
      }

      this.lastSpecialKind = chosen;
      return chosen;
    }

    this.roundsSinceTwist++;
    return 'last_letter';
  }

  private generateMathQuestion(): InternalMathQuestion {
    const hard = this.roundNumber >= 6;
    const typeRoll = this.rng();

    // Addition
    if (typeRoll < 0.28) {
      const a = this.randInt(hard ? 14 : 6, hard ? 68 : 39);
      const b = this.randInt(hard ? 12 : 5, hard ? 57 : 34);
      return { expression: `${a} + ${b}`, answer: a + b };
    }

    // Subtraction (always non-negative)
    if (typeRoll < 0.54) {
      const a = this.randInt(hard ? 35 : 18, hard ? 99 : 65);
      const b = this.randInt(hard ? 12 : 6, a - 3);
      return { expression: `${a} − ${b}`, answer: a - b };
    }

    // Multiplication
    if (typeRoll < 0.78) {
      const a = this.randInt(hard ? 4 : 3, hard ? 13 : 11);
      const b = this.randInt(hard ? 4 : 3, hard ? 12 : 9);
      return { expression: `${a} × ${b}`, answer: a * b };
    }

    // Clean division
    if (!hard || typeRoll < 0.9) {
      const divisor = this.randInt(3, hard ? 12 : 9);
      const quotient = this.randInt(3, hard ? 12 : 9);
      const dividend = divisor * quotient;
      return { expression: `${dividend} ÷ ${divisor}`, answer: quotient };
    }

    // Gentle two-step order-of-operations in later rounds
    const a = this.randInt(3, 8);
    const b = this.randInt(3, 7);
    const c = this.randInt(4, 15);
    return { expression: `${a} × ${b} + ${c}`, answer: a * b + c };
  }

  private buildPrompt(kind: WordChainPromptKind): {
    prompt: WordChainPrompt;
    mathAnswer: number | null;
  } {
    const startLetter = this.currentWord[this.currentWord.length - 1].toUpperCase();

    if (kind === 'math') {
      const q = this.generateMathQuestion();
      return {
        prompt: {
          kind: 'math',
          badge: 'MATH BLITZ',
          instruction: 'Solve it fast before the fuse blows!',
          mathExpression: `${q.expression} = ?`,
        },
        mathAnswer: q.answer,
      };
    }

    if (kind === 'chaos_cluster') {
      const cluster = this.pickRandom(CHAOS_CLUSTERS);
      return {
        prompt: {
          kind: 'chaos_cluster',
          badge: 'CHAOS CLUSTER',
          instruction: `Type any word containing "${cluster}"!`,
          requiredCluster: cluster,
          minLength: 3,
        },
        mathAnswer: null,
      };
    }

    if (kind === 'chaos_length') {
      const minLen = this.roundNumber >= 8 ? 7 : 6;
      return {
        prompt: {
          kind: 'chaos_length',
          badge: `CHAOS ${minLen}+ LETTERS`,
          instruction: `Starts with "${startLetter}" & at least ${minLen} letters!`,
          requiredStartLetter: startLetter,
          minLength: minLen,
        },
        mathAnswer: null,
      };
    }

    return {
      prompt: {
        kind: 'last_letter',
        badge: 'WORD CHAIN',
        instruction: `Type a word starting with "${startLetter}"!`,
        requiredStartLetter: startLetter,
        minLength: 3,
      },
      mathAnswer: null,
    };
  }

  /** Exposed for deterministic tests and timer callbacks. */
  startNextRound(): void {
    if (this.disposed) return;

    const alive = this.getAlivePlayers();
    if (alive.length === 0 || (!this.soloMode && alive.length <= 1)) {
      this.enterGameOver();
      return;
    }

    this.roundNumber += 1;
    this.currentSubmissions = [];

    const kind = this.choosePromptKind();
    const { prompt, mathAnswer } = this.buildPrompt(kind);
    this.prompt = prompt;
    this.currentMathAnswer = mathAnswer;

    const durationMs =
      kind === 'math'
        ? Math.max(
            this.minMathMs,
            this.baseMathMs - Math.max(0, this.roundNumber - 1) * 350
          )
        : Math.max(
            this.minWordMs,
            this.baseWordMs - Math.max(0, this.roundNumber - 1) * 450
          );

    const t = this.now();
    this.phase = 'active';
    this.phaseStartedAt = t;
    this.phaseDurationMs = durationMs;
    this.phaseEndsAt = t + durationMs;

    this.scheduleNext(durationMs, () => this.finishRound());
    this.onStateChange?.();
  }

  submitAnswer(
    playerId: string,
    rawAnswer: string
  ): { ok: true; data: WordChainSubmitAck } | { ok: false; error: string } {
    if (this.phase !== 'active' || !this.prompt) {
      return { ok: false, error: 'Wait for the next round to start!' };
    }

    const player = this.players.get(playerId);
    if (!player) {
      return { ok: false, error: 'You are spectating this match.' };
    }
    if (player.eliminated) {
      return { ok: false, error: 'You are eliminated — spectating the rest of the match!' };
    }
    if (this.hasSubmitted(playerId)) {
      return { ok: false, error: 'Already locked in for this round!' };
    }

    const trimmed = rawAnswer.trim();
    if (!trimmed) {
      return { ok: false, error: 'Type an answer first!' };
    }

    const elapsedMs = Math.max(1, this.now() - this.phaseStartedAt);
    let displayAnswer: string;
    let normalized: string;
    let lengthBonus = 0;

    if (this.prompt.kind === 'math') {
      if (!/^[+-]?\d+$/.test(trimmed)) {
        return { ok: false, error: 'Enter a whole number!' };
      }
      const parsed = Number.parseInt(trimmed, 10);
      if (parsed !== this.currentMathAnswer) {
        return { ok: false, error: 'Not quite — try again!' };
      }
      displayAnswer = String(parsed);
      normalized = displayAnswer;
    } else {
      const cleaned = trimmed.toLowerCase();
      if (!/^[a-z]+$/.test(cleaned)) {
        return { ok: false, error: 'Letters A–Z only (single word, no spaces)!' };
      }

      const minLen = this.prompt.minLength ?? 3;
      if (cleaned.length < minLen) {
        return {
          ok: false,
          error: `Must be at least ${minLen} letters long!`,
        };
      }

      if (this.prompt.requiredStartLetter) {
        const req = this.prompt.requiredStartLetter.toLowerCase();
        if (!cleaned.startsWith(req)) {
          return {
            ok: false,
            error: `Must start with "${this.prompt.requiredStartLetter}"!`,
          };
        }
      }

      if (this.prompt.requiredCluster) {
        const cluster = this.prompt.requiredCluster.toLowerCase();
        if (!cleaned.includes(cluster)) {
          return {
            ok: false,
            error: `Must contain "${this.prompt.requiredCluster}"!`,
          };
        }
      }

      if (this.usedWords.has(cleaned)) {
        return { ok: false, error: `"${cleaned.toUpperCase()}" was already used!` };
      }

      if (!isValidEnglishWord(cleaned)) {
        return {
          ok: false,
          error: `"${cleaned.toUpperCase()}" isn't in the dictionary!`,
        };
      }

      this.usedWords.add(cleaned);
      displayAnswer = cleaned.toUpperCase();
      normalized = cleaned;
      lengthBonus = cleaned.length >= 6 ? Math.min(90, (cleaned.length - 5) * 15) : 0;
    }

    const rank = this.currentSubmissions.length + 1;
    const aliveCount = this.getAlivePlayers().length;
    const speedRatio = Math.max(
      0,
      Math.min(1, 1 - elapsedMs / Math.max(1, this.phaseDurationMs))
    );
    const speedBonus = Math.round(speedRatio * 80);
    const firstBonus = !this.soloMode && rank === 1 && aliveCount > 1 ? 40 : 0;
    const streakBonus = Math.min(100, player.streak * 20);
    const pointsAwarded = 100 + speedBonus + firstBonus + lengthBonus + streakBonus;

    player.score += pointsAwarded;
    player.streak += 1;
    player.wordsSubmitted += 1;
    if (player.fastestMs === null || elapsedMs < player.fastestMs) {
      player.fastestMs = elapsedMs;
    }

    this.currentSubmissions.push({
      playerId: player.playerId,
      playerName: player.name,
      avatarId: player.avatarId,
      answer: displayAnswer,
      normalized,
      elapsedMs,
      rank,
      pointsAwarded,
    });

    // If every alive player has locked in, resolve the round immediately!
    const alive = this.getAlivePlayers();
    if (alive.every((p) => this.hasSubmitted(p.playerId))) {
      this.finishRound();
    } else {
      this.onStateChange?.();
    }

    return {
      ok: true,
      data: {
        acceptedAnswer: displayAnswer,
        rank,
        pointsAwarded,
      },
    };
  }

  /** Exposed for deterministic tests and timer callbacks. */
  finishRound(): void {
    if (this.disposed || this.phase !== 'active' || !this.prompt) return;
    this.clearTimer();

    const alive = this.getAlivePlayers();
    const submittedIds = new Set(this.currentSubmissions.map((s) => s.playerId));
    const timedOutPlayers = alive.filter((p) => !submittedIds.has(p.playerId));

    const lostLifeIds: string[] = [];
    const lossReasons: Record<string, 'timeout' | 'slowest'> = {};

    if (timedOutPlayers.length > 0) {
      // Everyone who timed out loses a life
      for (const p of timedOutPlayers) {
        lostLifeIds.push(p.playerId);
        lossReasons[p.playerId] = 'timeout';
      }
    } else if (!this.soloMode && alive.length >= 2 && this.currentSubmissions.length >= 2) {
      // Simultaneous rush rule: everyone answered in time, so the slowest player(s) lose a life!
      // Scale elimination count for large lobbies (6–9 alive: bottom 2; 10+ alive: bottom 3) so 16p matches stay punchy.
      const penaltyCount =
        alive.length >= 10
          ? Math.min(3, this.currentSubmissions.length - 1)
          : alive.length >= 6
            ? Math.min(2, this.currentSubmissions.length - 1)
            : 1;
      for (let i = 0; i < penaltyCount; i++) {
        const slowest = this.currentSubmissions[this.currentSubmissions.length - 1 - i];
        if (!slowest) break;
        lostLifeIds.push(slowest.playerId);
        lossReasons[slowest.playerId] = 'slowest';
      }
    }

    // Apply life deductions
    for (const id of lostLifeIds) {
      const p = this.players.get(id);
      if (!p || p.eliminated) continue;
      p.lives = Math.max(0, p.lives - 1);
      p.streak = 0;
      if (p.lives <= 0) {
        p.eliminated = true;
      }
    }

    // Update chain word from word rounds
    let nextChainWord: string | null = null;
    if (this.prompt.kind !== 'math' && this.currentSubmissions.length > 0) {
      // Prefer fastest word that doesn't end in Q or X so the next round stays fun
      const preferred =
        this.currentSubmissions.find((s) => {
          const last = s.answer[s.answer.length - 1];
          return last !== 'Q' && last !== 'X';
        }) ?? this.currentSubmissions[0];

      nextChainWord = preferred.answer;
      this.currentWord = nextChainWord;
      this.chainHistory.push({
        roundNumber: this.roundNumber,
        word: nextChainWord,
        playerName: preferred.playerName,
        kind: this.prompt.kind,
      });
      if (this.chainHistory.length > 14) {
        this.chainHistory = this.chainHistory.slice(-14);
      }
    }

    const remainingAlive = this.getAlivePlayers();
    const suddenEnd = !this.soloMode && alive.length >= 2 && remainingAlive.length === 0;

    this.lastRoundSummary = {
      roundNumber: this.roundNumber,
      prompt: this.prompt,
      mathAnswer: this.currentMathAnswer ?? undefined,
      submissions: this.currentSubmissions.map(({ normalized: _n, ...pub }) => pub),
      lostLifeIds,
      lossReasons,
      fastestPlayerId: this.currentSubmissions[0]?.playerId ?? null,
      nextChainWord,
      suddenEnd,
    };

    const shouldEnd =
      remainingAlive.length === 0 || (!this.soloMode && remainingAlive.length <= 1);

    const t = this.now();
    this.phase = 'round_result';
    this.phaseStartedAt = t;
    this.phaseDurationMs = this.resultMs;
    this.phaseEndsAt = t + this.resultMs;

    this.scheduleNext(this.resultMs, () => {
      if (shouldEnd) {
        this.enterGameOver();
      } else {
        this.startNextRound();
      }
    });
    this.onStateChange?.();
  }

  private enterGameOver(): void {
    this.clearTimer();
    const alive = this.getAlivePlayers();
    const all = Array.from(this.players.values());

    if (alive.length > 0) {
      this.winnerIds = alive.map((p) => p.playerId);
    } else if (all.length > 0) {
      // Everyone eliminated on the same round — award win to top scorer(s)
      const bestScore = Math.max(...all.map((p) => p.score));
      this.winnerIds = all
        .filter((p) => p.score === bestScore)
        .map((p) => p.playerId);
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

  getState(): WordChainState {
    const orderedPlayers = Array.from(this.players.values()).sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (b.lives !== a.lives) return b.lives - a.lives;
      return b.score - a.score;
    });

    return {
      phase: this.phase,
      roundNumber: this.roundNumber,
      currentWord: this.currentWord,
      chainHistory: [...this.chainHistory],
      prompt: this.prompt ? { ...this.prompt } : null,
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      phaseDurationMs: this.phaseDurationMs,
      serverNow: this.now(),
      players: orderedPlayers.map((p) => ({ ...p })),
      lockedInPlayerIds: this.currentSubmissions.map((s) => s.playerId),
      usedWordCount: this.usedWords.size,
      lastRoundSummary: this.lastRoundSummary
        ? {
            ...this.lastRoundSummary,
            submissions: this.lastRoundSummary.submissions.map((s) => ({ ...s })),
            lostLifeIds: [...this.lastRoundSummary.lostLifeIds],
            lossReasons: { ...this.lastRoundSummary.lossReasons },
          }
        : null,
      winnerIds: [...this.winnerIds],
      soloMode: this.soloMode,
    };
  }
}
