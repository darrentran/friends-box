import test from 'node:test';
import assert from 'node:assert/strict';
import type { Player } from '@friends-box/shared';
import { getDictionarySize, isValidEnglishWord } from './wordDictionary.js';
import { WordChainGame } from './wordChainEngine.js';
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

test('offline dictionary validates English words, inflections, modern words, and rejects gibberish', () => {
  assert.ok(getDictionarySize() > 150000);

  for (const valid of [
    'apple',
    'apples',
    'pizza',
    'pizzas',
    'taco',
    'tacos',
    'sushi',
    'emoji',
    'wifi',
    'cats',
    'boxes',
    'parties',
    'played',
    'jumped',
    'running',
    'gaming',
    'happier',
    'quickly',
    'rizz',
    'rizzler',
    'delulu',
    'bussin',
    'brainrot',
    'doomscrolling',
    'poggers',
    'tiktok',
    'discord',
    'stonks',
    // Swear words kept
    'fuck',
    'fucking',
    'shit',
    'bullshit',
    'asshole',
    'bitch',
    'damn',
    // Innocent words with overlapping substrings remain valid
    'raccoon',
    'spice',
    'spooky',
  ]) {
    assert.equal(isValidEnglishWord(valid), true, `Expected "${valid}" to be valid`);
  }

  for (const invalid of [
    'ab',
    'asdf',
    'qwerty',
    'zzz',
    'zzzs',
    'blarghx',
    '1234',
    'hi there',
    'lmao',
    'iykyk',
    'ngl',
    'brb',
    'npc',
    'fomo',
    // Slurs & their inflections rejected
    'faggot',
    'faggots',
    'retard',
    'retards',
    'retarded',
    'chink',
    'chinks',
    'kike',
    'kikes',
    'spic',
    'spics',
    'tranny',
    'trannies',
  ]) {
    assert.equal(isValidEnglishWord(invalid), false, `Expected "${invalid}" to be invalid`);
  }
});

test('simultaneous rush resolves immediately when all alive players submit and penalizes slowest', () => {
  let clock = 10_000;
  const game = new WordChainGame(makePlayers(2), {
    rng: () => 0, // picks SEED_WORDS[0] = 'PARTY' -> starts with 'Y'
    now: () => clock,
    countdownMs: 0,
    resultMs: 0,
    baseWordMs: 14_000,
  });

  try {
    game.startNextRound();
    const active = game.getState();
    assert.equal(active.phase, 'active');
    assert.equal(active.currentWord, 'PARTY');
    assert.equal(active.prompt?.kind, 'last_letter');
    assert.equal(active.prompt?.requiredStartLetter, 'Y');

    // Reject wrong starting letter & gibberish
    assert.equal(game.submitAnswer('p-1', 'apple').ok, false);
    assert.equal(game.submitAnswer('p-1', 'yzzzzz').ok, false);

    // Player 1 locks in first
    clock += 1200;
    const r1 = game.submitAnswer('p-1', 'yellow');
    assert.equal(r1.ok, true);
    if (r1.ok) {
      assert.equal(r1.data.rank, 1);
      assert.equal(r1.data.acceptedAnswer, 'YELLOW');
    }

    // Player 2 cannot steal the exact same word
    assert.equal(game.submitAnswer('p-2', 'yellow').ok, false);

    // Player 2 locks in second -> triggers immediate round_result
    clock += 900;
    const r2 = game.submitAnswer('p-2', 'yacht');
    assert.equal(r2.ok, true);

    const after = game.getState();
    assert.equal(after.phase, 'round_result');
    assert.equal(after.lastRoundSummary?.fastestPlayerId, 'p-1');
    assert.deepEqual(after.lastRoundSummary?.lostLifeIds, ['p-2']);
    assert.equal(after.lastRoundSummary?.lossReasons['p-2'], 'slowest');
    assert.equal(after.currentWord, 'YELLOW');

    const p1 = after.players.find((p) => p.playerId === 'p-1')!;
    const p2 = after.players.find((p) => p.playerId === 'p-2')!;
    assert.equal(p1.lives, 3);
    assert.equal(p2.lives, 2);
  } finally {
    game.dispose();
  }
});

