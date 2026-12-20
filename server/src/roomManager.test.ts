import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AVATARS,
  BLITZ_GAME_COUNT,
  MAX_PLAYERS,
  PLAYABLE_MINIGAME_IDS,
} from '@friends-box/shared';
import { RoomManager } from './roomManager.js';

test('supports up to 16 players, rejects 17th, and allows reconnect at capacity', () => {
  const manager = new RoomManager(() => 0.1);
  const { room } = manager.createRoom('host-1');
  assert.equal(room.code.length, 4);
  assert.equal(room.maxPlayers, MAX_PLAYERS);

  let firstPlayerId = '';
  for (let i = 0; i < MAX_PLAYERS; i++) {
    const joined = manager.joinRoom(`sock-${i}`, {
      code: room.code,
      name: `Player ${i + 1}`,
      avatarId: AVATARS[i % AVATARS.length].id,
    });
    assert.equal(joined.ok, true);
    if (joined.ok && i === 0) {
      firstPlayerId = joined.player.id;
      assert.equal(joined.player.isVip, true);
    }
  }

  const seventeenth = manager.joinRoom('sock-17', {
    code: room.code,
    name: 'Extra Guest',
    avatarId: 'fox',
  });
  assert.equal(seventeenth.ok, false);

  // Disconnect and reconnect player 1 while lobby is at 16/16
  manager.handleDisconnect('sock-0');
  const reconnected = manager.joinRoom('sock-0-reconnected', {
    code: room.code,
    name: 'Player 1',
    avatarId: 'fox',
    playerId: firstPlayerId,
  });
  assert.equal(reconnected.ok, true);
  if (reconnected.ok) {
    assert.equal(reconnected.room.players.length, MAX_PLAYERS);
    assert.equal(reconnected.player.connected, true);
  }
});

test('tallies minigame votes, resolves clear winners, and breaks ties', () => {
  const manager = new RoomManager(() => 0.6);
  const { room } = manager.createRoom('host-1');
  const p1 = manager.joinRoom('p1', { code: room.code, name: 'Maya', avatarId: 'fox' });
  const p2 = manager.joinRoom('p2', { code: room.code, name: 'Alex', avatarId: 'bear' });
  const p3 = manager.joinRoom('p3', { code: room.code, name: 'Sam', avatarId: 'frog' });
  assert.ok(p1.ok && p2.ok && p3.ok);

  manager.openVoting(room.code);
  assert.equal(manager.castVote(room.code, p1.player.id, 'pictionary').ok, true);
  assert.equal(manager.castVote(room.code, p2.player.id, 'pictionary').ok, true);
  assert.equal(manager.castVote(room.code, p3.player.id, 'blackjack').ok, true);

  const launch = manager.launchGame(room.code);
  assert.equal(launch.ok, true);
  if (launch.ok) {
    assert.equal(launch.outcome.winnerId, 'pictionary');
    assert.equal(launch.outcome.wasTie, false);
    assert.equal(launch.room.phase, 'in_game');
    assert.equal(launch.room.activeMinigameId, 'pictionary');
  }

  // Reopen voting and test tie-breaking
  manager.returnToLobby(room.code, true);
  manager.castVote(room.code, p1.player.id, 'mines');
  manager.castVote(room.code, p2.player.id, 'word-chain');
  const tieLaunch = manager.launchGame(room.code);
  assert.equal(tieLaunch.ok, true);
  if (tieLaunch.ok) {
    assert.equal(tieLaunch.outcome.wasTie, true);
    assert.equal(tieLaunch.outcome.tiedIds.length, 2);
    assert.ok(tieLaunch.outcome.tiedIds.includes(tieLaunch.outcome.winnerId));
  }
  manager.returnToLobby(room.code);
});

test('promotes next connected player to VIP when VIP leaves', () => {
  const manager = new RoomManager();
  const { room } = manager.createRoom('host-1');
  const p1 = manager.joinRoom('p1', { code: room.code, name: 'Maya', avatarId: 'fox' });
  const p2 = manager.joinRoom('p2', { code: room.code, name: 'Alex', avatarId: 'bear' });
  assert.ok(p1.ok && p2.ok);
  assert.equal(p1.player.isVip, true);
  assert.equal(p2.player.isVip, false);

  const afterRemove = manager.removePlayer(room.code, p1.player.id);
  assert.ok(afterRemove);
  assert.equal(afterRemove.room.players.length, 1);
  assert.equal(afterRemove.room.players[0].id, p2.player.id);
  assert.equal(afterRemove.room.players[0].isVip, true);
});

