import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BENCHMARK_IDS,
  evaluateTypingSubmission,
  generateChimpTestLevel,
  generateNumberMemoryLevel,
  generateSequenceMemory,
  generateVisualMemoryLevel,
  type Player,
} from '@friends-box/shared';
import { BenchmarkGame } from './benchmarkEngine.js';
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

test('deterministic benchmark generators produce identical levels for the same seed', () => {
  const seed = 424242;

  const v1 = generateVisualMemoryLevel(seed, 4);
  const v2 = generateVisualMemoryLevel(seed, 4);
  assert.deepEqual(v1, v2);
  assert.equal(v1.gridSize, 4);
  assert.equal(v1.targets.length, 6);

  const c1 = generateChimpTestLevel(seed, 3);
  const c2 = generateChimpTestLevel(seed, 3);
  assert.deepEqual(c1, c2);
  assert.equal(c1.count, 6);
  assert.equal(c1.hideAfterFirst, true);
  assert.equal(Object.keys(c1.placements).length, 6);
  assert.equal(generateChimpTestLevel(seed, 1).hideAfterFirst, false);

  const n1 = generateNumberMemoryLevel(seed, 7);
  const n2 = generateNumberMemoryLevel(seed, 7);
  assert.deepEqual(n1, n2);
  assert.equal(n1.digits.length, 7);
  assert.notEqual(n1.digits[0], '0');

  const s1 = generateSequenceMemory(seed, 8);
  const s2 = generateSequenceMemory(seed, 8);
  assert.deepEqual(s1, s2);
  assert.equal(s1.length, 8);
  assert.deepEqual(generateSequenceMemory(seed, 5), s1.slice(0, 5));
});

test('reaction time runs synced drops, handles false starts, and crowns lowest average ms', () => {
  let clock = 10_000;
  const game = new BenchmarkGame('reaction-time', makePlayers(2), {
    rng: () => 0.25,
    now: () => clock,
    countdownMs: 0,
    reactionRounds: 2,
    reactionResultMs: 0,
  });

  try {
    game.beginPlay();
    let state = game.getState();
    assert.equal(state.phase, 'playing');
    assert.equal(state.reaction?.roundNumber, 1);

    // Round 1: p-1 taps 210ms, p-2 false starts
    assert.equal(
      game.submitReactionTap('p-1', { roundNumber: 1, reactionMs: 210 }).ok,
      true
    );
    assert.equal(
      game.submitReactionTap('p-2', {
        roundNumber: 1,
        reactionMs: null,
        falseStart: true,
      }).ok,
      true
    );

    state = game.getState();
    assert.equal(state.phase, 'round_result');
    assert.equal(state.reaction?.results[0].playerId, 'p-1');
    assert.equal(state.reaction?.results[0].reactionMs, 210);
    assert.equal(state.reaction?.results[1].falseStart, true);

    // Round 2
    clock += 5000;
    game.startNextReactionRound();
    assert.equal(
      game.submitReactionTap('p-1', { roundNumber: 2, reactionMs: 230 }).ok,
      true
    );
    assert.equal(
      game.submitReactionTap('p-2', { roundNumber: 2, reactionMs: 190 }).ok,
      true
    );

    game.enterGameOver();
    state = game.getState();
    assert.equal(state.phase, 'game_over');
    // p-1 avg = (210 + 230)/2 = 220ms; p-2 avg = (650 + 190)/2 = 420ms
    assert.deepEqual(state.winnerIds, ['p-1']);
    assert.equal(state.players[0].bestMetric, 220);
    assert.equal(state.players[1].bestMetric, 420);
  } finally {
    game.dispose();
  }
});

test('typing sprint evaluates WPM and accuracy server-side and finishes early when all done', () => {
  let clock = 20_000;
  const game = new BenchmarkGame('typing-test', makePlayers(2), {
    rng: () => 0,
    now: () => clock,
    countdownMs: 0,
    typingDurationMs: 45_000,
  });

  try {
    game.beginPlay();
    const passage = game.getState().passage!;
    assert.ok(passage.length > 30);

    const evalCheck = evaluateTypingSubmission(passage, passage, 15_000);
    assert.equal(evalCheck.accuracy, 100);
    assert.equal(evalCheck.completed, true);

    clock += 12_000;
    assert.equal(
      game.updateTypingProgress('p-1', {
        typedText: passage,
        elapsedMs: 12_000,
        final: true,
      }).ok,
      true
    );
    // p-2 finishes slower with typos
    clock += 8_000;
    assert.equal(
      game.updateTypingProgress('p-2', {
        typedText: passage.slice(0, 40),
        elapsedMs: 20_000,
        final: true,
      }).ok,
      true
    );

    const finalState = game.getState();
    assert.equal(finalState.phase, 'game_over');
    assert.deepEqual(finalState.winnerIds, ['p-1']);
    assert.equal(finalState.players[0].typingAccuracy, 100);
    assert.ok((finalState.players[0].bestMetric ?? 0) > (finalState.players[1].bestMetric ?? 0));
  } finally {
    game.dispose();
  }
});

test('memory benchmark tracks highest level, ends early when all lose 3 lives, and RoomManager launches all 6 games', () => {
  let clock = 30_000;
  const game = new BenchmarkGame('number-memory', makePlayers(2), {
    rng: () => 0.4,
    now: () => clock,
    countdownMs: 0,
    memoryDurationMs: 90_000,
  });

  try {
    game.beginPlay();
    assert.equal(
      game.updateMemoryProgress('p-1', {
        levelCleared: 8,
        bestMetric: 8,
        lives: 0,
        score: 5400,
        finished: true,
        detail: '8 digits',
      }).ok,
      true
    );
    assert.equal(game.getState().phase, 'playing');

    assert.equal(
      game.updateMemoryProgress('p-2', {
        levelCleared: 5,
        bestMetric: 5,
        lives: 0,
        score: 2250,
        finished: true,
        detail: '5 digits',
      }).ok,
      true
    );

    const end = game.getState();
    assert.equal(end.phase, 'game_over');
    assert.deepEqual(end.winnerIds, ['p-1']);
    assert.equal(end.players[0].bestMetric, 8);
  } finally {
    game.dispose();
  }

  // Verify RoomManager can launch, restart, and cleanly exit all 6 benchmark minigames
  const manager = new RoomManager(() => 0.2);
  const { room } = manager.createRoom('host-1');
  manager.joinRoom('p-1', { code: room.code, name: 'Maya', avatarId: 'fox' });

  for (const kind of BENCHMARK_IDS) {
    const launched = manager.launchGame(room.code, kind);
    assert.equal(launched.ok, true, `Failed to launch ${kind}`);
    if (launched.ok) {
      assert.equal(launched.room.activeMinigameId, kind);
      assert.equal(launched.room.benchmark?.kind, kind);
    }
    const restarted = manager.restartBenchmark(room.code);
    assert.equal(restarted.ok, true, `Failed to restart ${kind}`);
  }

  const back = manager.returnToLobby(room.code, false);
  assert.equal(back.ok, true);
  if (back.ok) {
    assert.equal(back.room.benchmark, null);
  }
});
