import crypto from 'node:crypto';
import {
  AVATARS,
  MAX_PLAYERS,
  MINIGAMES,
  ROOM_CODE_LENGTH,
  isBenchmarkMinigame,
  isValidAvatarId,
  isValidMinigameId,
  type AvatarId,
  type BenchmarkKind,
  type MinigameId,
  type Player,
  type PokePriceGuessAck,
  type RoomState,
  type VoteOutcome,
  type WordChainSubmitAck,
} from '@friends-box/shared';
import { WordChainGame } from './wordChainEngine.js';
import { BenchmarkGame } from './benchmarkEngine.js';
import { PokePriceGame } from './pokePriceEngine.js';
import { EdmontonMapTapGame } from './edmontonMapTapEngine.js';
import { TcgCsvCatalogService } from './tcgcsvService.js';

/** Unambiguous alphabet for readability across a living room (no I or O). */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

const BLOCKED_CODES = new Set([
  'FUCK',
  'SHIT',
  'CUNT',
  'DICK',
  'COCK',
  'PISS',
  'SLUT',
  'WHOR',
  'NAZI',
  'KYSX',
  'RAPE',
  'FAGS',
  'TWAT',
  'ARSE',
]);

interface InternalPlayer extends Player {
  socketId: string | null;
}

interface InternalRoom {
  code: string;
  hostToken: string;
  hostSocketId: string | null;
  phase: RoomState['phase'];
  maxPlayers: number;
  players: Map<string, InternalPlayer>;
  votes: Map<string, MinigameId>;
  activeMinigameId: MinigameId | null;
  lastVoteOutcome: VoteOutcome | null;
  shellPings: RoomState['shellPings'];
  wordChainGame: WordChainGame | null;
  benchmarkGame: BenchmarkGame | null;
  pokePriceGame: PokePriceGame | null;
  edmontonTapGame: EdmontonMapTapGame | null;
  createdAt: number;
  lastActivityAt: number;
}

export interface SocketBinding {
  role: 'host' | 'player';
  code: string;
  playerId?: string;
}

export class RoomManager {
  private readonly rooms = new Map<string, InternalRoom>();
  private readonly socketBindings = new Map<string, SocketBinding>();
  private readonly rng: () => number;
  private readonly onRoomStateChange?: (code: string) => void;
  readonly pokeCatalog: TcgCsvCatalogService;

  constructor(
    rng: () => number = Math.random,
    onRoomStateChange?: (code: string) => void,
    pokeCatalog: TcgCsvCatalogService = new TcgCsvCatalogService()
  ) {
    this.rng = rng;
    this.onRoomStateChange = onRoomStateChange;
    this.pokeCatalog = pokeCatalog;
  }

  private getOrderedPlayers(room: InternalRoom): Player[] {
    return Array.from(room.players.values())
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map(({ socketId: _ignored, ...player }) => player);
  }

  private stopMinigame(room: InternalRoom): void {
    if (room.wordChainGame) {
      room.wordChainGame.dispose();
      room.wordChainGame = null;
    }
    if (room.benchmarkGame) {
      room.benchmarkGame.dispose();
      room.benchmarkGame = null;
    }
    if (room.pokePriceGame) {
      room.pokePriceGame.dispose();
      room.pokePriceGame = null;
    }
    if (room.edmontonTapGame) {
      room.edmontonTapGame.dispose();
      room.edmontonTapGame = null;
    }
  }

  private startWordChain(room: InternalRoom): void {
    this.stopMinigame(room);
    const players = this.getOrderedPlayers(room);
    room.wordChainGame = new WordChainGame(players, {
      rng: this.rng,
      onStateChange: () => {
        room.lastActivityAt = Date.now();
        this.onRoomStateChange?.(room.code);
      },
    });
  }

