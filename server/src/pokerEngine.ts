import type {
  CardRank,
  GamblingSubMode,
  Player,
  PlayingCard,
  PokerPlayerState,
  PokerPrivateState,
  PokerState,
  PokerStreet,
} from '@friends-box/shared';
import { createDeck } from './blackjackEngine.js';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

const STARTING_CHIPS = 1000;
const TARGET_CHIPS = 2000;

const TURBO_BLIND_LEVELS: Array<[number, number]> = [
  [50, 100],
  [100, 200],
  [250, 500],
  [500, 1000],
];

const RANK_VALUE: Record<CardRank, number> = {
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};

export interface EvaluatedHand {
  category: number;
  tiebreakers: number[];
  name: string;
}

export function compareHands(a: EvaluatedHand, b: EvaluatedHand): number {
  if (a.category !== b.category) return a.category - b.category;
  const len = Math.max(a.tiebreakers.length, b.tiebreakers.length);
  for (let i = 0; i < len; i++) {
    const diff = (a.tiebreakers[i] ?? 0) - (b.tiebreakers[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function evaluateFiveCards(cards: PlayingCard[]): EvaluatedHand {
  const vals = cards.map((c) => RANK_VALUE[c.rank]).sort((a, b) => b - a);
  const suits = cards.map((c) => c.suit);
  const isFlush = suits.every((s) => s === suits[0]);

  const counts = new Map<number, number>();
  for (const v of vals) counts.set(v, (counts.get(v) ?? 0) + 1);
  const groups = Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  const uniqueVals = Array.from(new Set(vals)).sort((a, b) => b - a);
  let straightHigh = 0;
  if (uniqueVals.length === 5) {
    if (uniqueVals[0] - uniqueVals[4] === 4) {
      straightHigh = uniqueVals[0];
    } else if (
      uniqueVals[0] === 14 &&
      uniqueVals[1] === 5 &&
      uniqueVals[2] === 4 &&
      uniqueVals[3] === 3 &&
      uniqueVals[4] === 2
    ) {
      straightHigh = 5;
    }
  }

  if (isFlush && straightHigh === 14) {
    return { category: 9, tiebreakers: [14], name: 'Royal Flush' };
  }
  if (isFlush && straightHigh > 0) {
    return { category: 8, tiebreakers: [straightHigh], name: 'Straight Flush' };
  }
  if (groups[0][1] === 4) {
    return { category: 7, tiebreakers: [groups[0][0], groups[1][0]], name: 'Four of a Kind' };
  }
  if (groups[0][1] === 3 && groups[1][1] === 2) {
    return { category: 6, tiebreakers: [groups[0][0], groups[1][0]], name: 'Full House' };
  }
  if (isFlush) {
    return { category: 5, tiebreakers: vals, name: 'Flush' };
  }
  if (straightHigh > 0) {
    return { category: 4, tiebreakers: [straightHigh], name: 'Straight' };
  }
  if (groups[0][1] === 3) {
    return {
      category: 3,
      tiebreakers: [groups[0][0], groups[1][0], groups[2][0]],
      name: 'Three of a Kind',
    };
  }
  if (groups[0][1] === 2 && groups[1][1] === 2) {
    return {
      category: 2,
      tiebreakers: [groups[0][0], groups[1][0], groups[2][0]],
      name: 'Two Pair',
    };
  }
  if (groups[0][1] === 2) {
    return {
      category: 1,
      tiebreakers: [groups[0][0], groups[1][0], groups[2][0], groups[3][0]],
      name: 'One Pair',
    };
  }
  return { category: 0, tiebreakers: vals, name: 'High Card' };
}

export function evaluateBestPokerHand(cards: PlayingCard[]): EvaluatedHand {
  if (cards.length < 5) {
    const vals = cards.map((c) => RANK_VALUE[c.rank]).sort((a, b) => b - a);
    const hasPair = vals.length >= 2 && vals[0] === vals[1];
    return {
      category: hasPair ? 1 : 0,
      tiebreakers: vals,
      name: hasPair ? 'Pocket Pair' : 'High Card',
    };
  }
  let best: EvaluatedHand | null = null;
  const n = cards.length;
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const ev = evaluateFiveCards([cards[a], cards[b], cards[c], cards[d], cards[e]]);
            if (!best || compareHands(ev, best) > 0) best = ev;
          }
        }
      }
    }
  }
  return best!;
}