test('rejects duplicate player names among connected clients (case-insensitive) while allowing reconnect', () => {
  const manager = new RoomManager();
  const { room } = manager.createRoom('host-1');

  const p1 = manager.joinRoom('s1', { code: room.code, name: 'Maya', avatarId: 'fox' });
  assert.equal(p1.ok, true);

  // Exact or different-case duplicate while p1 is connected must be rejected
  const dup = manager.joinRoom('s2', { code: room.code, name: '  mAyA ', avatarId: 'bear' });
  assert.equal(dup.ok, false);

  // Same player reconnecting with their playerId is still allowed
  if (p1.ok) {
    const rejoin = manager.joinRoom('s1-new', {
      code: room.code,
      name: 'Maya',
      avatarId: 'fox',
      playerId: p1.player.id,
    });
    assert.equal(rejoin.ok, true);
  }

  // Once s1-new disconnects, another client can claim the name
  manager.handleDisconnect('s1-new');
  const p3 = manager.joinRoom('s3', { code: room.code, name: 'Maya', avatarId: 'frog' });
  assert.equal(p3.ok, true);
});

test('Blitz mode tracks winner scores across 5 chosen games, blocks repeats, and ends in session_over', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const manager = new RoomManager(() => 0.25);
  const { room } = manager.createRoom('host-1');

  const p1 = manager.joinRoom('s1', { code: room.code, name: 'Maya', avatarId: 'fox' });
  const p2 = manager.joinRoom('s2', { code: room.code, name: 'Alex', avatarId: 'bear' });
  const p3 = manager.joinRoom('s3', { code: room.code, name: 'Sam', avatarId: 'frog' });
  assert.ok(p1.ok && p2.ok && p3.ok);

  assert.equal(manager.setGameMode(room.code, 'blitz').ok, true);
  const started = manager.startSession(room.code);
  assert.equal(started.ok, true);
  if (!started.ok) return;
  assert.equal(started.room.phase, 'voting');
  assert.equal(started.room.session.mode, 'blitz');
  assert.equal(started.room.session.targetGames, BLITZ_GAME_COUNT);

  const memoryGames = [
    'visual-memory',
    'chimp-test',
    'number-memory',
    'sequence-memory',
    'typing-test',
  ] as const;

  for (let i = 0; i < BLITZ_GAME_COUNT; i++) {
    const gameId = memoryGames[i];
    if (i > 0) {
      // Previously played game must be blocked from re-voting in Blitz
      const dupVote = manager.castVote(room.code, p1.player.id, memoryGames[0]);
      assert.equal(dupVote.ok, false);
    }

    assert.equal(manager.castVote(room.code, p1.player.id, gameId).ok, true);
    const launched = manager.launchGame(room.code);
    assert.equal(launched.ok, true);

    // Advance past 3s benchmark countdown
    t.mock.timers.tick(4000);

    if (gameId === 'typing-test') {
      const state = manager.getRoomState(room.code)!;
      const passage = state.benchmark!.passage!;
      // Alex wins typing with full passage, Maya 2nd with partial passage, Sam 3rd
      manager.updateBenchmarkTyping(room.code, p2.player.id, {
        typedText: passage,
        elapsedMs: 10_000,
        final: true,
      });
      manager.updateBenchmarkTyping(room.code, p1.player.id, {
        typedText: passage.slice(0, Math.floor(passage.length * 0.7)),
        elapsedMs: 16_000,
        final: true,
      });
      manager.updateBenchmarkTyping(room.code, p3.player.id, {
        typedText: passage.slice(0, 20),
        elapsedMs: 25_000,
        final: true,
      });
    } else {
      // Maya wins all 4 memory games, Alex 2nd, Sam 3rd
      manager.updateBenchmarkMemory(room.code, p1.player.id, {
        levelCleared: 10,
        bestMetric: 10,
        lives: 0,
        score: 1000,
        finished: true,
      });
      manager.updateBenchmarkMemory(room.code, p2.player.id, {
        levelCleared: 7,
        bestMetric: 7,
        lives: 0,
        score: 700,
        finished: true,
      });
      manager.updateBenchmarkMemory(room.code, p3.player.id, {
        levelCleared: 4,
        bestMetric: 4,
        lives: 0,
        score: 400,
        finished: true,
      });
    }

    const afterGame = manager.getRoomState(room.code)!;
    assert.equal(afterGame.session.gamesCompleted, i + 1);
    assert.equal(afterGame.session.currentGameRecorded, true);

    const next = manager.advanceSession(room.code);
    assert.equal(next.ok, true);
    if (!next.ok) return;

    if (i < BLITZ_GAME_COUNT - 1) {
      assert.equal(next.room.phase, 'voting');
      assert.equal(next.room.session.isComplete, false);
    } else {
      assert.equal(next.room.phase, 'session_over');
      assert.equal(next.room.session.isComplete, true);
      // Maya: 4 wins (400) + 1 second (50) = 450
      // Alex: 1 win (100) + 4 seconds (200) = 300
      // Sam: 5 thirds (125)
      assert.equal(next.room.session.leaderboard[0].playerId, p1.player.id);
      assert.equal(next.room.session.leaderboard[0].wins, 4);
      assert.equal(next.room.session.leaderboard[0].points, 450);
      assert.equal(next.room.session.leaderboard[1].playerId, p2.player.id);
      assert.equal(next.room.session.leaderboard[1].wins, 1);
      assert.equal(next.room.session.leaderboard[1].points, 300);
      assert.equal(next.room.session.leaderboard[2].playerId, p3.player.id);
      assert.equal(next.room.session.leaderboard[2].points, 125);
      assert.equal(next.room.session.history.length, BLITZ_GAME_COUNT);
      assert.equal(next.room.modeLeaderboards.blitz[0].points, 450);
      assert.equal(next.room.modeLeaderboards.full.length, 0);
    }
  }
});

