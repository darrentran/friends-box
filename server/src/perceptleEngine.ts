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
  // Sub-unit (< 1 bar length)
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
  // Extended (> 1 bar length, up to 2x!)
  { label: '5/4', num: 5, den: 4 },
  { label: '4/3', num: 4, den: 3 },
  { label: '7/5', num: 7, den: 5 },
  { label: '3/2', num: 3, den: 2 },
  { label: '8/5', num: 8, den: 5 },
  { label: '5/3', num: 5, den: 3 },
  { label: '7/4', num: 7, den: 4 },
  { label: '11/6', num: 11, den: 6 },
];

function scoreCurve(
  err: number,
  deadzone: number,
  zeroAt: number,
  power = 1.4
): number {
  if (!Number.isFinite(err) || err < 0) return 0;
  if (err <= deadzone) return 100;
  if (err >= zeroAt) return 0;
  const norm = (err - deadzone) / (zeroAt - deadzone);
  return Math.max(0, Math.min(100, Math.round(100 * Math.pow(1 - norm, power))));
}

export function computePerceptleGrade(totalScore: number): PerceptlePlayerState['grade'] {
  const avg = totalScore / 5;
  if (avg >= 90) return 'S';
  if (avg >= 80) return 'A';
  if (avg >= 68) return 'B';
  if (avg >= 52) return 'C';
  if (avg >= 35) return 'D';
  return 'F';
}

export class PerceptleGame implements ManagedMinigameEngine {
  readonly kind = 'perceptle' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly timerMultiplier: number;
  private readonly rounds: PerceptleRoundConfig[];
  private readonly players = new Map<string, InternalPlayer>();

  private phase: PerceptleState['phase'] = 'countdown';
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

    // Event 3: Angle — mix of <360° (25°..345°) AND >360° multi-rotations (378°..702°)!
    const overFullTurn = this.rng() >= 0.45;
    const targetAngleDeg = overFullTurn
      ? 378 + Math.floor(this.rng() * 325)
      : 25 + Math.floor(this.rng() * 320);
    const angleDistractorSeed = Math.floor(this.rng() * 10000);

    // Event 4: Tempo (4 on-beat reference taps, then 8 silent beats)
    const bpm = 78 + Math.floor(this.rng() * 48); // 78..125 BPM
    const targetIntervalMs = Math.round(60000 / bpm);

    // Event 5: Split — can be <1 or >1 bar length, going from left->right OR right->left!
    const frac = FRACTION_PRESETS[Math.floor(this.rng() * FRACTION_PRESETS.length)];
    const targetFraction = frac.num / frac.den;
    const targetSplitDirection: 'left' | 'right' = this.rng() < 0.5 ? 'left' : 'right';
    // When >1 bar length, use 2.4x total rail width so the far edge does not give away 2.0!
    const splitMaxScale = targetFraction > 1 ? 2.4 : 1;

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
        instruction:
          targetFraction > 1
            ? `Extend ${frac.label} bar lengths from the ${targetSplitDirection} end (past 1×!). Releasing locks it in.`
            : `Mark the exact point ${frac.label} of the way from the ${targetSplitDirection} end. Releasing locks it in.`,
        targetFraction,
        targetFractionLabel: frac.label,
        targetFractionNum: frac.num,
        targetFractionDen: frac.den,
        targetSplitDirection,
        splitMaxScale,
      },
    ];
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
    const baseDurationMs = round.kind === 'tempo' ? 34_000 : 26_000;
    const durationMs = Math.round(baseDurationMs * this.timerMultiplier);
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
      score = scoreCurve(pctErr, 0.02, 0.75, 1.15);
      errorText = diff === 0 ? 'exact count!' : `off by ${diff} ${diff === 1 ? 'dot' : 'dots'}`;
    } else if (round.kind === 'track') {
      const target = round.trackTargetX ?? 70;
      const diff = Math.abs(guess - target);
      score = scoreCurve(diff, 1.8, 40, 1.15);
      const pxApprox = Math.round(diff * 5.6);
      errorText = pxApprox <= 10 ? 'dead center!' : `${pxApprox} px from landing spot`;
    } else if (round.kind === 'angle') {
      // Exact unwrapped degree comparison (checks full >360° rotations — no modulo wrapping!)
      const target = round.targetAngleDeg ?? 450;
      const diff = Math.abs(guess - target);
      score = scoreCurve(diff, 1.5, 65, 1.4);
      const rounded = Math.round(diff * 10) / 10;
      errorText = rounded < 0.8 ? 'exact angle!' : `${rounded}° off target`;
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
      const relErr = (absDrift + jitterMs * 0.5) / Math.max(150, target);
      score = scoreCurve(relErr, 0.012, 0.28, 1.35);
      if (absDrift < 6 && jitterMs < 15) {
        errorText = 'locked on beat!';
      } else {
        const dir = driftMs < 0 ? 'rushed' : 'dragged';
        errorText = `${dir} ${Math.round(absDrift)} ms/beat${jitterMs > 0 ? ` · ±${Math.round(jitterMs)} ms` : ''}`;
      }
    } else {
      // Split (supports both <=1 and >1 extended lengths, normalized per bar scale)
      const target = round.targetFraction ?? 0.5;
      const scale = round.splitMaxScale ?? (target > 1 ? 2 : 1);
      const diff = Math.abs(guess - target);
      const normDiff = diff / scale;
      score = scoreCurve(normDiff, 0.008, 0.24, 1.3);
      const pct = Math.round(diff * 1000) / 10;
      errorText = pct < 0.8 ? 'exact split!' : `${pct}% of bar length off`;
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
