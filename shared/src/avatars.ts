export interface AvatarDef {
  id: string;
  label: string;
  bg: string;
  accent: string;
}

export const AVATARS = [
  { id: 'fox', label: 'DJ Fox', bg: '#FFD3A5', accent: '#FF7A3D' },
  { id: 'bear', label: 'Beanie Bear', bg: '#A8DCFF', accent: '#3D9BFF' },
  { id: 'frog', label: 'Shades Frog', bg: '#B5F5C8', accent: '#28C76F' },
  { id: 'cat', label: 'Fang Cat', bg: '#E5C6FF', accent: '#A855F7' },
  { id: 'koala', label: 'Chill Koala', bg: '#FFF0A8', accent: '#F5B700' },
  { id: 'panda', label: 'Bamboo Panda', bg: '#DCE8F5', accent: '#64748B' },
  { id: 'bunny', label: 'Floppy Bunny', bg: '#FFC7DE', accent: '#F45B93' },
  { id: 'owl', label: 'Nerd Owl', bg: '#FFD6B5', accent: '#EA7317' },
  { id: 'octopus', label: 'King Octo', bg: '#FFB8C6', accent: '#F43F5E' },
  { id: 'shiba', label: 'Meme Shiba', bg: '#FFE29A', accent: '#E09F1F' },
  { id: 'penguin', label: 'Dapper Pengu', bg: '#B8E8FF', accent: '#0EA5E9' },
  { id: 'duck', label: 'Bubble Duck', bg: '#FFF399', accent: '#EAB308' },
  { id: 'dino', label: 'Party Dino', bg: '#B4F0B4', accent: '#16A34A' },
  { id: 'ghost', label: 'Blep Ghost', bg: '#DCD7FF', accent: '#7C6CF6' },
  { id: 'robot', label: 'Derpy Bot', bg: '#C2E5F5', accent: '#0284C7' },
  { id: 'alien', label: 'Googly Alien', bg: '#C5F5B0', accent: '#65A30D' },
] as const satisfies readonly AvatarDef[];

export type AvatarId = (typeof AVATARS)[number]['id'];

export const AVATAR_MAP: Record<AvatarId, AvatarDef> = Object.fromEntries(
  AVATARS.map((a) => [a.id, a])
) as Record<AvatarId, AvatarDef>;

export function isValidAvatarId(id: string): id is AvatarId {
  return id in AVATAR_MAP;
}
