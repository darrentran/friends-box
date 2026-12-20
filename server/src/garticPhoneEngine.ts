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
  private disposed = false;

  constructor(players: Player[], options: EngineCallbacks = {}) {
    this.rng = options.rng ?? Math.random;
    this.now = options.now ?? Date.now;
    this.onStateChange = options.onStateChange;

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
  }

  private schedule(ms: number, fn: () => void): void {
    this.clearTimer();
    const now = this.now();
    this.phaseStartedAt = now;
    this.phaseDurationMs = ms;
    this.phaseEndsAt = now + ms;
    this.timer = setTimeout(() => {
      if (this.disposed) return;
      fn();
    }, ms);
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
    this.schedule(32_000, () => this.finishWritePhase());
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
    this.schedule(55_000, () => this.finishDrawPhase());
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
    this.schedule(32_000, () => this.finishGuessPhase());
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
      if (points.length === 0) continue;
      out.push({
        id: typeof rec.id === 'string' ? rec.id : `s-${out.length}`,
        color: typeof rec.color === 'string' ? rec.color.slice(0, 24) : '#18181B',
        size: Math.max(2, Math.min(28, Number(rec.size ?? 6))),
        points,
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
    if (action === 'next_book' || action === 'prev_book' || action === 'finish_reveal') {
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
      } else {
        this.finishGame();
      }
      return { ok: true };
    }

    if (!playerId) return { ok: false, error: 'Player required.' };
    const player = this.players.get(playerId);
    if (!player) return { ok: false, error: 'Player not in match.' };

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
      ? this.books.map((b) => ({
          bookId: b.bookId,
          ownerId: b.ownerId,
          ownerName: b.ownerName,
          ownerAvatarId: b.ownerAvatarId,
          steps: b.steps.map((s) => ({
            ...s,
            strokes: s.strokes ? s.strokes.map((st) => ({ ...st, points: [...st.points] })) : undefined,
          })),
          votes: b.votes.size,
        }))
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
