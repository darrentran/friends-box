export interface MinigameDef {
  id: string;
  title: string;
  tagline: string;
  minPlayers: number;
  maxPlayers: number;
  accent: string;
  surface: string;
  status: 'template' | 'ready';
}

export const MINIGAMES = [
  {
    id: 'word-chain',
    title: 'Word Chain',
    tagline: 'Simultaneous word rush, chaos prompts & math blitz before the fuse blows',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#4EA8FF',
    surface: '#1D2C4A',
    status: 'ready',
  },
  {
    id: 'reaction-time',
    title: 'Reaction Time',
    tagline: '5 live drops — tap the instant the screen turns green for lowest avg ms',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#2CEAA3',
    surface: '#15342E',
    status: 'ready',
  },
  {
    id: 'visual-memory',
    title: 'Visual Memory',
    tagline: 'Memorize flashing tile grids as they grow bigger every level',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#58C4FF',
    surface: '#182C46',
    status: 'ready',
  },
  {
    id: 'typing-test',
    title: 'Typing Sprint',
    tagline: 'Race the same passage live — highest WPM & accuracy takes the crown',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#FFC947',
    surface: '#352A1B',
    status: 'ready',
  },
  {
    id: 'chimp-test',
    title: 'Chimp Test',
    tagline: 'Tap numbered tiles 1 to N in order after they vanish — beat a chimp',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#FF8A3D',
    surface: '#3A231E',
    status: 'ready',
  },
  {
    id: 'number-memory',
    title: 'Number Memory',
    tagline: 'Flash numbers grow +1 digit each round — how long can you remember?',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#A970FF',
    surface: '#2B1F48',
    status: 'ready',
  },
  {
    id: 'sequence-memory',
    title: 'Sequence Memory',
    tagline: 'Watch the 3×3 pattern light up and repeat longer sequences every round',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#FF5C8A',
    surface: '#3A1D36',
    status: 'ready',
  },
  {
    id: 'poke-price',
    title: 'PokéPrice',
    tagline: 'Costcodle for Pokémon! Guess raw card & sealed product market prices in 6 tries',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#FFCB05',
    surface: '#35261A',
    status: 'ready',
  },
  {
    id: 'edmonton-tap',
    title: 'YEG Map Tap',
    tagline: 'Pin iconic Edmonton landmarks on a label-free city map — closest pin wins!',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#38BDF8',
    surface: '#162C42',
    status: 'ready',
  },
  {
    id: 'perceptle',
    title: 'Perceptle',
    tagline: '5 visual & timing instincts — Count, Split, Angle, Track & Tempo scored 0–500',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#34D399',
    surface: '#14332C',
    status: 'ready',
  },
  {
    id: 'dino-run',
    title: 'Dino Run',
    tagline: 'Chrome T-Rex endless runner showdown — dodge cacti & pteros to last the longest',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#A3E635',
    surface: '#21331A',
    status: 'ready',
  },
  {
    id: 'captcha-duel',
    title: 'Captcha Duel',
    tagline: 'Escalating chaotic captchas — play 1v1 Tournament Bracket or Free-for-All Rush',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#F472B6',
    surface: '#3A1C34',
    status: 'ready',
  },
  {
    id: 'pictionary',
    title: 'Pictionary',
    tagline: 'Draw secret prompts live on your phone while friends race to guess on TV',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#FB923C',
    surface: '#3A2419',
    status: 'ready',
  },
  {
    id: 'blackjack',
    title: 'Blackjack',
    tagline: '5 hands vs the Dealer — wager, Hit, Stand or Double Down for the biggest bankroll',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#EF4444',
    surface: '#3A1A24',
    status: 'ready',
  },
  {
    id: 'poker',
    title: "Texas Hold'em",
    tagline: 'Private hole cards on phones, community board on TV — bluff & stack the table',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#10B981',
    surface: '#133229',
    status: 'ready',
  },
  {
    id: 'mines',
    title: 'Mines',
    tagline: 'Stake-style 5×5 gem hunt — pick your mines, multiply your wager & cash out for profit',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#22D3EE',
    surface: '#132D3B',
    status: 'ready',
  },
  {
    id: 'rocket-crash',
    title: 'Rocket Crash',
    tagline: 'DraftKings Rocket clone — ride the rising multiplier & hit Bail before it explodes!',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#F59E0B',
    surface: '#382515',
    status: 'ready',
  },
  {
    id: 'song-blitz',
    title: 'Song Blitz',
    tagline: 'Heardle-style music rush — hear 0.5s→8s clips & guess the hit track fastest!',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#1DB954',
    surface: '#123322',
    status: 'ready',
  },
  {
    id: 'higher-lower',
    title: 'Higher or Lower',
    tagline: 'Compare viral search volumes & pop-culture stats — build streaks to win!',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#F97316',
    surface: '#3A2116',
    status: 'ready',
  },
  {
    id: 'color-match',
    title: 'Color Match',
    tagline: 'Mix RGB/HSL sliders to match the exact target shade — closest match % wins!',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#EC4899',
    surface: '#3A1931',
    status: 'ready',
  },
  {
    id: 'gartic-phone',
    title: 'Gartic Phone',
    tagline: 'Telephone drawing chaos — Write → Draw → Guess, then vote on the funniest chain!',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#8B5CF6',
    surface: '#281E4A',
    status: 'ready',
  },
  {
    id: 'bluff-box',
    title: 'Bluff Box',
    tagline: 'Write fake lies to bizarre real trivia facts — fool friends & spot the truth!',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#F43F5E',
    surface: '#3B1829',
    status: 'ready',
  },
  {
    id: 'vibe-check',
    title: 'Vibe Check',
    tagline: 'Wavelength mind-reading — give a short clue & dial into the Psychic’s spectrum!',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#06B6D4',
    surface: '#112E3B',
    status: 'ready',
  },
  {
    id: 'trivia-showdown',
    title: 'Trivia Showdown',
    tagline: 'Live Open Trivia DB speed quiz across 5 packs + a Final All-In Wager!',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#EAB308',
    surface: '#382B13',
    status: 'ready',
  },
  {
    id: 'knockout-arena',
    title: 'Knockout Arena',
    tagline: 'Simultaneous slingshot sumo! Aim on your phone & knock friends off the neon ring!',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#C026D3',
    surface: '#34163F',
    status: 'ready',
  },
] as const satisfies readonly MinigameDef[];

