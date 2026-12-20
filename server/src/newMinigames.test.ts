import test from 'node:test';
import assert from 'node:assert/strict';
import { MINIGAMES, type Player } from '@friends-box/shared';
import { PerceptleGame } from './perceptleEngine.js';
import { DinoRunGame } from './dinoRunEngine.js';
import { CaptchaDuelGame } from './captchaDuelEngine.js';
import { PictionaryGame } from './pictionaryEngine.js';
import { BlackjackGame, evaluateBlackjackHand } from './blackjackEngine.js';
import { PokerGame, compareHands, evaluateBestPokerHand } from './pokerEngine.js';
import { MinesGame, computeMinesMultiplier } from './minesEngine.js';
import {
  RocketCrashGame,
  multiplierAtElapsedMs,
  sampleCrashMultiplier,
} from './rocketCrashEngine.js';
import { SongBlitzGame } from './songBlitzEngine.js';
import { HigherLowerGame } from './higherLowerEngine.js';
import { ColorMatchGame, scoreColorMatch } from './colorMatchEngine.js';
import { GarticPhoneGame } from './garticPhoneEngine.js';
import { RoomManager } from './roomManager.js';

function makePlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p-${i + 1}`,
    name: `Player ${i + 1}`,
    avatarId: 'fox',
    connected: true,
    isVip: i === 0,
    joinedAt: 1000 + i,
  }));
}

test('placeholder games are removed and all 21 minigames are playable', () => {
  const ids = new Set<string>(MINIGAMES.map((m) => m.id));
  assert.equal(ids.has('trivia-blitz'), false);
  assert.equal(ids.has('sketch-mash'), false);
  assert.equal(ids.has('hot-takes'), false);
  assert.equal(MINIGAMES.length, 21);
  assert.equal(MINIGAMES.every((m) => m.status === 'ready'), true);
});

test('Perceptle runs Count, Track, Angle (>360°), Tempo, Split and scores accurately', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const game = new PerceptleGame(makePlayers(2), { rng: () => 0.35 });
  try {
    t.mock.timers.tick(3000);
    const seenKinds: string[] = [];
    for (let r = 0; r < 5; r++) {
      const st = game.getState();
      assert.equal(st.phase, 'playing');
      const cfg = st.currentRound!;
      seenKinds.push(cfg.kind);

      if (cfg.kind === 'track') {
        assert.ok((cfg.trackVanishT ?? 0) > 0.35 && (cfg.trackVanishT ?? 1) < 0.55);
      }
      if (cfg.kind === 'angle') {
        // Angle target must exceed 360°
        assert.ok((cfg.targetAngleDeg ?? 0) > 360);
      }

      const exactVal =
        cfg.kind === 'count'
          ? cfg.targetCount!
          : cfg.kind === 'split'
            ? cfg.targetFraction!
            : cfg.kind === 'angle'
              ? cfg.targetAngleDeg!
              : cfg.kind === 'track'
                ? cfg.trackTargetX!
                : cfg.targetIntervalMs!;

      // For Angle, player 2 guesses 360° short (same visual ray) — must NOT get full credit!
      const p2Val = cfg.kind === 'angle' ? exactVal - 360 : exactVal * 1.5 + 10;

      assert.equal(game.handleAction('p-1', true, 'submit', { value: exactVal }).ok, true);
      const p2Res = game.handleAction('p-2', false, 'submit', { value: p2Val });
      assert.equal(p2Res.ok, true);
      if (cfg.kind === 'angle' && p2Res.ok) {
        assert.equal(p2Res.data?.score, 0);
      }
      t.mock.timers.tick(5000);
    }
    assert.deepEqual(seenKinds, ['count', 'track', 'angle', 'tempo', 'split']);
    const end = game.getState();
    assert.equal(end.phase, 'game_over');
    assert.deepEqual(end.winnerIds, ['p-1']);
    assert.equal(end.players[0].totalScore, 500);
    assert.equal(end.players[0].grade, 'S');
  } finally {
    game.dispose();
  }
});

test('Dino Run tracks survival distance and crowns last survivor', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const game = new DinoRunGame(makePlayers(2), { rng: () => 0.5 });
  try {
    t.mock.timers.tick(3200);
    assert.equal(game.getState().phase, 'running');
    assert.equal(game.handleAction('p-1', true, 'progress', { distance: 450 }).ok, true);
    assert.equal(game.handleAction('p-2', false, 'crash', { distance: 210 }).ok, true);
    assert.equal(game.getState().phase, 'running');
    assert.equal(game.handleAction('p-1', true, 'crash', { distance: 520 }).ok, true);
    const end = game.getState();
    assert.equal(end.phase, 'game_over');
    assert.deepEqual(end.winnerIds, ['p-1']);
    assert.equal(end.players[0].distance, 520);
  } finally {
    game.dispose();
  }
});

test('Captcha Duel supports escalating 1v1 Bracket and Free-for-All modes', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });

  // Mode 1: 1v1 Bracket with 3 players (tests bye propagation + escalating modifiers)
  const bracketGame = new CaptchaDuelGame(makePlayers(3), { rng: () => 0.2 });
  try {
    assert.equal(bracketGame.getState().phase, 'mode_select');
    assert.equal(bracketGame.handleAction(null, true, 'start', { mode: 'bracket' }).ok, true);
    assert.ok(bracketGame.getState().bracket.length >= 3);

    // Play through active bracket matches until game_over
    for (let safety = 0; safety < 6; safety++) {
      t.mock.timers.tick(3000);
      const st = bracketGame.getState();
      if (st.phase === 'game_over') break;
      const activeMatch = st.bracket.find((m) => m.matchId === st.activeMatchId)!;
      const p1Id = activeMatch.player1Id!;
      // Solve 8 escalating captchas to win duel cleanly and verify dark/tiny/moving modifiers appear
      const seenModifiers = new Set<string>();
      for (let solve = 0; solve < 8; solve++) {
        const cur = bracketGame.getState().players.find((p) => p.playerId === p1Id)!;
        assert.ok(cur.currentChallenge);
        cur.currentChallenge.modifiers.forEach((m) => seenModifiers.add(m));
        assert.equal(
          bracketGame.handleAction(p1Id, true, 'submit', {
            answer: cur.currentChallenge.prompt,
          }).ok,
          true
        );
      }
      assert.ok(seenModifiers.has('moving'));
      assert.ok(seenModifiers.has('dark'));
      assert.ok(seenModifiers.has('tiny'));
      assert.ok(seenModifiers.has('low_contrast'));
      t.mock.timers.tick(4000);
    }
    assert.equal(bracketGame.getState().phase, 'game_over');
    assert.equal(bracketGame.getState().winnerIds.length, 1);
  } finally {
    bracketGame.dispose();
  }

  // Mode 2: Free-for-All simultaneous rush
  const ffaGame = new CaptchaDuelGame(makePlayers(2), { rng: () => 0.6 });
  try {
    assert.equal(ffaGame.handleAction(null, true, 'start', { mode: 'ffa' }).ok, true);
    t.mock.timers.tick(3000);
    const p2Prompt = ffaGame.getState().players.find((p) => p.playerId === 'p-2')!.currentChallenge!.prompt;
    assert.equal(ffaGame.handleAction('p-2', false, 'submit', { answer: p2Prompt }).ok, true);
    t.mock.timers.tick(61_000);
    const end = ffaGame.getState();
    assert.equal(end.phase, 'game_over');
    assert.deepEqual(end.winnerIds, ['p-2']);
  } finally {
    ffaGame.dispose();
  }
});

test('Pictionary lets drawer pick from 3 options, keeps word private, syncs strokes, and scores guesses', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const game = new PictionaryGame(makePlayers(2), { rng: () => 0.1 });
  try {
    const selectState = game.getState();
    assert.equal(selectState.phase, 'word_select');
    const drawerId = selectState.drawerId!;
    const guesserId = drawerId === 'p-1' ? 'p-2' : 'p-1';

    const selectDrawerPriv = game.getPrivateState(drawerId)!;
    const selectGuesserPriv = game.getPrivateState(guesserId)!;
    assert.equal(selectDrawerPriv.wordOptions.length, 3);
    assert.equal(selectGuesserPriv.wordOptions.length, 0);

    // Drawer selects option #2
    const pickedWord = selectDrawerPriv.wordOptions[1].word;
    assert.equal(game.handleAction(drawerId, true, 'choose_word', { word: pickedWord }).ok, true);

    const st = game.getState();
    assert.equal(st.phase, 'drawing');
    const drawerPriv = game.getPrivateState(drawerId)!;
    const guesserPriv = game.getPrivateState(guesserId)!;
    assert.equal(drawerPriv.isDrawer, true);
    assert.equal(drawerPriv.secretWord, pickedWord);
    assert.equal(guesserPriv.isDrawer, false);
    assert.equal(guesserPriv.secretWord, null);

    // Drawer draws a stroke
    assert.equal(
      game.handleAction(drawerId, true, 'stroke', {
        color: '#EF4444',
        size: 6,
        points: [
          [0.1, 0.2],
          [0.5, 0.6],
        ],
      }).ok,
      true
    );
    assert.equal(game.getState().strokes.length, 1);

    // Guesser solves it
    const guessRes = game.handleAction(guesserId, false, 'guess', {
      text: pickedWord,
    });
    assert.equal(guessRes.ok, true);
    assert.equal(game.getState().phase, 'round_result');
    assert.ok(game.getState().players.find((p) => p.playerId === guesserId)!.score >= 250);
  } finally {
    game.dispose();
  }
});

test('Blackjack evaluates hands accurately and pays out bets across rounds', (t) => {
  assert.deepEqual(
    evaluateBlackjackHand([
      { rank: 'A', suit: 'spades' },
      { rank: 'K', suit: 'hearts' },
    ]),
    { value: 21, isSoft: true }
  );
  assert.deepEqual(
    evaluateBlackjackHand([
      { rank: 'A', suit: 'spades' },
      { rank: '9', suit: 'clubs' },
      { rank: '5', suit: 'diamonds' },
    ]),
    { value: 15, isSoft: false }
  );

  t.mock.timers.enable({ apis: ['setTimeout'] });
  const game = new BlackjackGame(makePlayers(2), { rng: () => 0.4 });
  try {
    assert.equal(game.getState().phase, 'mode_select');
    assert.equal(game.handleAction(null, true, 'start', { mode: 'turbo_knockout' }).ok, true);
    assert.equal(game.getState().phase, 'betting');
    assert.equal(game.getState().minBet, 200);
    // Below $200 min bet in Turbo Knockout must be rejected
    assert.equal(game.handleAction('p-1', true, 'bet', { amount: 50 }).ok, false);
    assert.equal(game.handleAction('p-1', true, 'bet', { amount: 200 }).ok, true);
    assert.equal(game.handleAction('p-2', false, 'bet', { amount: 200 }).ok, true);
    if (game.getState().phase === 'playing') {
      game.handleAction('p-1', true, 'stand');
      game.handleAction('p-2', false, 'stand');
    }
    assert.equal(game.getState().phase, 'round_result');
  } finally {
    game.dispose();
  }

  // Pot Showdown mode: skips betting, deals directly with shared $400 pot
  const potGame = new BlackjackGame(makePlayers(2), { rng: () => 0.25 });
  try {
    assert.equal(potGame.handleAction(null, true, 'start', { mode: 'pot_showdown' }).ok, true);
    assert.equal(potGame.getState().pot, 400);
    assert.equal(potGame.getState().dealerHand.length, 0);
  } finally {
    potGame.dispose();
  }
});

test('Texas Holdem hand evaluator ranks hands accurately and plays full hand', (t) => {
  const royal = evaluateBestPokerHand([
    { rank: 'A', suit: 'spades' },
    { rank: 'K', suit: 'spades' },
    { rank: 'Q', suit: 'spades' },
    { rank: 'J', suit: 'spades' },
    { rank: '10', suit: 'spades' },
    { rank: '2', suit: 'hearts' },
    { rank: '3', suit: 'clubs' },
  ]);
  const fullHouse = evaluateBestPokerHand([
    { rank: 'K', suit: 'hearts' },
    { rank: 'K', suit: 'diamonds' },
    { rank: 'K', suit: 'clubs' },
    { rank: '9', suit: 'spades' },
    { rank: '9', suit: 'hearts' },
    { rank: '2', suit: 'clubs' },
    { rank: '4', suit: 'diamonds' },
  ]);
  assert.equal(royal.name, 'Royal Flush');
  assert.equal(fullHouse.name, 'Full House');
  assert.ok(compareHands(royal, fullHouse) > 0);

  t.mock.timers.enable({ apis: ['setTimeout'] });
  const game = new PokerGame(makePlayers(2), { rng: () => 0.3 });
  try {
    assert.equal(game.getState().phase, 'mode_select');
    assert.equal(game.handleAction(null, true, 'start', { mode: 'turbo_knockout' }).ok, true);
    const st = game.getState();
    assert.equal(st.phase, 'playing');
    assert.equal(st.pot, 150); // $50 SB + $100 BB in Hand 1 Turbo Knockout
    assert.equal(game.getPrivateState('p-1')!.holeCards.length, 2);
    const active = st.activePlayerId!;
    assert.equal(game.handleAction(active, true, 'fold').ok, true);
    assert.equal(game.getState().phase, 'hand_result');
  } finally {
    game.dispose();
  }
});

test('Mines supports 3 modes, computes Stake-style multipliers, and tracks cashout profits', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  assert.ok(computeMinesMultiplier(3, 1) > 1.05);
  assert.ok(computeMinesMultiplier(5, 3) > computeMinesMultiplier(3, 3));

  const game = new MinesGame(makePlayers(1), { rng: () => 0.99 });
  try {
    assert.equal(game.getState().phase, 'mode_select');
    assert.equal(game.handleAction(null, true, 'start', { mode: 'target_race' }).ok, true);
    t.mock.timers.tick(3000);
    assert.equal(game.handleAction('p-1', true, 'start_board', { mineCount: 3, bet: 200 }).ok, true);
    const reveal = game.handleAction('p-1', true, 'reveal', { index: 10 });
    assert.equal(reveal.ok, true);
    if (reveal.ok) assert.equal(reveal.data?.hitMine, false);
    const cashout = game.handleAction('p-1', true, 'cashout');
    assert.equal(cashout.ok, true);
    assert.ok(game.getState().players[0].profit > 0);
  } finally {
    game.dispose();
  }
});

test('Rocket Crash supports 3 modes, caps max multiplier at 10x, and pays out bailouts before explosion', (t) => {
  let clock = 10_000;
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  assert.ok(sampleCrashMultiplier(() => 0.8) > 4);
  assert.equal(sampleCrashMultiplier(() => 0.9999), 10);
  assert.ok(multiplierAtElapsedMs(6000) > 2);

  const game = new RocketCrashGame(makePlayers(1), {
    rng: () => 0.8,
    now: () => clock,
  });
  try {
    assert.equal(game.getState().phase, 'mode_select');
    assert.equal(game.handleAction(null, true, 'start', { mode: 'target_race' }).ok, true);
    assert.equal(game.handleAction('p-1', true, 'bet', { amount: 200 }).ok, true);
    assert.equal(game.getState().phase, 'flying');
    clock += 5200;
    const bail = game.handleAction('p-1', true, 'bail');
    assert.equal(bail.ok, true);
    assert.ok(game.getState().players[0].profit >= 180);
  } finally {
    game.dispose();
  }
});

test('Song Blitz, Higher or Lower, Color Match, and Gartic Phone complete cleanly', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });

  // Color Match exact perceptual Delta-E scoring
  const exactColor = scoreColorMatch({ r: 100, g: 180, b: 220 }, { r: 100, g: 180, b: 220 });
  assert.equal(exactColor.matchPct, 100);
  assert.equal(exactColor.points, 1000);
  const cm = new ColorMatchGame(makePlayers(2), { rng: () => 0.2 });
  try {
    t.mock.timers.tick(2600);
    assert.equal(cm.getState().phase, 'memorize');
    const target = cm.getState().targetColor;
    assert.ok(target !== null);
    // Cannot submit during memorize phase
    assert.equal(cm.handleAction('p-1', true, 'submit', { ...target }).ok, false);
    // After memorize window expires, target disappears and mixing starts
    t.mock.timers.tick(4600);
    assert.equal(cm.getState().phase, 'mixing');
    assert.equal(cm.getState().targetColor, null);
    assert.equal(cm.handleAction('p-1', true, 'submit', { ...target }).ok, true);
    assert.equal(cm.handleAction('p-2', false, 'submit', { r: 0, g: 0, b: 0 }).ok, true);
    assert.equal(cm.getState().phase, 'round_result');
    assert.deepEqual(cm.getState().targetColor, target);
    assert.equal(cm.getState().players[0].score, 1000);
  } finally {
    cm.dispose();
  }

  // Higher or Lower
  const hl = new HigherLowerGame(makePlayers(2), { rng: () => 0.5 });
  try {
    t.mock.timers.tick(2600);
    assert.equal(hl.getState().phase, 'choosing');
    assert.equal(hl.handleAction('p-1', true, 'choose', { choice: 'higher' }).ok, true);
    assert.equal(hl.handleAction('p-2', false, 'choose', { choice: 'lower' }).ok, true);
    assert.equal(hl.getState().phase, 'round_result');
    assert.ok(hl.getState().rightItem?.value !== null);
  } finally {
    hl.dispose();
  }

  // Song Blitz
  const sb = new SongBlitzGame(makePlayers(2), { rng: () => 0.4 });
  try {
    t.mock.timers.tick(2800);
    assert.equal(sb.getState().phase, 'listening');
    assert.equal(sb.getState().currentRound?.choices.length, 6);
    assert.equal(
      sb.handleAction('p-1', true, 'guess', {
        songId: sb.getState().currentRound!.choices[0].id,
      }).ok,
      true
    );
  } finally {
    sb.dispose();
  }

  // Gartic Phone full Write -> Draw -> Guess -> Reveal -> Vote -> Game Over flow
  const gp = new GarticPhoneGame(makePlayers(2), { rng: () => 0.3 });
  try {
    assert.equal(gp.getState().phase, 'write');
    assert.equal(gp.handleAction('p-1', true, 'submit_prompt', { text: 'Cat surfing' }).ok, true);
    assert.equal(gp.handleAction('p-2', false, 'submit_prompt', { text: 'Dog cooking' }).ok, true);
    assert.equal(gp.getState().phase, 'draw');
    assert.ok(gp.getPrivateState('p-1')?.promptToDraw);
    assert.equal(gp.handleAction('p-1', true, 'submit_drawing', { strokes: [] }).ok, true);
    assert.equal(gp.handleAction('p-2', false, 'submit_drawing', { strokes: [] }).ok, true);
    assert.equal(gp.getState().phase, 'guess');
    assert.equal(gp.handleAction('p-1', true, 'submit_guess', { text: 'Surfing cat' }).ok, true);
    assert.equal(gp.handleAction('p-2', false, 'submit_guess', { text: 'Chef dog' }).ok, true);
    assert.equal(gp.getState().phase, 'reveal');
    const bookId = gp.getState().books[0].bookId;
    assert.equal(gp.handleAction('p-1', true, 'vote_book', { bookId }).ok, true);
    assert.equal(gp.handleAction(null, true, 'finish_reveal').ok, true);
    assert.equal(gp.getState().phase, 'game_over');
    assert.ok(gp.getState().winnerIds.length > 0);
  } finally {
    gp.dispose();
  }
});

test('RoomManager launches all 12 new games and records session leaderboard outcomes', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const manager = new RoomManager(() => 0.5);
  const { room } = manager.createRoom('host-1');
  const p1 = manager.joinRoom('s1', { code: room.code, name: 'Maya', avatarId: 'fox' });
  assert.ok(p1.ok);

  const newIds = [
    'perceptle',
    'dino-run',
    'captcha-duel',
    'pictionary',
    'blackjack',
    'poker',
    'mines',
    'rocket-crash',
    'song-blitz',
    'higher-lower',
    'color-match',
    'gartic-phone',
  ] as const;

  for (const id of newIds) {
    const res = manager.launchGame(room.code, id);
    assert.equal(res.ok, true, `Failed to launch ${id}`);
  }

  // Finish Dino Run and verify RoomManager automatically records the win into the session leaderboard!
  manager.launchGame(room.code, 'dino-run');
  t.mock.timers.tick(3200);
  manager.handleMinigameAction(room.code, p1.player.id, true, 'crash', { distance: 777 });
  const state = manager.getRoomState(room.code)!;
  assert.equal(state.dinoRun?.phase, 'game_over');
  assert.equal(state.session.gamesCompleted, 1);
  assert.equal(state.session.leaderboard[0].wins, 1);
  assert.equal(state.session.leaderboard[0].points, 100);

  manager.returnToLobby(room.code);
});