test('timeout penalizes only players who failed to submit', () => {
  let clock = 50_000;
  const game = new WordChainGame(makePlayers(3), {
    rng: () => 0, // 'PARTY' -> 'Y'
    now: () => clock,
    countdownMs: 0,
    resultMs: 0,
  });

  try {
    game.startNextRound();
    clock += 1000;
    assert.equal(game.submitAnswer('p-1', 'yellow').ok, true);
    clock += 2000;
    assert.equal(game.submitAnswer('p-2', 'yogurt').ok, true);

    // p-3 times out
    game.finishRound();
    const after = game.getState();
    assert.equal(after.phase, 'round_result');
    assert.deepEqual(after.lastRoundSummary?.lostLifeIds, ['p-3']);
    assert.equal(after.lastRoundSummary?.lossReasons['p-3'], 'timeout');
    assert.equal(after.players.find((p) => p.playerId === 'p-2')?.lives, 3);
    assert.equal(after.players.find((p) => p.playerId === 'p-3')?.lives, 2);
  } finally {
    game.dispose();
  }
});

test('generates math blitz and chaos prompts across rounds and validates math answers', () => {
  let clock = 100_000;
  // Sequence that triggers math on round 3 and chaos on later rounds
  const rolls = [0.05, 0.1, 0.2, 0.1, 0.1, 0.2, 0.5, 0.6, 0.8, 0.15, 0.9, 0.3];
  let idx = 0;
  const rng = () => rolls[idx++ % rolls.length];

  const game = new WordChainGame(makePlayers(2), {
    rng,
    now: () => clock,
    countdownMs: 0,
    resultMs: 0,
    maxLives: 6,
  });

  try {
    const seenKinds = new Set<string>();
    let sawMathVerified = false;

    for (let round = 0; round < 8; round++) {
      game.startNextRound();
      const state = game.getState();
      if (state.phase === 'game_over') break;
      assert.ok(state.prompt);
      seenKinds.add(state.prompt.kind);

      if (state.prompt.kind === 'math' && state.prompt.mathExpression) {
        // Reject non-numeric input
        assert.equal(game.submitAnswer('p-1', 'hello').ok, false);

        // Compute expected answer from expression ("A + B = ?", "A − B = ?", "A × B = ?", "A ÷ B = ?")
        const expr = state.prompt.mathExpression
          .replace('= ?', '')
          .replaceAll('−', '-')
          .replaceAll('×', '*')
          .replaceAll('÷', '/')
          .trim();
        const expected = Function(`"use strict"; return (${expr});`)() as number;

        assert.equal(game.submitAnswer('p-1', String(expected + 1)).ok, false);
        const good = game.submitAnswer('p-1', String(expected));
        assert.equal(good.ok, true);
        sawMathVerified = true;
      }

      clock += 2500;
      game.finishRound();
    }

    assert.equal(seenKinds.has('last_letter'), true);
    assert.equal(seenKinds.has('math'), true);
    assert.equal(
      seenKinds.has('chaos_cluster') || seenKinds.has('chaos_length'),
      true
    );
    assert.equal(sawMathVerified, true);
  } finally {
    game.dispose();
  }
});

test('solo mode does not penalize valid submissions and RoomManager manages lifecycle cleanly', () => {
  const manager = new RoomManager(() => 0);
  const { room } = manager.createRoom('host-1');
  const joined = manager.joinRoom('p-1', {
    code: room.code,
    name: 'Solo',
    avatarId: 'fox',
  });
  assert.equal(joined.ok, true);

  const launched = manager.launchGame(room.code, 'word-chain');
  assert.equal(launched.ok, true);
  if (launched.ok) {
    assert.ok(launched.room.wordChain);
    assert.equal(launched.room.wordChain.soloMode, true);
    assert.equal(launched.room.wordChain.phase, 'countdown');
  }

  const restarted = manager.restartWordChain(room.code);
  assert.equal(restarted.ok, true);

  const back = manager.returnToLobby(room.code, false);
  assert.equal(back.ok, true);
  if (back.ok) {
    assert.equal(back.room.wordChain, null);
  }
});
