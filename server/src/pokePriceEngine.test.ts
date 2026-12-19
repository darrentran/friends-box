import test from 'node:test';
import assert from 'node:assert/strict';
import type { Player } from '@friends-box/shared';
import {
  FALLBACK_CATALOG,
  TcgCsvCatalogService,
  parseTcgCsvGroupProducts,
} from './tcgcsvService.js';
import { PokePriceGame } from './pokePriceEngine.js';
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

test('parseTcgCsvGroupProducts joins raw cards & sealed products and excludes pennies/accessories', () => {
  const items = parseTcgCsvGroupProducts(
    'Scarlet & Violet: 151',
    [
      {
        productId: 1,
        name: 'Charizard ex',
        imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/1_200w.jpg',
        groupId: 23237,
        extendedData: [
          { name: 'Rarity', value: 'Special Illustration Rare' },
          { name: 'Number', value: '199/165' },
        ],
      },
      {
        productId: 2,
        name: 'Caterpie',
        imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/2_200w.jpg',
        groupId: 23237,
        extendedData: [
          { name: 'Rarity', value: 'Common' },
          { name: 'Number', value: '010/165' },
        ],
      },
      {
        productId: 3,
        name: '151 Elite Trainer Box',
        imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/3_200w.jpg',
        groupId: 23237,
        extendedData: [],
      },
      {
        productId: 4,
        name: '151 Card Sleeves (65-Pack)',
        imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/4_200w.jpg',
        groupId: 23237,
        extendedData: [],
      },
    ],
    [
      { productId: 1, lowPrice: 190, midPrice: 210, highPrice: 250, marketPrice: 205.5, subTypeName: 'Holofoil' },
      { productId: 2, lowPrice: 0.02, midPrice: 0.05, highPrice: 0.25, marketPrice: 0.04, subTypeName: 'Normal' },
      { productId: 3, lowPrice: 115, midPrice: 130, highPrice: 160, marketPrice: 128.0 },
      { productId: 4, lowPrice: 8, midPrice: 10, highPrice: 15, marketPrice: 9.5 },
    ]
  );

  assert.equal(items.length, 2);
  const raw = items.find((i) => i.productId === 1)!;
  const sealed = items.find((i) => i.productId === 3)!;
  assert.equal(raw.kind, 'raw');
  assert.equal(raw.marketPrice, 205.5);
  assert.equal(raw.subtitle, 'Special Illustration Rare • #199/165');
  assert.equal(sealed.kind, 'sealed');
  assert.equal(sealed.marketPrice, 128);
  assert.equal(sealed.subtitle, 'Sealed Elite Trainer Box');
});

test('TcgCsvCatalogService picks balanced raw/sealed items and supports single-item lookup', async () => {
  // Inject a failing fetch so test runs deterministically offline using fallback pool
  const failingFetch = (async () => {
    throw new Error('offline test');
  }) as unknown as typeof fetch;

  const catalog = new TcgCsvCatalogService(failingFetch);
  const { items, source } = catalog.pickMatchItems(5, () => 0.2);
  assert.equal(source, 'fallback');
  assert.equal(items.length, 5);
  assert.ok(items.some((i) => i.kind === 'raw'));
  assert.ok(items.some((i) => i.kind === 'sealed'));

  const foundCard = await catalog.lookupSingle('umbreon', 'raw');
  assert.ok(foundCard);
  assert.equal(foundCard.kind, 'raw');
  assert.ok(foundCard.marketPrice > 0);

  const foundSealed = await catalog.lookupSingle('151 elite trainer box', 'sealed');
  assert.ok(foundSealed);
  assert.equal(foundSealed.kind, 'sealed');
  assert.ok(foundSealed.marketPrice > 0);
});