export type MinigameId = (typeof MINIGAMES)[number]['id'];

export type BenchmarkKind =
  | 'reaction-time'
  | 'visual-memory'
  | 'typing-test'
  | 'chimp-test'
  | 'number-memory'
  | 'sequence-memory';

export const BENCHMARK_IDS: readonly BenchmarkKind[] = [
  'reaction-time',
  'visual-memory',
  'typing-test',
  'chimp-test',
  'number-memory',
  'sequence-memory',
] as const;

export function isBenchmarkMinigame(id: string): id is BenchmarkKind {
  return (BENCHMARK_IDS as readonly string[]).includes(id);
}

export const MINIGAME_MAP: Record<MinigameId, MinigameDef> = Object.fromEntries(
  MINIGAMES.map((m) => [m.id, m])
) as Record<MinigameId, MinigameDef>;

export const PLAYABLE_MINIGAMES: readonly MinigameDef[] = MINIGAMES.filter(
  (m) => m.status === 'ready'
);

export const PLAYABLE_MINIGAME_IDS: readonly MinigameId[] = PLAYABLE_MINIGAMES.map(
  (m) => m.id as MinigameId
);

export function isValidMinigameId(id: string): id is MinigameId {
  return id in MINIGAME_MAP;
}

export type GameMode = 'blitz' | 'full' | 'unlimited';

export interface GameModeDef {
  id: GameMode;
  title: string;
  subtitle: string;
  description: string;
  accent: string;
  surface: string;
  targetGames: number | null;
}

export const BLITZ_GAME_COUNT = 5;

export const GAME_MODES: readonly GameModeDef[] = [
  {
    id: 'blitz',
    title: 'Blitz',
    subtitle: `${BLITZ_GAME_COUNT} Games`,
    description: `Players vote & choose ${BLITZ_GAME_COUNT} minigames before the final podium.`,
    accent: '#FFC947',
    surface: '#352A1B',
    targetGames: BLITZ_GAME_COUNT,
  },
  {
    id: 'full',
    title: 'Full',
    subtitle: `All ${PLAYABLE_MINIGAMES.length} Games`,
    description: `Play through all ${PLAYABLE_MINIGAMES.length} playable minigames in a grand tour.`,
    accent: '#2CEAA3',
    surface: '#15342E',
    targetGames: PLAYABLE_MINIGAMES.length,
  },
  {
    id: 'unlimited',
    title: 'Unlimited',
    subtitle: 'Endless',
    description: 'Play unlimited minigames non-stop with a live leaderboard.',
    accent: '#4EA8FF',
    surface: '#1D2C4A',
    targetGames: null,
  },
] as const;

export const GAME_MODE_MAP: Record<GameMode, GameModeDef> = Object.fromEntries(
  GAME_MODES.map((m) => [m.id, m])
) as Record<GameMode, GameModeDef>;

export function isValidGameMode(mode: string): mode is GameMode {
  return mode in GAME_MODE_MAP;
}