interface InternalPokerPlayer extends PokerPlayerState {
  holeCards: PlayingCard[];
}

export class PokerGame implements ManagedMinigameEngine {
  readonly kind = 'poker' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly players: InternalPokerPlayer[] = [];

  private deck: PlayingCard[] = [];
  private phase: PokerState['phase'] = 'mode_select';
  private mode: GamblingSubMode = 'turbo_knockout';
  private totalHands = 4;
  private smallBlind = 50;
  private bigBlind = 100;
  private ante = 0;
  private street: PokerStreet = 'preflop';
  private handNumber = 0;
  private pot = 0;
  private currentBet = 0;
  private minRaise = 100;
  private dealerIndex = -1;
  private activeIndex = -1;
  private communityCards: PlayingCard[] = [];
  private lastSummary: string | null = null;
  private phaseStartedAt = 0;
  private phaseEndsAt = 0;
  private phaseDurationMs = 0;
  private winnerIds: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pendingNext: (() => void) | null = null;
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(players: Player[], options: EngineCallbacks = {}) {
    this.rng = options.rng ?? Math.random;
    this.now = options.now ?? Date.now;
    this.onStateChange = options.onStateChange;

    for (const p of players) {
      this.players.push({
        playerId: p.id,
        name: p.name,
        avatarId: p.avatarId,
        connected: p.connected,
        isBot: false,
        chips: STARTING_CHIPS,
        profit: 0,
        currentBet: 0,
        totalContribution: 0,
        folded: false,
        allIn: false,
        busted: false,
        hasActed: false,
        lastAction: null,
        revealedCards: null,
        bestHandName: null,
        wonLastPot: 0,
        holeCards: [],
      });
    }

    if (this.players.length === 1) {
      this.players.push({
        playerId: '__house_bot__',
        name: 'House Bot',
        avatarId: 'robot',
        connected: true,
        isBot: true,
        chips: STARTING_CHIPS,
        profit: 0,
        currentBet: 0,
        totalContribution: 0,
        folded: false,
        allIn: false,
        busted: false,
        hasActed: false,
        lastAction: null,
        revealedCards: null,
        bestHandName: null,
        wonLastPot: 0,
        holeCards: [],
      });
    }

    this.phaseStartedAt = this.now();
    this.emit();
  }

  private clearTimers(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.pendingNext = null;
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
  }

  private schedule(ms: number, fn: () => void): void {
    this.clearTimers();
    const now = this.now();
    this.phaseStartedAt = now;
    this.phaseDurationMs = ms;
    this.phaseEndsAt = now + ms;
    this.pendingNext = fn;
    this.timer = setTimeout(() => {
      if (this.disposed) return;
      const next = this.pendingNext;
      this.pendingNext = null;
      next?.();
    }, ms);
  }

  skipRound(): void {
    if (this.disposed || this.phase === 'game_over') return;
    if (this.phase === 'mode_select') {
      this.startSelectedMode(this.mode);
      return;
    }
    const next = this.pendingNext;
    this.clearTimers();
    next?.();
  }

  private emit(): void {
    if (!this.disposed) this.onStateChange?.();
  }

  private activeNonBusted(): InternalPokerPlayer[] {
    return this.players.filter((p) => !p.busted && p.chips > 0);
  }

  private nextSeatFrom(startIdx: number, predicate: (p: InternalPokerPlayer) => boolean): number {
    const n = this.players.length;
    for (let offset = 1; offset <= n; offset++) {
      const idx = (startIdx + offset) % n;
      if (predicate(this.players[idx])) return idx;
    }
    return -1;
  }

  private postForced(
    p: InternalPokerPlayer,
    amount: number,
    label: string,
    countsTowardBet: boolean
  ): void {
    const paid = Math.min(p.chips, amount);
    p.chips -= paid;
    if (countsTowardBet) p.currentBet += paid;
    p.totalContribution += paid;
    this.pot += paid;
    p.profit = p.chips - STARTING_CHIPS;
    if (p.chips === 0) p.allIn = true;
    p.lastAction = `${label} $${paid}`;
  }

