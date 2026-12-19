import test from 'node:test';
import assert from 'node:assert/strict';
import type { Player } from '@friends-box/shared';
import {
  EDMONTON_LANDMARKS,
  haversineKm,
  pickEdmontonLandmarks,
  scoreEdmontonDistance,
} from './edmontonLandmarks.js';
import { EdmontonMapTapGame } from './edmontonMapTapEngine.js';
import { RoomManager } from './roomManager.js';

function makePlayers(count: number): Player[] {
  const avatars = ['fox', 'bear', 'frog', 'cat'] as const;
  return Array.from({ length: count }, (_, idx) => ({
    id: `p-${idx + 1}`,
    name: `Player ${idx + 1}`,
    avatarId: avatars[idx % avatars.length],
    connected: true,
    isVip: idx === 0,
    joinedAt: 1000 + idx,
  }));
}

test('Edmonton landmarks cover 5 distinct categories and accurate Haversine scoring', () => {
  assert.ok(EDMONTON_LANDMARKS.length >= 25);

  const picked = pickEdmontonLandmarks(5, () => 0.25);
  assert.equal(picked.length, 5);
  assert.equal(new Set(picked.map((l) => l.category)).size, 5);

  // Distance between Rogers Place and West Edmonton Mall is ~8.7 km
  const rogers = EDMONTON_LANDMARKS.find((l) => l.id === 'rogers-place')!;
  const wem = EDMONTON_LANDMARKS.find((l) => l.id === 'wem')!;
  const dist = haversineKm(rogers.lat, rogers.lng, wem.lat, wem.lng);
  assert.ok(dist > 8.0 && dist < 9.5, `Expected ~8.7km, got ${dist}km`);

  assert.equal(scoreEdmontonDistance(0.05), 1000);
  assert.ok(scoreEdmontonDistance(0.8) > scoreEdmontonDistance(4.0));
  assert.ok(scoreEdmontonDistance(4.0) > scoreEdmontonDistance(10.0));
});

test('EdmontonMapTapGame resolves 5-round matches, awards closest pin, and integrates with RoomManager', () => {
  const rogers = EDMONTON_LANDMARKS.find((l) => l.id === 'rogers-place')!;
  const wem = EDMONTON_LANDMARKS.find((l) => l.id === 'wem')!;

  const game = new EdmontonMapTapGame(makePlayers(2), {
    totalRounds: 2,
    landmarks: [rogers, wem],
    countdownMs: 0,
    pinningMs: 28_000,
    revealMs: 0,
  });

  try {
    game.startNextRound();
    let state = game.getState();
    assert.equal(state.phase, 'pinning');
    assert.equal(state.currentLandmark?.id, 'rogers-place');

    // Out-of-bounds pin rejected
    assert.equal(game.submitPin('p-1', 40.0, -74.0).ok, false);

    // p-1 taps dead-on Rogers Place, p-2 taps far away near WEM -> ends round immediately
    assert.equal(game.submitPin('p-1', rogers.lat, rogers.lng).ok, true);
    assert.equal(game.submitPin('p-2', wem.lat, wem.lng).ok, true);

    state = game.getState();
    assert.equal(state.phase, 'round_result');
    assert.equal(state.lastReveal?.closestPlayerId, 'p-1');
    assert.equal(state.lastReveal?.guesses[0].pointsAwarded, 1000);
    assert.ok(
      state.lastReveal!.guesses[0].pointsAwarded >
        state.lastReveal!.guesses[1].pointsAwarded
    );
  } finally {
    game.dispose();
  }

  // RoomManager integration
  const manager = new RoomManager(() => 0.3);
  const { room } = manager.createRoom('host-1');
  manager.joinRoom('p-1', { code: room.code, name: 'Maya', avatarId: 'fox' });

  const launched = manager.launchGame(room.code, 'edmonton-tap');
  assert.equal(launched.ok, true);
  if (launched.ok) {
    assert.equal(launched.room.activeMinigameId, 'edmonton-tap');
    assert.equal(launched.room.edmontonTap?.totalRounds, 5);
  }
  assert.equal(manager.restartEdmontonTap(room.code).ok, true);
  const back = manager.returnToLobby(room.code, false);
  assert.equal(back.ok, true);
  if (back.ok) {
    assert.equal(back.room.edmontonTap, null);
  }
});
