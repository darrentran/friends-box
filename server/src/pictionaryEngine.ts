import crypto from 'node:crypto';
import type {
  DrawStroke,
  PictionaryGuessMessage,
  PictionaryPlayerState,
  PictionaryPrivateState,
  PictionaryState,
  Player,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

interface PromptEntry {
  word: string;
  category: string;
}

const PICTIONARY_PROMPTS: readonly PromptEntry[] = [
  { word: 'PIZZA', category: 'Food' },
  { word: 'SUSHI', category: 'Food' },
  { word: 'PANCAKES', category: 'Food' },
  { word: 'TACO', category: 'Food' },
  { word: 'RAMEN', category: 'Food' },
  { word: 'DONUT', category: 'Food' },
  { word: 'HAMBURGER', category: 'Food' },
  { word: 'HOT DOG', category: 'Food' },
  { word: 'ICE CREAM', category: 'Food' },
  { word: 'WATERMELON', category: 'Food' },
  { word: 'AVOCADO', category: 'Food' },
  { word: 'POPCORN', category: 'Food' },
  { word: 'PENGUIN', category: 'Animals' },
  { word: 'GIRAFFE', category: 'Animals' },
  { word: 'OCTOPUS', category: 'Animals' },
  { word: 'FLAMINGO', category: 'Animals' },
  { word: 'KANGAROO', category: 'Animals' },
  { word: 'ELEPHANT', category: 'Animals' },
  { word: 'SHARK', category: 'Animals' },
  { word: 'DINOSAUR', category: 'Animals' },
  { word: 'BUTTERFLY', category: 'Animals' },
  { word: 'HEDGEHOG', category: 'Animals' },
  { word: 'JELLYFISH', category: 'Animals' },
  { word: 'RACCOON', category: 'Animals' },
  { word: 'ASTRONAUT', category: 'People & Jobs' },
  { word: 'PIRATE', category: 'People & Jobs' },
  { word: 'NINJA', category: 'People & Jobs' },
  { word: 'WIZARD', category: 'People & Jobs' },
  { word: 'FIREFIGHTER', category: 'People & Jobs' },
  { word: 'CHEF', category: 'People & Jobs' },
  { word: 'VAMPIRE', category: 'People & Jobs' },
  { word: 'MERMAID', category: 'People & Jobs' },
  { word: 'SKATEBOARD', category: 'Objects' },
  { word: 'UMBRELLA', category: 'Objects' },
  { word: 'GUITAR', category: 'Objects' },
  { word: 'TELESCOPE', category: 'Objects' },
  { word: 'BACKPACK', category: 'Objects' },
  { word: 'LIGHTHOUSE', category: 'Places' },
  { word: 'VOLCANO', category: 'Places' },
  { word: 'PYRAMID', category: 'Places' },
  { word: 'ROLLER COASTER', category: 'Places' },
  { word: 'TREEHOUSE', category: 'Places' },
  { word: 'IGLOO', category: 'Places' },
  { word: 'CAMPFIRE', category: 'Nature' },
  { word: 'RAINBOW', category: 'Nature' },
  { word: 'TORNADO', category: 'Nature' },
  { word: 'SNOWMAN', category: 'Nature' },
  { word: 'CACTUS', category: 'Nature' },
  { word: 'WATERFALL', category: 'Nature' },
  { word: 'ROCKET SHIP', category: 'Vehicles' },
  { word: 'SUBMARINE', category: 'Vehicles' },
  { word: 'HELICOPTER', category: 'Vehicles' },
  { word: 'HOT AIR BALLOON', category: 'Vehicles' },
  { word: 'MONSTER TRUCK', category: 'Vehicles' },
  { word: 'BASKETBALL', category: 'Sports' },
  { word: 'VOLLEYBALL', category: 'Sports' },
  { word: 'BOWLING', category: 'Sports' },
  { word: 'SURFING', category: 'Sports' },
  { word: 'ICE SKATING', category: 'Sports' },
  { word: 'ROCK CLIMBING', category: 'Sports' },
  { word: 'PIKACHU', category: 'Pop Culture' },
  { word: 'LIGHTSABER', category: 'Pop Culture' },
  { word: 'POKEBALL', category: 'Pop Culture' },
  { word: 'TREASURE CHEST', category: 'Adventure' },
];

export class PictionaryGame implements ManagedMinigameEngine {
  readonly kind = 'pictionary' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly players = new Map<string, PictionaryPlayerState>();
  private readonly playerOrder: string[] = [];
  private readonly promptDeck: PromptEntry[];

  private phase: PictionaryState['phase'] = 'word_select';
  private roundNumber = 0;
  private totalRounds: number;
  private drawerId: string | null = null;
  private currentPrompt: PromptEntry | null = null;
  private currentChoices: PromptEntry[] = [];
  private deckCursor = 0;
  private revealedIndices = new Set<number>();
  private strokes: DrawStroke[] = [];
  private guesses: PictionaryGuessMessage[] = [];
  private correctCountThisRound = 0;

  private phaseStartedAt = 0;
  private phaseEndsAt = 0;
  private phaseDurationMs = 0;
  private winnerIds: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private hintTimer: ReturnType<typeof setInterval> | null = null;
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
        score: 0,
        guessedCurrentRound: false,
        roundsDrawn: 0,
      });
      this.playerOrder.push(p.id);
    }

    // Up to 6 rounds (or everyone draws once up to 6)
    this.totalRounds = Math.min(6, Math.max(2, players.length));

    const deck = [...PICTIONARY_PROMPTS];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    this.promptDeck = deck;

    this.startNextRound();
  }

  private clearTimers(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.hintTimer) {
      clearInterval(this.hintTimer);
      this.hintTimer = null;
    }
  }

  private schedule(ms: number, fn: () => void): void {
    this.clearTimers();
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

  private buildMaskedWord(): string {
    if (!this.currentPrompt) return '';
    return this.currentPrompt.word
      .split('')
      .map((ch, idx) => {
        if (ch === ' ') return '   ';
        return this.revealedIndices.has(idx) ? ch : '_';
      })
      .join(' ');
  }

  private revealOneLetter(): void {
    if (!this.currentPrompt) return;
    const candidates: number[] = [];
    for (let i = 0; i < this.currentPrompt.word.length; i++) {
      if (this.currentPrompt.word[i] !== ' ' && !this.revealedIndices.has(i)) {
        candidates.push(i);
      }
    }
    // Always keep at least half the letters hidden
    if (candidates.length <= Math.ceil(this.currentPrompt.word.replace(/ /g, '').length / 2)) {
      return;
    }
    const pick = candidates[Math.floor(this.rng() * candidates.length)];
    this.revealedIndices.add(pick);
    this.emit();
  }

  private drawThreeChoices(): PromptEntry[] {
    const picked: PromptEntry[] = [];
    for (let i = 0; i < 3; i++) {
      const entry = this.promptDeck[this.deckCursor % this.promptDeck.length];
      this.deckCursor += 1;
      if (entry) picked.push(entry);
    }
    return picked;
  }

  private beginDrawingWithPrompt(prompt: PromptEntry): void {
    this.clearTimers();
    this.currentPrompt = prompt;
    this.currentChoices = [];
    this.revealedIndices.clear();
    this.strokes = [];
    this.guesses = [];
    this.correctCountThisRound = 0;
    this.phase = 'drawing';

    const drawer = this.drawerId ? this.players.get(this.drawerId) : null;
    if (drawer) drawer.roundsDrawn += 1;

    this.schedule(65_000, () => this.endRound());
    this.hintTimer = setInterval(() => {
      if (this.disposed || this.phase !== 'drawing') return;
      this.revealOneLetter();
    }, 20_000);
    this.emit();
  }

  private startNextRound(): void {
    if (this.roundNumber >= this.totalRounds || this.playerOrder.length === 0) {
      this.finishGame();
      return;
    }

    this.roundNumber += 1;
    const connectedOrder = this.playerOrder.filter((id) => this.players.get(id)?.connected);
    const pool = connectedOrder.length > 0 ? connectedOrder : this.playerOrder;
    this.drawerId = pool[(this.roundNumber - 1) % pool.length] ?? null;

    this.currentPrompt = null;
    this.currentChoices = this.drawThreeChoices();
    this.revealedIndices.clear();
    this.strokes = [];
    this.guesses = [];
    this.correctCountThisRound = 0;

    for (const p of this.players.values()) {
      p.guessedCurrentRound = false;
    }

    this.phase = 'word_select';
    this.schedule(12_000, () => {
      const fallback = this.currentChoices[0] ?? PICTIONARY_PROMPTS[0];
      this.beginDrawingWithPrompt(fallback);
    });
    this.emit();
  }

  private endRound(): void {
    this.clearTimers();
    this.phase = 'round_result';
    this.schedule(4500, () => this.startNextRound());
    this.emit();
  }

  private finishGame(): void {
    this.clearTimers();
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

  private getSortedPlayers(): PictionaryPlayerState[] {
    return Array.from(this.players.values())
      .map((p) => ({ ...p }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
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

    if (action === 'choose_word') {
      if (this.phase !== 'word_select') return { ok: false, error: 'Not choosing a word right now.' };
      if (playerId !== this.drawerId) return { ok: false, error: 'Only the drawer can pick the word.' };
      const chosenWord = String(data?.word ?? '').trim().toUpperCase();
      const match = this.currentChoices.find((c) => c.word.toUpperCase() === chosenWord);
      if (!match) return { ok: false, error: 'Pick one of the 3 word options.' };
      this.beginDrawingWithPrompt(match);
      return { ok: true, data: { word: match.word } };
    }

    if (this.phase !== 'drawing') return { ok: false, error: 'Drawing round is not active.' };

    if (action === 'stroke') {
      if (playerId !== this.drawerId) return { ok: false, error: 'Only the drawer can draw.' };
      const rawPoints = Array.isArray(data?.points) ? data.points : [];
      const points: Array<[number, number]> = [];
      for (const pt of rawPoints) {
        if (Array.isArray(pt) && pt.length >= 2) {
          const x = Math.max(0, Math.min(1, Number(pt[0])));
          const y = Math.max(0, Math.min(1, Number(pt[1])));
          if (Number.isFinite(x) && Number.isFinite(y)) {
            points.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
          }
        }
      }
      if (points.length === 0) return { ok: false, error: 'Empty stroke.' };

      const color = typeof data?.color === 'string' ? data.color.slice(0, 24) : '#FFFFFF';
      const size = Math.max(2, Math.min(28, Number(data?.size ?? 6)));
      const strokeId = typeof data?.id === 'string' ? data.id : crypto.randomUUID();

      const existingIdx = this.strokes.findIndex((s) => s.id === strokeId);
      if (existingIdx >= 0) {
        this.strokes[existingIdx] = { id: strokeId, color, size, points: points.slice(0, 400) };
      } else {
        this.strokes.push({ id: strokeId, color, size, points: points.slice(0, 400) });
        if (this.strokes.length > 180) this.strokes.shift();
      }
      this.emit();
      return { ok: true };
    }

    if (action === 'undo') {
      if (playerId !== this.drawerId) return { ok: false, error: 'Only the drawer can undo.' };
      this.strokes.pop();
      this.emit();
      return { ok: true };
    }

    if (action === 'clear') {
      if (playerId !== this.drawerId) return { ok: false, error: 'Only the drawer can clear.' };
      this.strokes = [];
      this.emit();
      return { ok: true };
    }

    if (action === 'guess') {
      if (playerId === this.drawerId) return { ok: false, error: 'You are the drawer!' };
      if (player.guessedCurrentRound) return { ok: false, error: 'You already guessed it!' };
      const text = String(data?.text ?? '').trim().slice(0, 40);
      if (!text) return { ok: false, error: 'Type a guess.' };

      const normalize = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const target = this.currentPrompt ? normalize(this.currentPrompt.word) : '';
      const isCorrect = target.length > 0 && normalize(text) === target;

      if (isCorrect) {
        player.guessedCurrentRound = true;
        this.correctCountThisRound += 1;
        const remainingRatio = Math.max(
          0,
          (this.phaseEndsAt - this.now()) / Math.max(1, this.phaseDurationMs)
        );
        const speedBonus = Math.round(remainingRatio * 350);
        const orderBonus = Math.max(0, 200 - (this.correctCountThisRound - 1) * 40);
        const pts = 250 + speedBonus + orderBonus;
        player.score += pts;

        const drawer = this.drawerId ? this.players.get(this.drawerId) : null;
        if (drawer) drawer.score += 120;

        this.guesses.unshift({
          id: crypto.randomUUID(),
          playerId,
          playerName: player.name,
          text: `guessed the word! (+${pts})`,
          correct: true,
          timestamp: this.now(),
        });
        if (this.guesses.length > 24) this.guesses.length = 24;

        const guessers = Array.from(this.players.values()).filter(
          (p) => p.playerId !== this.drawerId && p.connected
        );
        if (guessers.length > 0 && guessers.every((p) => p.guessedCurrentRound)) {
          this.endRound();
        } else {
          this.emit();
        }
        return { ok: true, data: { correct: true, points: pts } };
      }

      this.guesses.unshift({
        id: crypto.randomUUID(),
        playerId,
        playerName: player.name,
        text,
        correct: false,
        timestamp: this.now(),
      });
      if (this.guesses.length > 24) this.guesses.length = 24;
      this.emit();
      return { ok: true, data: { correct: false } };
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

  getPrivateState(playerId: string): PictionaryPrivateState | null {
    const isDrawer = playerId === this.drawerId;
    return {
      minigameId: 'pictionary',
      isDrawer,
      secretWord: isDrawer && this.currentPrompt ? this.currentPrompt.word : null,
      wordOptions:
        isDrawer && this.phase === 'word_select'
          ? this.currentChoices.map((c) => ({ word: c.word, category: c.category }))
          : [],
    };
  }

  getState(): PictionaryState {
    const drawer = this.drawerId ? this.players.get(this.drawerId) : null;
    return {
      phase: this.phase,
      roundNumber: this.roundNumber,
      totalRounds: this.totalRounds,
      drawerId: this.drawerId,
      drawerName: drawer?.name ?? null,
      category: this.currentPrompt?.category ?? '',
      maskedWord: this.buildMaskedWord(),
      wordLength: this.currentPrompt ? this.currentPrompt.word.replace(/ /g, '').length : 0,
      revealedWord:
        this.phase === 'round_result' || this.phase === 'game_over'
          ? this.currentPrompt?.word ?? null
          : null,
      strokes: this.strokes.map((s) => ({ ...s, points: [...s.points] })),
      guesses: [...this.guesses],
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
    this.clearTimers();
  }
}
