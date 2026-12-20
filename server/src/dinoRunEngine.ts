import type { DinoPlayerState, DinoRunState, Player } from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

export class DinoRunGame implements ManagedMinigameEngine {
  readonly kind = 'dino-run' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly timerMultiplier: number;
  private readonly seed: number;
  private readonly players = new Map<string, DinoPlayerState>();

  private phase: DinoRunState['phase'] = 'countdown';
  private phaseStartedAt = 0;
  private phaseEndsAt = 0;
  private phaseDurationMs = 0;
  private runStartedAt = 0;
  private eliminationCounter = 0;
  private winnerIds: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pendingNext: (() => void) | null = null;
  private disposed = false;

  constructor(players: Player[], options: EngineCallbacks = {}) {
    this.rng = options.rng ?? Math.random;
    this.now = options.now ?? Date.now;
    this.onStateChange = options.onStateChange;
    this.timerMultiplier = options.timerMultiplier ?? 1;
    this.seed = Math.floor(this.rng() * 1_000_000_000);

    for (const p of players) {
      this.players.set(p.id, {
        playerId: p.id,
        name: p.name,
        avatarId: p.avatarId,
        connected: p.connected,
        alive: true,
        distance: 0,
        survivalMs: 0,
        diedAt: null,
        eliminationOrder: null,
      });
    }

    this.startCountdown();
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
    if (next) next();
    else this.finishGame();
  }

  private emit(): void {
    if (!this.disposed) this.onStateChange?.();
  }

  private startCountdown(): void {
    this.phase = 'countdown';
    this.schedule(3000, () => this.startRun());
    this.emit();
  }

  private startRun(): void {
    this.phase = 'running';
    this.runStartedAt = this.now();
    // Hard safety cap so a lobby never hangs forever
    this.schedule(Math.round(150_000 * this.timerMultiplier), () => this.finishGame());
    this.emit();
  }

  private getSortedPlayers(): DinoPlayerState[] {
    return Array.from(this.players.values())
      .map((p) => ({ ...p }))
      .sort((a, b) => {
        // On game_over, pure distance wins (prevents tab-away 0m survivor beating 2,000m runner!)
        if (this.phase === 'game_over') {
          if (b.distance !== a.distance) return b.distance - a.distance;
          if (a.alive !== b.alive) return a.alive ? -1 : 1;
          return b.survivalMs - a.survivalMs;
        }
        if (a.alive !== b.alive) return a.alive ? -1 : 1;
        if (b.distance !== a.distance) return b.distance - a.distance;
        return b.survivalMs - a.survivalMs;
      });
  }

  private checkEarlyFinish(): boolean {
    if (this.phase !== 'running') return false;
    const all = Array.from(this.players.values());
    const aliveConnected = all.filter((p) => p.alive && p.connected);
    if (aliveConnected.length === 0) {
      this.finishGame();
      return true;
    }
    // In 2+ player rooms, if only 1 player is still alive AND they already beat every crashed player's distance, crown them!
    if (all.length >= 2 && aliveConnected.length === 1) {
      const lone = aliveConnected[0];
      const maxOtherDist = all
        .filter((p) => p.playerId !== lone.playerId)
        .reduce((m, p) => Math.max(m, p.distance), 0);
      if (lone.distance > maxOtherDist && maxOtherDist > 0) {
        this.finishGame();
        return true;
      }
    }
    return false;
  }

  private finishGame(): void {
    this.clearTimer();
    this.phase = 'game_over';
    const sorted = this.getSortedPlayers();
    if (sorted.length > 0) {
      const top = sorted[0];
      this.winnerIds = sorted
        .filter((p) => p.distance === top.distance)
        .map((p) => p.playerId);
    }
    this.phaseStartedAt = this.now();
    this.phaseDurationMs = 0;
    this.phaseEndsAt = this.phaseStartedAt;
    this.emit();
  }

  handleAction(
    playerId: string | null,
    _isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string } {
    if (!playerId) return { ok: false, error: 'Player required.' };
    if (this.phase !== 'running') return { ok: false, error: 'Run is not active.' };

    const player = this.players.get(playerId);
    if (!player) return { ok: false, error: 'Player not in match.' };
    if (!player.alive) return { ok: true };

    const rawDist = Math.max(0, Math.min(999_999, Math.round(Number(data?.distance ?? player.distance))));
    const elapsed = Math.max(0, this.now() - this.runStartedAt);
    // Max possible physics distance (speed <= 540 px/s * 0.085 ≈ 46 m/s; allow generous headroom for tests)
    const maxPlausibleDist = Math.max(2500, Math.round((elapsed / 1000) * 65 + 2500));
    const dist = Math.min(rawDist, maxPlausibleDist);

    if (action === 'progress') {
      if (dist > player.distance) {
        player.distance = dist;
        player.survivalMs = elapsed;
        if (!this.checkEarlyFinish()) {
          this.emit();
        }
      }
      return { ok: true };
    }

    if (action === 'crash') {
      player.alive = false;
      player.distance = Math.max(player.distance, dist);
      player.survivalMs = elapsed;
      player.diedAt = this.now();
      this.eliminationCounter += 1;
      player.eliminationOrder = this.eliminationCounter;

      if (!this.checkEarlyFinish()) {
        this.emit();
      }
      return { ok: true };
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
    if (!this.checkEarlyFinish()) {
      this.emit();
    }
  }

  getState(): DinoRunState {
    return {
      phase: this.phase,
      seed: this.seed,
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
        score: p.distance,
      })),
      winningDetail: top ? `${top.distance.toLocaleString()}m` : null,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimer();
  }
}
