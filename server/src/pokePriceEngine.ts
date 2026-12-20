import type {
  Player,
  PokePriceClueDir,
  PokePriceClueTemp,
  PokePriceGuessAck,
  PokePriceGuessClue,
  PokePricePhase,
  PokePricePlayerState,
  PokePricePublicItem,
  PokePriceRoundReveal,
  PokePriceState,
} from '@friends-box/shared';
import type { PokePriceCatalogItem } from './tcgcsvService.js';

export interface PokePriceConfig {
  totalRounds?: number;
  maxGuesses?: number;
  winTolerance?: number;
  closeTolerance?: number;
  currency?: 'CAD' | 'USD';
  fxRate?: number;
  countdownMs?: number;
  roundMs?: number;
  revealMs?: number;
  now?: () => number;
  onStateChange?: () => void;
}

const DEFAULT_TOTAL_ROUNDS = 5;
const DEFAULT_MAX_GUESSES = 6;
const DEFAULT_WIN_TOLERANCE = 0.05; // Within 5% (classic Costcodle!)
const DEFAULT_CLOSE_TOLERANCE = 0.25; // Within 25% = warm/yellow
const DEFAULT_COUNTDOWN_MS = 3000;
const DEFAULT_ROUND_MS = 40_000;
const DEFAULT_REVEAL_MS = 5200;

interface InternalPlayer extends PokePricePlayerState {
  roundBestPctDiff: number | null;
}

export class PokePriceGame {
  private readonly items: PokePriceCatalogItem[];
  private readonly dataSource: 'tcgcsv' | 'fallback';
  private readonly totalRounds: number;
  private readonly maxGuesses: number;
  private readonly winTolerance: number;
  private readonly closeTolerance: number;
  private readonly currency: 'CAD' | 'USD';
  private readonly fxRate: number;
  private readonly countdownMs: number;
  private readonly roundMs: number;
  private readonly revealMs: number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;

  private phase: PokePricePhase = 'countdown';
  private roundNumber = 0;
  private currentItem: PokePriceCatalogItem | null = null;
  private lastReveal: PokePriceRoundReveal | null = null;

  private phaseStartedAt: number;
  private phaseEndsAt: number;
  private phaseDurationMs: number;

  private readonly players = new Map<string, InternalPlayer>();
  private winnerIds: string[] = [];

  private timer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(
    initialPlayers: Player[],
    items: PokePriceCatalogItem[],
    dataSource: 'tcgcsv' | 'fallback',
    config: PokePriceConfig = {}
  ) {
    this.items = [...items];
    this.dataSource = dataSource;
    this.totalRounds = Math.min(
      config.totalRounds ?? DEFAULT_TOTAL_ROUNDS,
      Math.max(1, items.length)
    );
    this.maxGuesses = config.maxGuesses ?? DEFAULT_MAX_GUESSES;
    this.winTolerance = config.winTolerance ?? DEFAULT_WIN_TOLERANCE;
    this.closeTolerance = config.closeTolerance ?? DEFAULT_CLOSE_TOLERANCE;
    this.currency = config.currency ?? 'CAD';
    this.fxRate = config.fxRate ?? 1.44;
    this.countdownMs = config.countdownMs ?? DEFAULT_COUNTDOWN_MS;
    this.roundMs = config.roundMs ?? DEFAULT_ROUND_MS;
    this.revealMs = config.revealMs ?? DEFAULT_REVEAL_MS;
    this.now = config.now ?? (() => Date.now());
    this.onStateChange = config.onStateChange;

    for (const p of initialPlayers) {
      this.players.set(p.id, this.createPlayerState(p));
    }

    const t = this.now();
    this.phase = 'countdown';
    this.phaseStartedAt = t;
    this.phaseDurationMs = this.countdownMs;
    this.phaseEndsAt = t + this.countdownMs;

    this.scheduleNext(this.countdownMs, () => this.startNextRound());
  }

  private createPlayerState(p: Player): InternalPlayer {
    return {
      playerId: p.id,
      name: p.name,
      avatarId: p.avatarId,
      connected: p.connected,
      score: 0,
      itemsSolved: 0,
      currentGuesses: [],
      solvedCurrentRound: false,
      finishedCurrentRound: false,
      lastRoundPoints: 0,
      lastRoundClosestGuess: null,
      roundBestPctDiff: null,
    };
  }

