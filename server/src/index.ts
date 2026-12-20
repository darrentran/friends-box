import express from 'express';
import cors from 'cors';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@friends-box/shared';
import { RoomManager } from './roomManager.js';
import { prewarmSongBlitzPreviews } from './songBlitzEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3001);

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: true,
    methods: ['GET', 'POST'],
  },
  pingInterval: 10000,
  pingTimeout: 20000,
});

const rooms = new RoomManager(Math.random, (code) => {
  scheduleBroadcastState(code);
});

function getLocalLanAddress(): string | null {
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        return entry.address;
      }
    }
  }
  return null;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'friends-box-server' });
});

app.get('/api/network-info', (_req, res) => {
  res.json({
    lanIp: getLocalLanAddress(),
    port: PORT,
  });
});

app.get('/api/rooms/:code', (req, res) => {
  const state = rooms.getRoomState(req.params.code);
  if (!state) {
    res.status(404).json({ ok: false, error: 'Room not found' });
    return;
  }
  res.json({ ok: true, room: state });
});

app.get('/api/poke-price/status', (_req, res) => {
  res.json({ ok: true, ...rooms.pokeCatalog.getStatus() });
});

app.get('/api/hall-of-fame', (_req, res) => {
  res.json({ ok: true, data: rooms.hallOfFame.getSnapshot() });
});

app.post('/api/hall-of-fame/reset', (_req, res) => {
  rooms.hallOfFame.reset();
  res.json({ ok: true, data: rooms.hallOfFame.getSnapshot() });
});

app.get('/api/poke-price/lookup', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  const rawKind = typeof req.query.kind === 'string' ? req.query.kind : undefined;
  const kind = rawKind === 'raw' || rawKind === 'sealed' ? rawKind : undefined;

  if (!q.trim()) {
    res.status(400).json({ ok: false, error: 'Query parameter "q" is required.' });
    return;
  }

  const item = await rooms.pokeCatalog.lookupSingle(q, kind);
  if (!item) {
    res.status(404).json({ ok: false, error: 'No matching Pokémon card or sealed product found.' });
    return;
  }
  res.json({ ok: true, item });
});

const BROADCAST_COALESCE_MS = 35;
const lastBroadcastAt = new Map<string, number>();
const pendingBroadcastTimers = new Map<string, ReturnType<typeof setTimeout>>();

function broadcastState(code: string): void {
  const existing = pendingBroadcastTimers.get(code);
  if (existing) {
    clearTimeout(existing);
    pendingBroadcastTimers.delete(code);
  }
  const state = rooms.getRoomState(code);
  if (state) {
    lastBroadcastAt.set(code, Date.now());
    io.to(code).emit('room:state', state);
    for (const { socketId, payload } of rooms.getPrivateStateDeliveries(code)) {
      io.to(socketId).emit('minigame:private', payload);
    }
  } else {
    lastBroadcastAt.delete(code);
  }
}

/**
 * Leading + trailing broadcast coalescer: emits immediately if idle,
 * and collapses rapid 16-player simultaneous action bursts into a single trailing flush.
 */
function scheduleBroadcastState(code: string): void {
  const room = rooms.getRoomState(code);
  // Sequential turn-based Poker needs immediate turn-handoff delivery (never bursts 16 simultaneous submits)
  if (!room || room.activeMinigameId === 'poker') {
    broadcastState(code);
    return;
  }
  const now = Date.now();
  const last = lastBroadcastAt.get(code) ?? 0;
  const elapsed = now - last;
  if (elapsed >= BROADCAST_COALESCE_MS && !pendingBroadcastTimers.has(code)) {
    broadcastState(code);
    return;
  }
  if (pendingBroadcastTimers.has(code)) return;
  const delay = Math.max(8, BROADCAST_COALESCE_MS - elapsed);
  const timer = setTimeout(() => {
    pendingBroadcastTimers.delete(code);
    broadcastState(code);
  }, delay);
  timer.unref?.();
  pendingBroadcastTimers.set(code, timer);
}