  private startSelectedMode(mode: GamblingSubMode): void {
    this.mode = mode;
    this.handNumber = 0;
    if (mode === 'target_race') {
      this.totalHands = 5;
      this.smallBlind = 25;
      this.bigBlind = 50;
      this.ante = 0;
    } else if (mode === 'turbo_knockout') {
      this.totalHands = 4;
      this.smallBlind = 50;
      this.bigBlind = 100;
      this.ante = 0;
    } else {
      // pot_showdown: Big $250 flat ante into shared pot every hand, 3 fast hands!
      this.totalHands = 3;
      this.smallBlind = 25;
      this.bigBlind = 50;
      this.ante = 250;
    }
    this.startNextHand();
  }

  private startNextHand(): void {
    this.clearTimers();
    for (const p of this.players) {
      if (p.chips <= 0) p.busted = true;
    }

    if (this.mode === 'target_race') {
      const reachedTarget = this.players.some((p) => !p.isBot && p.chips >= TARGET_CHIPS);
      if (reachedTarget) {
        this.finishGame();
        return;
      }
    }

    const eligible = this.activeNonBusted();
    if (this.handNumber >= this.totalHands || eligible.length < 2) {
      this.finishGame();
      return;
    }

    this.handNumber += 1;

    if (this.mode === 'turbo_knockout') {
      const [sb, bb] =
        TURBO_BLIND_LEVELS[Math.min(this.handNumber - 1, TURBO_BLIND_LEVELS.length - 1)];
      this.smallBlind = sb;
      this.bigBlind = bb;
    }

    this.phase = 'playing';
    this.street = 'preflop';
    this.deck = createDeck(this.rng, 1);
    this.communityCards = [];
    this.pot = 0;
    this.currentBet = this.bigBlind;
    this.minRaise = this.bigBlind;
    this.lastSummary = null;

    for (const p of this.players) {
      p.currentBet = 0;
      p.totalContribution = 0;
      p.folded = p.busted;
      p.allIn = false;
      p.hasActed = false;
      p.lastAction = null;
      p.revealedCards = null;
      p.bestHandName = null;
      p.wonLastPot = 0;
      p.holeCards = p.busted ? [] : [this.deck.pop()!, this.deck.pop()!];
    }

    // Pot Showdown flat ante first
    if (this.ante > 0) {
      for (const p of eligible) {
        this.postForced(p, this.ante, 'Ante', false);
      }
    }

    this.dealerIndex = this.nextSeatFrom(this.dealerIndex, (p) => !p.busted);
    const sbIndex =
      eligible.length === 2
        ? this.dealerIndex
        : this.nextSeatFrom(this.dealerIndex, (p) => !p.busted);
    const bbIndex = this.nextSeatFrom(sbIndex, (p) => !p.busted);

    this.postForced(this.players[sbIndex], this.smallBlind, 'SB', true);
    this.postForced(this.players[bbIndex], this.bigBlind, 'BB', true);
    this.currentBet = Math.max(this.players[sbIndex].currentBet, this.players[bbIndex].currentBet);

    const firstToAct = this.nextSeatFrom(bbIndex, (p) => !p.folded && !p.allIn && !p.busted);
    if (firstToAct < 0) {
      this.runOutToShowdown();
      return;
    }

    this.setActiveTurn(firstToAct);
  }

  private setActiveTurn(idx: number): void {
    this.activeIndex = idx;
    const actor = this.players[idx];
    const turnMs = this.players.length >= 10 ? 12_000 : 18_000;
    this.schedule(turnMs, () => {
      if (this.phase !== 'playing' || this.activeIndex !== idx) return;
      const toCall = Math.max(0, this.currentBet - actor.currentBet);
      this.applyPlayerMove(actor.playerId, toCall === 0 ? 'check' : 'fold');
    });
    this.emit();

    if (actor.isBot) {
      this.botTimer = setTimeout(() => {
        if (this.disposed || this.phase !== 'playing' || this.activeIndex !== idx) return;
        const toCall = Math.max(0, this.currentBet - actor.currentBet);
        if (toCall === 0) {
          this.applyPlayerMove(
            actor.playerId,
            this.rng() < 0.25 && actor.chips >= this.bigBlind ? 'raise' : 'check',
            this.bigBlind
          );
        } else if (toCall <= actor.chips * 0.45 || this.rng() < 0.65) {
          this.applyPlayerMove(actor.playerId, 'call');
        } else {
          this.applyPlayerMove(actor.playerId, 'fold');
        }
      }, 800);
    }
  }