  private toPublicItem(item: PokePriceCatalogItem): PokePricePublicItem {
    const sym = this.currency === 'CAD' ? 'CA$' : '$';
    const p = item.marketPrice;
    const priceBracketHint =
      p < 35
        ? `Under ${sym}35`
        : p < 100
          ? `${sym}35 – ${sym}100`
          : p < 275
            ? `${sym}100 – ${sym}275`
            : p < 700
              ? `${sym}275 – ${sym}700`
              : `Over ${sym}700`;
    return {
      productId: item.productId,
      name: item.name,
      setName: item.setName,
      era: item.era,
      kind: item.kind,
      imageUrl: item.imageUrl,
      subtitle: item.subtitle,
      priceBracketHint,
      source: item.source,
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

    for (const [id, state] of this.players.entries()) {
      const live = byId.get(id);
      if (live) {
        state.name = live.name;
        state.avatarId = live.avatarId;
        state.connected = live.connected;
      } else {
        state.connected = false;
        state.finishedCurrentRound = true;
      }
    }

    if (this.phase === 'countdown') {
      for (const live of roomPlayers) {
        if (!this.players.has(live.id)) {
          this.players.set(live.id, this.createPlayerState(live));
        }
      }
    }

    if (this.phase === 'guessing') {
      const connected = this.getActiveConnectedPlayers();
      if (
        connected.length > 0 &&
        connected.every((p) => p.finishedCurrentRound)
      ) {
        this.finishRound();
      }
    }
  }

  private getActiveConnectedPlayers(): InternalPlayer[] {
    return Array.from(this.players.values()).filter((p) => p.connected);
  }

  /** Exposed for deterministic tests and timer callbacks. */
  startNextRound(): void {
    if (this.disposed) return;

    if (this.players.size === 0 || this.roundNumber >= this.totalRounds) {
      this.enterGameOver();
      return;
    }

    const nextItem = this.items[this.roundNumber];
    if (!nextItem) {
      this.enterGameOver();
      return;
    }

    this.roundNumber += 1;
    this.currentItem = nextItem;

    for (const p of this.players.values()) {
      p.currentGuesses = [];
      p.solvedCurrentRound = false;
      p.finishedCurrentRound = false;
      p.lastRoundPoints = 0;
      p.lastRoundClosestGuess = null;
      p.roundBestPctDiff = null;
    }

    const t = this.now();
    this.phase = 'guessing';
    this.phaseStartedAt = t;
    this.phaseDurationMs = this.roundMs;
    this.phaseEndsAt = t + this.roundMs;

    this.scheduleNext(this.roundMs, () => this.finishRound());
    this.onStateChange?.();
  }

  submitGuess(
    playerId: string,
    rawAmount: number
  ): { ok: true; data: PokePriceGuessAck } | { ok: false; error: string } {
    if (this.phase !== 'guessing' || !this.currentItem) {
      return { ok: false, error: 'Wait for the next item to appear!' };
    }

    const player = this.players.get(playerId);
    if (!player) {
      return { ok: false, error: 'You are spectating this match.' };
    }
    if (player.finishedCurrentRound) {
      return { ok: false, error: 'You already finished this round!' };
    }

    if (typeof rawAmount !== 'number' || !Number.isFinite(rawAmount) || rawAmount <= 0) {
      return { ok: false, error: 'Enter a valid dollar price greater than $0.' };
    }
    if (rawAmount > 100_000) {
      return { ok: false, error: 'Enter a price under $100,000.' };
    }

    const amount = Math.round(rawAmount * 100) / 100;
    const actual = this.currentItem.marketPrice;
    const absDiff = Math.abs(amount - actual);
    const pctDiff = absDiff / Math.max(0.01, actual);

    // Classic Costcodle win rule: within 5% of market price (or within $0.50 for cheap packs)
    const solved = pctDiff <= this.winTolerance || absDiff <= 0.5;

    let temp: PokePriceClueTemp;
    let dir: PokePriceClueDir;

    if (solved) {
      temp = 'hit';
      dir = 'exact';
    } else {
      temp = pctDiff <= this.closeTolerance ? 'close' : 'far';
      dir = amount < actual ? 'higher' : 'lower';
    }

    const guessNumber = player.currentGuesses.length + 1;
    const clue: PokePriceGuessClue = {
      guessNumber,
      amount,
      temp,
      dir,
      pctDiff: Math.round(pctDiff * 1000) / 1000,
    };

    player.currentGuesses.push(clue);
    if (player.roundBestPctDiff === null || pctDiff < player.roundBestPctDiff) {
      player.roundBestPctDiff = pctDiff;
      player.lastRoundClosestGuess = amount;
    }

    let pointsAwarded = 0;
    if (solved) {
      const basePoints = Math.max(450, 1000 - (guessNumber - 1) * 110);
      const precisionBonus = Math.round(
        Math.max(0, 1 - pctDiff / Math.max(0.001, this.winTolerance)) * 100
      );
      pointsAwarded = basePoints + precisionBonus;

      player.solvedCurrentRound = true;
      player.finishedCurrentRound = true;
      player.itemsSolved += 1;
      player.lastRoundPoints = pointsAwarded;
      player.score += pointsAwarded;
    } else if (guessNumber >= this.maxGuesses) {
      player.finishedCurrentRound = true;
    }

    const connected = this.getActiveConnectedPlayers();
    const targets = connected.length > 0 ? connected : Array.from(this.players.values());
    if (targets.every((p) => p.finishedCurrentRound)) {
      this.finishRound();
    } else {
      this.onStateChange?.();
    }

    return {
      ok: true,
      data: {
        clue,
        solved,
        guessesRemaining: Math.max(0, this.maxGuesses - guessNumber),
        pointsAwarded,
      },
    };
  }

  /** Exposed for deterministic tests and timer callbacks. */
  finishRound(): void {
    if (this.disposed || this.phase !== 'guessing' || !this.currentItem) return;
    this.clearTimer();

    // Award partial accuracy points to players who made at least 1 guess without hitting within 5%
    for (const p of this.players.values()) {
      p.finishedCurrentRound = true;
      if (!p.solvedCurrentRound && p.roundBestPctDiff !== null) {
        const partial = Math.round(Math.max(0, 1 - p.roundBestPctDiff) * 380);
        p.lastRoundPoints = partial;
        p.score += partial;
      }
    }

    // Determine round winners (top round points > 0)
    const allPlayers = Array.from(this.players.values());
    const topRoundPoints = allPlayers.reduce(
      (max, p) => Math.max(max, p.lastRoundPoints),
      0
    );
    const roundWinners =
      topRoundPoints > 0
        ? allPlayers
            .filter((p) => p.lastRoundPoints === topRoundPoints)
            .map((p) => p.playerId)
        : [];

    this.lastReveal = {
      roundNumber: this.roundNumber,
      item: this.toPublicItem(this.currentItem),
      marketPrice: this.currentItem.marketPrice,
      lowPrice: this.currentItem.lowPrice,
      highPrice: this.currentItem.highPrice,
      productUrl: this.currentItem.productUrl,
      winnerPlayerIds: roundWinners,
    };

    const isLastRound = this.roundNumber >= this.totalRounds;
    const t = this.now();
    this.phase = 'round_result';
    this.phaseStartedAt = t;
    this.phaseDurationMs = this.revealMs;
    this.phaseEndsAt = t + this.revealMs;

    this.scheduleNext(this.revealMs, () => {
      if (isLastRound) {
        this.enterGameOver();
      } else {
        this.startNextRound();
      }
    });
    this.onStateChange?.();
  }

  /** Exposed for deterministic tests and timer callbacks. */
  enterGameOver(): void {
    if (this.disposed) return;
    this.clearTimer();

    const ordered = Array.from(this.players.values()).sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.itemsSolved - a.itemsSolved;
    });