  private startBenchmark(room: InternalRoom, kind: BenchmarkKind): void {
    this.stopMinigame(room);
    const players = this.getOrderedPlayers(room);
    room.benchmarkGame = new BenchmarkGame(kind, players, {
      rng: this.rng,
      onStateChange: () => {
        room.lastActivityAt = Date.now();
        this.onRoomStateChange?.(room.code);
      },
    });
  }

  private startPokePrice(room: InternalRoom): void {
    this.stopMinigame(room);
    const players = this.getOrderedPlayers(room);
    const { items, source, currency, fxRate } = this.pokeCatalog.pickMatchItems(5, this.rng);
    room.pokePriceGame = new PokePriceGame(players, items, source, {
      currency,
      fxRate,
      onStateChange: () => {
        room.lastActivityAt = Date.now();
        this.onRoomStateChange?.(room.code);
      },
    });
  }

  private startEdmontonTap(room: InternalRoom): void {
    this.stopMinigame(room);
    const players = this.getOrderedPlayers(room);
    room.edmontonTapGame = new EdmontonMapTapGame(players, {
      totalRounds: 5,
      rng: this.rng,
      onStateChange: () => {
        room.lastActivityAt = Date.now();
        this.onRoomStateChange?.(room.code);
      },
    });
  }

  private generateCode(): string {
    for (let attempt = 0; attempt < 200; attempt++) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        const idx = Math.floor(this.rng() * CODE_ALPHABET.length);
        code += CODE_ALPHABET[idx];
      }
      if (!this.rooms.has(code) && !BLOCKED_CODES.has(code)) {
        return code;
      }
    }
    throw new Error('Unable to generate a unique room code');
  }

  private toPublicState(room: InternalRoom): RoomState {
    const players = this.getOrderedPlayers(room);

    const votes: Record<string, MinigameId> = {};
    for (const [playerId, minigameId] of room.votes.entries()) {
      if (room.players.has(playerId)) {
        votes[playerId] = minigameId;
      }
    }

    return {
      code: room.code,
      phase: room.phase,
      maxPlayers: room.maxPlayers,
      players,
      votes,
      activeMinigameId: room.activeMinigameId,
      lastVoteOutcome: room.lastVoteOutcome,
      shellPings: [...room.shellPings],
      wordChain: room.wordChainGame ? room.wordChainGame.getState() : null,
      benchmark: room.benchmarkGame ? room.benchmarkGame.getState() : null,
      pokePrice: room.pokePriceGame ? room.pokePriceGame.getState() : null,
      edmontonTap: room.edmontonTapGame ? room.edmontonTapGame.getState() : null,
      createdAt: room.createdAt,
    };
  }

  private ensureVip(room: InternalRoom): void {
    const ordered = Array.from(room.players.values()).sort(
      (a, b) => a.joinedAt - b.joinedAt
    );
    const currentConnectedVip = ordered.find((p) => p.isVip && p.connected);
    if (currentConnectedVip) {
      for (const p of ordered) {
        p.isVip = p.id === currentConnectedVip.id;
      }
      return;
    }

    const nextCandidate = ordered.find((p) => p.connected) ?? ordered[0] ?? null;
    for (const p of ordered) {
      p.isVip = nextCandidate !== null && p.id === nextCandidate.id;
    }
  }

  createRoom(hostSocketId: string): { room: RoomState; hostToken: string } {
    this.unbindSocket(hostSocketId);

    const code = this.generateCode();
    const hostToken = crypto.randomBytes(16).toString('hex');
    const now = Date.now();

    const room: InternalRoom = {
      code,
      hostToken,
      hostSocketId,
      phase: 'lobby',
      maxPlayers: MAX_PLAYERS,
      players: new Map(),
      votes: new Map(),
      activeMinigameId: null,
      lastVoteOutcome: null,
      shellPings: [],
      wordChainGame: null,
      benchmarkGame: null,
      pokePriceGame: null,
      edmontonTapGame: null,
      createdAt: now,
      lastActivityAt: now,
    };

    this.rooms.set(code, room);
    this.socketBindings.set(hostSocketId, { role: 'host', code });

    return { room: this.toPublicState(room), hostToken };
  }

  resumeHost(
    hostSocketId: string,
    rawCode: string,
    hostToken: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'Room no longer exists.' };
    }
    if (room.hostToken !== hostToken) {
      return { ok: false, error: 'Invalid host session for this room.' };
    }

    this.unbindSocket(hostSocketId);
    if (room.hostSocketId && room.hostSocketId !== hostSocketId) {
      this.socketBindings.delete(room.hostSocketId);
    }
    room.hostSocketId = hostSocketId;
    room.lastActivityAt = Date.now();
    this.socketBindings.set(hostSocketId, { role: 'host', code });

    return { ok: true, room: this.toPublicState(room) };
  }

  joinRoom(
    socketId: string,
    params: {
      code: string;
      name: string;
      avatarId: string;
      playerId?: string;
    }
  ): { ok: true; room: RoomState; player: Player } | { ok: false; error: string } {
    const code = params.code.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Room "${code}" not found. Double-check the 4-letter code.` };
    }

    const cleanName = params.name.trim().replace(/\s+/g, ' ').slice(0, 16);
    if (!cleanName) {
      return { ok: false, error: 'Please enter a display name.' };
    }

    // Prevent duplicate names among connected players in the same lobby
    const lowerName = cleanName.toLowerCase();
    for (const existingPlayer of room.players.values()) {
      if (
        existingPlayer.connected &&
        existingPlayer.id !== params.playerId &&
        existingPlayer.name.toLowerCase() === lowerName
      ) {
        return {
          ok: false,
          error: `"${cleanName}" is already taken in this lobby. Choose another name!`,
        };
      }
    }

    const avatarId: AvatarId = isValidAvatarId(params.avatarId)
      ? params.avatarId
      : AVATARS[room.players.size % AVATARS.length].id;

    // Reconnect existing player slot if playerId matches
    if (params.playerId && room.players.has(params.playerId)) {
      const existing = room.players.get(params.playerId)!;
      if (existing.socketId && existing.socketId !== socketId) {
        this.socketBindings.delete(existing.socketId);
      }
      existing.socketId = socketId;
      existing.connected = true;
      existing.name = cleanName;
      existing.avatarId = avatarId;
      room.lastActivityAt = Date.now();
      this.ensureVip(room);
      this.socketBindings.set(socketId, {
        role: 'player',
        code,
        playerId: existing.id,
      });
      room.wordChainGame?.syncPlayers(this.getOrderedPlayers(room));
      room.benchmarkGame?.syncPlayers(this.getOrderedPlayers(room));
      room.pokePriceGame?.syncPlayers(this.getOrderedPlayers(room));
      room.edmontonTapGame?.syncPlayers(this.getOrderedPlayers(room));

      const { socketId: _s, ...publicPlayer } = existing;
      return { ok: true, room: this.toPublicState(room), player: publicPlayer };
    }

    if (room.players.size >= room.maxPlayers) {
      return {
        ok: false,
        error: `Lobby is full (${room.maxPlayers}/${room.maxPlayers} players).`,
      };
    }

    this.unbindSocket(socketId);

    const playerId = crypto.randomUUID();
    const player: InternalPlayer = {
      id: playerId,
      name: cleanName,
      avatarId,
      connected: true,
      isVip: false,
      joinedAt: Date.now(),
      socketId,
    };

    room.players.set(playerId, player);
    room.lastActivityAt = Date.now();
    this.ensureVip(room);
    this.socketBindings.set(socketId, { role: 'player', code, playerId });
    room.wordChainGame?.syncPlayers(this.getOrderedPlayers(room));
    room.benchmarkGame?.syncPlayers(this.getOrderedPlayers(room));
    room.pokePriceGame?.syncPlayers(this.getOrderedPlayers(room));
    room.edmontonTapGame?.syncPlayers(this.getOrderedPlayers(room));

    const { socketId: _s, ...publicPlayer } = player;
    return { ok: true, room: this.toPublicState(room), player: publicPlayer };
  }

  getBinding(socketId: string): SocketBinding | undefined {
    return this.socketBindings.get(socketId);
  }

  getRoomState(rawCode: string): RoomState | null {
    const room = this.rooms.get(rawCode.trim().toUpperCase());
    return room ? this.toPublicState(room) : null;
  }

  getPlayerSocketId(code: string, playerId: string): string | null {
    return this.rooms.get(code)?.players.get(playerId)?.socketId ?? null;
  }

  isVip(code: string, playerId: string): boolean {
    return this.rooms.get(code)?.players.get(playerId)?.isVip ?? false;
  }

  openVoting(code: string): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };

    this.stopMinigame(room);
    room.phase = 'voting';
    room.activeMinigameId = null;
    room.lastVoteOutcome = null;
    room.votes.clear();
    room.shellPings = [];
    room.lastActivityAt = Date.now();

    return { ok: true, room: this.toPublicState(room) };
  }

  castVote(
    code: string,
    playerId: string,
    minigameId: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (!room.players.has(playerId)) return { ok: false, error: 'Player not in room.' };
    if (room.phase !== 'voting') {
      return { ok: false, error: 'Voting is not currently open.' };
    }
    if (!isValidMinigameId(minigameId)) {
      return { ok: false, error: 'Unknown minigame.' };
    }

    const currentVote = room.votes.get(playerId);
    if (currentVote === minigameId) {
      room.votes.delete(playerId);
    } else {
      room.votes.set(playerId, minigameId);
    }
    room.lastActivityAt = Date.now();

    return { ok: true, room: this.toPublicState(room) };
  }

  resetVotes(code: string): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    room.votes.clear();
    room.lastVoteOutcome = null;
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  launchGame(
    code: string,
    overrideMinigameId?: string
  ):
    | { ok: true; room: RoomState; outcome: VoteOutcome }
    | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };

    let outcome: VoteOutcome;

    if (overrideMinigameId) {
      if (!isValidMinigameId(overrideMinigameId)) {
        return { ok: false, error: 'Unknown minigame.' };
      }
      outcome = {
        winnerId: overrideMinigameId,
        wasTie: false,
        tiedIds: [overrideMinigameId],
      };
    } else {
      const counts = new Map<MinigameId, number>();
      for (const game of MINIGAMES) {
        counts.set(game.id, 0);
      }
      for (const [playerId, gameId] of room.votes.entries()) {
        if (room.players.has(playerId)) {
          counts.set(gameId, (counts.get(gameId) ?? 0) + 1);
        }
      }

      let maxVotes = 0;
      for (const count of counts.values()) {
        if (count > maxVotes) maxVotes = count;
      }

      const tiedIds = Array.from(counts.entries())
        .filter(([, count]) => count === maxVotes)
        .map(([id]) => id);

      const winnerIndex = Math.floor(this.rng() * tiedIds.length);
      const winnerId = tiedIds[winnerIndex] ?? MINIGAMES[0].id;

      outcome = {
        winnerId,
        wasTie: tiedIds.length > 1,
        tiedIds,
      };
    }

    this.stopMinigame(room);
    room.phase = 'in_game';
    room.activeMinigameId = outcome.winnerId;
    room.lastVoteOutcome = outcome;
    room.shellPings = [];
    room.lastActivityAt = Date.now();

    if (outcome.winnerId === 'word-chain') {
      this.startWordChain(room);
    } else if (outcome.winnerId === 'poke-price') {
      this.startPokePrice(room);
    } else if (outcome.winnerId === 'edmonton-tap') {
      this.startEdmontonTap(room);
    } else if (isBenchmarkMinigame(outcome.winnerId)) {
      this.startBenchmark(room, outcome.winnerId);
    }

    return { ok: true, room: this.toPublicState(room), outcome };
  }

  returnToLobby(
    code: string,
    toVoting = false
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };

    this.stopMinigame(room);
    room.phase = toVoting ? 'voting' : 'lobby';
    room.activeMinigameId = null;
    room.lastVoteOutcome = null;
    room.votes.clear();
    room.shellPings = [];
    room.lastActivityAt = Date.now();

    return { ok: true, room: this.toPublicState(room) };
  }

  submitWordChainAnswer(
    code: string,
    playerId: string,
    answer: string
  ): { ok: true; data: WordChainSubmitAck; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.phase !== 'in_game' || room.activeMinigameId !== 'word-chain' || !room.wordChainGame) {
      return { ok: false, error: 'Word Chain is not active.' };
    }
    const result = room.wordChainGame.submitAnswer(playerId, answer);
    if (!result.ok) {
      return result;
    }
    room.lastActivityAt = Date.now();
    return { ok: true, data: result.data, room: this.toPublicState(room) };
  }

  restartWordChain(
    code: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.phase !== 'in_game' || room.activeMinigameId !== 'word-chain') {
      return { ok: false, error: 'Word Chain is not active.' };
    }
    this.startWordChain(room);
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  submitBenchmarkReactionTap(
    code: string,
    playerId: string,
    payload: { roundNumber: number; reactionMs: number | null; falseStart?: boolean }
  ): { ok: true } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room || !room.benchmarkGame) {
      return { ok: false, error: 'No active benchmark match.' };
    }
    const res = room.benchmarkGame.submitReactionTap(playerId, payload);
    if (res.ok) room.lastActivityAt = Date.now();
    return res;
  }

  updateBenchmarkTyping(
    code: string,
    playerId: string,
    payload: { typedText: string; elapsedMs: number; final?: boolean }
  ): { ok: true } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room || !room.benchmarkGame) {
      return { ok: false, error: 'No active benchmark match.' };
    }
    const res = room.benchmarkGame.updateTypingProgress(playerId, payload);
    if (res.ok) room.lastActivityAt = Date.now();
    return res;
  }

  updateBenchmarkMemory(
    code: string,
    playerId: string,
    payload: {
      levelCleared: number;
      bestMetric: number;
      lives: number;
      score: number;
      finished?: boolean;
      detail?: string;
    }
  ): { ok: true } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room || !room.benchmarkGame) {
      return { ok: false, error: 'No active benchmark match.' };
    }
    const res = room.benchmarkGame.updateMemoryProgress(playerId, payload);
    if (res.ok) room.lastActivityAt = Date.now();
    return res;
  }

  restartBenchmark(
    code: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (
      room.phase !== 'in_game' ||
      !room.activeMinigameId ||
      !isBenchmarkMinigame(room.activeMinigameId)
    ) {
      return { ok: false, error: 'No benchmark game is active.' };
    }
    this.startBenchmark(room, room.activeMinigameId);
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  submitPokePriceGuess(
    code: string,
    playerId: string,
    amount: number
  ): { ok: true; data: PokePriceGuessAck } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room || !room.pokePriceGame) {
      return { ok: false, error: 'PokéPrice is not active.' };
    }
    const res = room.pokePriceGame.submitGuess(playerId, amount);
    if (res.ok) room.lastActivityAt = Date.now();
    return res;
  }

  restartPokePrice(
    code: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.phase !== 'in_game' || room.activeMinigameId !== 'poke-price') {
      return { ok: false, error: 'PokéPrice is not active.' };
    }
    this.startPokePrice(room);
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  submitEdmontonTapPin(
    code: string,
    playerId: string,
    lat: number,
    lng: number
  ): { ok: true } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room || !room.edmontonTapGame) {
      return { ok: false, error: 'YEG Map Tap is not active.' };
    }
    const res = room.edmontonTapGame.submitPin(playerId, lat, lng);
    if (res.ok) room.lastActivityAt = Date.now();
    return res;
  }

  restartEdmontonTap(
    code: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.phase !== 'in_game' || room.activeMinigameId !== 'edmonton-tap') {
      return { ok: false, error: 'YEG Map Tap is not active.' };
    }
    this.startEdmontonTap(room);
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  recordShellPing(
    code: string,
    playerId: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.phase !== 'in_game') {
      return { ok: false, error: 'No minigame is active.' };
    }
    const player = room.players.get(playerId);
    if (!player) return { ok: false, error: 'Player not found.' };

    room.shellPings.unshift({
      id: crypto.randomUUID(),
      playerId: player.id,
      playerName: player.name,
      avatarId: player.avatarId,
      timestamp: Date.now(),
    });
    if (room.shellPings.length > 16) {
      room.shellPings.length = 16;
    }
    room.lastActivityAt = Date.now();

    return { ok: true, room: this.toPublicState(room) };
  }

  removePlayer(
    code: string,
    playerId: string
  ): { room: RoomState; removedSocketId: string | null } | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player) return null;

    const removedSocketId = player.socketId;
    if (removedSocketId) {
      this.socketBindings.delete(removedSocketId);
    }
    room.players.delete(playerId);
    room.votes.delete(playerId);
    room.lastActivityAt = Date.now();
    this.ensureVip(room);
    room.wordChainGame?.syncPlayers(this.getOrderedPlayers(room));
    room.benchmarkGame?.syncPlayers(this.getOrderedPlayers(room));
    room.pokePriceGame?.syncPlayers(this.getOrderedPlayers(room));
    room.edmontonTapGame?.syncPlayers(this.getOrderedPlayers(room));

    return { room: this.toPublicState(room), removedSocketId };
  }

  handleDisconnect(socketId: string): { code: string; room: RoomState } | null {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return null;
    this.socketBindings.delete(socketId);

    const room = this.rooms.get(binding.code);
    if (!room) return null;

    if (binding.role === 'host') {
      if (room.hostSocketId === socketId) {
        room.hostSocketId = null;
      }
      return null;
    }

    if (binding.playerId) {
      const player = room.players.get(binding.playerId);
      if (player && player.socketId === socketId) {
        player.connected = false;
        player.socketId = null;
        this.ensureVip(room);
        room.wordChainGame?.syncPlayers(this.getOrderedPlayers(room));
        room.benchmarkGame?.syncPlayers(this.getOrderedPlayers(room));
        room.pokePriceGame?.syncPlayers(this.getOrderedPlayers(room));
        room.edmontonTapGame?.syncPlayers(this.getOrderedPlayers(room));
        return { code: room.code, room: this.toPublicState(room) };
      }
    }

    return null;
  }

  private unbindSocket(socketId: string): void {
    const existing = this.socketBindings.get(socketId);
    if (!existing) return;
    this.socketBindings.delete(socketId);

    const room = this.rooms.get(existing.code);
    if (!room) return;

    if (existing.role === 'host' && room.hostSocketId === socketId) {
      room.hostSocketId = null;
    } else if (existing.role === 'player' && existing.playerId) {
      const player = room.players.get(existing.playerId);
      if (player && player.socketId === socketId) {
        player.connected = false;
        player.socketId = null;
        this.ensureVip(room);
        room.wordChainGame?.syncPlayers(this.getOrderedPlayers(room));
        room.benchmarkGame?.syncPlayers(this.getOrderedPlayers(room));
        room.pokePriceGame?.syncPlayers(this.getOrderedPlayers(room));
        room.edmontonTapGame?.syncPlayers(this.getOrderedPlayers(room));
      }
    }
  }

  /** Clean up stale rooms older than ttlMs with no active host or players. */
  pruneStaleRooms(ttlMs = 1000 * 60 * 60 * 3): number {
    const cutoff = Date.now() - ttlMs;
    let removed = 0;
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected =
        room.hostSocketId !== null ||
        Array.from(room.players.values()).some((p) => p.connected);
      if (!anyConnected && room.lastActivityAt < cutoff) {
        this.stopMinigame(room);
        this.rooms.delete(code);
        removed++;
      }
    }
    return removed;
  }
}
