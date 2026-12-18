import type { AvatarId } from './avatars.js';
import type { MinigameId } from './minigames.js';

export const MAX_PLAYERS = 16;
export const ROOM_CODE_LENGTH = 4;

export type LobbyPhase = 'lobby' | 'voting' | 'in_game';

export interface Player {
  id: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  isVip: boolean;
  joinedAt: number;
}

export interface MinigamePing {
  id: string;
  playerId: string;
  playerName: string;
  avatarId: AvatarId;
  timestamp: number;
}

export interface VoteOutcome {
  winnerId: MinigameId;
  wasTie: boolean;
  tiedIds: MinigameId[];
}

export interface RoomState {
  code: string;
  phase: LobbyPhase;
  maxPlayers: number;
  players: Player[];
  /** playerId -> minigameId */
  votes: Record<string, MinigameId>;
  activeMinigameId: MinigameId | null;
  lastVoteOutcome: VoteOutcome | null;
  shellPings: MinigamePing[];
  createdAt: number;
}

export interface AckSuccess<T = Record<string, never>> {
  ok: true;
  data: T;
}

export interface AckError {
  ok: false;
  error: string;
}

export type AckResponse<T = Record<string, never>> = AckSuccess<T> | AckError;

export interface HostCreateAck {
  room: RoomState;
  hostToken: string;
}

export interface PlayerJoinAck {
  room: RoomState;
  player: Player;
}

export interface ClientToServerEvents {
  'host:create_room': (ack: (res: AckResponse<HostCreateAck>) => void) => void;
  'host:resume_room': (
    payload: { code: string; hostToken: string },
    ack: (res: AckResponse<{ room: RoomState }>) => void
  ) => void;
  'host:open_voting': (ack?: (res: AckResponse) => void) => void;
  'host:launch_game': (
    payload: { minigameId?: MinigameId },
    ack?: (res: AckResponse<{ outcome: VoteOutcome }>) => void
  ) => void;
  'host:return_to_lobby': (
    payload?: { toVoting?: boolean },
    ack?: (res: AckResponse) => void
  ) => void;
  'host:reset_votes': (ack?: (res: AckResponse) => void) => void;
  'host:kick_player': (
    payload: { playerId: string },
    ack?: (res: AckResponse) => void
  ) => void;

  'player:join_room': (
    payload: {
      code: string;
      name: string;
      avatarId: AvatarId;
      playerId?: string;
    },
    ack: (res: AckResponse<PlayerJoinAck>) => void
  ) => void;
  'player:cast_vote': (
    payload: { minigameId: MinigameId },
    ack?: (res: AckResponse) => void
  ) => void;
  'player:vip_open_voting': (ack?: (res: AckResponse) => void) => void;
  'player:vip_launch_game': (
    payload?: { minigameId?: MinigameId },
    ack?: (res: AckResponse<{ outcome: VoteOutcome }>) => void
  ) => void;
  'player:vip_return_to_lobby': (
    payload?: { toVoting?: boolean },
    ack?: (res: AckResponse) => void
  ) => void;
  'player:shell_ping': (ack?: (res: AckResponse) => void) => void;
  'player:leave_room': (ack?: (res: AckResponse) => void) => void;
}

export interface ServerToClientEvents {
  'room:state': (state: RoomState) => void;
  'room:closed': (payload: { reason: string }) => void;
  'player:kicked': (payload: { reason: string }) => void;
}
