import type {
  HigherLowerItem,
  HigherLowerPlayerState,
  HigherLowerState,
  Player,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

const TOTAL_ROUNDS = 7;

/** Real-world monthly Google search volumes (approximate global averages, in thousands/month) */
const HIGHER_LOWER_POOL: readonly HigherLowerItem[] = [
  { id: 'youtube', label: 'YouTube', subtitle: 'Video platform', category: 'Tech', emoji: '▶️', value: 1120000, unit: 'monthly searches (K)' },
  { id: 'weather', label: 'Weather', subtitle: 'Daily forecast', category: 'Everyday', emoji: '🌦️', value: 680000, unit: 'monthly searches (K)' },
  { id: 'amazon', label: 'Amazon', subtitle: 'Online shopping', category: 'Brands', emoji: '📦', value: 520000, unit: 'monthly searches (K)' },
  { id: 'chatgpt', label: 'ChatGPT', subtitle: 'AI assistant', category: 'Tech', emoji: '🤖', value: 380000, unit: 'monthly searches (K)' },
  { id: 'netflix', label: 'Netflix', subtitle: 'Streaming giant', category: 'Entertainment', emoji: '🎬', value: 245000, unit: 'monthly searches (K)' },
  { id: 'instagram', label: 'Instagram', subtitle: 'Social media', category: 'Tech', emoji: '📸', value: 410000, unit: 'monthly searches (K)' },
  { id: 'tiktok', label: 'TikTok', subtitle: 'Short-form video', category: 'Tech', emoji: '🎵', value: 290000, unit: 'monthly searches (K)' },
  { id: 'roblox', label: 'Roblox', subtitle: 'Online game platform', category: 'Gaming', emoji: '🧱', value: 165000, unit: 'monthly searches (K)' },
  { id: 'minecraft', label: 'Minecraft', subtitle: 'Sandbox game', category: 'Gaming', emoji: '⛏️', value: 110000, unit: 'monthly searches (K)' },
  { id: 'fortnite', label: 'Fortnite', subtitle: 'Battle royale', category: 'Gaming', emoji: '🪂', value: 78000, unit: 'monthly searches (K)' },
  { id: 'pokemon', label: 'Pokémon', subtitle: 'Cards & games', category: 'Gaming', emoji: '⚡', value: 64000, unit: 'monthly searches (K)' },
  { id: 'league-of-legends', label: 'League of Legends', subtitle: 'MOBA game', category: 'Gaming', emoji: '⚔️', value: 45000, unit: 'monthly searches (K)' },
  { id: 'valorant', label: 'Valorant', subtitle: 'Tactical shooter', category: 'Gaming', emoji: '🎯', value: 36000, unit: 'monthly searches (K)' },
  { id: 'maplestory', label: 'MapleStory', subtitle: '2D MMORPG', category: 'Gaming', emoji: '🍁', value: 4200, unit: 'monthly searches (K)' },
  { id: 'wordle', label: 'Wordle', subtitle: 'Daily word puzzle', category: 'Gaming', emoji: '🟩', value: 92000, unit: 'monthly searches (K)' },
  { id: 'taylor-swift', label: 'Taylor Swift', subtitle: 'Pop superstar', category: 'Music', emoji: '🎤', value: 68000, unit: 'monthly searches (K)' },
  { id: 'cristiano-ronaldo', label: 'Cristiano Ronaldo', subtitle: 'Football icon', category: 'Sports', emoji: '⚽', value: 55000, unit: 'monthly searches (K)' },
  { id: 'lionel-messi', label: 'Lionel Messi', subtitle: 'Football legend', category: 'Sports', emoji: '🏆', value: 48000, unit: 'monthly searches (K)' },
  { id: 'lebron-james', label: 'LeBron James', subtitle: 'NBA star', category: 'Sports', emoji: '🏀', value: 22000, unit: 'monthly searches (K)' },
  { id: 'connor-mcdavid', label: 'Connor McDavid', subtitle: 'Edmonton Oilers captain', category: 'Sports', emoji: '🏒', value: 2900, unit: 'monthly searches (K)' },
  { id: 'nba', label: 'NBA', subtitle: 'Basketball league', category: 'Sports', emoji: '🏀', value: 135000, unit: 'monthly searches (K)' },
  { id: 'nhl', label: 'NHL', subtitle: 'Hockey league', category: 'Sports', emoji: '🏒', value: 54000, unit: 'monthly searches (K)' },
  { id: 'ufc', label: 'UFC', subtitle: 'Mixed martial arts', category: 'Sports', emoji: '🥊', value: 41000, unit: 'monthly searches (K)' },
  { id: 'costco', label: 'Costco', subtitle: 'Warehouse club', category: 'Brands', emoji: '🛒', value: 74000, unit: 'monthly searches (K)' },
  { id: 'mcdonalds', label: "McDonald's", subtitle: 'Fast food chain', category: 'Food', emoji: '🍟', value: 62000, unit: 'monthly searches (K)' },
  { id: 'starbucks', label: 'Starbucks', subtitle: 'Coffee chain', category: 'Food', emoji: '☕', value: 46000, unit: 'monthly searches (K)' },
  { id: 'tim-hortons', label: 'Tim Hortons', subtitle: 'Canadian coffee', category: 'Food', emoji: '🍩', value: 14500, unit: 'monthly searches (K)' },
  { id: 'pizza', label: 'Pizza', subtitle: 'Everyone’s favourite', category: 'Food', emoji: '🍕', value: 38000, unit: 'monthly searches (K)' },
  { id: 'sushi', label: 'Sushi', subtitle: 'Japanese cuisine', category: 'Food', emoji: '🍣', value: 21000, unit: 'monthly searches (K)' },
  { id: 'ramen', label: 'Ramen', subtitle: 'Noodle soup', category: 'Food', emoji: '🍜', value: 12800, unit: 'monthly searches (K)' },
  { id: 'dim-sum', label: 'Dim Sum', subtitle: 'Cantonese brunch', category: 'Food', emoji: '🥟', value: 3100, unit: 'monthly searches (K)' },
  { id: 'bubble-tea', label: 'Bubble Tea', subtitle: 'Boba drink', category: 'Food', emoji: '🧋', value: 6400, unit: 'monthly searches (K)' },
  { id: 'bitcoin', label: 'Bitcoin', subtitle: 'Cryptocurrency', category: 'Finance', emoji: '🪙', value: 58000, unit: 'monthly searches (K)' },
  { id: 'tesla', label: 'Tesla', subtitle: 'EV automaker', category: 'Brands', emoji: '⚡', value: 33000, unit: 'monthly searches (K)' },
  { id: 'iphone', label: 'iPhone', subtitle: 'Apple smartphone', category: 'Tech', emoji: '📱', value: 84000, unit: 'monthly searches (K)' },
  { id: 'spotify', label: 'Spotify', subtitle: 'Music streaming', category: 'Tech', emoji: '🎧', value: 148000, unit: 'monthly searches (K)' },
  { id: 'discord', label: 'Discord', subtitle: 'Voice & chat app', category: 'Tech', emoji: '💬', value: 89000, unit: 'monthly searches (K)' },
  { id: 'reddit', label: 'Reddit', subtitle: 'Internet forum', category: 'Tech', emoji: '👽', value: 126000, unit: 'monthly searches (K)' },
  { id: 'drake', label: 'Drake', subtitle: 'Rapper', category: 'Music', emoji: '🦉', value: 26000, unit: 'monthly searches (K)' },
  { id: 'kendrick-lamar', label: 'Kendrick Lamar', subtitle: 'Rapper', category: 'Music', emoji: '👑', value: 19500, unit: 'monthly searches (K)' },
  { id: 'anime', label: 'Anime', subtitle: 'Japanese animation', category: 'Entertainment', emoji: '✨', value: 49000, unit: 'monthly searches (K)' },
  { id: 'one-piece', label: 'One Piece', subtitle: 'Manga & anime', category: 'Entertainment', emoji: '🏴‍☠️', value: 24000, unit: 'monthly searches (K)' },
  { id: 'edmonton', label: 'Edmonton', subtitle: 'Capital of Alberta', category: 'Places', emoji: '🏙️', value: 5800, unit: 'monthly searches (K)' },
  { id: 'tokyo', label: 'Tokyo', subtitle: 'Capital of Japan', category: 'Places', emoji: '🗼', value: 16200, unit: 'monthly searches (K)' },
  { id: 'pickleball', label: 'Pickleball', subtitle: 'Paddle sport', category: 'Sports', emoji: '🏓', value: 7600, unit: 'monthly searches (K)' },
  { id: 'volleyball', label: 'Volleyball', subtitle: 'Court sport', category: 'Sports', emoji: '🏐', value: 11400, unit: 'monthly searches (K)' },
  { id: 'bouldering', label: 'Bouldering', subtitle: 'Climbing discipline', category: 'Sports', emoji: '🧗', value: 1850, unit: 'monthly searches (K)' },
  // ---- Classic higherlowergame.com-inspired expansion (Landmarks, Movies, Animals, Mysteries, Cars, Brands, Places) ----
  { id: 'eiffel-tower', label: 'Eiffel Tower', subtitle: 'Paris landmark', category: 'Landmarks', emoji: '🗼', value: 4100, unit: 'monthly searches (K)' },
  { id: 'great-wall', label: 'Great Wall of China', subtitle: 'Ancient wonder', category: 'Landmarks', emoji: '🧱', value: 2400, unit: 'monthly searches (K)' },
  { id: 'machu-picchu', label: 'Machu Picchu', subtitle: 'Incan citadel in Peru', category: 'Landmarks', emoji: '⛰️', value: 2700, unit: 'monthly searches (K)' },
  { id: 'grand-canyon', label: 'Grand Canyon', subtitle: 'Arizona gorge', category: 'Landmarks', emoji: '🏜️', value: 3300, unit: 'monthly searches (K)' },
  { id: 'mount-everest', label: 'Mount Everest', subtitle: 'Highest peak on Earth', category: 'Landmarks', emoji: '🏔️', value: 3900, unit: 'monthly searches (K)' },
  { id: 'statue-of-liberty', label: 'Statue of Liberty', subtitle: 'NYC monument', category: 'Landmarks', emoji: '🗽', value: 2900, unit: 'monthly searches (K)' },
  { id: 'taj-mahal', label: 'Taj Mahal', subtitle: 'Ivory-white mausoleum', category: 'Landmarks', emoji: '🕌', value: 5100, unit: 'monthly searches (K)' },
  { id: 'stonehenge', label: 'Stonehenge', subtitle: 'Prehistoric ring', category: 'Landmarks', emoji: '🪨', value: 1650, unit: 'monthly searches (K)' },
  { id: 'niagara-falls', label: 'Niagara Falls', subtitle: 'Border waterfalls', category: 'Landmarks', emoji: '🌊', value: 4800, unit: 'monthly searches (K)' },
  { id: 'banff', label: 'Banff National Park', subtitle: 'Alberta Rockies gem', category: 'Places', emoji: '🏔️', value: 2200, unit: 'monthly searches (K)' },
  { id: 'harry-potter', label: 'Harry Potter', subtitle: 'Wizarding franchise', category: 'Movies & TV', emoji: '⚡', value: 44000, unit: 'monthly searches (K)' },
  { id: 'star-wars', label: 'Star Wars', subtitle: 'Sci-fi saga', category: 'Movies & TV', emoji: '🌌', value: 31000, unit: 'monthly searches (K)' },
  { id: 'stranger-things', label: 'Stranger Things', subtitle: 'Netflix sci-fi hit', category: 'Movies & TV', emoji: '🔦', value: 18500, unit: 'monthly searches (K)' },
  { id: 'game-of-thrones', label: 'Game of Thrones', subtitle: 'Fantasy series', category: 'Movies & TV', emoji: '🐉', value: 15200, unit: 'monthly searches (K)' },
  { id: 'breaking-bad', label: 'Breaking Bad', subtitle: 'Crime drama', category: 'Movies & TV', emoji: '🧪', value: 11800, unit: 'monthly searches (K)' },
  { id: 'the-office', label: 'The Office', subtitle: 'Mockumentary sitcom', category: 'Movies & TV', emoji: '📎', value: 13400, unit: 'monthly searches (K)' },
  { id: 'shrek', label: 'Shrek', subtitle: 'Iconic green ogre', category: 'Movies & TV', emoji: '🧅', value: 9400, unit: 'monthly searches (K)' },
  { id: 'spider-man', label: 'Spider-Man', subtitle: 'Marvel superhero', category: 'Movies & TV', emoji: '🕷️', value: 27500, unit: 'monthly searches (K)' },
  { id: 'batman', label: 'Batman', subtitle: 'Dark Knight', category: 'Movies & TV', emoji: '🦇', value: 19800, unit: 'monthly searches (K)' },
  { id: 'titanic', label: 'Titanic', subtitle: 'Ship & blockbuster film', category: 'Movies & TV', emoji: '🚢', value: 11200, unit: 'monthly searches (K)' },
  { id: 'godzilla', label: 'Godzilla', subtitle: 'King of the Monsters', category: 'Movies & TV', emoji: '🦖', value: 10600, unit: 'monthly searches (K)' },
  { id: 'studio-ghibli', label: 'Studio Ghibli', subtitle: 'Japanese animation studio', category: 'Entertainment', emoji: '🍃', value: 6800, unit: 'monthly searches (K)' },
  { id: 'attack-on-titan', label: 'Attack on Titan', subtitle: 'Hit anime series', category: 'Entertainment', emoji: '⚔️', value: 9800, unit: 'monthly searches (K)' },
  { id: 'jujutsu-kaisen', label: 'Jujutsu Kaisen', subtitle: 'Supernatural anime', category: 'Entertainment', emoji: '🌀', value: 14200, unit: 'monthly searches (K)' },
  { id: 'illuminati', label: 'Illuminati', subtitle: 'Secret society lore', category: 'Mysteries', emoji: '👁️', value: 2300, unit: 'monthly searches (K)' },
  { id: 'area-51', label: 'Area 51', subtitle: 'Nevada military base', category: 'Mysteries', emoji: '🛸', value: 2800, unit: 'monthly searches (K)' },
  { id: 'bermuda-triangle', label: 'Bermuda Triangle', subtitle: 'Atlantic mystery zone', category: 'Mysteries', emoji: '🔺', value: 2100, unit: 'monthly searches (K)' },
  { id: 'flat-earth', label: 'Flat Earth', subtitle: 'Conspiracy theory', category: 'Mysteries', emoji: '🌍', value: 1500, unit: 'monthly searches (K)' },
  { id: 'bigfoot', label: 'Bigfoot', subtitle: 'Sasquatch cryptid', category: 'Mysteries', emoji: '🦶', value: 2600, unit: 'monthly searches (K)' },
  { id: 'loch-ness', label: 'Loch Ness Monster', subtitle: 'Scottish lake cryptid', category: 'Mysteries', emoji: '🦕', value: 920, unit: 'monthly searches (K)' },
  { id: 'elon-musk', label: 'Elon Musk', subtitle: 'Tech billionaire', category: 'People', emoji: '🚀', value: 39000, unit: 'monthly searches (K)' },
  { id: 'mrbeast', label: 'MrBeast', subtitle: 'YouTube creator', category: 'People', emoji: '💵', value: 28000, unit: 'monthly searches (K)' },
  { id: 'beyonce', label: 'Beyoncé', subtitle: 'Pop & R&B icon', category: 'Music', emoji: '🐝', value: 17500, unit: 'monthly searches (K)' },
  { id: 'bts', label: 'BTS', subtitle: 'K-Pop superstars', category: 'Music', emoji: '💜', value: 34000, unit: 'monthly searches (K)' },
  { id: 'blackpink', label: 'BLACKPINK', subtitle: 'K-Pop girl group', category: 'Music', emoji: '🖤', value: 18900, unit: 'monthly searches (K)' },
  { id: 'michael-jordan', label: 'Michael Jordan', subtitle: 'Basketball GOAT', category: 'Sports', emoji: '👟', value: 10400, unit: 'monthly searches (K)' },
  { id: 'shohei-ohtani', label: 'Shohei Ohtani', subtitle: 'MLB two-way star', category: 'Sports', emoji: '⚾', value: 12100, unit: 'monthly searches (K)' },
  { id: 'formula-1', label: 'Formula 1', subtitle: 'Motorsport championship', category: 'Sports', emoji: '🏎️', value: 37000, unit: 'monthly searches (K)' },
  { id: 'olympics', label: 'Olympics', subtitle: 'Global athletic games', category: 'Sports', emoji: '🏅', value: 29500, unit: 'monthly searches (K)' },
  { id: 'chess', label: 'Chess', subtitle: 'Classic board game', category: 'Gaming', emoji: '♟️', value: 47000, unit: 'monthly searches (K)' },
  { id: 'gta-6', label: 'GTA 6', subtitle: 'Upcoming Rockstar game', category: 'Gaming', emoji: '🌴', value: 25000, unit: 'monthly searches (K)' },
  { id: 'elden-ring', label: 'Elden Ring', subtitle: 'Action RPG', category: 'Gaming', emoji: '💍', value: 11500, unit: 'monthly searches (K)' },
  { id: 'nintendo-switch', label: 'Nintendo Switch', subtitle: 'Hybrid console', category: 'Gaming', emoji: '🎮', value: 18200, unit: 'monthly searches (K)' },
  { id: 'ferrari', label: 'Ferrari', subtitle: 'Italian supercars', category: 'Cars', emoji: '🏎️', value: 15800, unit: 'monthly searches (K)' },
  { id: 'lamborghini', label: 'Lamborghini', subtitle: 'Exotic supercars', category: 'Cars', emoji: '🐂', value: 14900, unit: 'monthly searches (K)' },
  { id: 'porsche', label: 'Porsche', subtitle: 'German sports cars', category: 'Cars', emoji: '🏁', value: 17100, unit: 'monthly searches (K)' },
  { id: 'toyota', label: 'Toyota', subtitle: 'Global automaker', category: 'Cars', emoji: '🚗', value: 36500, unit: 'monthly searches (K)' },
  { id: 'nike', label: 'Nike', subtitle: 'Sportswear giant', category: 'Brands', emoji: '✔️', value: 59000, unit: 'monthly searches (K)' },
  { id: 'adidas', label: 'Adidas', subtitle: 'Three-stripe sportswear', category: 'Brands', emoji: '👟', value: 35000, unit: 'monthly searches (K)' },
  { id: 'ikea', label: 'IKEA', subtitle: 'Flat-pack furniture', category: 'Brands', emoji: '🛋️', value: 67000, unit: 'monthly searches (K)' },
  { id: 'lego', label: 'LEGO', subtitle: 'Interlocking bricks', category: 'Brands', emoji: '🧱', value: 27000, unit: 'monthly searches (K)' },
  { id: 'rolex', label: 'Rolex', subtitle: 'Luxury Swiss watches', category: 'Brands', emoji: '⌚', value: 19200, unit: 'monthly searches (K)' },
  { id: 'disney', label: 'Disney', subtitle: 'Theme parks & studios', category: 'Brands', emoji: '🏰', value: 43000, unit: 'monthly searches (K)' },
  { id: 'nasa', label: 'NASA', subtitle: 'Space agency', category: 'Science', emoji: '🛰️', value: 23500, unit: 'monthly searches (K)' },
  { id: 'black-hole', label: 'Black Hole', subtitle: 'Cosmic gravity well', category: 'Science', emoji: '🕳️', value: 4400, unit: 'monthly searches (K)' },
  { id: 'mars', label: 'Mars', subtitle: 'The Red Planet', category: 'Science', emoji: '🔴', value: 8900, unit: 'monthly searches (K)' },
  { id: 'aurora-borealis', label: 'Northern Lights', subtitle: 'Aurora borealis', category: 'Science', emoji: '🌌', value: 5600, unit: 'monthly searches (K)' },
  { id: 'capybara', label: 'Capybara', subtitle: 'Chill giant rodent', category: 'Animals', emoji: '🦫', value: 6200, unit: 'monthly searches (K)' },
  { id: 'great-white-shark', label: 'Shark', subtitle: 'Ocean apex predator', category: 'Animals', emoji: '🦈', value: 11900, unit: 'monthly searches (K)' },
  { id: 'giant-panda', label: 'Panda', subtitle: 'Bamboo-loving bear', category: 'Animals', emoji: '🐼', value: 9100, unit: 'monthly searches (K)' },
  { id: 'dinosaurs', label: 'Dinosaurs', subtitle: 'Prehistoric reptiles', category: 'Animals', emoji: '🦕', value: 7800, unit: 'monthly searches (K)' },
  { id: 'cats', label: 'Cats', subtitle: 'Internet rulers', category: 'Animals', emoji: '🐱', value: 32000, unit: 'monthly searches (K)' },
  { id: 'dogs', label: 'Dogs', subtitle: 'Best friends', category: 'Animals', emoji: '🐶', value: 38500, unit: 'monthly searches (K)' },
  { id: 'tacos', label: 'Tacos', subtitle: 'Mexican street food', category: 'Food', emoji: '🌮', value: 9600, unit: 'monthly searches (K)' },
  { id: 'chocolate', label: 'Chocolate', subtitle: 'Sweet classic', category: 'Food', emoji: '🍫', value: 14100, unit: 'monthly searches (K)' },
  { id: 'ice-cream', label: 'Ice Cream', subtitle: 'Frozen dessert', category: 'Food', emoji: '🍦', value: 18400, unit: 'monthly searches (K)' },
  { id: 'avocado', label: 'Avocado', subtitle: 'Toast topping', category: 'Food', emoji: '🥑', value: 8200, unit: 'monthly searches (K)' },
  { id: 'matcha', label: 'Matcha', subtitle: 'Japanese green tea', category: 'Food', emoji: '🍵', value: 5300, unit: 'monthly searches (K)' },
  { id: 'hot-pot', label: 'Hot Pot', subtitle: 'Simmering table feast', category: 'Food', emoji: '🍲', value: 4700, unit: 'monthly searches (K)' },
  { id: 'paris', label: 'Paris', subtitle: 'City of Light', category: 'Places', emoji: '🥐', value: 24500, unit: 'monthly searches (K)' },
  { id: 'london', label: 'London', subtitle: 'UK capital', category: 'Places', emoji: '🎡', value: 31500, unit: 'monthly searches (K)' },
  { id: 'dubai', label: 'Dubai', subtitle: 'Skyscraper oasis', category: 'Places', emoji: '🏙️', value: 29000, unit: 'monthly searches (K)' },
  { id: 'hawaii', label: 'Hawaii', subtitle: 'Pacific islands', category: 'Places', emoji: '🌺', value: 13800, unit: 'monthly searches (K)' },
  { id: 'bali', label: 'Bali', subtitle: 'Indonesian paradise', category: 'Places', emoji: '🏝️', value: 10900, unit: 'monthly searches (K)' },
  { id: 'las-vegas', label: 'Las Vegas', subtitle: 'Entertainment capital', category: 'Places', emoji: '🎰', value: 19600, unit: 'monthly searches (K)' },
];

export class HigherLowerGame implements ManagedMinigameEngine {
  readonly kind = 'higher-lower' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly players = new Map<string, HigherLowerPlayerState>();
  private readonly sequence: HigherLowerItem[];

  private phase: HigherLowerState['phase'] = 'countdown';
  private roundIndex = 0;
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
        score: 0,
        streak: 0,
        bestStreak: 0,
        lockedChoice: null,
        lastCorrect: null,
        lastPoints: 0,
      });
    }

    const deck = [...HIGHER_LOWER_POOL];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    this.sequence = deck.slice(0, TOTAL_ROUNDS + 1);

    this.phase = 'countdown';
    this.schedule(2400, () => this.startRound(0));
    this.emit();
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

  private startRound(idx: number): void {
    this.roundIndex = idx;
    this.phase = 'choosing';
    for (const p of this.players.values()) {
      p.lockedChoice = null;
      p.lastCorrect = null;
      p.lastPoints = 0;
    }
    this.schedule(9500, () => this.finishRound());
    this.emit();
  }

  private finishRound(): void {
    this.clearTimer();
    const left = this.sequence[this.roundIndex];
    const right = this.sequence[this.roundIndex + 1];
    const correct: 'higher' | 'lower' = right.value >= left.value ? 'higher' : 'lower';

    for (const p of this.players.values()) {
      const ok = p.lockedChoice === correct;
      p.lastCorrect = ok;
      if (ok) {
        p.streak += 1;
        p.bestStreak = Math.max(p.bestStreak, p.streak);
        p.lastPoints = 100 + (p.streak - 1) * 50;
        p.score += p.lastPoints;
      } else {
        p.streak = 0;
        p.lastPoints = 0;
      }
    }

    this.phase = 'round_result';
    this.schedule(3600, () => {
      if (this.roundIndex + 1 < TOTAL_ROUNDS) {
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

  private getSortedPlayers(): HigherLowerPlayerState[] {
    return Array.from(this.players.values())
      .map((p) => ({ ...p }))
      .sort(
        (a, b) =>
          b.score - a.score || b.bestStreak - a.bestStreak || a.name.localeCompare(b.name)
      );
  }

  handleAction(
    playerId: string | null,
    _isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string } {
    if (action !== 'choose') return { ok: false, error: 'Unknown action.' };
    if (!playerId) return { ok: false, error: 'Player required.' };
    if (this.phase !== 'choosing') return { ok: false, error: 'Choices are locked.' };

    const player = this.players.get(playerId);
    if (!player) return { ok: false, error: 'Player not in match.' };
    if (player.lockedChoice) return { ok: false, error: 'Already locked in.' };

    const choice = data?.choice === 'higher' ? 'higher' : data?.choice === 'lower' ? 'lower' : null;
    if (!choice) return { ok: false, error: 'Pick higher or lower.' };

    player.lockedChoice = choice;
    const active = Array.from(this.players.values()).filter((p) => p.connected);
    if (active.length > 0 && active.every((p) => p.lockedChoice !== null)) {
      this.finishRound();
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

  getState(): HigherLowerState {
    const left = this.sequence[this.roundIndex] ?? null;
    const right = this.sequence[this.roundIndex + 1] ?? null;
    const reveal = this.phase === 'round_result' || this.phase === 'game_over';
    return {
      phase: this.phase,
      roundNumber: this.roundIndex + 1,
      totalRounds: TOTAL_ROUNDS,
      leftItem: left,
      rightItem: right ? { ...right, value: reveal ? right.value : null } : null,
      correctAnswer:
        reveal && left && right ? (right.value >= left.value ? 'higher' : 'lower') : null,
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
      winningDetail: top ? `${top.score.toLocaleString()} pts (${top.bestStreak} streak)` : null,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimer();
  }
}
