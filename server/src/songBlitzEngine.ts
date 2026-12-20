import type {
  Player,
  SongBlitzChoice,
  SongBlitzPlayerState,
  SongBlitzState,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

interface SongDef {
  id: string;
  title: string;
  artist: string;
  year: number;
  query: string;
  synthNotes: number[];
}

const SONG_LIBRARY: readonly SongDef[] = [
  { id: 'blinding-lights', title: 'Blinding Lights', artist: 'The Weeknd', year: 2019, query: 'Blinding Lights The Weeknd', synthNotes: [349, 349, 311, 349, 392, 261, 311] },
  { id: 'mr-brightside', title: 'Mr. Brightside', artist: 'The Killers', year: 2003, query: 'Mr Brightside The Killers', synthNotes: [554, 440, 370, 330, 554, 440, 370] },
  { id: 'uptown-funk', title: 'Uptown Funk', artist: 'Mark Ronson ft. Bruno Mars', year: 2014, query: 'Uptown Funk Mark Ronson Bruno Mars', synthNotes: [293, 349, 392, 349, 293, 261, 293] },
  { id: 'levitating', title: 'Levitating', artist: 'Dua Lipa', year: 2020, query: 'Levitating Dua Lipa', synthNotes: [493, 493, 440, 370, 330, 370, 440] },
  { id: 'cruel-summer', title: 'Cruel Summer', artist: 'Taylor Swift', year: 2019, query: 'Cruel Summer Taylor Swift', synthNotes: [440, 493, 554, 440, 370, 440, 493] },
  { id: 'take-on-me', title: 'Take On Me', artist: 'a-ha', year: 1985, query: 'Take On Me a-ha', synthNotes: [740, 740, 587, 493, 493, 659, 659] },
  { id: 'billie-jean', title: 'Billie Jean', artist: 'Michael Jackson', year: 1982, query: 'Billie Jean Michael Jackson', synthNotes: [370, 277, 330, 370, 330, 277, 247] },
  { id: 'bohemian-rhapsody', title: 'Bohemian Rhapsody', artist: 'Queen', year: 1975, query: 'Bohemian Rhapsody Queen', synthNotes: [466, 523, 587, 622, 587, 523, 466] },
  { id: 'seven-nation-army', title: 'Seven Nation Army', artist: 'The White Stripes', year: 2003, query: 'Seven Nation Army White Stripes', synthNotes: [330, 330, 392, 330, 293, 261, 247] },
  { id: 'humble', title: 'HUMBLE.', artist: 'Kendrick Lamar', year: 2017, query: 'HUMBLE Kendrick Lamar', synthNotes: [311, 311, 311, 330, 311, 247, 311] },
  { id: 'not-like-us', title: 'Not Like Us', artist: 'Kendrick Lamar', year: 2024, query: 'Not Like Us Kendrick Lamar', synthNotes: [440, 523, 493, 440, 392, 440, 523] },
  { id: 'espresso', title: 'Espresso', artist: 'Sabrina Carpenter', year: 2024, query: 'Espresso Sabrina Carpenter', synthNotes: [523, 493, 440, 392, 440, 523, 587] },
  { id: 'as-it-was', title: 'As It Was', artist: 'Harry Styles', year: 2022, query: 'As It Was Harry Styles', synthNotes: [554, 493, 440, 370, 440, 493, 554] },
  { id: 'starboy', title: 'Starboy', artist: 'The Weeknd ft. Daft Punk', year: 2016, query: 'Starboy The Weeknd', synthNotes: [440, 392, 349, 330, 349, 392, 440] },
  { id: 'poker-face', title: 'Poker Face', artist: 'Lady Gaga', year: 2008, query: 'Poker Face Lady Gaga', synthNotes: [415, 415, 370, 330, 415, 415, 493] },
  { id: 'party-in-the-usa', title: 'Party in the U.S.A.', artist: 'Miley Cyrus', year: 2009, query: 'Party in the USA Miley Cyrus', synthNotes: [370, 440, 493, 554, 493, 440, 370] },
  { id: 'hotline-bling', title: 'Hotline Bling', artist: 'Drake', year: 2015, query: 'Hotline Bling Drake', synthNotes: [349, 392, 440, 392, 349, 293, 349] },
  { id: 'sicko-mode', title: 'SICKO MODE', artist: 'Travis Scott', year: 2018, query: 'SICKO MODE Travis Scott', synthNotes: [261, 311, 349, 392, 349, 311, 261] },
  { id: 'hey-ya', title: 'Hey Ya!', artist: 'Outkast', year: 2003, query: 'Hey Ya Outkast', synthNotes: [392, 440, 493, 587, 493, 440, 392] },
  { id: 'dancing-queen', title: 'Dancing Queen', artist: 'ABBA', year: 1976, query: 'Dancing Queen ABBA', synthNotes: [554, 493, 440, 493, 554, 659, 554] },
  { id: 'smells-like-teen-spirit', title: 'Smells Like Teen Spirit', artist: 'Nirvana', year: 1991, query: 'Smells Like Teen Spirit Nirvana', synthNotes: [349, 466, 415, 554, 349, 466, 415] },
  { id: 'flowers', title: 'Flowers', artist: 'Miley Cyrus', year: 2023, query: 'Flowers Miley Cyrus', synthNotes: [440, 493, 523, 587, 523, 493, 440] },
  { id: 'shape-of-you', title: 'Shape of You', artist: 'Ed Sheeran', year: 2017, query: 'Shape of You Ed Sheeran', synthNotes: [554, 659, 554, 554, 659, 554, 554] },
  { id: 'crazy-in-love', title: 'Crazy in Love', artist: 'Beyoncé', year: 2003, query: 'Crazy in Love Beyonce', synthNotes: [587, 523, 587, 659, 587, 523, 440] },
  // ---- City Pop, J-Pop & Anime Hits ----
  { id: 'plastic-love', title: 'Plastic Love', artist: 'Mariya Takeuchi', year: 1984, query: 'Plastic Love Mariya Takeuchi', synthNotes: [440, 523, 587, 659, 587, 523, 440] },
  { id: 'stay-with-me', title: 'Mayonaka no Door / Stay With Me', artist: 'Miki Matsubara', year: 1979, query: 'Stay With Me Miki Matsubara', synthNotes: [493, 554, 659, 740, 659, 554, 493] },
  { id: 'ride-on-time', title: 'Ride on Time', artist: 'Tatsuro Yamashita', year: 1980, query: 'Ride on Time Tatsuro Yamashita', synthNotes: [392, 440, 493, 587, 493, 440, 392] },
  { id: 'remember-summer-days', title: 'Remember Summer Days', artist: 'Anri', year: 1983, query: 'Remember Summer Days Anri', synthNotes: [523, 587, 659, 784, 659, 587, 523] },
  { id: 'fly-day-chinatown', title: 'Fly-Day Chinatown', artist: 'Yasuha', year: 1981, query: 'Fly-Day Chinatown Yasuha', synthNotes: [440, 493, 523, 659, 587, 523, 493] },
  { id: 'midnight-pretenders', title: 'Midnight Pretenders', artist: 'Tomoko Aran', year: 1983, query: 'Midnight Pretenders Tomoko Aran', synthNotes: [349, 440, 523, 587, 523, 440, 349] },
  { id: 'yoru-ni-kakeru', title: 'Yoru ni Kakeru (Into The Night)', artist: 'YOASOBI', year: 2019, query: 'Yoru ni Kakeru YOASOBI', synthNotes: [587, 659, 740, 784, 740, 659, 587] },
  { id: 'idol-yoasobi', title: 'Idol (アイドル)', artist: 'YOASOBI', year: 2023, query: 'Idol YOASOBI', synthNotes: [659, 659, 784, 659, 587, 523, 587] },
  { id: 'shinunoga-e-wa', title: 'Shinunoga E-Wa', artist: 'Fujii Kaze', year: 2020, query: 'Shinunoga E-Wa Fujii Kaze', synthNotes: [370, 440, 493, 554, 493, 440, 370] },
  { id: 'matsuri-fujii', title: 'Matsuri', artist: 'Fujii Kaze', year: 2022, query: 'Matsuri Fujii Kaze', synthNotes: [440, 493, 587, 659, 587, 493, 440] },
  { id: 'pretender', title: 'Pretender', artist: 'Official HIGE DANdism', year: 2019, query: 'Pretender Official HIGE DANdism', synthNotes: [415, 493, 554, 622, 554, 493, 415] },
  { id: 'lemon-yonezu', title: 'Lemon', artist: 'Kenshi Yonezu', year: 2018, query: 'Lemon Kenshi Yonezu', synthNotes: [493, 554, 622, 659, 622, 554, 493] },
  { id: 'kick-back', title: 'KICK BACK', artist: 'Kenshi Yonezu', year: 2022, query: 'KICK BACK Kenshi Yonezu', synthNotes: [330, 392, 440, 493, 440, 392, 330] },
  { id: 'bling-bang-bang-born', title: 'Bling-Bang-Bang-Born', artist: 'Creepy Nuts', year: 2024, query: 'Bling-Bang-Bang-Born Creepy Nuts', synthNotes: [523, 523, 622, 523, 466, 523, 622] },
  { id: 'otonoke', title: 'Otonoke', artist: 'Creepy Nuts', year: 2024, query: 'Otonoke Creepy Nuts', synthNotes: [392, 466, 523, 587, 523, 466, 392] },
  { id: 'usseewa', title: 'Usseewa', artist: 'Ado', year: 2020, query: 'Usseewa Ado', synthNotes: [466, 523, 554, 622, 554, 523, 466] },
  { id: 'gurenge', title: 'Gurenge', artist: 'LiSA', year: 2019, query: 'Gurenge LiSA', synthNotes: [330, 370, 392, 493, 440, 392, 370] },
  { id: 'unravel', title: 'unravel', artist: 'TK from Ling tosite sigure', year: 2014, query: 'unravel TK Ling tosite sigure', synthNotes: [587, 659, 587, 523, 466, 440, 466] },
  { id: 'cruel-angels-thesis', title: "A Cruel Angel's Thesis", artist: 'Yoko Takahashi', year: 1995, query: 'Cruel Angels Thesis Yoko Takahashi', synthNotes: [523, 622, 698, 622, 698, 698, 784] },
  { id: 'kaikai-kitan', title: 'Kaikai Kitan', artist: 'Eve', year: 2020, query: 'Kaikai Kitan Eve', synthNotes: [392, 440, 466, 523, 466, 440, 392] },
  { id: 'first-love-utada', title: 'First Love', artist: 'Hikaru Utada', year: 1999, query: 'First Love Hikaru Utada', synthNotes: [523, 587, 659, 587, 523, 440, 493] },
  { id: 'automatic-utada', title: 'Automatic', artist: 'Hikaru Utada', year: 1998, query: 'Automatic Hikaru Utada', synthNotes: [440, 493, 554, 659, 554, 493, 440] },
  { id: 'specialz', title: 'SPECIALZ', artist: 'King Gnu', year: 2023, query: 'SPECIALZ King Gnu', synthNotes: [311, 349, 392, 466, 392, 349, 311] },
  { id: 'koi-hoshino', title: 'Koi', artist: 'Gen Hoshino', year: 2016, query: 'Koi Gen Hoshino', synthNotes: [440, 493, 554, 587, 659, 587, 554] },
  { id: 'night-dancer', title: 'NIGHT DANCER', artist: 'imase', year: 2022, query: 'NIGHT DANCER imase', synthNotes: [493, 554, 622, 740, 622, 554, 493] },
];

const CLIP_STEPS = [0.5, 1, 2, 4, 8];
const STEP_POINTS = [1000, 800, 600, 400, 250];
const TOTAL_ROUNDS = 5;

interface CachedPreview {
  previewUrl: string | null;
  artworkUrl: string | null;
}

const previewCache = new Map<string, CachedPreview>();

async function fetchItunesPreview(song: SongDef): Promise<CachedPreview> {
  const existing = previewCache.get(song.id);
  if (existing) return existing;
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 3500);
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(song.query)}&media=music&entity=song&limit=1`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(t);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      results?: Array<{ previewUrl?: string; artworkUrl100?: string }>;
    };
    const first = json.results?.[0];
    const data: CachedPreview = {
      previewUrl: first?.previewUrl ?? null,
      artworkUrl: first?.artworkUrl100?.replace('100x100', '300x300') ?? null,
    };
    previewCache.set(song.id, data);
    return data;
  } catch {
    return { previewUrl: null, artworkUrl: null };
  }
}

export class SongBlitzGame implements ManagedMinigameEngine {
  readonly kind = 'song-blitz' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly players = new Map<string, SongBlitzPlayerState>();
  private readonly matchSongs: SongDef[];

  private phase: SongBlitzState['phase'] = 'countdown';
  private roundIndex = 0;
  private clipStep = 1; // 1..5
  private currentChoices: SongBlitzChoice[] = [];
  private currentPreviewUrl: string | null = null;
  private currentArtworkUrl: string | null = null;
  private phaseStartedAt = 0;
  private phaseEndsAt = 0;
  private phaseDurationMs = 0;
  private winnerIds: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private stepTimer: ReturnType<typeof setInterval> | null = null;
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
        streak: 0,
        guessedCurrentRound: false,
        correctCurrentRound: false,
        lastRoundPoints: 0,
      });
    }

    const deck = [...SONG_LIBRARY];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    this.matchSongs = deck.slice(0, TOTAL_ROUNDS);

    // Pre-fetch iTunes previews in background
    for (const s of this.matchSongs) {
      fetchItunesPreview(s)
        .then((res) => {
          if (this.disposed) return;
          if (this.matchSongs[this.roundIndex]?.id === s.id && !this.currentPreviewUrl && res.previewUrl) {
            this.currentPreviewUrl = res.previewUrl;
            this.currentArtworkUrl = res.artworkUrl;
            this.emit();
          }
        })
        .catch(() => {});
    }

    this.phase = 'countdown';
    this.schedule(2600, () => this.startRound(0));
    this.emit();
  }

  private clearTimers(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.stepTimer) {
      clearInterval(this.stepTimer);
      this.stepTimer = null;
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

  private startRound(idx: number): void {
    this.roundIndex = idx;
    this.clipStep = 1;
    this.phase = 'listening';

    const target = this.matchSongs[idx];
    const cached = previewCache.get(target.id);
    this.currentPreviewUrl = cached?.previewUrl ?? null;
    this.currentArtworkUrl = cached?.artworkUrl ?? null;

    // Pick 5 distractors + target, shuffle
    const distractors = SONG_LIBRARY.filter((s) => s.id !== target.id);
    for (let i = distractors.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [distractors[i], distractors[j]] = [distractors[j], distractors[i]];
    }
    const choices: SongBlitzChoice[] = [target, ...distractors.slice(0, 5)].map((s) => ({
      id: s.id,
      title: s.title,
      artist: s.artist,
    }));
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    this.currentChoices = choices;

    for (const p of this.players.values()) {
      p.guessedCurrentRound = false;
      p.correctCurrentRound = false;
      p.lastRoundPoints = 0;
    }

    this.schedule(24_000, () => this.finishRound());
    this.stepTimer = setInterval(() => {
      if (this.disposed || this.phase !== 'listening') return;
      if (this.clipStep < CLIP_STEPS.length) {
        this.clipStep += 1;
        this.emit();
      }
    }, 4500);
    this.emit();
  }

  private finishRound(): void {
    this.clearTimers();
    for (const p of this.players.values()) {
      if (!p.correctCurrentRound) {
        p.streak = 0;
      }
    }
    this.phase = 'round_result';
    this.schedule(4500, () => {
      if (this.roundIndex + 1 < this.matchSongs.length) {
        this.startRound(this.roundIndex + 1);
      } else {
        this.finishGame();
      }
    });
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

  private getSortedPlayers(): SongBlitzPlayerState[] {
    return Array.from(this.players.values())
      .map((p) => ({ ...p }))
      .sort((a, b) => b.score - a.score || b.streak - a.streak || a.name.localeCompare(b.name));
  }

  handleAction(
    playerId: string | null,
    isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string } {
    if (action === 'extend_clip') {
      if (!isHostOrVip) return { ok: false, error: 'Only Host or VIP can unlock more audio.' };
      if (this.phase !== 'listening') return { ok: false, error: 'Not in listening phase.' };
      if (this.clipStep < CLIP_STEPS.length) {
        this.clipStep += 1;
        this.emit();
      }
      return { ok: true };
    }

    if (action === 'guess') {
      if (!playerId) return { ok: false, error: 'Player required.' };
      if (this.phase !== 'listening') return { ok: false, error: 'Round is not accepting guesses.' };
      const player = this.players.get(playerId);
      if (!player) return { ok: false, error: 'Player not in match.' };
      if (player.guessedCurrentRound) return { ok: false, error: 'Already guessed this round.' };

      const choiceId = String(data?.songId ?? '');
      const target = this.matchSongs[this.roundIndex];
      const correct = choiceId === target.id;
      player.guessedCurrentRound = true;
      player.correctCurrentRound = correct;

      if (correct) {
        player.streak += 1;
        const base = STEP_POINTS[Math.min(this.clipStep - 1, STEP_POINTS.length - 1)];
        const bonus = (player.streak - 1) * 75;
        player.lastRoundPoints = base + bonus;
        player.score += player.lastRoundPoints;
      } else {
        player.streak = 0;
        player.lastRoundPoints = 0;
      }

      const active = Array.from(this.players.values()).filter((p) => p.connected);
      if (active.length > 0 && active.every((p) => p.guessedCurrentRound)) {
        this.finishRound();
      } else {
        this.emit();
      }
      return { ok: true, data: { correct, points: player.lastRoundPoints } };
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

  getState(): SongBlitzState {
    const target = this.matchSongs[this.roundIndex] ?? null;
    const revealed = this.phase === 'round_result' || this.phase === 'game_over';
    return {
      phase: this.phase,
      roundNumber: this.roundIndex + 1,
      totalRounds: this.matchSongs.length,
      currentRound: target
        ? {
            roundNumber: this.roundIndex + 1,
            clipSeconds: CLIP_STEPS[Math.min(this.clipStep - 1, CLIP_STEPS.length - 1)],
            clipStep: this.clipStep,
            previewUrl: this.currentPreviewUrl,
            synthNotes: target.synthNotes,
            choices: this.currentChoices,
            revealedTrack: revealed
              ? {
                  title: target.title,
                  artist: target.artist,
                  artworkUrl: this.currentArtworkUrl,
                  year: target.year,
                }
              : null,
          }
        : null,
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
