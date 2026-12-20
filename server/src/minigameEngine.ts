import type {
  AvatarId,
  MinigameId,
  MinigamePrivateState,
  Player,
} from '@friends-box/shared';

export interface MinigameCompletionOutcome {
  winnerIds: string[];
  orderedPlayers: Array<{
    playerId: string;
    name: string;
    avatarId: AvatarId;
    score: number;
  }>;
  winningDetail: string | null;
}

export interface ManagedMinigameEngine {
  readonly kind: MinigameId;
  dispose(): void;
  syncPlayers(players: Player[]): void;
  handleAction(
    playerId: string | null,
    isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string };
  getState(): unknown;
  getPrivateState?(playerId: string): MinigamePrivateState | null;
  getCompletionOutcome(): MinigameCompletionOutcome | null;
  /** Optional host round-skip hook to advance stalled/long rounds immediately */
  skipRound?(): void;
}

export interface EngineCallbacks {
  rng?: () => number;
  now?: () => number;
  onStateChange?: () => void;
  /** Timer multiplier from RoomSettings: chill=1.45, normal=1, turbo=0.75 */
  timerMultiplier?: number;
}
