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
] as const satisfies readonly MinigameDef[];

export type MinigameId = (typeof MINIGAMES)[number]['id'];

export const MINIGAME_MAP: Record<MinigameId, MinigameDef> = Object.fromEntries(
  MINIGAMES.map((m) => [m.id, m])
) as Record<MinigameId, MinigameDef>;

export function isValidMinigameId(id: string): id is MinigameId {
  return id in MINIGAME_MAP;
}
