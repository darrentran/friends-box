import type {
  EdmontonLandmarkPublic,
  EdmontonTapGuessReveal,
  EdmontonTapPack,
  EdmontonTapPhase,
  EdmontonTapPlayerState,
  EdmontonTapRoundReveal,
  EdmontonTapState,
  Player,
} from '@friends-box/shared';
import {
  haversineKm,
  pickEdmontonLandmarks,
  scoreEdmontonDistance,
  type EdmontonLandmark,
} from './edmontonLandmarks.js';

export interface EdmontonMapTapConfig {
  totalRounds?: number;
  countdownMs?: number;
  pinningMs?: number;
  revealMs?: number;
  pack?: EdmontonTapPack;
  landmarks?: EdmontonLandmark[];
  rng?: () => number;
  now?: () => number;
  onStateChange?: () => void;
}

const DEFAULT_TOTAL_ROUNDS = 5;
const DEFAULT_COUNTDOWN_MS = 3000;
const DEFAULT_PINNING_MS = 40_000;
const DEFAULT_REVEAL_MS = 6000;

interface PendingGuess {
  lat: number;
  lng: number;
}

export class EdmontonMapTapGame {
  private readonly landmarks: EdmontonLandmark[];
  private readonly pack: EdmontonTapPack;
  private readonly totalRounds: number;
  private readonly countdownMs: number;
  private readonly pinningMs: number;
  private readonly revealMs: number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;

  private phase: EdmontonTapPhase = 'countdown';
  private roundNumber = 0;
  private currentLandmark: EdmontonLandmark | null = null;
  private lastReveal: EdmontonTapRoundReveal | null = null;

  private phaseStartedAt: number;
  private phaseEndsAt: number;
  private phaseDurationMs: number;

  private readonly players = new Map<string, EdmontonTapPlayerState>();
  private readonly pendingGuesses = new Map<string, PendingGuess>();
  private winnerIds: string[] = [];

  private timer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(initialPlayers: Player[], config: EdmontonMapTapConfig = {}) {
    const rng = config.rng ?? Math.random;
    const requestedRounds = config.totalRounds ?? DEFAULT_TOTAL_ROUNDS;
    this.pack = config.pack ?? 'all';
    this.landmarks = config.landmarks
      ? [...config.landmarks]
      : pickEdmontonLandmarks(requestedRounds, rng, this.pack);
    this.totalRounds = Math.min(requestedRounds, Math.max(1, this.landmarks.length));
    this.countdownMs = config.countdownMs ?? DEFAULT_COUNTDOWN_MS;
    this.pinningMs = config.pinningMs ?? DEFAULT_PINNING_MS;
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

  private createPlayerState(p: Player): EdmontonTapPlayerState {
    return {
      playerId: p.id,
      name: p.name,
      avatarId: p.avatarId,
      connected: p.connected,
      score: 0,
      lockedInCurrentRound: false,
      totalDistanceKm: 0,
      roundsGuessed: 0,
      bestDistanceKm: null,
      lastRoundDistanceKm: null,
      lastRoundPoints: 0,
    };
  }

  private toPublicLandmark(lm: EdmontonLandmark): EdmontonLandmarkPublic {
    return {
      id: lm.id,
      name: lm.name,
      category: lm.category,
      hint: lm.hint,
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
      }
    }

    if (this.phase === 'countdown') {
      for (const live of roomPlayers) {
        if (!this.players.has(live.id)) {
          this.players.set(live.id, this.createPlayerState(live));
        }
      }
    }

    if (this.phase === 'pinning') {
      const connected = Array.from(this.players.values()).filter((p) => p.connected);
      if (
        connected.length > 0 &&
        connected.every((p) => p.lockedInCurrentRound)
      ) {
        this.finishRound();
      }
    }
  }

  /** Exposed for deterministic tests and timer callbacks. */
  startNextRound(): void {
    if (this.disposed) return;

    if (this.players.size === 0 || this.roundNumber >= this.totalRounds) {
      this.enterGameOver();
      return;
    }

    const next = this.landmarks[this.roundNumber];
    if (!next) {
      this.enterGameOver();
      return;
    }

    this.roundNumber += 1;
    this.currentLandmark = next;
    this.pendingGuesses.clear();

    for (const p of this.players.values()) {
      p.lockedInCurrentRound = false;
      p.lastRoundDistanceKm = null;
      p.lastRoundPoints = 0;
    }

    const t = this.now();
    this.phase = 'pinning';
    this.phaseStartedAt = t;
    this.phaseDurationMs = this.pinningMs;
    this.phaseEndsAt = t + this.pinningMs;

    this.scheduleNext(this.pinningMs, () => this.finishRound());
    this.onStateChange?.();
  }