test('Full mode queues all playable minigames and Unlimited mode keeps running with separate mode leaderboards', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const manager = new RoomManager(() => 0.1);
  const { room } = manager.createRoom('host-1');

  const p1 = manager.joinRoom('s1', { code: room.code, name: 'Maya', avatarId: 'fox' });
  const p2 = manager.joinRoom('s2', { code: room.code, name: 'Alex', avatarId: 'bear' });
  assert.ok(p1.ok && p2.ok);

  // Full mode launches game #1 immediately with all playable games queued
  const fullStart = manager.startSession(room.code, 'full');
  assert.equal(fullStart.ok, true);
  if (!fullStart.ok) return;
  assert.equal(fullStart.room.phase, 'in_game');
  assert.equal(fullStart.room.session.mode, 'full');
  assert.equal(fullStart.room.session.targetGames, PLAYABLE_MINIGAME_IDS.length);
  assert.equal(fullStart.room.session.queue.length, PLAYABLE_MINIGAME_IDS.length);
  assert.equal(fullStart.room.activeMinigameId, fullStart.room.session.queue[0]);

  // Switch to Unlimited mode
  const unlimStart = manager.startSession(room.code, 'unlimited');
  assert.equal(unlimStart.ok, true);
  if (!unlimStart.ok) return;
  assert.equal(unlimStart.room.phase, 'voting');
  assert.equal(unlimStart.room.session.targetGames, null);

  // Play the same game twice in Unlimited (repeats allowed!)
  for (let i = 0; i < 2; i++) {
    assert.equal(manager.castVote(room.code, p1.player.id, 'visual-memory').ok, true);
    assert.equal(manager.launchGame(room.code).ok, true);
    t.mock.timers.tick(4000);

    manager.updateBenchmarkMemory(room.code, p1.player.id, {
      levelCleared: 9,
      bestMetric: 9,
      lives: 0,
      score: 900,
      finished: true,
    });
    manager.updateBenchmarkMemory(room.code, p2.player.id, {
      levelCleared: 5,
      bestMetric: 5,
      lives: 0,
      score: 500,
      finished: true,
    });

    const adv = manager.advanceSession(room.code);
    assert.equal(adv.ok, true);
    if (adv.ok) {
      assert.equal(adv.room.phase, 'voting');
      assert.equal(adv.room.session.isComplete, false);
      assert.equal(adv.room.session.gamesCompleted, i + 1);
    }
  }

  // End Unlimited session manually to show podium
  const ended = manager.endSession(room.code);
  assert.equal(ended.ok, true);
  if (ended.ok) {
    assert.equal(ended.room.phase, 'session_over');
    assert.equal(ended.room.modeLeaderboards.unlimited[0].wins, 2);
    assert.equal(ended.room.modeLeaderboards.unlimited[0].points, 200);
    assert.equal(ended.room.modeLeaderboards.unlimited[1].points, 100);
  }
});