test('PokePriceGame gives Costcodle hot/cold clues, masks active dollar guesses, and scores bullseyes', () => {
  const sampleItems = [
    { ...FALLBACK_CATALOG[0], marketPrice: 200.0 },
    { ...FALLBACK_CATALOG[10], marketPrice: 60.0 },
  ];

  const game = new PokePriceGame(makePlayers(2), sampleItems, 'fallback', {
    totalRounds: 2,
    countdownMs: 0,
    roundMs: 40_000,
    revealMs: 0,
  });

  try {
    game.startNextRound();
    let state = game.getState();
    assert.equal(state.phase, 'guessing');
    assert.equal(state.roundNumber, 1);

    // Player 1: far low ($100 vs $200 -> 50% off -> far + higher)
    const g1 = game.submitGuess('p-1', 100);
    assert.equal(g1.ok, true);
    if (g1.ok) {
      assert.equal(g1.data.clue.temp, 'far');
      assert.equal(g1.data.clue.dir, 'higher');
      assert.equal(g1.data.solved, false);
    }

    // Broadcast state masks dollar amounts while guessing is active!
    state = game.getState();
    const p1Public = state.players.find((p) => p.playerId === 'p-1')!;
    assert.equal(p1Public.currentGuesses[0].temp, 'far');
    assert.equal(p1Public.currentGuesses[0].dir, 'higher');
    assert.equal(p1Public.currentGuesses[0].amount, 0);

    // Player 1: close high ($230 vs $200 -> 15% off -> close + lower)
    const g2 = game.submitGuess('p-1', 230);
    assert.equal(g2.ok, true);
    if (g2.ok) {
      assert.equal(g2.data.clue.temp, 'close');
      assert.equal(g2.data.clue.dir, 'lower');
      assert.equal(g2.data.solved, false);
    }

    // Player 1: bullseye within 5% ($206 vs $200 -> 3% off -> hit!)
    const g3 = game.submitGuess('p-1', 206);
    assert.equal(g3.ok, true);
    if (g3.ok) {
      assert.equal(g3.data.clue.temp, 'hit');
      assert.equal(g3.data.clue.dir, 'exact');
      assert.equal(g3.data.solved, true);
      assert.ok(g3.data.pointsAwarded > 750);
    }

    // Player 2 makes 1 close guess ($180) then round times out -> gets partial accuracy credit
    assert.equal(game.submitGuess('p-2', 180).ok, true);
    game.finishRound();

    state = game.getState();
    assert.equal(state.phase, 'round_result');
    assert.equal(state.lastReveal?.marketPrice, 200);
    const p1After = state.players.find((p) => p.playerId === 'p-1')!;
    const p2After = state.players.find((p) => p.playerId === 'p-2')!;
    assert.equal(p1After.itemsSolved, 1);
    assert.ok(p1After.score > p2After.score);
    assert.ok(p2After.lastRoundPoints > 0);
    assert.equal(p2After.lastRoundClosestGuess, 180);
  } finally {
    game.dispose();
  }
});

test('RoomManager launches, restarts, and cleanly exits poke-price', () => {
  const offlineCatalog = new TcgCsvCatalogService((async () => {
    throw new Error('offline');
  }) as unknown as typeof fetch);

  const manager = new RoomManager(() => 0.3, undefined, offlineCatalog);
  const { room } = manager.createRoom('host-1');
  manager.joinRoom('p-1', { code: room.code, name: 'Ash', avatarId: 'fox' });

  const launched = manager.launchGame(room.code, 'poke-price');
  assert.equal(launched.ok, true);
  if (launched.ok) {
    assert.equal(launched.room.activeMinigameId, 'poke-price');
    assert.ok(launched.room.pokePrice);
    assert.equal(launched.room.pokePrice.totalRounds, 5);
  }

  assert.equal(manager.restartPokePrice(room.code).ok, true);
  const back = manager.returnToLobby(room.code, false);
  assert.equal(back.ok, true);
  if (back.ok) {
    assert.equal(back.room.pokePrice, null);
  }
});
