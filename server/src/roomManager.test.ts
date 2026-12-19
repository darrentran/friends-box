import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PLAYERS, AVATARS } from '@friends-box/shared';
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
  assert.equal(manager.castVote(room.code, p1.player.id, 'sketch-mash').ok, true);
  assert.equal(manager.castVote(room.code, p2.player.id, 'sketch-mash').ok, true);
  assert.equal(manager.castVote(room.code, p3.player.id, 'trivia-blitz').ok, true);

  const launch = manager.launchGame(room.code);
  assert.equal(launch.ok, true);
  if (launch.ok) {
    assert.equal(launch.outcome.winnerId, 'sketch-mash');
    assert.equal(launch.outcome.wasTie, false);
    assert.equal(launch.room.phase, 'in_game');
    assert.equal(launch.room.activeMinigameId, 'sketch-mash');
  }

  // Reopen voting and test tie-breaking
  manager.returnToLobby(room.code, true);
  manager.castVote(room.code, p1.player.id, 'hot-takes');
  manager.castVote(room.code, p2.player.id, 'word-chain');
  const tieLaunch = manager.launchGame(room.code);
  assert.equal(tieLaunch.ok, true);
  if (tieLaunch.ok) {
    assert.equal(tieLaunch.outcome.wasTie, true);
    assert.equal(tieLaunch.outcome.tiedIds.length, 2);
    assert.ok(tieLaunch.outcome.tiedIds.includes(tieLaunch.outcome.winnerId));
  }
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