  private advanceStreetOrTurn(): void {
    const contenders = this.players.filter((p) => !p.folded && !p.busted);
    if (contenders.length <= 1) {
      this.awardPotToSingleWinner(contenders[0]);
      return;
    }

    const canAct = contenders.filter((p) => !p.allIn);
    const roundSettled =
      canAct.length === 0 ||
      (canAct.every((p) => p.hasActed && p.currentBet === this.currentBet) &&
        !(canAct.length === 1 && canAct[0].currentBet < this.currentBet));

    if (!roundSettled) {
      const nextIdx = this.nextSeatFrom(
        this.activeIndex,
        (p) => !p.folded && !p.allIn && !p.busted
      );
      if (nextIdx >= 0) {
        this.setActiveTurn(nextIdx);
        return;
      }
    }

    for (const p of this.players) {
      p.currentBet = 0;
      p.hasActed = false;
    }
    this.currentBet = 0;
    this.minRaise = this.bigBlind;

    if (this.street === 'preflop') {
      this.street = 'flop';
      this.communityCards.push(this.deck.pop()!, this.deck.pop()!, this.deck.pop()!);
    } else if (this.street === 'flop') {
      this.street = 'turn';
      this.communityCards.push(this.deck.pop()!);
    } else if (this.street === 'turn') {
      this.street = 'river';
      this.communityCards.push(this.deck.pop()!);
    } else {
      this.resolveShowdown();
      return;
    }

    if (contenders.filter((p) => !p.allIn).length < 2) {
      this.runOutToShowdown();
      return;
    }

    const nextPostFlop = this.nextSeatFrom(
      this.dealerIndex,
      (p) => !p.folded && !p.allIn && !p.busted
    );
    if (nextPostFlop < 0) {
      this.runOutToShowdown();
      return;
    }
    this.setActiveTurn(nextPostFlop);
  }

  private runOutToShowdown(): void {
    while (this.communityCards.length < 5) {
      this.communityCards.push(this.deck.pop()!);
    }
    this.resolveShowdown();
  }

  private awardPotToSingleWinner(winner: InternalPokerPlayer | undefined): void {
    this.clearTimers();
    this.activeIndex = -1;
    this.street = 'showdown';
    if (winner) {
      winner.chips += this.pot;
      winner.profit = winner.chips - STARTING_CHIPS;
      winner.wonLastPot = this.pot;
      this.lastSummary = `${winner.name} wins $${this.pot} (everyone else folded)!`;
    }
    this.phase = 'hand_result';
    this.schedule(4000, () => this.startNextHand());
    this.emit();
  }

  private resolveShowdown(): void {
    this.clearTimers();
    this.activeIndex = -1;
    this.street = 'showdown';

    const contenders = this.players.filter((p) => !p.folded && !p.busted);
    const evalMap = new Map<string, EvaluatedHand>();
    for (const p of contenders) {
      const ev = evaluateBestPokerHand([...p.holeCards, ...this.communityCards]);
      p.revealedCards = [...p.holeCards];
      p.bestHandName = ev.name;
      evalMap.set(p.playerId, ev);
    }

    // Proper multi-level side-pot calculation based on totalContribution
    const contribLevels = Array.from(
      new Set(
        this.players
          .filter((p) => p.totalContribution > 0)
          .map((p) => p.totalContribution)
      )
    ).sort((a, b) => a - b);

    let prevLevel = 0;
    const summaryParts: string[] = [];

    for (const level of contribLevels) {
      const slice = level - prevLevel;
      if (slice <= 0) continue;
      let slicePot = 0;
      for (const p of this.players) {
        if (p.totalContribution > prevLevel) {
          slicePot += Math.min(p.totalContribution - prevLevel, slice);
        }
      }
      prevLevel = level;
      if (slicePot <= 0) continue;

      const eligible = contenders.filter((p) => p.totalContribution >= level);
      if (eligible.length === 0) continue;

      let bestEval: EvaluatedHand | null = null;
      let sliceWinners: InternalPokerPlayer[] = [];
      for (const p of eligible) {
        const ev = evalMap.get(p.playerId)!;
        if (!bestEval || compareHands(ev, bestEval) > 0) {
          bestEval = ev;
          sliceWinners = [p];
        } else if (compareHands(ev, bestEval) === 0) {
          sliceWinners.push(p);
        }
      }

      if (sliceWinners.length > 0) {
        const share = Math.floor(slicePot / sliceWinners.length);
        let remainder = slicePot - share * sliceWinners.length;
        for (const w of sliceWinners) {
          const gain = share + (remainder > 0 ? 1 : 0);
          if (remainder > 0) remainder--;
          w.chips += gain;
          w.profit = w.chips - STARTING_CHIPS;
          w.wonLastPot += gain;
        }
        summaryParts.push(
          `${sliceWinners.map((w) => w.name).join(' & ')} won $${slicePot} (${bestEval?.name ?? 'Best Hand'})`
        );
      }
    }

    if (summaryParts.length > 0) {
      this.lastSummary = summaryParts.join(' • ');
    }

    this.phase = 'hand_result';
    this.schedule(4800, () => this.startNextHand());
    this.emit();
  }