test('RoomSettings customizes Blitz length, timer speed, disabled games, skipActiveRound, and Hall of Fame', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const manager = new RoomManager(() => 0.25);
  const { room } = manager.createRoom('host-settings');

  const p1 = manager.joinRoom('s1', { code: room.code, name: 'Nova', avatarId: 'cat' });
  const p2 = manager.joinRoom('s2', { code: room.code, name: 'Kai', avatarId: 'dino' });
  assert.ok(p1.ok && p2.ok);

  // Update settings: 3-game Blitz, turbo timers, disable 2 games
  const updated = manager.updateSettings(room.code, {
    blitzTargetGames: 3,
    timerSpeed: 'turbo',
    disabledMinigames: ['blackjack', 'poker'],
  });
  assert.equal(updated.ok, true);
  if (!updated.ok) return;
  assert.equal(updated.room.settings?.blitzTargetGames, 3);
  assert.equal(updated.room.settings?.timerSpeed, 'turbo');
  assert.deepEqual(updated.room.settings?.disabledMinigames, ['blackjack', 'poker']);

  // Blitz session uses customized targetGames=3
  const blitz = manager.startSession(room.code, 'blitz');
  assert.equal(blitz.ok, true);
  if (blitz.ok) {
    assert.equal(blitz.room.session.targetGames, 3);
  }

  // Full Tour skips disabled games
  const full = manager.startSession(room.code, 'full');
  assert.equal(full.ok, true);
  if (full.ok) {
    assert.equal(full.room.session.queue.includes('blackjack'), false);
    assert.equal(full.room.session.queue.includes('poker'), false);
    assert.equal(full.room.session.targetGames, PLAYABLE_MINIGAME_IDS.length - 2);
  }

  // Launch Color Match, verify turbo timer + skipActiveRound advances countdown -> memorize -> mixing -> round_result
  const launched = manager.launchGame(room.code, 'color-match');
  assert.equal(launched.ok, true);
  assert.equal(manager.getRoomState(room.code)?.colorMatch?.phase, 'countdown');

  const skip1 = manager.skipActiveRound(room.code);
  assert.equal(skip1.ok, true);
  assert.equal(manager.getRoomState(room.code)?.colorMatch?.phase, 'memorize');

  const skip2 = manager.skipActiveRound(room.code);
  assert.equal(skip2.ok, true);
  const mixingState = manager.getRoomState(room.code)?.colorMatch;
  assert.equal(mixingState?.phase, 'mixing');
  // Turbo (0.75x) scales 60s -> 45s
  assert.equal(mixingState?.phaseDurationMs, 45_000);

  // Submit a perfect color match and skip through to record Hall of Fame
  manager.handleMinigameAction(room.code, p1.player.id, true, 'submit', { r: 100, g: 120, b: 140 });
  manager.handleMinigameAction(room.code, p2.player.id, false, 'submit', { r: 20, g: 20, b: 20 });

  // Advance remaining rounds quickly via skipActiveRound until game_over
  for (let step = 0; step < 25; step++) {
    if (manager.getRoomState(room.code)?.colorMatch?.phase === 'game_over') break;
    manager.skipActiveRound(room.code);
  }
  assert.equal(manager.getRoomState(room.code)?.colorMatch?.phase, 'game_over');

  const hof = manager.hallOfFame.getSnapshot();
  assert.ok(hof.topPlayers.length >= 2);
  assert.ok(hof.records.some((r) => r.key === 'best_color_match'));
});