  submitPin(
    playerId: string,
    lat: number,
    lng: number
  ): { ok: true } | { ok: false; error: string } {
    if (this.phase !== 'pinning' || !this.currentLandmark) {
      return { ok: false, error: 'Wait for the next round to start!' };
    }
    const player = this.players.get(playerId);
    if (!player) {
      return { ok: false, error: 'You are spectating this match.' };
    }
    if (player.lockedInCurrentRound) {
      return { ok: false, error: 'Your pin is already locked in!' };
    }
    const isGlobal = this.pack === 'global';
    if (
      typeof lat !== 'number' ||
      typeof lng !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      (isGlobal
        ? lat < -85 || lat > 85 || lng < -180 || lng > 180
        : lat < 52 || lat > 55 || lng < -116 || lng > -111)
    ) {
      return {
        ok: false,
        error: isGlobal ? 'Tap anywhere on the world map!' : 'Tap inside the Edmonton map area!',
      };
    }

    this.pendingGuesses.set(playerId, { lat, lng });
    player.lockedInCurrentRound = true;

    const connected = Array.from(this.players.values()).filter((p) => p.connected);
    const targets = connected.length > 0 ? connected : Array.from(this.players.values());
    if (targets.every((p) => p.lockedInCurrentRound)) {
      this.finishRound();
    } else {
      this.onStateChange?.();
    }

    return { ok: true };
  }

  /** Exposed for deterministic tests and timer callbacks. */
  finishRound(): void {
    if (this.disposed || this.phase !== 'pinning' || !this.currentLandmark) return;
    this.clearTimer();

    const target = this.currentLandmark;
    const guesses: EdmontonTapGuessReveal[] = [];

    for (const p of this.players.values()) {
      const submitted = this.pendingGuesses.get(p.playerId);
      if (!submitted) continue;

      const distKm = haversineKm(submitted.lat, submitted.lng, target.lat, target.lng);
      const pts = scoreEdmontonDistance(distKm, this.pack === 'global');

      p.score += pts;
      p.roundsGuessed += 1;
      p.totalDistanceKm = Math.round((p.totalDistanceKm + distKm) * 1000) / 1000;
      p.lastRoundDistanceKm = distKm;
      p.lastRoundPoints = pts;
      if (p.bestDistanceKm === null || distKm < p.bestDistanceKm) {
        p.bestDistanceKm = distKm;
      }

      guesses.push({
        playerId: p.playerId,
        playerName: p.name,
        avatarId: p.avatarId,
        lat: submitted.lat,
        lng: submitted.lng,
        distanceKm: distKm,
        pointsAwarded: pts,
      });
    }

    guesses.sort((a, b) => a.distanceKm - b.distanceKm);

    this.lastReveal = {
      roundNumber: this.roundNumber,
      landmark: this.toPublicLandmark(target),
      targetLat: target.lat,
      targetLng: target.lng,
      guesses,
      closestPlayerId: guesses[0]?.playerId ?? null,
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
      return a.totalDistanceKm - b.totalDistanceKm;
    });

    if (ordered.length > 0) {
      const top = ordered[0];
      this.winnerIds = ordered
        .filter((p) => p.score === top.score)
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

  getState(): EdmontonTapState {
    const orderedPlayers = Array.from(this.players.values())
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.totalDistanceKm - b.totalDistanceKm;
      })
      .map((p) => ({ ...p }));

    return {
      phase: this.phase,
      pack: this.pack,
      roundNumber: this.roundNumber,
      totalRounds: this.totalRounds,
      currentLandmark: this.currentLandmark
        ? this.toPublicLandmark(this.currentLandmark)
        : null,
      lastReveal: this.lastReveal
        ? {
            ...this.lastReveal,
            landmark: { ...this.lastReveal.landmark },
            guesses: this.lastReveal.guesses.map((g) => ({ ...g })),
          }
        : null,
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      phaseDurationMs: this.phaseDurationMs,
      serverNow: this.now(),
      players: orderedPlayers,
      winnerIds: [...this.winnerIds],
    };
  }
}
