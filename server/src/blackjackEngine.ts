import type {
  BlackjackPlayerState,
  BlackjackState,
  CardRank,
  CardSuit,
  GamblingSubMode,
  Player,
  PlayingCard,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

const SUITS: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: CardRank[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const STARTING_BANKROLL = 1000;
const TARGET_BANKROLL = 2000;
const POT_SHOWDOWN_ANTE = 200;

export function createDeck(rng: () => number, decks = 4): PlayingCard[] {
  const shoe: PlayingCard[] = [];
  for (let d = 0; d < decks; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        shoe.push({ rank, suit });
      }
    }
  }
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
  }
  return shoe;
}

export function evaluateBlackjackHand(cards: PlayingCard[]): { value: number; isSoft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 'A') {
      total += 11;
      aces += 1;
    } else if (c.rank === 'K' || c.rank === 'Q' || c.rank === 'J') {
      total += 10;
    } else {
      total += Number(c.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return { value: total, isSoft: aces > 0 };
}

export class BlackjackGame implements ManagedMinigameEngine {
  readonly kind = 'blackjack' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly timerMultiplier: number;
  private readonly players = new Map<string, BlackjackPlayerState>();

  private shoe: PlayingCard[] = [];
  private phase: BlackjackState['phase'] = 'mode_select';
  private mode: GamblingSubMode = 'target_race';
  private totalRounds = 4;
  private roundNumber = 0;
  private pot = 0;
  private roundSummary: string | null = null;
  private dealerHand: PlayingCard[] = [];
  private phaseStartedAt = 0;
  private phaseEndsAt = 0;
  private phaseDurationMs = 0;
  private winnerIds: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pendingNext: (() => void) | null = null;
  private disposed = false;

  constructor(players: Player[], options: EngineCallbacks = {}) {
    this.rng = options.rng ?? Math.random;
    this.now = options.now ?? Date.now;
    this.onStateChange = options.onStateChange;
    this.timerMultiplier = options.timerMultiplier ?? 1;
    this.shoe = createDeck(this.rng, 4);

    for (const p of players) {
      this.players.set(p.id, {
        playerId: p.id,
        name: p.name,
        avatarId: p.avatarId,
        connected: p.connected,
        bankroll: STARTING_BANKROLL,
        profit: 0,
        bet: 0,
        hand: [],
        handValue: 0,
        isSoft: false,
        status: 'betting',
        doubled: false,
        lastOutcome: null,
        lastDelta: 0,
        handsWon: 0,
      });
    }

    this.phaseStartedAt = this.now();
    this.emit();
  }

  private getCurrentMinBetForPlayer(bankroll: number): number {
    if (this.mode === 'pot_showdown') return Math.min(bankroll, POT_SHOWDOWN_ANTE);
    if (this.mode === 'turbo_knockout') {
      if (this.roundNumber <= 1) return Math.min(bankroll, 200);
      if (this.roundNumber === 2) return Math.min(bankroll, 400);
      return Math.min(bankroll, Math.max(10, Math.ceil(bankroll * 0.5)));
    }
    return Math.min(bankroll, 50);
  }

  private getDisplayedMinBet(): number {
    if (this.mode === 'pot_showdown') return POT_SHOWDOWN_ANTE;
    if (this.mode === 'turbo_knockout') {
      if (this.roundNumber <= 1) return 200;
      if (this.roundNumber === 2) return 400;
      return 500; // Final hand 50%+ stack
    }
    return 50;
  }

  private drawCard(): PlayingCard {
    if (this.shoe.length < 24) {
      this.shoe = createDeck(this.rng, 4);
    }
    return this.shoe.pop()!;
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.pendingNext = null;
  }

  private schedule(ms: number, fn: () => void): void {
    this.clearTimer();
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
    this.clearTimer();
    next?.();
  }

  private emit(): void {
    if (!this.disposed) this.onStateChange?.();
  }

  private startSelectedMode(mode: GamblingSubMode): void {
    this.mode = mode;
    this.totalRounds = mode === 'target_race' ? 4 : 3;
    this.roundNumber = 0;
    this.startBettingRound();
  }

  private startBettingRound(): void {
    // Check early target_race win before starting next hand
    if (this.mode === 'target_race') {
      const hitTarget = Array.from(this.players.values()).some(
        (p) => p.bankroll >= TARGET_BANKROLL
      );
      if (hitTarget) {
        this.finishGame();
        return;
      }
    }

    if (this.roundNumber >= this.totalRounds) {
      this.finishGame();
      return;
    }

    this.roundNumber += 1;
    this.dealerHand = [];
    this.pot = 0;
    this.roundSummary = null;

    for (const p of this.players.values()) {
      p.hand = [];
      p.handValue = 0;
      p.isSoft = false;
      p.bet = 0;
      p.doubled = false;
      p.lastOutcome = null;
      p.lastDelta = 0;
      p.status = p.bankroll > 0 ? 'betting' : 'sitting_out';
    }

    const activeBettors = Array.from(this.players.values()).filter((p) => p.status === 'betting');
    if (activeBettors.length === 0) {
      this.finishGame();
      return;
    }

    // Pot Showdown skips manual betting: auto-antes $200 into shared pot and deals immediately!
    if (this.mode === 'pot_showdown') {
      for (const p of activeBettors) {
        const ante = Math.min(p.bankroll, POT_SHOWDOWN_ANTE);
        p.bet = ante;
        p.bankroll -= ante;
        p.profit = p.bankroll - STARTING_BANKROLL;
        this.pot += ante;
        p.status = 'playing';
      }
      this.dealHand();
      return;
    }

    this.phase = 'betting';
    this.schedule(Math.round(12_000 * this.timerMultiplier), () => this.dealHand());
    this.emit();
  }

  private dealHand(): void {
    this.clearTimer();
    for (const p of this.players.values()) {
      if (p.status === 'betting') {
        const autoBet = this.getCurrentMinBetForPlayer(p.bankroll);
        if (autoBet > 0) {
          p.bet = autoBet;
          p.bankroll -= autoBet;
          p.profit = p.bankroll - STARTING_BANKROLL;
          p.status = 'playing';
        } else {
          p.status = 'sitting_out';
        }
      }
    }

    // Only deal Dealer cards in non-Pot-Showdown modes
    this.dealerHand = this.mode === 'pot_showdown' ? [] : [this.drawCard(), this.drawCard()];

    for (const p of this.players.values()) {
      if (p.status === 'playing') {
        p.hand = [this.drawCard(), this.drawCard()];
        const ev = evaluateBlackjackHand(p.hand);
        p.handValue = ev.value;
        p.isSoft = ev.isSoft;
        if (ev.value === 21) {
          p.status = 'blackjack';
        }
      }
    }

    this.phase = 'playing';
    const anyStillPlaying = Array.from(this.players.values()).some((p) => p.status === 'playing');
    if (!anyStillPlaying) {
      this.resolveDealerAndPayouts();
      return;
    }

    this.schedule(Math.round(20_000 * this.timerMultiplier), () => this.resolveDealerAndPayouts());
    this.emit();
  }

  private resolveDealerAndPayouts(): void {
    this.clearTimer();
    for (const p of this.players.values()) {
      if (p.status === 'playing') {
        p.status = 'stood';
      }
    }

    if (this.mode === 'pot_showdown') {
      // Closest-to-21 head-to-head! Highest non-bust hand wins the entire shared pot!
      const contenders = Array.from(this.players.values()).filter(
        (p) => p.status === 'stood' || p.status === 'blackjack'
      );
      if (contenders.length === 0) {
        // Everyone busted — refund antes
        for (const p of this.players.values()) {
          if (p.status === 'busted') {
            p.bankroll += p.bet;
            p.lastOutcome = 'push';
            p.lastDelta = 0;
            p.profit = p.bankroll - STARTING_BANKROLL;
          }
        }
        this.roundSummary = 'Everyone busted — antes refunded!';
      } else {
        const bestVal = Math.max(...contenders.map((p) => p.handValue));
        const winners = contenders.filter((p) => p.handValue === bestVal);
        const share = Math.floor(this.pot / winners.length);
        const winnerSet = new Set(winners.map((w) => w.playerId));

        for (const p of this.players.values()) {
          if (p.status === 'sitting_out') continue;
          if (winnerSet.has(p.playerId)) {
            p.bankroll += share;
            p.lastOutcome = bestVal === 21 ? 'blackjack' : 'win';
            p.lastDelta = share - p.bet;
            p.handsWon += 1;
          } else {
            p.lastOutcome = p.status === 'busted' ? 'bust' : 'lose';
            p.lastDelta = -p.bet;
          }
          p.profit = p.bankroll - STARTING_BANKROLL;
        }
        this.roundSummary = `${winners.map((w) => w.name).join(' & ')} won the $${this.pot} pot with ${bestVal}!`;
      }

      this.phase = 'round_result';
      this.schedule(4200, () => this.startBettingRound());
      this.emit();
      return;
    }

    this.phase = 'dealer_turn';
    const needDealerDraw = Array.from(this.players.values()).some(
      (p) => p.status === 'stood' || p.status === 'blackjack'
    );
    if (needDealerDraw) {
      while (evaluateBlackjackHand(this.dealerHand).value < 17) {
        this.dealerHand.push(this.drawCard());
      }
    }

    const dealerEval = evaluateBlackjackHand(this.dealerHand);
    const dealerBust = dealerEval.value > 21;
    const dealerNaturalBJ = this.dealerHand.length === 2 && dealerEval.value === 21;

    for (const p of this.players.values()) {
      if (p.status === 'sitting_out') continue;

      if (p.status === 'busted') {
        p.lastOutcome = 'bust';
        p.lastDelta = -p.bet;
      } else if (p.status === 'blackjack') {
        if (dealerNaturalBJ) {
          p.bankroll += p.bet;
          p.lastOutcome = 'push';
          p.lastDelta = 0;
        } else {
          const winProfit = Math.round(p.bet * 1.5);
          p.bankroll += p.bet + winProfit;
          p.lastOutcome = 'blackjack';
          p.lastDelta = winProfit;
          p.handsWon += 1;
        }
      } else if (dealerBust || p.handValue > dealerEval.value) {
        p.bankroll += p.bet * 2;
        p.lastOutcome = 'win';
        p.lastDelta = p.bet;
        p.handsWon += 1;
      } else if (p.handValue === dealerEval.value && !dealerNaturalBJ) {
        p.bankroll += p.bet;
        p.lastOutcome = 'push';
        p.lastDelta = 0;
      } else {
        p.lastOutcome = 'lose';
        p.lastDelta = -p.bet;
      }

      p.profit = p.bankroll - STARTING_BANKROLL;
    }

    this.phase = 'round_result';
    this.schedule(4200, () => this.startBettingRound());
    this.emit();
  }

  private finishGame(): void {
    this.clearTimer();
    this.phase = 'game_over';
    const sorted = this.getSortedPlayers();
    if (sorted.length > 0) {
      const top = sorted[0].bankroll;
      this.winnerIds = sorted.filter((p) => p.bankroll === top).map((p) => p.playerId);
    }
    this.phaseStartedAt = this.now();
    this.phaseDurationMs = 0;
    this.phaseEndsAt = this.phaseStartedAt;
    this.emit();
  }

  private getSortedPlayers(): BlackjackPlayerState[] {
    return Array.from(this.players.values())
      .map((p) => ({ ...p, hand: [...p.hand] }))
      .sort((a, b) => b.bankroll - a.bankroll || b.handsWon - a.handsWon || a.name.localeCompare(b.name));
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
    const player = this.players.get(playerId);
    if (!player) return { ok: false, error: 'Player not in match.' };

    if (action === 'bet') {
      if (this.phase !== 'betting') return { ok: false, error: 'Betting is closed.' };
      if (player.status !== 'betting') return { ok: false, error: 'Bet already locked in.' };
      const minBet = this.getCurrentMinBetForPlayer(player.bankroll);
      const amount = Math.round(Number(data?.amount));
      if (!Number.isFinite(amount) || amount < minBet || amount > player.bankroll) {
        return { ok: false, error: `Bet must be between $${minBet} and $${player.bankroll}.` };
      }
      player.bet = amount;
      player.bankroll -= amount;
      player.profit = player.bankroll - STARTING_BANKROLL;
      player.status = 'playing';

      const allLocked = Array.from(this.players.values())
        .filter((p) => p.connected && p.status !== 'sitting_out')
        .every((p) => p.status !== 'betting');
      if (allLocked) {
        this.dealHand();
      } else {
        this.emit();
      }
      return { ok: true };
    }

    if (this.phase !== 'playing') return { ok: false, error: 'Not in play phase.' };
    if (player.status !== 'playing') return { ok: false, error: 'Your hand is already finished.' };

    if (action === 'hit') {
      player.hand.push(this.drawCard());
      const ev = evaluateBlackjackHand(player.hand);
      player.handValue = ev.value;
      player.isSoft = ev.isSoft;
      if (ev.value > 21) player.status = 'busted';
      else if (ev.value === 21) player.status = 'stood';
    } else if (action === 'stand') {
      player.status = 'stood';
    } else if (action === 'double') {
      if (this.mode === 'pot_showdown') {
        return { ok: false, error: 'Double Down is disabled in Pot Showdown.' };
      }
      if (player.hand.length !== 2) return { ok: false, error: 'Can only double on first 2 cards.' };
      if (player.bankroll < player.bet) return { ok: false, error: 'Not enough chips to double.' };
      player.bankroll -= player.bet;
      player.bet *= 2;
      player.doubled = true;
      player.profit = player.bankroll - STARTING_BANKROLL;
      player.hand.push(this.drawCard());
      const ev = evaluateBlackjackHand(player.hand);
      player.handValue = ev.value;
      player.isSoft = ev.isSoft;
      player.status = ev.value > 21 ? 'busted' : 'stood';
    } else {
      return { ok: false, error: 'Unknown action.' };
    }

    const anyStillPlaying = Array.from(this.players.values()).some(
      (p) => p.connected && p.status === 'playing'
    );
    if (!anyStillPlaying) {
      this.resolveDealerAndPayouts();
    } else {
      this.emit();
    }
    return { ok: true };
  }

  syncPlayers(players: Player[]): void {
    const map = new Map(players.map((p) => [p.id, p]));
    for (const [id, existing] of this.players.entries()) {
      const live = map.get(id);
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

  getState(): BlackjackState {
    const hideHole = this.phase === 'playing' && this.dealerHand.length >= 2;
    const visibleDealer = hideHole ? [this.dealerHand[0]] : [...this.dealerHand];
    const dealerEval = evaluateBlackjackHand(visibleDealer);

    return {
      phase: this.phase,
      mode: this.mode,
      targetBankroll: this.mode === 'target_race' ? TARGET_BANKROLL : null,
      minBet: this.getDisplayedMinBet(),
      pot: this.pot,
      roundNumber: this.roundNumber,
      totalRounds: this.totalRounds,
      startingBankroll: STARTING_BANKROLL,
      dealerHand: visibleDealer,
      dealerHiddenCount: hideHole ? this.dealerHand.length - 1 : 0,
      dealerValue: dealerEval.value,
      roundSummary: this.roundSummary,
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      phaseDurationMs: this.phaseDurationMs,
      serverNow: this.now(),
      players: this.getSortedPlayers(),
      winnerIds: [...this.winnerIds],
    };
  }

  getCompletionOutcome(): MinigameCompletionOutcome | null {
    if (this.phase !== 'game_over') return null;
    const sorted = this.getSortedPlayers();
    const top = sorted[0];
    return {
      winnerIds: [...this.winnerIds],
      orderedPlayers: sorted.map((p) => ({
        playerId: p.playerId,
        name: p.name,
        avatarId: p.avatarId,
        score: p.bankroll,
      })),
      winningDetail: top
        ? `$${top.bankroll.toLocaleString()} (${top.profit >= 0 ? '+' : ''}$${top.profit})`
        : null,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimer();
  }
}
