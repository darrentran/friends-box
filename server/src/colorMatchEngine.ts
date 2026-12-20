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

const HUE_FAMILIES: Array<{ maxHue: number; name: string }> = [
  { maxHue: 12, name: 'Crimson' },
  { maxHue: 26, name: 'Coral' },
  { maxHue: 40, name: 'Tangerine' },
  { maxHue: 55, name: 'Amber' },
  { maxHue: 70, name: 'Sunflower' },
  { maxHue: 95, name: 'Chartreuse' },
  { maxHue: 135, name: 'Emerald' },
  { maxHue: 162, name: 'Mint' },
  { maxHue: 185, name: 'Teal' },
  { maxHue: 205, name: 'Cerulean' },
  { maxHue: 228, name: 'Cobalt' },
  { maxHue: 252, name: 'Indigo' },
  { maxHue: 276, name: 'Violet' },
  { maxHue: 300, name: 'Plum' },
  { maxHue: 326, name: 'Magenta' },
  { maxHue: 348, name: 'Raspberry' },
  { maxHue: 361, name: 'Ruby' },
];

function hslToRgb(h: number, s: number, l: number): RgbColor {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

function generateProceduralSwatches(
  count: number,
  rng: () => number
): Array<{ name: string; rgb: RgbColor }> {
  const out: Array<{ name: string; rgb: RgbColor }> = [];
  // Divide the 360° wheel into well-separated hue buckets so every round in a match feels visually distinct!
  const baseHue = rng() * 360;
  const step = 360 / Math.max(1, count);
  for (let i = 0; i < count; i++) {
    const h = (baseHue + i * step + (rng() - 0.5) * (step * 0.55) + 360) % 360;
    const s = Math.round(36 + rng() * 58); // 36%..94%
    const l = Math.round(28 + rng() * 48); // 28%..76%
    const rgb = hslToRgb(h, s, l);

    const family = HUE_FAMILIES.find((f) => h < f.maxHue)?.name ?? 'Ruby';
    const prefix =
      l >= 66
        ? s >= 68
          ? 'Pastel'
          : 'Misty'
        : l <= 38
          ? s >= 65
            ? 'Deep'
            : 'Velvet'
          : s >= 78
            ? 'Electric'
            : s <= 50
              ? 'Dusty'
              : 'Vibrant';
    out.push({ name: `${prefix} ${family}`, rgb });
  }
  return out;
}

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
  private readonly timerMultiplier: number;
  private readonly players = new Map<string, ColorMatchPlayerState>();
  private readonly swatches: Array<{ name: string; rgb: RgbColor }>;

  private phase: ColorMatchState['phase'] = 'countdown';
  private roundIndex = 0;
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
        score: 0,
        lockedInCurrentRound: false,
        lastGuess: null,
        lastMatchPct: null,
        lastPoints: 0,
      });
    }

    this.swatches = generateProceduralSwatches(TOTAL_ROUNDS, this.rng);

    this.phase = 'countdown';
    this.schedule(2400, () => this.startRound(0));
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
    const next = this.pendingNext;
    this.clearTimer();
    next?.();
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
    // Show target swatch for 4.5s, then hide it and open 60s mixing (scaled by timer speed)!
    this.schedule(4500, () => {
      this.phase = 'mixing';
      this.schedule(Math.round(60_000 * this.timerMultiplier), () => this.finishRound());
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
    const swatch = this.swatches[this.roundIndex] ?? {
      name: 'Electric Coral',
      rgb: { r: 255, g: 92, b: 108 },
    };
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
