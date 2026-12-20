import type {
  ColorMatchPlayerState,
  ColorMatchState,
  Player,
  RgbColor,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

const TOTAL_ROUNDS = 5;

const NAMED_SWATCHES: Array<{ name: string; rgb: RgbColor }> = [
  { name: 'Electric Coral', rgb: { r: 255, g: 92, b: 108 } },
  { name: 'Matcha Latte', rgb: { r: 126, g: 179, b: 109 } },
  { name: 'Cobalt Sky', rgb: { r: 44, g: 122, b: 229 } },
  { name: 'Sunset Amber', rgb: { r: 244, g: 158, b: 42 } },
  { name: 'Deep Plum', rgb: { r: 118, g: 49, b: 148 } },
  { name: 'Ocean Teal', rgb: { r: 24, g: 164, b: 168 } },
  { name: 'Raspberry Fizz', rgb: { r: 214, g: 45, b: 125 } },
  { name: 'Terracotta Clay', rgb: { r: 196, g: 98, b: 68 } },
  { name: 'Mint Frost', rgb: { r: 102, g: 226, b: 184 } },
  { name: 'Periwinkle Mist', rgb: { r: 125, g: 138, b: 240 } },
  { name: 'Sunflower Gold', rgb: { r: 242, g: 204, b: 46 } },
  { name: 'Forest Pine', rgb: { r: 34, g: 112, b: 74 } },
  { name: 'Peachy Keen', rgb: { r: 248, g: 169, b: 134 } },
  { name: 'Crimson Velvet', rgb: { r: 176, g: 28, b: 56 } },
  { name: 'Slate Indigo', rgb: { r: 62, g: 76, b: 138 } },
  { name: 'Chartreuse Zest', rgb: { r: 184, g: 214, b: 48 } },
];

function rgbToLab(c: RgbColor): [number, number, number] {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = lin(c.r);
  const g = lin(c.g);
  const b = lin(c.b);

  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 1.0;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** Perceptual CIELAB Delta-E match score (0..1000) & matchPct (0..100) */
export function scoreColorMatch(
  target: RgbColor,
  guess: RgbColor
): { points: number; matchPct: number } {
  const [l1, a1, b1] = rgbToLab(target);
  const [l2, a2, b2] = rgbToLab(guess);
  const deltaE = Math.hypot(l1 - l2, a1 - a2, b1 - b2);
  // Delta-E <= 2 is practically indistinguishable; ~45+ is very far
  const matchPct = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-deltaE / 36) * 10) / 10));
  const points = Math.round(matchPct * 10);
  return { points, matchPct };
}

export class ColorMatchGame implements ManagedMinigameEngine {
  readonly kind = 'color-match' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly players = new Map<string, ColorMatchPlayerState>();
  private readonly swatches: Array<{ name: string; rgb: RgbColor }>;