  private applyPlayerMove(
    playerId: string,
    action: string,
    raiseAmount?: number
  ): { ok: true } | { ok: false; error: string } {
    if (this.phase !== 'playing') return { ok: false, error: 'Hand is not active.' };
    const actor = this.players[this.activeIndex];
    if (!actor || actor.playerId !== playerId) {
      return { ok: false, error: 'Wait for your turn.' };
    }

    const toCall = Math.max(0, this.currentBet - actor.currentBet);

    if (action === 'fold') {
      actor.folded = true;
      actor.hasActed = true;
      actor.lastAction = 'Fold';
    } else if (action === 'check') {
      if (toCall > 0) return { ok: false, error: `Cannot check — $${toCall} to call.` };
      actor.hasActed = true;
      actor.lastAction = 'Check';
    } else if (action === 'call') {
      const paid = Math.min(actor.chips, toCall);
      actor.chips -= paid;
      actor.currentBet += paid;
      actor.totalContribution += paid;
      this.pot += paid;
      actor.profit = actor.chips - STARTING_CHIPS;
      actor.hasActed = true;
      if (actor.chips === 0) {
        actor.allIn = true;
        actor.lastAction = 'All-In';
      } else {
        actor.lastAction = paid === 0 ? 'Check' : `Call $${paid}`;
      }
    } else if (action === 'raise' || action === 'all_in') {
      const desiredAdd =
        action === 'all_in'
          ? actor.chips
          : Math.max(toCall + this.minRaise, Math.round(Number(raiseAmount ?? toCall + this.bigBlind)));
      const paid = Math.min(actor.chips, desiredAdd);
      if (paid <= 0) return { ok: false, error: 'No chips left to raise.' };
      const newBet = actor.currentBet + paid;
      const raiseDelta = newBet - this.currentBet;
      if (raiseDelta > 0) {
        this.minRaise = Math.max(this.minRaise, raiseDelta);
        this.currentBet = newBet;
        for (const p of this.players) {
          if (p.playerId !== actor.playerId && !p.folded && !p.allIn) {
            p.hasActed = false;
          }
        }
      }
      actor.chips -= paid;
      actor.currentBet = newBet;
      actor.totalContribution += paid;
      this.pot += paid;
      actor.profit = actor.chips - STARTING_CHIPS;
      actor.hasActed = true;
      if (actor.chips === 0) {
        actor.allIn = true;
        actor.lastAction = `All-In ($${newBet})`;
      } else {
        actor.lastAction = `Raise to $${newBet}`;
      }
    } else {
      return { ok: false, error: 'Unknown poker action.' };
    }

    this.advanceStreetOrTurn();
    return { ok: true };
  }

