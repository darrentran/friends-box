import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  MinigamePrivateState,
  ServerToClientEvents,
  AvatarId,
} from '@friends-box/shared';

export type FriendsSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socketInstance: FriendsSocket | null = null;
let latestPrivateState: MinigamePrivateState | null = null;
const privateListeners = new Set<(state: MinigamePrivateState | null) => void>();

export function getSocket(): FriendsSocket {
  if (!socketInstance) {
    socketInstance = io({
      path: '/socket.io',
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 3000,
    });
    socketInstance.on('minigame:private', (payload) => {
      latestPrivateState = payload;
      for (const listener of privateListeners) {
        listener(payload);
      }
    });
  }
  return socketInstance;
}

export function getLatestPrivateMinigameState(): MinigamePrivateState | null {
  return latestPrivateState;
}

export function subscribePrivateMinigameState(
  cb: (state: MinigamePrivateState | null) => void
): () => void {
  getSocket();
  privateListeners.add(cb);
  return () => {
    privateListeners.delete(cb);
  };
}

const HOST_SESSION_KEY = 'friends_box_host_session';
const PLAYER_SESSION_KEY = 'friends_box_player_session';

export interface StoredHostSession {
  code: string;
  hostToken: string;
}

export interface StoredPlayerSession {
  code: string;
  playerId: string;
  name: string;
  avatarId: AvatarId;
}

export function saveHostSession(session: StoredHostSession): void {
  try {
    sessionStorage.setItem(HOST_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore private browsing storage restrictions
  }
}

export function loadHostSession(): StoredHostSession | null {
  try {
    const raw = sessionStorage.getItem(HOST_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredHostSession;
  } catch {
    return null;
  }
}

export function clearHostSession(): void {
  try {
    sessionStorage.removeItem(HOST_SESSION_KEY);
  } catch {
    // ignore
  }
}

export function savePlayerSession(session: StoredPlayerSession): void {
  try {
    sessionStorage.setItem(PLAYER_SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

export function loadPlayerSession(): StoredPlayerSession | null {
  try {
    const raw = sessionStorage.getItem(PLAYER_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredPlayerSession;
  } catch {
    return null;
  }
}

export function clearPlayerSession(): void {
  try {
    sessionStorage.removeItem(PLAYER_SESSION_KEY);
  } catch {
    // ignore
  }
}
