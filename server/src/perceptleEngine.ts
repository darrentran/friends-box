import type {
  PerceptleDot,
  PerceptlePlayerRoundResult,
  PerceptlePlayerState,
  PerceptleRoundConfig,
  PerceptleState,
  Player,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

interface InternalPlayer extends PerceptlePlayerState {
  currentGuess: number | null;
}

const FRACTION_PRESETS: Array<{ label: string; num: number; den: number }> = [
  { label: '1/6', num: 1, den: 6 },
  { label: '5/6', num: 5, den: 6 },
  { label: '1/3', num: 1, den: 3 },
  { label: '2/3', num: 2, den: 3 },
  { label: '1/4', num: 1, den: 4 },
  { label: '3/4', num: 3, den: 4 },
  { label: '3/8', num: 3, den: 8 },
  { label: '5/8', num: 5, den: 8 },
  { label: '2/5', num: 2, den: 5 },
  { label: '3/5', num: 3, den: 5 },
  { label: '2/7', num: 2, den: 7 },
  { label: '5/7', num: 5, den: 7 },
];

export function computePerceptleGrade(totalScore: number): PerceptlePlayerState['grade'] {
  const avg = totalScore / 5;
  if (avg >= 90) return 'S';
  if (avg >= 80) return 'A';
  if (avg >= 65) return 'B';
  if (avg >= 50) return 'C';
  if (avg >= 35) return 'D';
  return 'F';
}

export class PerceptleGame implements ManagedMinigameEngine {
  readonly kind = 'perceptle' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly rounds: PerceptleRoundConfig[];
  private readonly players = new Map<string, InternalPlayer>();

  private phase: PerceptleState['phase'] = 'countdown';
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
        totalScore: 0,
        grade: 'F',
        submittedCurrentRound: false,
        roundResults: [],
        currentGuess: null,
      });
    }

    this.rounds = this.buildRounds();
    this.startCountdown();
  }

  private buildRounds(): PerceptleRoundConfig[] {
    // Event 1: Count (24..76 uniform small white dots flashed for 2s)
    const targetCount = 24 + Math.floor(this.rng() * 53);
    const dots: PerceptleDot[] = [];
    for (let i = 0; i < targetCount; i++) {
      let placed = false;
      for (let attempt = 0; attempt < 50; attempt++) {
        const x = 7 + this.rng() * 86;
        const y = 10 + this.rng() * 80;
        const r = 1.45;
        const overlaps = dots.some((d) => Math.hypot(d.x - x, d.y - y) < 4.4);
        if (!overlaps) {
          dots.push({
            x: Math.round(x * 10) / 10,
            y: Math.round(y * 10) / 10,
            r,
          });
          placed = true;
          break;
        }
      }
      if (!placed) {
        dots.push({
          x: Math.round((8 + this.rng() * 84) * 10) / 10,
          y: Math.round((10 + this.rng() * 80) * 10) / 10,
          r: 1.45,
        });
      }
    }

    // Event 2: Track (ball launches once from left tick in parabolic arc, vanishes mid-flight)
    const trackStartX = 10 + Math.round(this.rng() * 6);
    const trackStartY = 78;
    const trackTargetX = 52 + Math.round(this.rng() * 36);
    const trackArcHeight = 36 + Math.round(this.rng() * 22);
    const trackVanishT = Math.round((0.39 + this.rng() * 0.1) * 100) / 100;

    // Event 3: Angle (> 360° multi-rotation counterclockwise! 378°..702°)
    const targetAngleDeg = 378 + Math.floor(this.rng() * 325);
    const angleDistractorSeed = Math.floor(this.rng() * 10000);

    // Event 4: Tempo (4 on-beat reference taps, then 8 silent beats)
    const bpm = 78 + Math.floor(this.rng() * 48); // 78..125 BPM
    const targetIntervalMs = Math.round(60000 / bpm);

    // Event 5: Split (press, slide, release to lock fraction from left end)
    const frac = FRACTION_PRESETS[Math.floor(this.rng() * FRACTION_PRESETS.length)];

    return [
      {
        roundNumber: 1,
        kind: 'count',
        title: 'Count',
        instruction: 'Dots will flash for two seconds. How many were there?',
        dots,
        targetCount,
      },
      {
        roundNumber: 2,
        kind: 'track',
        title: 'Track',
        instruction: 'Watch the ball. When it disappears, tap where it will land.',
        trackStartX,
        trackStartY,
        trackTargetX,
        trackArcHeight,
        trackVanishT,
      },
      {
        roundNumber: 3,
        kind: 'angle',
        title: 'Angle',
        instruction: `Drag the handle to swing the line to exactly ${targetAngleDeg}° counterclockwise from the dashed horizontal. Releasing locks it in.`,
        targetAngleDeg,
        angleDistractorSeed,
      },
      {
        roundNumber: 4,
        kind: 'tempo',
        title: 'Tempo',
        instruction: 'Tap along with the beat. After 4 on-beat taps it stops. Keep tapping, 8 more beats.',
        targetIntervalMs,
        referenceBeats: 4,
        silentBeats: 8,
      },
      {
        roundNumber: 5,
        kind: 'split',
        title: 'Split',
        instruction: `Mark the exact point ${frac.label} of the way from the left end. Releasing locks it in.`,
        targetFraction: frac.num / frac.den,
        targetFractionLabel: frac.label,
        targetFractionNum: frac.num,
        targetFractionDen: frac.den,
      },
    ];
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

  private startCountdown(): void {
    this.phase = 'countdown';
    this.schedule(2600, () => this.startRound(0));
    this.emit();
  }

  private startRound(index: number): void {
    this.roundIndex = index;
    this.phase = 'playing';
    for (const p of this.players.values()) {
      p.submittedCurrentRound = false;
      p.currentGuess = null;
    }
    const round = this.rounds[index];
    const durationMs = round.kind === 'tempo' ? 34_000 : 26_000;
    this.schedule(durationMs, () => this.finishRound());
    this.emit();
  }

  private scoreGuess(
    round: PerceptleRoundConfig,
    guess: number,
    extra?: Record<string, unknown>
  ): PerceptlePlayerRoundResult {
    let score = 0;
    let errorText = '';
    let tempoOffsetsMs: number[] | undefined;

    if (round.kind === 'count') {
      const target = round.targetCount ?? 40;
      const diff = Math.abs(Math.round(guess) - target);
      const pctErr = diff / Math.max(1, target);
      score = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-pctErr * 2.8))));
      errorText = diff === 0 ? 'exact count!' : `off by ${diff} ${diff === 1 ? 'dot' : 'dots'}`;
    } else if (round.kind === 'track') {
      const target = round.trackTargetX ?? 70;
      const diff = Math.abs(guess - target);
      score = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-diff / 9.5))));
      const pxApprox = Math.round(diff * 5.6);
      errorText = pxApprox <= 3 ? 'dead center!' : `${pxApprox} px from landing spot`;
    } else if (round.kind === 'angle') {
      // Exact unwrapped degree comparison (checks full >360° rotations — no modulo wrapping!)
      const target = round.targetAngleDeg ?? 450;
      const diff = Math.abs(guess - target);
      score = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-diff / 22))));
      const rounded = Math.round(diff * 10) / 10;
      errorText = rounded < 0.5 ? 'exact angle!' : `${rounded}° off target`;
    } else if (round.kind === 'tempo') {
      const target = round.targetIntervalMs ?? 550;
      const rawOffsets = Array.isArray(extra?.offsetsMs)
        ? extra.offsetsMs
            .map((v) => Math.round(Number(v)))
            .filter((v) => Number.isFinite(v))
            .slice(0, 8)
        : undefined;
      if (rawOffsets && rawOffsets.length > 0) {
        tempoOffsetsMs = rawOffsets;
      }

      const driftMs = guess - target; // negative = rushed, positive = dragged
      const absDrift = Math.abs(driftMs);
      const jitterMs =
        extra?.jitterMs !== undefined && Number.isFinite(Number(extra.jitterMs))
          ? Math.abs(Number(extra.jitterMs))
          : 0;
      const combinedErr = absDrift + jitterMs * 0.55;
      score = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-combinedErr / 85))));
      if (absDrift < 6 && jitterMs < 15) {
        errorText = 'locked on beat!';
      } else {
        const dir = driftMs < 0 ? 'rushed' : 'dragged';
        errorText = `${dir} ${Math.round(absDrift)} ms/beat${jitterMs > 0 ? ` · ±${Math.round(jitterMs)} ms` : ''}`;
      }
    } else {
      // Split
      const target = round.targetFraction ?? 0.5;
      const diff = Math.abs(guess - target);
      score = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-diff * 10.5))));
      const pct = Math.round(diff * 1000) / 10;
      errorText = pct < 0.3 ? 'exact split!' : `${pct}% off the mark`;
    }

    return {
      roundNumber: round.roundNumber,
      kind: round.kind,
      guessValue: Math.round(guess * 1000) / 1000,
      score,
      errorText,
      ...(tempoOffsetsMs ? { tempoOffsetsMs } : {}),
    };
  }

  private finishRound(): void {
    this.clearTimer();
    const round = this.rounds[this.roundIndex];
    for (const p of this.players.values()) {
      if (!p.submittedCurrentRound) {
        p.roundResults.push({
          roundNumber: round.roundNumber,
          kind: round.kind,
          guessValue: 0,
          score: 0,
          errorText: 'no answer',
        });
      }
      p.totalScore = p.roundResults.reduce((sum, r) => sum + r.score, 0);
      p.grade = computePerceptleGrade(p.totalScore);
    }

    this.phase = 'round_result';
    this.schedule(4800, () => {
      if (this.roundIndex + 1 < this.rounds.length) {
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
      const top = sorted[0].totalScore;
      this.winnerIds = sorted.filter((p) => p.totalScore === top).map((p) => p.playerId);
    }
    this.phaseStartedAt = this.now();
    this.phaseDurationMs = 0;
    this.phaseEndsAt = this.phaseStartedAt;
    this.emit();
  }

  private getSortedPlayers(): PerceptlePlayerState[] {
    return Array.from(this.players.values())
      .map(({ currentGuess: _c, ...rest }) => ({
        ...rest,
        roundResults: [...rest.roundResults],
      }))
      .sort((a, b) => b.totalScore - a.totalScore || a.name.localeCompare(b.name));
  }

  handleAction(
    playerId: string | null,
    _isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string } {
    if (action !== 'submit') return { ok: false, error: 'Unknown action.' };
    if (!playerId) return { ok: false, error: 'Only players can submit.' };
    if (this.phase !== 'playing') return { ok: false, error: 'Round is not accepting answers.' };

    const player = this.players.get(playerId);
    if (!player) return { ok: false, error: 'Player not in match.' };
    if (player.submittedCurrentRound) return { ok: false, error: 'Already submitted.' };

    const value = Number(data?.value);
    if (!Number.isFinite(value)) return { ok: false, error: 'Invalid estimate value.' };

    const round = this.rounds[this.roundIndex];
    const result = this.scoreGuess(round, value, data);
    player.currentGuess = value;
    player.submittedCurrentRound = true;
    player.roundResults.push(result);
    player.totalScore = player.roundResults.reduce((s, r) => s + r.score, 0);
    player.grade = computePerceptleGrade(player.totalScore);

    const activePlayers = Array.from(this.players.values()).filter((p) => p.connected);
    const allDone =
      activePlayers.length > 0 && activePlayers.every((p) => p.submittedCurrentRound);

    if (allDone) {
      this.finishRound();
    } else {
      this.emit();
    }
    return {
      ok: true,
      data: {
        score: result.score,
        errorText: result.errorText,
        guessValue: result.guessValue,
      },
    };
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

  getState(): PerceptleState {
    const round = this.rounds[this.roundIndex] ?? null;
    return {
      phase: this.phase,
      roundNumber: this.roundIndex + 1,
      totalRounds: this.rounds.length,
      currentRound: round,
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
        score: p.totalScore,
      })),
      winningDetail: top ? `${Math.round(top.totalScore / 5)}/100 (${top.grade})` : null,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimer();
  }
}