  private finishGame(): void {
    this.clearTimers();
    this.phase = 'game_over';
    this.activeIndex = -1;
    const humans = this.players.filter((p) => !p.isBot);
    const pool = humans.length > 0 ? humans : this.players;
    const sorted = [...pool].sort((a, b) => b.chips - a.chips || a.name.localeCompare(b.name));
    if (sorted.length > 0) {
      const top = sorted[0].chips;
      this.winnerIds = sorted.filter((p) => p.chips === top).map((p) => p.playerId);
    }
    this.phaseStartedAt = this.now();
    this.phaseDurationMs = 0;
    this.phaseEndsAt = this.phaseStartedAt;
    this.emit();
  }

  handleAction(
    playerId: string | null,
    isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string } {
    if (action === 'select_mode') {
      if (!isHostOrVip) return { ok: false, error: 'Only Host or VIP can choose mode.' };
      if (this.phase !== 'mode_select') return { ok: false, error: 'Match already started.' };
      const m = data?.mode;
      if (m === 'target_race' || m === 'turbo_knockout' || m === 'pot_showdown') {
        this.mode = m;
        this.emit();
        return { ok: true };
      }
      return { ok: false, error: 'Invalid mode.' };
    }

    if (action === 'start') {
      if (!isHostOrVip) return { ok: false, error: 'Only Host or VIP can start.' };
      if (this.phase !== 'mode_select') return { ok: false, error: 'Match already started.' };
      const m = data?.mode;
      const chosen: GamblingSubMode =
        m === 'target_race' || m === 'turbo_knockout' || m === 'pot_showdown' ? m : this.mode;
      this.startSelectedMode(chosen);
      return { ok: true };
    }

    if (!playerId) return { ok: false, error: 'Player required.' };
    return this.applyPlayerMove(
      playerId,
      action,
      data?.amount !== undefined ? Number(data.amount) : undefined
    );
  }

  syncPlayers(players: Player[]): void {
    const map = new Map(players.map((p) => [p.id, p]));
    for (const existing of this.players) {
      if (existing.isBot) continue;
      const live = map.get(existing.playerId);
      if (live) {
        existing.name = live.name;
        existing.avatarId = live.avatarId;
        existing.connected = live.connected;
      } else {
        existing.connected = false;
      }
    }
    this.emit();
  }

  getPrivateState(playerId: string): PokerPrivateState | null {
    const p = this.players.find((pl) => pl.playerId === playerId);
    if (!p) return null;
    const combined = [...p.holeCards, ...this.communityCards];
    const currentBestHand =
      combined.length >= 2 ? evaluateBestPokerHand(combined).name : null;
    return {
      minigameId: 'poker',
      holeCards: [...p.holeCards],
      currentBestHand,
    };
  }

  getState(): PokerState {
    return {
      phase: this.phase,
      mode: this.mode,
      targetChips: this.mode === 'target_race' ? TARGET_CHIPS : null,
      ante: this.ante,
      street: this.street,
      handNumber: this.handNumber,
      totalHands: this.totalHands,
      startingChips: STARTING_CHIPS,
      smallBlind: this.smallBlind,
      bigBlind: this.bigBlind,
      pot: this.pot,
      currentBet: this.currentBet,
      minRaise: this.minRaise,
      dealerIndex: Math.max(0, this.dealerIndex),
      activePlayerId:
        this.phase === 'playing' && this.activeIndex >= 0
          ? this.players[this.activeIndex]?.playerId ?? null
          : null,
      communityCards: [...this.communityCards],
      lastSummary: this.lastSummary,
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      phaseDurationMs: this.phaseDurationMs,
      serverNow: this.now(),
      players: this.players.map(({ holeCards: _hc, ...rest }) => ({
        ...rest,
        revealedCards: rest.revealedCards ? [...rest.revealedCards] : null,
      })),
      winnerIds: [...this.winnerIds],
    };
  }

  getCompletionOutcome(): MinigameCompletionOutcome | null {
    if (this.phase !== 'game_over') return null;
    const humans = this.players
      .filter((p) => !p.isBot)
      .sort((a, b) => b.chips - a.chips || a.name.localeCompare(b.name));
    const top = humans[0];
    return {
      winnerIds: [...this.winnerIds],
      orderedPlayers: humans.map((p) => ({
        playerId: p.playerId,
        name: p.name,
        avatarId: p.avatarId,
        score: p.chips,
      })),
      winningDetail: top ? `$${top.chips.toLocaleString()} chips` : null,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimers();
  }
}