io.on('connection', (socket) => {
  socket.on('host:create_room', (ack) => {
    try {
      const { room, hostToken } = rooms.createRoom(socket.id);
      socket.join(room.code);
      ack({ ok: true, data: { room, hostToken } });
    } catch (err) {
      ack({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to create room.',
      });
    }
  });

  socket.on('host:resume_room', ({ code, hostToken }, ack) => {
    const result = rooms.resumeHost(socket.id, code, hostToken);
    if (!result.ok) {
      ack({ ok: false, error: result.error });
      return;
    }
    socket.join(result.room.code);
    ack({ ok: true, data: { room: result.room } });
  });

  socket.on('host:open_voting', (ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'host') {
      ack?.({ ok: false, error: 'Only the host can perform this action.' });
      return;
    }
    const result = rooms.openVoting(binding.code);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('host:set_game_mode', ({ mode }, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'host') {
      ack?.({ ok: false, error: 'Only the host can change the game mode.' });
      return;
    }
    const result = rooms.setGameMode(binding.code, mode);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('host:update_settings', (patch, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'host') {
      ack?.({ ok: false, error: 'Only the host can update room settings.' });
      return;
    }
    const result = rooms.updateSettings(binding.code, patch ?? {});
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('host:skip_round', (ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'host') {
      ack?.({ ok: false, error: 'Only the host can skip the active round.' });
      return;
    }
    const result = rooms.skipActiveRound(binding.code);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('host:start_session', (payload, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'host') {
      ack?.({ ok: false, error: 'Only the host can start a session.' });
      return;
    }
    const result = rooms.startSession(binding.code, payload?.mode);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('host:advance_session', (ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'host') {
      ack?.({ ok: false, error: 'Only the host can advance the session.' });
      return;
    }
    const result = rooms.advanceSession(binding.code);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('host:end_session', (ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'host') {
      ack?.({ ok: false, error: 'Only the host can end the session.' });
      return;
    }
    const result = rooms.endSession(binding.code);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('host:launch_game', (payload, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'host') {
      ack?.({ ok: false, error: 'Only the host can launch a game.' });
      return;
    }
    const result = rooms.launchGame(binding.code, payload?.minigameId);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: { outcome: result.outcome } });
  });

  socket.on('host:return_to_lobby', (payload, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'host') {
      ack?.({ ok: false, error: 'Only the host can change lobby phase.' });
      return;
    }
    const result = rooms.returnToLobby(binding.code, Boolean(payload?.toVoting));
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('host:reset_votes', (ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'host') {
      ack?.({ ok: false, error: 'Only the host can reset votes.' });
      return;
    }
    const result = rooms.resetVotes(binding.code);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('host:clear_leaderboards', (payload, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'host') {
      ack?.({ ok: false, error: 'Only the host can clear leaderboards.' });
      return;
    }
    const scope = payload?.scope === 'current' ? 'current' : 'all';
    const result = rooms.clearLeaderboards(binding.code, scope);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('host:kick_player', ({ playerId }, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'host') {
      ack?.({ ok: false, error: 'Only the host can remove players.' });
      return;
    }
    const removed = rooms.removePlayer(binding.code, playerId);
    if (!removed) {
      ack?.({ ok: false, error: 'Player not found.' });
      return;
    }
    if (removed.removedSocketId) {
      const targetSocket = io.sockets.sockets.get(removed.removedSocketId);
      if (targetSocket) {
        targetSocket.leave(binding.code);
        targetSocket.emit('player:kicked', {
          reason: 'You were removed from the lobby by the host.',
        });
      }
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('player:join_room', (payload, ack) => {
    const result = rooms.joinRoom(socket.id, payload);
    if (!result.ok) {
      ack({ ok: false, error: result.error });
      return;
    }
    socket.join(result.room.code);
    broadcastState(result.room.code);
    ack({ ok: true, data: { room: result.room, player: result.player } });
  });

  socket.on('player:cast_vote', ({ minigameId }, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Join a lobby before voting.' });
      return;
    }
    const result = rooms.castVote(binding.code, binding.playerId, minigameId);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('player:vip_open_voting', (ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Not in a lobby.' });
      return;
    }
    if (!rooms.isVip(binding.code, binding.playerId)) {
      ack?.({ ok: false, error: 'Only the VIP player or host can open voting.' });
      return;
    }
    const result = rooms.openVoting(binding.code);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('player:vip_set_game_mode', ({ mode }, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Not in a lobby.' });
      return;
    }
    if (!rooms.isVip(binding.code, binding.playerId)) {
      ack?.({ ok: false, error: 'Only the VIP player or host can change the game mode.' });
      return;
    }
    const result = rooms.setGameMode(binding.code, mode);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('player:vip_start_session', (payload, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Not in a lobby.' });
      return;
    }
    if (!rooms.isVip(binding.code, binding.playerId)) {
      ack?.({ ok: false, error: 'Only the VIP player or host can start a session.' });
      return;
    }
    const result = rooms.startSession(binding.code, payload?.mode);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('player:vip_advance_session', (ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Not in a lobby.' });
      return;
    }
    if (!rooms.isVip(binding.code, binding.playerId)) {
      ack?.({ ok: false, error: 'Only the VIP player or host can advance the session.' });
      return;
    }
    const result = rooms.advanceSession(binding.code);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('player:vip_end_session', (ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Not in a lobby.' });
      return;
    }
    if (!rooms.isVip(binding.code, binding.playerId)) {
      ack?.({ ok: false, error: 'Only the VIP player or host can end the session.' });
      return;
    }
    const result = rooms.endSession(binding.code);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('player:vip_launch_game', (payload, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Not in a lobby.' });
      return;
    }
    if (!rooms.isVip(binding.code, binding.playerId)) {
      ack?.({ ok: false, error: 'Only the VIP player or host can launch.' });
      return;
    }
    const result = rooms.launchGame(binding.code, payload?.minigameId);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: { outcome: result.outcome } });
  });

  socket.on('player:vip_return_to_lobby', (payload, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Not in a lobby.' });
      return;
    }
    if (!rooms.isVip(binding.code, binding.playerId)) {
      ack?.({ ok: false, error: 'Only the VIP player or host can return to lobby.' });
      return;
    }
    const result = rooms.returnToLobby(binding.code, Boolean(payload?.toVoting));
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('player:shell_ping', (ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Not in a lobby.' });
      return;
    }
    const result = rooms.recordShellPing(binding.code, binding.playerId);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('word_chain:submit', ({ answer }, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Join a lobby to play.' });
      return;
    }
    const result = rooms.submitWordChainAnswer(binding.code, binding.playerId, answer ?? '');
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    ack?.({ ok: true, data: result.data });
  });

  socket.on('word_chain:typing', ({ isTyping }) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) return;
    io.to(binding.code).emit('word_chain:typing_state', {
      playerId: binding.playerId,
      isTyping: Boolean(isTyping),
    });
  });

  socket.on('player:reaction', ({ emoji }, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Join a lobby to react.' });
      return;
    }
    const player = rooms.getPlayerInfo(binding.code, binding.playerId);
    if (!player) {
      ack?.({ ok: false, error: 'Player not found.' });
      return;
    }
    const allowed = new Set([
      'fire',
      'laugh',
      'dead',
      'clap',
      'mindblown',
      'money',
      'crown',
      'sus',
    ]);
    const safeEmoji = allowed.has(emoji) ? emoji : 'fire';
    io.to(binding.code).emit('room:reaction', {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      emoji: safeEmoji,
      playerId: player.id,
      playerName: player.name,
      avatarId: player.avatarId,
      timestamp: Date.now(),
    });
    ack?.({ ok: true, data: {} });
  });

  socket.on('word_chain:play_again', (ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding) {
      ack?.({ ok: false, error: 'Not connected to a room.' });
      return;
    }
    if (
      binding.role === 'player' &&
      (!binding.playerId || !rooms.isVip(binding.code, binding.playerId))
    ) {
      ack?.({ ok: false, error: 'Only the host or VIP can restart the game.' });
      return;
    }
    const result = rooms.restartWordChain(binding.code);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('benchmark:reaction_tap', (payload, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Join a lobby to play.' });
      return;
    }
    const res = rooms.submitBenchmarkReactionTap(binding.code, binding.playerId, payload);
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    ack?.({ ok: true, data: {} });
  });

  socket.on('benchmark:typing_progress', (payload, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Join a lobby to play.' });
      return;
    }
    const res = rooms.updateBenchmarkTyping(binding.code, binding.playerId, payload);
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    ack?.({ ok: true, data: {} });
  });

  socket.on('benchmark:memory_update', (payload, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Join a lobby to play.' });
      return;
    }
    const res = rooms.updateBenchmarkMemory(binding.code, binding.playerId, payload);
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    ack?.({ ok: true, data: {} });
  });

  socket.on('benchmark:play_again', (ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding) {
      ack?.({ ok: false, error: 'Not connected to a room.' });
      return;
    }
    if (
      binding.role === 'player' &&
      (!binding.playerId || !rooms.isVip(binding.code, binding.playerId))
    ) {
      ack?.({ ok: false, error: 'Only the host or VIP can restart the game.' });
      return;
    }
    const result = rooms.restartBenchmark(binding.code);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('poke_price:guess', ({ amount }, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Join a lobby to play.' });
      return;
    }
    const res = rooms.submitPokePriceGuess(binding.code, binding.playerId, Number(amount));
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    ack?.({ ok: true, data: res.data });
  });

  socket.on('poke_price:play_again', (ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding) {
      ack?.({ ok: false, error: 'Not connected to a room.' });
      return;
    }
    if (
      binding.role === 'player' &&
      (!binding.playerId || !rooms.isVip(binding.code, binding.playerId))
    ) {
      ack?.({ ok: false, error: 'Only the host or VIP can restart the game.' });
      return;
    }
    const result = rooms.restartPokePrice(binding.code);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('edmonton_tap:submit', ({ lat, lng }, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: false, error: 'Join a lobby to play.' });
      return;
    }
    const res = rooms.submitEdmontonTapPin(binding.code, binding.playerId, Number(lat), Number(lng));
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    ack?.({ ok: true, data: {} });
  });

  socket.on('edmonton_tap:set_pack', ({ pack }, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding) {
      ack?.({ ok: false, error: 'Not connected to a room.' });
      return;
    }
    if (
      binding.role === 'player' &&
      (!binding.playerId || !rooms.isVip(binding.code, binding.playerId))
    ) {
      ack?.({ ok: false, error: 'Only the host or VIP can switch packs.' });
      return;
    }
    const safePack =
      pack === 'friends' || pack === 'food' || pack === 'landmarks' || pack === 'global'
        ? pack
        : 'all';
    const result = rooms.restartEdmontonTap(binding.code, safePack);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('edmonton_tap:play_again', (ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding) {
      ack?.({ ok: false, error: 'Not connected to a room.' });
      return;
    }
    if (
      binding.role === 'player' &&
      (!binding.playerId || !rooms.isVip(binding.code, binding.playerId))
    ) {
      ack?.({ ok: false, error: 'Only the host or VIP can restart the game.' });
      return;
    }
    const result = rooms.restartEdmontonTap(binding.code);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('minigame:action', ({ action, data }, ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding) {
      ack?.({ ok: false, error: 'Not connected to a room.' });
      return;
    }
    const isHostOrVip =
      binding.role === 'host' ||
      (binding.role === 'player' &&
        Boolean(binding.playerId) &&
        rooms.isVip(binding.code, binding.playerId!));
    const playerId = binding.role === 'player' ? binding.playerId ?? null : null;
    const res = rooms.handleMinigameAction(binding.code, playerId, isHostOrVip, action, data);
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    ack?.({ ok: true, data: res.data ?? {} });
  });

  socket.on('minigame:play_again', (ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding) {
      ack?.({ ok: false, error: 'Not connected to a room.' });
      return;
    }
    if (
      binding.role === 'player' &&
      (!binding.playerId || !rooms.isVip(binding.code, binding.playerId))
    ) {
      ack?.({ ok: false, error: 'Only the host or VIP can restart the game.' });
      return;
    }
    const result = rooms.restartCustomMinigame(binding.code);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('player:leave_room', (ack) => {
    const binding = rooms.getBinding(socket.id);
    if (!binding || binding.role !== 'player' || !binding.playerId) {
      ack?.({ ok: true, data: {} });
      return;
    }
    rooms.removePlayer(binding.code, binding.playerId);
    socket.leave(binding.code);
    broadcastState(binding.code);
    ack?.({ ok: true, data: {} });
  });

  socket.on('disconnect', () => {
    const updated = rooms.handleDisconnect(socket.id);
    if (updated) {
      io.to(updated.code).emit('room:state', updated.room);
    }
  });
});

// Serve production client build when available
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*path}', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

setInterval(() => {
  rooms.pruneStaleRooms();
}, 1000 * 60 * 15).unref();

httpServer.listen(PORT, () => {
  const lan = getLocalLanAddress();
  console.log(`[friends-box] Server listening on http://localhost:${PORT}`);
  if (lan) {
    console.log(`[friends-box] LAN address: http://${lan}:${PORT}`);
  }
  // Pre-warm live TCGCSV Pokémon catalog & Song Blitz previews in the background
  rooms.pokeCatalog.refreshInBackground();
  prewarmSongBlitzPreviews();
});
