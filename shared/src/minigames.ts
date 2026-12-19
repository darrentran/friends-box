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
    id: 'trivia-blitz',
    title: 'Trivia Blitz',
    tagline: 'Rapid-fire questions & streak multipliers',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#FFC947',
    surface: '#2A2344',
    status: 'template',
  },
  {
    id: 'sketch-mash',
    title: 'Sketch Mash',
    tagline: 'Draw wild prompts & guess the chaos',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#FF6464',
    surface: '#3B2034',
    status: 'template',
  },
  {
    id: 'hot-takes',
    title: 'Hot Takes',
    tagline: 'Spicy opinions, blind reveals & live votes',
    minPlayers: 1,
    maxPlayers: 16,
    accent: '#FF7EDB',
    surface: '#342047',
    status: 'template',
  },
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

export function isValidMinigameId(id: string): id is MinigameId {
  return id in MINIGAME_MAP;
}
