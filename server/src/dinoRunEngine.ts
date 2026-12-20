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
  private disposed = false;

  constructor(players: Player[], options: EngineCallbacks = {}) {
    this.rng = options.rng ?? Math.random;
    this.now = options.now ?? Date.now;
    this.onStateChange = options.onStateChange;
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
    this.schedule(3000, () => this.startRun());
    this.emit();
  }

  private startRun(): void {
    this.phase = 'running';
    this.runStartedAt = this.now();
    // 2.5 minute hard safety cap so a lobby never hangs forever
    this.schedule(150_000, () => this.finishGame());
    this.emit();
  }

  private getSortedPlayers(): DinoPlayerState[] {
    return Array.from(this.players.values())
      .map((p) => ({ ...p }))
      .sort((a, b) => {
        if (a.alive !== b.alive) return a.alive ? -1 : 1;
        if (b.distance !== a.distance) return b.distance - a.distance;
        return b.survivalMs - a.survivalMs;
      });
  }

  private finishGame(): void {
    this.clearTimer();
    this.phase = 'game_over';
    const sorted = this.getSortedPlayers();
    if (sorted.length > 0) {
      const top = sorted[0];
      this.winnerIds = sorted
        .filter((p) => p.alive === top.alive && p.distance === top.distance)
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

    const dist = Math.max(0, Math.min(999_999, Math.round(Number(data?.distance ?? player.distance))));
    const elapsed = Math.max(0, this.now() - this.runStartedAt);

    if (action === 'progress') {
      if (dist > player.distance) {
        player.distance = dist;
        player.survivalMs = elapsed;
        this.emit();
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

      const aliveConnected = Array.from(this.players.values()).filter(
        (p) => p.alive && p.connected
      );
      if (aliveConnected.length === 0) {
        this.finishGame();
      } else {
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
    this.emit();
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