    if (ordered.length > 0) {
      const top = ordered[0];
      this.winnerIds = ordered
        .filter((p) => p.score === top.score && p.itemsSolved === top.itemsSolved)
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

  getState(): PokePriceState {
    const maskAmounts = this.phase === 'guessing';
    const orderedPlayers: PokePricePlayerState[] = Array.from(this.players.values())
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return b.itemsSolved - a.itemsSolved;
      })
      .map(({ roundBestPctDiff: _ignored, currentGuesses, ...pub }) => ({
        ...pub,
        lastRoundClosestGuess: maskAmounts ? null : pub.lastRoundClosestGuess,
        currentGuesses: currentGuesses.map((g) => ({
          ...g,
          amount: maskAmounts ? 0 : g.amount,
          pctDiff: maskAmounts ? 0 : g.pctDiff,
        })),
      }));

    return {
      phase: this.phase,
      roundNumber: this.roundNumber,
      totalRounds: this.totalRounds,
      maxGuesses: this.maxGuesses,
      winTolerance: this.winTolerance,
      currency: this.currency,
      fxRate: this.fxRate,
      currentItem: this.currentItem ? this.toPublicItem(this.currentItem) : null,
      lastReveal: this.lastReveal
        ? {
            ...this.lastReveal,
            item: { ...this.lastReveal.item },
            winnerPlayerIds: [...this.lastReveal.winnerPlayerIds],
          }
        : null,
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      phaseDurationMs: this.phaseDurationMs,
      serverNow: this.now(),
      players: orderedPlayers,
      winnerIds: [...this.winnerIds],
      dataSource: this.dataSource,
    };
  }
}