  private phase: ColorMatchState['phase'] = 'countdown';
  private roundIndex = 0;
  private phaseStartedAt = 0;
  private phaseEndsAt = 0;
  private phaseDurationMs = 0;
  private winnerIds: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(players: Player[], options: EngineCallbacks = {}) {
    this.rng = options.rng ?? Math.random;
    this.now = options.now ?? Date.now;
    this.onStateChange = options.onStateChange;

    for (const p of players) {
      this.players.set(p.id, {
        playerId: p.id,
        name: p.name,
        avatarId: p.avatarId,
        connected: p.connected,
        score: 0,
        lockedInCurrentRound: false,
        lastGuess: null,
        lastMatchPct: null,
        lastPoints: 0,
      });
    }

    const deck = [...NAMED_SWATCHES];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    this.swatches = deck.slice(0, TOTAL_ROUNDS);

    this.phase = 'countdown';
    this.schedule(2400, () => this.startRound(0));
    this.emit();
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private schedule(ms: number, fn: () => void): void {
    this.clearTimer();
    const now = this.now();
    this.phaseStartedAt = now;
    this.phaseDurationMs = ms;
    this.phaseEndsAt = now + ms;
    this.timer = setTimeout(() => {
      if (this.disposed) return;
      fn();
    }, ms);
  }

  private emit(): void {
    if (!this.disposed) this.onStateChange?.();
  }

  private startRound(idx: number): void {
    this.roundIndex = idx;
    this.phase = 'memorize';
    for (const p of this.players.values()) {
      p.lockedInCurrentRound = false;
      p.lastGuess = null;
      p.lastMatchPct = null;
      p.lastPoints = 0;
    }
    // Show target swatch for 4.5s, then hide it and open 28s mixing!
    this.schedule(4500, () => {
      this.phase = 'mixing';
      this.schedule(28_000, () => this.finishRound());
      this.emit();
    });
    this.emit();
  }

  private finishRound(): void {
    this.clearTimer();
    this.phase = 'round_result';
    this.schedule(4600, () => {
      if (this.roundIndex + 1 < this.swatches.length) {
        this.startRound(this.roundIndex + 1);
      } else {
        this.finishGame();
      }
    });
    this.emit();
  }

  private finishGame(): void {
    this.clearTimer();
    this.phase = 'game_over';
    const sorted = this.getSortedPlayers();
    if (sorted.length > 0) {
      const top = sorted[0].score;
      this.winnerIds = sorted.filter((p) => p.score === top).map((p) => p.playerId);
    }
    this.phaseStartedAt = this.now();
    this.phaseDurationMs = 0;
    this.phaseEndsAt = this.phaseStartedAt;
    this.emit();
  }

  private getSortedPlayers(): ColorMatchPlayerState[] {
    return Array.from(this.players.values())
      .map((p) => ({ ...p, lastGuess: p.lastGuess ? { ...p.lastGuess } : null }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }

  handleAction(
    playerId: string | null,
    _isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string } {
    if (action !== 'submit') return { ok: false, error: 'Unknown action.' };
    if (!playerId) return { ok: false, error: 'Player required.' };
    if (this.phase !== 'mixing') return { ok: false, error: 'Color mixing is locked.' };

    const player = this.players.get(playerId);
    if (!player) return { ok: false, error: 'Player not in match.' };
    if (player.lockedInCurrentRound) return { ok: false, error: 'Already submitted.' };

    const clamp = (v: unknown) => Math.max(0, Math.min(255, Math.round(Number(v))));
    const r = clamp(data?.r);
    const g = clamp(data?.g);
    const b = clamp(data?.b);
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
      return { ok: false, error: 'Invalid RGB color.' };
    }

    const target = this.swatches[this.roundIndex].rgb;
    const { points, matchPct } = scoreColorMatch(target, { r, g, b });
    player.lockedInCurrentRound = true;
    player.lastGuess = { r, g, b };
    player.lastMatchPct = matchPct;
    player.lastPoints = points;
    player.score += points;

    const active = Array.from(this.players.values()).filter((p) => p.connected);
    if (active.length > 0 && active.every((p) => p.lockedInCurrentRound)) {
      this.finishRound();
    } else {
      this.emit();
    }
    return { ok: true, data: { points, matchPct } };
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

  getState(): ColorMatchState {
    const swatch = this.swatches[this.roundIndex] ?? NAMED_SWATCHES[0];
    const showTarget =
      this.phase === 'memorize' ||
      this.phase === 'round_result' ||
      this.phase === 'game_over';
    const reveal = this.phase === 'round_result' || this.phase === 'game_over';
    return {
      phase: this.phase,
      roundNumber: this.roundIndex + 1,
      totalRounds: this.swatches.length,
      targetColor: showTarget ? { ...swatch.rgb } : null,
      targetName: reveal ? swatch.name : null,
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
        score: p.score,
      })),
      winningDetail: top ? `${top.score.toLocaleString()} pts` : null,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimer();
  }
}
