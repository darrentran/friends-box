import type {
  Player,
  VibeCheckPlayerState,
  VibeCheckPrivateState,
  VibeCheckState,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

const COUNTDOWN_MS = 2400;
const CLUE_BASE_MS = 24_000;
const GUESSING_BASE_MS = 22_000;
const RESULT_MS = 5200;

interface SpectrumPair {
  left: string;
  right: string;
  soloClues?: Array<{ target: number; clue: string }>;
}

const SPECTRUM_PAIRS: readonly SpectrumPair[] = [
  {
    left: 'Cold',
    right: 'Hot',
    soloClues: [
      { target: 15, clue: 'Ice cubes in January' },
      { target: 52, clue: 'Lukewarm bathwater' },
      { target: 88, clue: 'Fresh out of the oven pizza roof burn' },
    ],
  },
  {
    left: 'Underrated',
    right: 'Overrated',
    soloClues: [
      { target: 18, clue: 'A good afternoon nap' },
      { target: 55, clue: 'Avocado toast' },
      { target: 86, clue: 'Paying $14 for airport water' },
    ],
  },
  {
    left: 'Good First Date',
    right: 'Terrible First Date',
    soloClues: [
      { target: 16, clue: 'Mini golf and ice cream' },
      { target: 58, clue: 'IKEA furniture shopping' },
      { target: 90, clue: 'Helping them move apartments' },
    ],
  },
  {
    left: 'Harmless',
    right: 'Deadly',
    soloClues: [
      { target: 12, clue: 'A fluffy golden retriever puppy' },
      { target: 48, clue: 'Stepping on a LEGO barefoot' },
      { target: 87, clue: 'A hangry hippopotamus' },
    ],
  },
  {
    left: 'Snack',
    right: 'Full Meal',
    soloClues: [
      { target: 14, clue: 'Three almonds' },
      { target: 52, clue: 'Two slices of Costco pizza' },
      { target: 89, clue: 'Thanksgiving dinner with seconds' },
    ],
  },
  {
    left: 'Guilty Pleasure',
    right: 'High Art',
    soloClues: [
      { target: 18, clue: 'Reality dating TV drama' },
      { target: 50, clue: 'Shrek 2 soundtrack' },
      { target: 88, clue: 'The Sistine Chapel ceiling' },
    ],
  },
  {
    left: 'Boring',
    right: 'Chaotic',
    soloClues: [
      { target: 14, clue: 'Watching paint dry in silence' },
      { target: 55, clue: 'Monopoly after 11 PM' },
      { target: 90, clue: 'Mario Kart Rainbow Road on 200cc' },
    ],
  },
  {
    left: 'Cheap',
    right: 'Priceless',
    soloClues: [
      { target: 15, clue: 'A single ketchup packet' },
      { target: 50, clue: 'A really nice mechanical keyboard' },
      { target: 90, clue: 'The Mona Lisa' },
    ],
  },
  {
    left: 'Normal Pet',
    right: 'Illegal Pet',
    soloClues: [
      { target: 12, clue: 'Tabby cat' },
      { target: 52, clue: 'Pet miniature pig' },
      { target: 88, clue: 'Full-grown Bengal tiger' },
    ],
  },
  {
    left: 'Quiet',
    right: 'Deafening',
    soloClues: [
      { target: 16, clue: 'Whispering in a library' },
      { target: 54, clue: 'Opening a bag of chips at midnight' },
      { target: 90, clue: 'Front row at a rock concert' },
    ],
  },
  {
    left: 'Soft',
    right: 'Hard',
    soloClues: [
      { target: 12, clue: 'Fresh marshmallow' },
      { target: 50, clue: 'Cold butter straight from the fridge' },
      { target: 90, clue: 'Diamond anvil' },
    ],
  },
  {
    left: 'Healthy',
    right: 'Unhealthy',
    soloClues: [
      { target: 14, clue: 'Steamed broccoli and salmon' },
      { target: 52, clue: 'Granola bar dipped in chocolate' },
      { target: 88, clue: 'Deep-fried stick of butter' },
    ],
  },
  {
    left: 'Weak Superpower',
    right: 'Overpowered Superpower',
    soloClues: [
      { target: 16, clue: 'Always knowing which way is north' },
      { target: 54, clue: 'Talking to squirrels' },
      { target: 90, clue: 'Stopping time at will' },
    ],
  },
  {
    left: 'Useless in a Zombie Apocalypse',
    right: 'Essential in a Zombie Apocalypse',
    soloClues: [
      { target: 15, clue: 'A scented candle' },
      { target: 50, clue: 'A mountain bike' },
      { target: 89, clue: 'A water purifier and crossbow' },
    ],
  },
  {
    left: 'Relaxing',
    right: 'Stressful',
    soloClues: [
      { target: 14, clue: 'Hammock by the beach' },
      { target: 52, clue: 'Parallel parking with an audience' },
      { target: 88, clue: '1% phone battery with no charger' },
    ],
  },
  { left: 'Smells Terrible', right: 'Smells Heavenly' },
  { left: 'Kid-Friendly', right: 'Adults Only' },
  { left: 'Dry', right: 'Soggy' },
  { left: 'Old School', right: 'Futuristic' },
  { left: 'Tiny', right: 'Colossal' },
  { left: 'Slow', right: 'Lightning Fast' },
  { left: 'Cringe', right: 'Iconic' },
  { left: 'Easy to Learn', right: 'Impossible to Master' },
  { left: 'Bad Gift', right: 'Best Gift Ever' },
  { left: 'Forgets Easily', right: 'Never Forgives' },
  { left: 'Morning Person', right: 'Night Owl' },
  { left: 'Sweet', right: 'Savory' },
  { left: 'Low Maintenance', right: 'High Maintenance' },
  { left: 'Totally Legal', right: 'Feels Illegal' },
  { left: 'Plain', right: 'Fancy' },
  { left: 'Scary', right: 'Adorable' },
  { left: 'Fragile', right: 'Indestructible' },
  { left: 'Common', right: 'Once in a Lifetime' },
  { left: 'Lazy', right: 'Overachiever' },
  { left: 'Introvert Dream', right: 'Extrovert Dream' },
  { left: 'Terrible Movie Villain', right: 'Best Movie Villain' },
  { left: 'Unpopular Opinion', right: 'Universal Truth' },
  { left: 'Good Pizza Topping', right: 'Crime Against Pizza' },
  { left: 'Casual Outfit', right: 'Red Carpet Gown' },
  { left: 'Temporary Trend', right: 'Timeless Classic' },
  { left: 'Polite', right: 'Rude' },
  { left: 'Skill', right: 'Pure Luck' },
  { left: 'Awkward Silence', right: 'Oversharing' },
  { left: 'Needs Ketchup', right: 'Ruined by Ketchup' },
  { left: 'Safe Bet', right: 'Total Gamble' },
  { left: 'Main Character', right: 'NPC Energy' },
  { left: 'Good Excuse', right: 'Obvious Lie' },
  { left: 'Trash', right: 'Treasure' },
  { left: 'Worst Chore', right: 'Strangely Satisfying Chore' },
  { left: 'Lighthearted', right: 'Existential Crisis' },
  { left: 'Trustworthy', right: 'Shady' },
  { left: 'Small Talk', right: '3 AM Deep Convo' },
  { left: 'Bad Road Trip Song', right: 'Ultimate Sing-Along Anthem' },
  { left: 'Spontaneous', right: 'Color-Coded Spreadsheet' },
  { left: 'Mild', right: 'Melt-Your-Face Spicy' },
  { left: 'Messy', right: 'Spotless' },
  { left: 'Fiction', right: 'Sounds Fake But Is Real' },
  { left: 'Zero Effort', right: 'Way Too Much Effort' },
  { left: 'Bad Roommate Habit', right: 'Dream Roommate Habit' },
  { left: 'Underpriced', right: 'Total Rip-Off' },
  { left: 'Calm Debate', right: 'Friendship Ruiner' },
  { left: 'Cozy', right: 'Sterile' },
  { left: 'Forgettable', right: 'Lives Rent-Free in Your Head' },
  { left: 'Worst Ice Cream Flavor', right: 'Elite Ice Cream Flavor' },
];

export class VibeCheckGame implements ManagedMinigameEngine {
  readonly kind = 'vibe-check' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly timerMultiplier: number;
  private readonly players = new Map<string, VibeCheckPlayerState>();
  private readonly playerOrder: string[] = [];
  private readonly totalRounds: number;
  private readonly hasVibeBotFinale: boolean;
  private readonly deck: SpectrumPair[];

  private phase: VibeCheckState['phase'] = 'countdown';
  private roundIndex = 0;
  private psychicCursor = 0;
  private psychicId: string | null = null;
  private psychicName: string | null = null;
  private currentPair: SpectrumPair = SPECTRUM_PAIRS[0];
  private secretTarget = 50;
  private clueText: string | null = null;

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

    for (const p of players) {
      this.players.set(p.id, {
        playerId: p.id,
        name: p.name,
        avatarId: p.avatarId,
        connected: p.connected,
        score: 0,
        lockedGuess: null,
        lastRoundPoints: 0,
        lastZone: null,
      });
      this.playerOrder.push(p.id);
    }

    // Round fairness & anti-sandbagging:
    // - 1 player (solo): 4 Vibe Bot rounds
    // - 2 players: 4 rounds (2 turns each as Psychic)
    // - 3-5 players: players.length human Psychic rounds + 1 Final Vibe Bot Round
    // - 6+ players: 5 human Psychic rounds + 1 Final Vibe Bot Round (6 total)
    if (players.length <= 2) {
      this.totalRounds = 4;
      this.hasVibeBotFinale = false;
    } else if (players.length <= 5) {
      this.totalRounds = players.length + 1;
      this.hasVibeBotFinale = true;
    } else {
      this.totalRounds = 6;
      this.hasVibeBotFinale = true;
    }

    // Shuffle pairs; prioritize pairs with curated soloClues for all Vibe Bot rounds
    const withSolo = SPECTRUM_PAIRS.filter((p) => p.soloClues && p.soloClues.length > 0);
    const others = SPECTRUM_PAIRS.filter((p) => !p.soloClues || p.soloClues.length === 0);
    const shuffle = <T,>(arr: T[]): T[] => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    if (players.length <= 1) {
      this.deck = [...shuffle(withSolo), ...shuffle(others)].slice(0, this.totalRounds);
    } else if (this.hasVibeBotFinale) {
      const shuffledSolo = shuffle(withSolo);
      const finalePair = shuffledSolo[0];
      const remainingPool = shuffle(
        SPECTRUM_PAIRS.filter((p) => p !== finalePair)
      );
      this.deck = [
        ...remainingPool.slice(0, this.totalRounds - 1),
        finalePair,
      ];
    } else {
      this.deck = shuffle([...SPECTRUM_PAIRS]).slice(0, this.totalRounds);
    }

    this.currentPair = this.deck[0] ?? SPECTRUM_PAIRS[0];
    this.phase = 'countdown';
    this.schedule(COUNTDOWN_MS, () => this.startRound(0));
    this.emit();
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

  private emit(): void {
    if (!this.disposed) this.onStateChange?.();
  }

  private pickNextPsychic(): VibeCheckPlayerState | null {
    const connected = this.playerOrder
      .map((id) => this.players.get(id))
      .filter((p): p is VibeCheckPlayerState => Boolean(p && p.connected));

    // Solo fallback: when 0 or 1 connected players, use Vibe Bot so the solo player can guess immediately
    if (connected.length <= 1) {
      return null;
    }

    // Rotate cleanly through playerOrder, skipping disconnected players
    for (let offset = 0; offset < this.playerOrder.length; offset++) {
      const idx = (this.psychicCursor + offset) % this.playerOrder.length;
      const candidate = this.players.get(this.playerOrder[idx]);
      if (candidate && candidate.connected) {
        this.psychicCursor = (idx + 1) % this.playerOrder.length;
        return candidate;
      }
    }

    return connected[0] ?? null;
  }

  private randomTarget(): number {
    return Math.floor(this.rng() * 71) + 15; // 15..85 so edge zones never clip off the dial
  }

  private clampTarget(val: number): number {
    return Math.max(15, Math.min(85, Math.round(val)));
  }

  private pickFallbackClue(pair: SpectrumPair, target: number): { target: number; clue: string } {
    if (pair.soloClues && pair.soloClues.length > 0) {
      let best = pair.soloClues[0];
      let bestDist = Math.abs(this.clampTarget(best.target) - target);
      for (const entry of pair.soloClues) {
        const dist = Math.abs(this.clampTarget(entry.target) - target);
        if (dist < bestDist) {
          best = entry;
          bestDist = dist;
        }
      }
      return {
        target: this.clampTarget(best.target),
        clue: best.clue,
      };
    }

    const clamped = this.clampTarget(target);
    const clue =
      clamped < 28
        ? `Strongly ${pair.left}`
        : clamped < 44
          ? `Leaning ${pair.left}`
          : clamped <= 56
            ? 'Right down the middle'
            : clamped <= 72
              ? `Leaning ${pair.right}`
              : `Strongly ${pair.right}`;
    return { target: clamped, clue };
  }

  private startRound(idx: number): void {
    this.roundIndex = idx;
    this.currentPair = this.deck[idx] ?? SPECTRUM_PAIRS[idx % SPECTRUM_PAIRS.length];
    this.clueText = null;

    for (const p of this.players.values()) {
      p.lockedGuess = null;
      p.lastRoundPoints = 0;
      p.lastZone = null;
    }

    const isVibeBotFinale = this.hasVibeBotFinale && idx === this.totalRounds - 1;
    const psychic = isVibeBotFinale ? null : this.pickNextPsychic();
    if (!psychic) {
      // Vibe Bot round (solo fallback OR Final Vibe Bot Round so everyone guesses simultaneously)
      this.psychicId = null;
      this.psychicName = 'Vibe Bot';
      if (this.currentPair.soloClues && this.currentPair.soloClues.length > 0) {
        const picked =
          this.currentPair.soloClues[Math.floor(this.rng() * this.currentPair.soloClues.length)];
        this.secretTarget = this.clampTarget(picked.target);
        this.clueText = picked.clue;
      } else {
        const fallback = this.pickFallbackClue(this.currentPair, this.randomTarget());
        this.secretTarget = fallback.target;
        this.clueText = fallback.clue;
      }
      this.startGuessing();
      return;
    }

    this.psychicId = psychic.playerId;
    this.psychicName = psychic.name;
    this.secretTarget = this.randomTarget();
    this.phase = 'clue';

    const clueMs = Math.round(CLUE_BASE_MS * this.timerMultiplier);
    this.schedule(clueMs, () => {
      if (!this.clueText) {
        const fallback = this.pickFallbackClue(this.currentPair, this.secretTarget);
        this.secretTarget = fallback.target;
        this.clueText = fallback.clue;
      }
      this.startGuessing();
    });
    this.emit();
  }

  private startGuessing(): void {
    this.clearTimer();
    this.phase = 'guessing';
    const guessMs = Math.round(GUESSING_BASE_MS * this.timerMultiplier);
    this.schedule(guessMs, () => this.finishRound());
    this.emit();
  }

  private finishRound(): void {
    this.clearTimer();
    this.phase = 'round_result';

    const target = this.secretTarget;
    let guesserPtsTotal = 0;
    let guesserCount = 0;
    let bullseyeCount = 0;

    for (const p of this.players.values()) {
      if (p.playerId === this.psychicId) continue;

      if (p.lockedGuess !== null) {
        const d = Math.abs(p.lockedGuess - target);
        let pts = 0;
        let zone: VibeCheckPlayerState['lastZone'] = 'miss';
        if (d <= 4) {
          pts = 400;
          zone = 'bullseye';
          bullseyeCount += 1;
        } else if (d <= 10) {
          pts = 300;
          zone = 'close';
        } else if (d <= 17) {
          pts = 200;
          zone = 'edge';
        }
        p.lastZone = zone;
        p.lastRoundPoints = pts;
        p.score += pts;
        guesserPtsTotal += pts;
        guesserCount += 1;
      } else {
        p.lastZone = 'miss';
        p.lastRoundPoints = 0;
        if (p.connected) {
          guesserCount += 1;
        }
      }
    }

    if (this.psychicId) {
      const psychic = this.players.get(this.psychicId);
      if (psychic) {
        const avgGuesserPts = guesserCount > 0 ? guesserPtsTotal / guesserCount : 0;
        const psychicPts = Math.min(450, Math.round(avgGuesserPts) + bullseyeCount * 50);
        psychic.lastZone = 'psychic';
        psychic.lastRoundPoints = psychicPts;
        psychic.score += psychicPts;
      }
    }

    this.schedule(RESULT_MS, () => {
      if (this.roundIndex + 1 < this.totalRounds) {
        this.startRound(this.roundIndex + 1);
      } else {
        this.finishGame();
      }
    });
    this.emit();
  }

  private finishGame(): void {
    this.clearTimer();
    this.phase = 'game_over';
    const sorted = this.getSortedPlayers();
    if (sorted.length > 0) {
      const top = sorted[0].score;
      this.winnerIds = sorted.filter((p) => p.score === top).map((p) => p.playerId);
    }
    this.phaseStartedAt = this.now();
    this.phaseDurationMs = 0;
    this.phaseEndsAt = this.phaseStartedAt;
    this.emit();
  }

  private getSortedPlayers(): VibeCheckPlayerState[] {
    return Array.from(this.players.values())
      .map((p) => ({ ...p }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }

  skipRound(): void {
    if (this.disposed || this.phase === 'game_over') return;
    const next = this.pendingNext;
    this.clearTimer();
    next?.();
  }

  handleAction(
    playerId: string | null,
    _isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string } {
    if (!playerId) return { ok: false, error: 'Player required.' };
    const player = this.players.get(playerId);
    if (!player) return { ok: false, error: 'Player not in match.' };

    if (action === 'submit_clue') {
      if (this.phase !== 'clue') return { ok: false, error: 'Not in clue phase.' };
      if (playerId !== this.psychicId) {
        return { ok: false, error: 'Only the Psychic can submit the clue.' };
      }

      const raw = typeof data?.clue === 'string' ? data.clue : '';
      const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 40);
      if (!cleaned) return { ok: false, error: 'Enter a clue first!' };

      this.clueText = cleaned;
      this.startGuessing();
      return { ok: true, data: { clue: cleaned } };
    }

    if (action === 'submit_guess') {
      if (this.phase !== 'guessing') return { ok: false, error: 'Guessing is locked.' };
      if (playerId === this.psychicId) {
        return { ok: false, error: 'Psychic cannot guess their own clue.' };
      }
      if (player.lockedGuess !== null) {
        return { ok: false, error: 'Already locked in your dial.' };
      }

      const num = Number(data?.value);
      if (!Number.isFinite(num)) {
        return { ok: false, error: 'Invalid dial value.' };
      }

      const clamped = Math.max(0, Math.min(100, Math.round(num)));
      player.lockedGuess = clamped;

      const activeGuessers = Array.from(this.players.values()).filter(
        (p) => p.connected && p.playerId !== this.psychicId
      );
      if (activeGuessers.length > 0 && activeGuessers.every((p) => p.lockedGuess !== null)) {
        this.finishRound();
      } else {
        this.emit();
      }
      return { ok: true, data: { value: clamped } };
    }

    return { ok: false, error: 'Unknown action.' };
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

    // Prevent Psychic disconnect stall during clue phase
    if (this.phase === 'clue' && this.psychicId) {
      const psychic = this.players.get(this.psychicId);
      if (!psychic || !psychic.connected) {
        const fallback = this.pickFallbackClue(this.currentPair, this.secretTarget);
        this.psychicId = null;
        this.psychicName = 'Vibe Bot';
        this.secretTarget = fallback.target;
        this.clueText = fallback.clue;
        this.startGuessing();
        return;
      }
    }

    // Prevent guesser disconnect stall during guessing phase
    if (this.phase === 'guessing') {
      const activeGuessers = Array.from(this.players.values()).filter(
        (p) => p.connected && p.playerId !== this.psychicId
      );
      if (activeGuessers.length > 0 && activeGuessers.every((p) => p.lockedGuess !== null)) {
        this.finishRound();
        return;
      }
    }

    this.emit();
  }

  getPrivateState(playerId: string): VibeCheckPrivateState {
    const isPsychic = playerId === this.psychicId;
    return {
      minigameId: 'vibe-check',
      roundNumber: this.roundIndex + 1,
      isPsychic,
      secretTarget: isPsychic ? this.secretTarget : null,
    };
  }

  getState(): VibeCheckState {
    const reveal = this.phase === 'round_result' || this.phase === 'game_over';
    return {
      phase: this.phase,
      roundNumber: this.roundIndex + 1,
      totalRounds: this.totalRounds,
      psychicId: this.psychicId,
      psychicName: this.psychicName,
      leftLabel: this.currentPair.left,
      rightLabel: this.currentPair.right,
      clueText: this.clueText,
      revealedTarget: reveal ? this.secretTarget : null,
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
        score: p.score,
      })),
      winningDetail: top ? `${top.score.toLocaleString()} pts` : null,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimer();
  }
}
