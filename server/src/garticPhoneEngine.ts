import type {
  AvatarId,
  DrawStroke,
  GarticBookPublic,
  GarticPhoneState,
  GarticPlayerState,
  GarticPrivateState,
  GarticStepItem,
  Player,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

const RANDOM_PROMPTS: readonly string[] = [
  'A raccoon stealing a Costco hot dog',
  'Shrek playing volleyball',
  'A T-Rex trying to make its bed',
  'Pikachu paying taxes',
  'An astronaut eating ramen in space',
  'A cat driving a Zamboni',
  'A penguin robbing a bank',
  'Santa stuck in a drive-thru',
  'A wizard doing a kickflip',
  'Two pigeons fighting over a french fry',
  'A frog DJing at a club',
  'A goose chasing a jogger',
  'A lobster lifting weights',
  'A grandma riding a monster truck',
  'A ninja making pancakes',
  'A shark at a dentist appointment',
  'A capybara soaking in a hot pot',
  'A squirrel operating a forklift',
  'Darth Vader struggling with IKEA furniture',
  'A bear trying to hail an Uber',
  'A ghost failing a CAPTCHA test',
  'An octopus playing four guitars at once',
  'A dog winning a poker tournament',
  'A moose ordering iced coffee',
  'A medieval knight on a Lime scooter',
  'A vampire scared of garlic bread',
  'A flamingo stuck in a snowstorm',
  'Two goldfish piloting a submarine',
  'A sloth winning a marathon',
  'A skeleton drinking milk to get stronger',
  'A yeti working as a barista',
  'An alien trying bubble tea for the first time',
  'A duck giving a TED Talk',
  'A giraffe trying to take a selfie',
  'A pirate searching for the Wi-Fi router',
  'A cactus asking for a hug',
  'A robot crying over a sad movie',
  'A kangaroo boxing a vending machine',
  'A crab pinching a DJ turntable',
  'A pigeon driving a city bus',
  'A unicorn parallel parking a minivan',
  'A gorilla knitting a tiny sweater',
  'A mermaid shopping for sneakers',
  'A ninja sneaking past a squeaky floorboard',
  'A walrus doing hot yoga',
  'A toaster launching into outer space',
  'A raccoon running for mayor',
  'A llama spitting out spicy ramen',
  'A wizard accidentally turning his phone into a frog',
  'A shark trying to ride a skateboard',
  'A penguin melting in a sauna',
  'A T-Rex struggling to clap at a concert',
  'A bee delivering an Amazon package',
  'A cat knocking the Earth off a table',
  'A hamster powering a gaming PC',
  'A snowman sunbathing on a beach',
  'A frog wearing noise-canceling headphones',
  'A grandma clutching a 1v5 in Valorant',
  'A goose stealing someone’s car keys',
  'A bear hibernating inside a Costco',
  'A dragon roasting marshmallows',
  'A clown parallel parking a tiny car',
  'A chef wrestling a giant spaghetti noodle',
  'A monkey trading stocks on his phone',
  'A turtle speeding past a Ferrari',
  'A koala hanging onto a ceiling fan',
  'A seagull stealing a whole pizza slice',
  'A caveman discovering AirPods',
  'A wizard losing a thumb war',
  'A dog trying to explain taxes to a cat',
  'A beaver building a skyscraper',
  'A hippo doing a cannonball in a kiddie pool',
  'A skeleton playing the xylophone on its ribs',
  'A moose stuck in a revolving door',
  'An owl drinking triple-shot espresso',
  'A hedgehog playing balloon volleyball',
  'A polar bear eating shaved ice',
  'A ninja failing at quiet midnight snacks',
  'A lobster escaping a grocery tank',
  'A flamingo balancing on a bowling ball',
  'A frog serenading the moon with a banjo',
  'A sloth working at a fast-food drive-thru',
  'A dinosaur trying to use chopsticks',
  'A cat DJ dropping the bass too hard',
  'A pirate getting seasick on a swan boat',
  'A knight jousting on a shopping cart',
  'A raccoon chef making five-star sushi',
  'A penguin skydiving without a parachute',
  'A ghost trying to blow out birthday candles',
  'Two squirrels negotiating a peanut heist',
];

interface InternalBook {
  bookId: string;
  ownerId: string;
  ownerName: string;
  ownerAvatarId: AvatarId;
  steps: GarticStepItem[];
  votes: Set<string>;
}

export class GarticPhoneGame implements ManagedMinigameEngine {
  readonly kind = 'gartic-phone' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly timerMultiplier: number;
  private readonly players = new Map<string, GarticPlayerState>();
  private readonly playerOrder: string[] = [];
  private readonly books: InternalBook[] = [];
  /** playerId -> assigned book index for current phase */
  private readonly assignments = new Map<string, number>();

  private phase: GarticPhoneState['phase'] = 'write';
  private revealBookIndex = 0;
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
        submittedCurrentPhase: false,
        votedBookId: null,
        score: 0,
      });
      this.playerOrder.push(p.id);
      this.books.push({
        bookId: `book-${p.id}`,
        ownerId: p.id,
        ownerName: p.name,
        ownerAvatarId: p.avatarId,
        steps: [],
        votes: new Set(),
      });
    }

    this.startWritePhase();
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
    if (this.phase === 'reveal') {
      if (this.revealBookIndex + 1 < this.books.length) {
        this.revealBookIndex += 1;
        this.emit();
      } else {
        this.finishGame();
      }
      return;
    }
    const next = this.pendingNext;
    this.clearTimer();
    next?.();
  }

  private emit(): void {
    if (!this.disposed) this.onStateChange?.();
  }

  private pickRandomPrompt(): string {
    return RANDOM_PROMPTS[Math.floor(this.rng() * RANDOM_PROMPTS.length)];
  }

  private startWritePhase(): void {
    this.phase = 'write';
    this.assignments.clear();
    this.playerOrder.forEach((pid, idx) => {
      this.assignments.set(pid, idx);
      const pl = this.players.get(pid);
      if (pl) pl.submittedCurrentPhase = false;
    });
    this.schedule(Math.round(32_000 * this.timerMultiplier), () => this.finishWritePhase());
    this.emit();
  }

  private finishWritePhase(): void {
    this.clearTimer();
    // Auto-fill random prompts for anyone who didn't type one
    this.playerOrder.forEach((pid, idx) => {
      const book = this.books[idx];
      if (book && book.steps.length === 0) {
        const pl = this.players.get(pid)!;
        book.steps.push({
          kind: 'prompt',
          authorId: pid,
          authorName: pl.name,
          authorAvatarId: pl.avatarId,
          text: this.pickRandomPrompt(),
        });
      }
    });
    this.startDrawPhase();
  }

  private startDrawPhase(): void {
    this.phase = 'draw';
    this.assignments.clear();
    const n = this.playerOrder.length;
    this.playerOrder.forEach((pid, idx) => {
      const bookIdx = n > 1 ? (idx + 1) % n : 0;
      this.assignments.set(pid, bookIdx);
      const pl = this.players.get(pid);
      if (pl) pl.submittedCurrentPhase = false;
    });
    this.schedule(Math.round(55_000 * this.timerMultiplier), () => this.finishDrawPhase());
    this.emit();
  }

  private finishDrawPhase(): void {
    this.clearTimer();
    this.playerOrder.forEach((pid) => {
      const bookIdx = this.assignments.get(pid);
      if (bookIdx === undefined) return;
      const book = this.books[bookIdx];
      if (book && book.steps.length < 2) {
        const pl = this.players.get(pid)!;
        book.steps.push({
          kind: 'drawing',
          authorId: pid,
          authorName: pl.name,
          authorAvatarId: pl.avatarId,
          strokes: [],
        });
      }
    });
    this.startGuessPhase();
  }

  private startGuessPhase(): void {
    this.phase = 'guess';
    this.assignments.clear();
    const n = this.playerOrder.length;
    this.playerOrder.forEach((pid, idx) => {
      // Pass to a 3rd distinct player when 3+ players, else back to owner!
      const shift = n >= 3 ? 2 : n === 2 ? 0 : 0;
      const bookIdx = (idx + shift) % Math.max(1, n);
      this.assignments.set(pid, bookIdx);
      const pl = this.players.get(pid);
      if (pl) pl.submittedCurrentPhase = false;
    });
    this.schedule(Math.round(32_000 * this.timerMultiplier), () => this.finishGuessPhase());
    this.emit();
  }

  private finishGuessPhase(): void {
    this.clearTimer();
    this.playerOrder.forEach((pid) => {
      const bookIdx = this.assignments.get(pid);
      if (bookIdx === undefined) return;
      const book = this.books[bookIdx];
      if (book && book.steps.length < 3) {
        const pl = this.players.get(pid)!;
        book.steps.push({
          kind: 'guess',
          authorId: pid,
          authorName: pl.name,
          authorAvatarId: pl.avatarId,
          text: '(No guess submitted!)',
        });
      }
    });

    this.phase = 'reveal';
    this.revealBookIndex = 0;
    this.phaseStartedAt = this.now();
    this.phaseDurationMs = 0;
    this.phaseEndsAt = this.phaseStartedAt;
    this.emit();
  }

  private finishGame(): void {
    this.clearTimer();
    this.phase = 'game_over';

    // Score each player by votes received on their chain + participation
    for (const p of this.players.values()) p.score = 0;
    for (const book of this.books) {
      const votePts = book.votes.size * 200;
      const owner = this.players.get(book.ownerId);
      if (owner) owner.score += votePts;
      // Also credit the drawer & guesser on winning hilarious chains!
      for (const step of book.steps) {
        if (step.authorId !== book.ownerId) {
          const contributor = this.players.get(step.authorId);
          if (contributor) contributor.score += book.votes.size * 100;
        }
      }
    }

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

  private getSortedPlayers(): GarticPlayerState[] {
    return Array.from(this.players.values())
      .map((p) => ({ ...p }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }

  private sanitizeStrokes(raw: unknown): DrawStroke[] {
    if (!Array.isArray(raw)) return [];
    const out: DrawStroke[] = [];
    for (const item of raw.slice(0, 160)) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const rawPts = Array.isArray(rec.points) ? rec.points : [];
      const points: Array<[number, number]> = [];
      for (const pt of rawPts.slice(0, 300)) {
        if (Array.isArray(pt) && pt.length >= 2) {
          const x = Math.max(0, Math.min(1, Number(pt[0])));
          const y = Math.max(0, Math.min(1, Number(pt[1])));
          if (Number.isFinite(x) && Number.isFinite(y)) {
            points.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
          }
        }
      }
      const isFill = Boolean(rec.isFill);
      if (points.length === 0 && !isFill) continue;
      out.push({
        id: typeof rec.id === 'string' ? rec.id : `s-${out.length}`,
        color: typeof rec.color === 'string' ? rec.color.slice(0, 24) : '#18181B',
        size: Math.max(2, Math.min(28, Number(rec.size ?? 6))),
        points: isFill ? [] : points,
        ...(isFill ? { isFill: true } : {}),
      });
    }
    return out;
  }

  handleAction(
    playerId: string | null,
    isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string } {
    if (
      action === 'next_book' ||
      action === 'prev_book' ||
      action === 'jump_book' ||
      action === 'finish_reveal'
    ) {
      if (!isHostOrVip) return { ok: false, error: 'Only Host or VIP can navigate the reveal.' };
      if (this.phase !== 'reveal') return { ok: false, error: 'Not in reveal slideshow.' };
      if (action === 'next_book') {
        if (this.revealBookIndex + 1 < this.books.length) {
          this.revealBookIndex += 1;
          this.emit();
        } else {
          this.finishGame();
        }
      } else if (action === 'prev_book') {
        this.revealBookIndex = Math.max(0, this.revealBookIndex - 1);
        this.emit();
      } else if (action === 'jump_book') {
        const idx = Number(data?.index);
        if (Number.isInteger(idx) && idx >= 0 && idx < this.books.length) {
          this.revealBookIndex = idx;
          this.emit();
        }
      } else {
        this.finishGame();
      }
      return { ok: true };
    }

    if (!playerId) return { ok: false, error: 'Player required.' };
    const player = this.players.get(playerId);
    if (!player) return { ok: false, error: 'Player not in match.' };

    if (action === 'random_prompt') {
      return { ok: true, data: { text: this.pickRandomPrompt() } };
    }

    if (action === 'submit_prompt') {
      if (this.phase !== 'write') return { ok: false, error: 'Write phase ended.' };
      if (player.submittedCurrentPhase) return { ok: false, error: 'Prompt already submitted.' };
      const text = String(data?.text ?? '').trim().slice(0, 70);
      if (!text) return { ok: false, error: 'Write a prompt first!' };
      const bookIdx = this.assignments.get(playerId);
      if (bookIdx === undefined) return { ok: false, error: 'No book assigned.' };

      this.books[bookIdx].steps = [
        {
          kind: 'prompt',
          authorId: playerId,
          authorName: player.name,
          authorAvatarId: player.avatarId,
          text,
        },
      ];
      player.submittedCurrentPhase = true;

      const active = Array.from(this.players.values()).filter((p) => p.connected);
      if (active.length > 0 && active.every((p) => p.submittedCurrentPhase)) {
        this.finishWritePhase();
      } else {
        this.emit();
      }
      return { ok: true };
    }

    if (action === 'submit_drawing') {
      if (this.phase !== 'draw') return { ok: false, error: 'Draw phase ended.' };
      if (player.submittedCurrentPhase) return { ok: false, error: 'Drawing already submitted.' };
      const bookIdx = this.assignments.get(playerId);
      if (bookIdx === undefined) return { ok: false, error: 'No book assigned.' };

      const strokes = this.sanitizeStrokes(data?.strokes);
      const book = this.books[bookIdx];
      book.steps = [
        book.steps[0],
        {
          kind: 'drawing',
          authorId: playerId,
          authorName: player.name,
          authorAvatarId: player.avatarId,
          strokes,
        },
      ];
      player.submittedCurrentPhase = true;

      const active = Array.from(this.players.values()).filter((p) => p.connected);
      if (active.length > 0 && active.every((p) => p.submittedCurrentPhase)) {
        this.finishDrawPhase();
      } else {
        this.emit();
      }
      return { ok: true };
    }

    if (action === 'submit_guess') {
      if (this.phase !== 'guess') return { ok: false, error: 'Guess phase ended.' };
      if (player.submittedCurrentPhase) return { ok: false, error: 'Guess already submitted.' };
      const text = String(data?.text ?? '').trim().slice(0, 70);
      if (!text) return { ok: false, error: 'Type what you think this drawing is!' };
      const bookIdx = this.assignments.get(playerId);
      if (bookIdx === undefined) return { ok: false, error: 'No book assigned.' };

      const book = this.books[bookIdx];
      book.steps = [
        book.steps[0],
        book.steps[1],
        {
          kind: 'guess',
          authorId: playerId,
          authorName: player.name,
          authorAvatarId: player.avatarId,
          text,
        },
      ];
      player.submittedCurrentPhase = true;

      const active = Array.from(this.players.values()).filter((p) => p.connected);
      if (active.length > 0 && active.every((p) => p.submittedCurrentPhase)) {
        this.finishGuessPhase();
      } else {
        this.emit();
      }
      return { ok: true };
    }

    if (action === 'vote_book') {
      if (this.phase !== 'reveal') return { ok: false, error: 'Voting is open during reveal.' };
      const bookId = String(data?.bookId ?? '');
      const targetBook = this.books.find((b) => b.bookId === bookId);
      if (!targetBook) return { ok: false, error: 'Unknown chain.' };
      for (const b of this.books) b.votes.delete(playerId);
      targetBook.votes.add(playerId);
      player.votedBookId = bookId;
      this.emit();
      return { ok: true };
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
    this.emit();
  }

  getPrivateState(playerId: string): GarticPrivateState | null {
    const bookIdx = this.assignments.get(playerId);
    const book = bookIdx !== undefined ? this.books[bookIdx] : null;
    return {
      minigameId: 'gartic-phone',
      phase: this.phase,
      assignedBookId: book?.bookId ?? null,
      promptToDraw: this.phase === 'draw' ? book?.steps[0]?.text ?? null : null,
      strokesToGuess:
        this.phase === 'guess' && book?.steps[1]?.strokes
          ? book.steps[1].strokes.map((s) => ({ ...s, points: [...s.points] }))
          : [],
    };
  }

  getState(): GarticPhoneState {
    const showBooks = this.phase === 'reveal' || this.phase === 'game_over';
    const publicBooks: GarticBookPublic[] = showBooks
      ? this.books.map((b, idx) => {
          const includeStrokes = this.phase === 'reveal' && idx === this.revealBookIndex;
          return {
            bookId: b.bookId,
            ownerId: b.ownerId,
            ownerName: b.ownerName,
            ownerAvatarId: b.ownerAvatarId,
            steps: b.steps.map((s) => ({
              ...s,
              strokes:
                includeStrokes && s.strokes
                  ? s.strokes.map((st) => ({ ...st, points: [...st.points] }))
                  : undefined,
            })),
            votes: b.votes.size,
          };
        })
      : [];

    return {
      phase: this.phase,
      revealBookIndex: this.revealBookIndex,
      totalBooks: this.books.length,
      books: publicBooks,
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
