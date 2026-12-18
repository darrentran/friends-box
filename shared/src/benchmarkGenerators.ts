/**
 * Deterministic PRNG (Mulberry32) and level generators shared between
 * server and phones so every player gets identical benchmark challenges.
 */

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(baseSeed: number, salt: number): number {
  let h = (baseSeed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export interface VisualMemoryLevel {
  level: number;
  gridSize: number;
  targets: number[];
  previewMs: number;
}

/**
 * Generates a Visual Memory board for level >= 1.
 * Grid expands smoothly from 3x3 up to 7x7 as levels climb.
 */
export function generateVisualMemoryLevel(
  seed: number,
  level: number
): VisualMemoryLevel {
  const safeLevel = Math.max(1, Math.floor(level));
  let gridSize = 3;
  if (safeLevel >= 3 && safeLevel <= 5) gridSize = 4;
  else if (safeLevel >= 6 && safeLevel <= 9) gridSize = 5;
  else if (safeLevel >= 10 && safeLevel <= 14) gridSize = 6;
  else if (safeLevel >= 15) gridSize = 7;

  const totalCells = gridSize * gridSize;
  const targetCount = Math.min(Math.floor(totalCells * 0.55), safeLevel + 2);

  const rng = createSeededRng(hashSeed(seed, safeLevel * 31 + 7));
  const indices = Array.from({ length: totalCells }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  const targets = indices.slice(0, targetCount).sort((a, b) => a - b);
  const previewMs = Math.min(2200, 1250 + Math.floor(safeLevel / 3) * 150);

  return {
    level: safeLevel,
    gridSize,
    targets,
    previewMs,
  };
}

export interface ChimpTestLevel {
  level: number;
  count: number;
  cols: number;
  rows: number;
  /** cellIndex -> number (1..count) */
  placements: Record<number, number>;
  /** Level 1 stays visible as warm-up (just like Human Benchmark); Level 2+ hide after tapping 1 */
  hideAfterFirst: boolean;
}

/**
 * Generates a Chimp Test grid (5 cols x 6 rows = 30 cells, thumb-friendly on phones).
 * Level 1 starts at 4 numbers, increasing by +1 per level up to 24.
 */
export function generateChimpTestLevel(
  seed: number,
  level: number
): ChimpTestLevel {
  const safeLevel = Math.max(1, Math.floor(level));
  const cols = 5;
  const rows = 6;
  const totalCells = cols * rows;
  const count = Math.min(24, safeLevel + 3);

  const rng = createSeededRng(hashSeed(seed, safeLevel * 47 + 13));
  const cells = Array.from({ length: totalCells }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }

  const placements: Record<number, number> = {};
  for (let n = 1; n <= count; n++) {
    placements[cells[n - 1]] = n;
  }

  return {
    level: safeLevel,
    count,
    cols,
    rows,
    placements,
    hideAfterFirst: safeLevel >= 2,
  };
}

export interface NumberMemoryLevel {
  level: number;
  digits: string;
  showMs: number;
}

/**
 * Generates a Number Memory prompt: Level N has N digits (no leading zero for N > 1).
 */
export function generateNumberMemoryLevel(
  seed: number,
  level: number
): NumberMemoryLevel {
  const safeLevel = Math.max(1, Math.floor(level));
  const rng = createSeededRng(hashSeed(seed, safeLevel * 59 + 19));

  let digits = '';
  for (let i = 0; i < safeLevel; i++) {
    const d =
      i === 0 && safeLevel > 1
        ? 1 + Math.floor(rng() * 9)
        : Math.floor(rng() * 10);
    digits += String(d);
  }

  const showMs = Math.min(9500, 1450 + safeLevel * 520);
  return {
    level: safeLevel,
    digits,
    showMs,
  };
}

/**
 * Generates the deterministic 3x3 Sequence Memory tile list up to `length` steps.
 * Step L appends one new tile (avoiding immediate 3-in-a-row monotony) to the shared sequence.
 */
export function generateSequenceMemory(seed: number, length: number): number[] {
  const safeLen = Math.max(1, Math.floor(length));
  const rng = createSeededRng(hashSeed(seed, 101));
  const seq: number[] = [];

  for (let i = 0; i < safeLen; i++) {
    let tile = Math.floor(rng() * 9);
    if (i >= 2 && seq[i - 1] === tile && seq[i - 2] === tile) {
      tile = (tile + 1 + Math.floor(rng() * 8)) % 9;
    }
    seq.push(tile);
  }

  return seq;
}

export const TYPING_PASSAGES: readonly string[] = [
  'The quick brown fox jumps over the lazy dog while five neon arcade machines blink in the quiet midnight lobby.',
  'Party games hit different when everyone leans forward on the couch trying to type faster than their loudest friend.',
  'A silver rocket climbed past the purple clouds and left a bright trail of sparks spinning across the night sky.',
  'Fresh warm pizza always vanishes in thirty seconds whenever sixteen hungry players crowd around one living room table.',
  'Every champion starts with clumsy thumbs until muscle memory kicks in and every keystroke lands right on the beat.',
  'Golden confetti drifted down from the ceiling while the scoreboard flipped from last place straight into first place.',
  'Midnight snacks taste twice as good after a dramatic comeback victory with only two seconds left on the clock.',
  'Keep your eyes ahead of your fingers and let a steady rhythm carry you smoothly through every single word.',
  'The tiny green frog put on dark sunglasses and challenged the entire room to a high speed keyboard showdown.',
  'Bright blue lightning flashed behind the mountain ridge just as the timer counted down from three to one.',
  'Cold lemonade and salty popcorn make the ultimate fuel for late night rematches and friendly couch rivalries.',
  'Speed feels great until a single slippery typo slows you down so balance fast thumbs with clean accuracy.',
];

export interface TypingScoreResult {
  grossWpm: number;
  netWpm: number;
  accuracy: number;
  correctChars: number;
  totalChars: number;
  completed: boolean;
}

export function evaluateTypingSubmission(
  passage: string,
  typed: string,
  elapsedMs: number
): TypingScoreResult {
  const cleanTyped = typed.replace(/\r\n/g, '\n');
  const totalTyped = cleanTyped.length;
  const targetLen = passage.length;

  let correctChars = 0;
  const compareLen = Math.min(totalTyped, targetLen);
  for (let i = 0; i < compareLen; i++) {
    if (cleanTyped[i] === passage[i]) {
      correctChars++;
    }
  }

  const minutes = Math.max(elapsedMs, 1000) / 60000;
  const grossWpm = Math.round((totalTyped / 5) / minutes);
  const accuracy =
    totalTyped === 0 ? 0 : Math.round((correctChars / totalTyped) * 100);
  const netWpm = Math.max(0, Math.round((correctChars / 5) / minutes));
  const completed = totalTyped >= targetLen && accuracy >= 85;

  return {
    grossWpm,
    netWpm,
    accuracy,
    correctChars,
    totalChars: targetLen,
    completed,
  };
}
