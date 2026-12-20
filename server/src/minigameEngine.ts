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
}

export interface EngineCallbacks {
  rng?: () => number;
  now?: () => number;
  onStateChange?: () => void;
}
