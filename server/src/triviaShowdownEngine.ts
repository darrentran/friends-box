import type {
  Player,
  TriviaCategoryPack,
  TriviaPlayerState,
  TriviaQuestionPublic,
  TriviaShowdownState,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

const TOTAL_ROUNDS = 8;
const COUNTDOWN_MS = 3200;
const WAGER_BASE_MS = 14_000;
const QUESTION_BASE_MS = 15_000;
const FINAL_QUESTION_BASE_MS = 18_000;
const RESULT_MS = 4200;
const SPEED_GRACE_MS = 1500;
const OPENTDB_FETCH_AMOUNT = 24;
const OPENTDB_TIMEOUT_MS = 4000;
const OPENTDB_RATE_LIMIT_MS = 5100;

export interface TriviaShowdownOptions extends EngineCallbacks {
  initialPack?: TriviaCategoryPack;
}

interface RawTriviaQuestion {
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  question: string;
  correct: string;
  incorrect: [string, string, string];
}

interface OfflineTriviaItem {
  pack: Exclude<TriviaCategoryPack, 'mixed'> | 'general';
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  question: string;
  correct: string;
  incorrect: [string, string, string];
}

interface PreparedQuestion {
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  question: string;
  choices: string[];
  correctIndex: number;
}

const OFFLINE_QUESTION_BANK: readonly OfflineTriviaItem[] = [
  // ---- Entertainment (14) ----
  {
    pack: 'entertainment',
    category: 'Film',
    difficulty: 'easy',
    question: 'Which 2019 South Korean thriller became the first non-English-language film to win Best Picture at the Oscars?',
    correct: 'Parasite',
    incorrect: ['Oldboy', 'Minari', 'Train to Busan'],
  },
  {
    pack: 'entertainment',
    category: 'Music',
    difficulty: 'easy',
    question: 'Which pop icon released the blockbuster 2020 synth-pop album "After Hours" featuring "Blinding Lights"?',
    correct: 'The Weeknd',
    incorrect: ['Bruno Mars', 'Dua Lipa', 'Harry Styles'],
  },
  {
    pack: 'entertainment',
    category: 'Television',
    difficulty: 'easy',
    question: 'In "Breaking Bad", what is the street alias used by Walter White?',
    correct: 'Heisenberg',
    incorrect: ['Oppenheimer', 'Schrödinger', 'Planck'],
  },
  {
    pack: 'entertainment',
    category: 'Anime & Manga',
    difficulty: 'easy',
    question: 'Which Studio Ghibli film follows a young girl named Chihiro trapped in a spirit bathhouse?',
    correct: 'Spirited Away',
    incorrect: ["Howl's Moving Castle", 'My Neighbor Totoro', 'Princess Mononoke'],
  },
  {
    pack: 'entertainment',
    category: 'Film',
    difficulty: 'medium',
    question: 'Who composed the iconic film scores for "Inception", "Interstellar", and "Dune"?',
    correct: 'Hans Zimmer',
    incorrect: ['John Williams', 'Howard Shore', 'Ludwig Göransson'],
  },
  {
    pack: 'entertainment',
    category: 'Television',
    difficulty: 'medium',
    question: 'What is the fictional paper company where the characters of the US version of "The Office" work?',
    correct: 'Dunder Mifflin',
    incorrect: ['Wernham Hogg', 'Vance Paper Co.', 'Sabre Printworks'],
  },
  {
    pack: 'entertainment',
    category: 'Music',
    difficulty: 'medium',
    question: 'Which legendary rock band recorded the 1973 concept album "The Dark Side of the Moon"?',
    correct: 'Pink Floyd',
    incorrect: ['Led Zeppelin', 'Fleetwood Mac', 'Queen'],
  },
  {
    pack: 'entertainment',
    category: 'Anime & Manga',
    difficulty: 'medium',
    question: 'In "Attack on Titan", what is the name of the military branch dedicated to exploring outside the walls?',
    correct: 'Scout Regiment',
    incorrect: ['Garrison Regiment', 'Military Police Brigade', 'Vanguard Corps'],
  },
  {
    pack: 'entertainment',
    category: 'Film',
    difficulty: 'medium',
    question: 'In "The Matrix", which pill does Morpheus offer Neo to show him the truth of the real world?',
    correct: 'Red pill',
    incorrect: ['Blue pill', 'Green pill', 'Silver pill'],
  },
  {
    pack: 'entertainment',
    category: 'Music',
    difficulty: 'medium',
    question: 'Which French electronic duo was famous for wearing futuristic robot helmets and composing the "TRON: Legacy" soundtrack?',
    correct: 'Daft Punk',
    incorrect: ['Justice', 'Disclosure', 'Air'],
  },
  {
    pack: 'entertainment',
    category: 'Television',
    difficulty: 'hard',
    question: 'In "Game of Thrones", what is the name of Jon Snow’s Valyrian steel sword?',
    correct: 'Longclaw',
    incorrect: ['Oathkeeper', 'Ice', 'Needle'],
  },
  {
    pack: 'entertainment',
    category: 'Anime & Manga',
    difficulty: 'medium',
    question: 'In "One Piece", what is the name of the Straw Hat Pirates’ second ship built by Franky?',
    correct: 'Thousand Sunny',
    incorrect: ['Going Merry', 'Red Force', 'Oro Jackson'],
  },
  {
    pack: 'entertainment',
    category: 'Film',
    difficulty: 'easy',
    question: 'Which Pixar movie was the very first feature-length film created entirely with computer animation?',
    correct: 'Toy Story',
    incorrect: ["A Bug's Life", 'Monsters, Inc.', 'Finding Nemo'],
  },
  {
    pack: 'entertainment',
    category: 'Music',
    difficulty: 'hard',
    question: 'Which rapper won the 2018 Pulitzer Prize for Music for his album "DAMN."?',
    correct: 'Kendrick Lamar',
    incorrect: ['J. Cole', 'Tyler, the Creator', 'Childish Gambino'],
  },

  // ---- Science & Tech (14) ----
  {
    pack: 'science',
    category: 'Science & Nature',
    difficulty: 'easy',
    question: 'What is the chemical symbol for gold on the periodic table?',
    correct: 'Au',
    incorrect: ['Ag', 'Gd', 'Go'],
  },
  {
    pack: 'science',
    category: 'Science & Nature',
    difficulty: 'easy',
    question: 'Which planet in our solar system has the largest known volcano, Olympus Mons?',
    correct: 'Mars',
    incorrect: ['Venus', 'Jupiter', 'Mercury'],
  },
  {
    pack: 'science',
    category: 'Computers',
    difficulty: 'easy',
    question: 'What does "HTTP" stand for in web addresses?',
    correct: 'HyperText Transfer Protocol',
    incorrect: [
      'High Throughput Transmission Process',
      'Hyperlink Text Transport Path',
      'Host Terminal Transfer Protocol',
    ],
  },
  {
    pack: 'science',
    category: 'Science & Nature',
    difficulty: 'easy',
    question: 'Which organelle is widely known as the powerhouse of the eukaryotic cell?',
    correct: 'Mitochondria',
    incorrect: ['Ribosome', 'Golgi apparatus', 'Lysosome'],
  },
  {
    pack: 'science',
    category: 'Science & Nature',
    difficulty: 'medium',
    question: 'Roughly how long does it take sunlight to travel from the Sun to Earth?',
    correct: '8 minutes',
    incorrect: ['8 seconds', '45 minutes', '2 hours'],
  },
  {
    pack: 'science',
    category: 'Computers',
    difficulty: 'medium',
    question: 'Who is widely credited as the first computer programmer for her 1843 notes on Babbage’s Analytical Engine?',
    correct: 'Ada Lovelace',
    incorrect: ['Grace Hopper', 'Margaret Hamilton', 'Katherine Johnson'],
  },
  {
    pack: 'science',
    category: 'Science & Nature',
    difficulty: 'medium',
    question: 'What is the only metal that is liquid at standard room temperature and pressure?',
    correct: 'Mercury',
    incorrect: ['Gallium', 'Cesium', 'Sodium'],
  },
  {
    pack: 'science',
    category: 'Science & Nature',
    difficulty: 'medium',
    question: 'Which gas makes up approximately 78% of Earth’s atmosphere?',
    correct: 'Nitrogen',
    incorrect: ['Oxygen', 'Carbon dioxide', 'Argon'],
  },
  {
    pack: 'science',
    category: 'Computers',
    difficulty: 'medium',
    question: 'In binary notation, what decimal number does 10101 represent?',
    correct: '21',
    incorrect: ['19', '23', '25'],
  },
  {
    pack: 'science',
    category: 'Science & Nature',
    difficulty: 'easy',
    question: 'What is the hardest naturally occurring mineral on the Mohs scale?',
    correct: 'Diamond',
    incorrect: ['Corundum', 'Quartz', 'Topaz'],
  },
  {
    pack: 'science',
    category: 'Science & Nature',
    difficulty: 'hard',
    question: 'Which blood type is considered the universal red blood cell donor?',
    correct: 'O negative',
    incorrect: ['AB positive', 'O positive', 'A negative'],
  },
  {
    pack: 'science',
    category: 'Computers',
    difficulty: 'hard',
    question: 'Which sorting algorithm has an average-case time complexity of O(n log n) and uses a pivot element to partition arrays?',
    correct: 'Quicksort',
    incorrect: ['Bubble sort', 'Insertion sort', 'Counting sort'],
  },
  {
    pack: 'science',
    category: 'Science & Nature',
    difficulty: 'medium',
    question: 'Which scientist formulated the three laws of motion and universal gravitation?',
    correct: 'Isaac Newton',
    incorrect: ['Galileo Galilei', 'Nikola Tesla', 'Albert Einstein'],
  },
  {
    pack: 'science',
    category: 'Science & Nature',
    difficulty: 'hard',
    question: 'What is the name of the boundary around a black hole beyond which nothing—not even light—can escape?',
    correct: 'Event horizon',
    incorrect: ['Roche limit', 'Schwarzschild ring', 'Photon corona'],
  },

  // ---- Sports (13) ----
  {
    pack: 'sports',
    category: 'Sports',
    difficulty: 'easy',
    question: 'How many players from one team are on the ice at the same time during regular 5-on-5 NHL hockey play (including the goalie)?',
    correct: '6',
    incorrect: ['5', '7', '8'],
  },
  {
    pack: 'sports',
    category: 'Sports',
    difficulty: 'easy',
    question: 'In basketball, how many points is a shot worth when made from behind the arc?',
    correct: '3 points',
    incorrect: ['2 points', '4 points', '1 point'],
  },
  {
    pack: 'sports',
    category: 'Sports',
    difficulty: 'easy',
    question: 'Which country won the 2022 FIFA World Cup in Qatar?',
    correct: 'Argentina',
    incorrect: ['France', 'Brazil', 'Croatia'],
  },
  {
    pack: 'sports',
    category: 'Sports',
    difficulty: 'easy',
    question: 'In tennis, what term is used for a score of zero?',
    correct: 'Love',
    incorrect: ['Deuce', 'Blank', 'Nil'],
  },
  {
    pack: 'sports',
    category: 'Sports',
    difficulty: 'medium',
    question: 'Which NBA player holds the all-time regular-season scoring record?',
    correct: 'LeBron James',
    incorrect: ['Kareem Abdul-Jabbar', 'Michael Jordan', 'Kobe Bryant'],
  },
  {
    pack: 'sports',
    category: 'Sports',
    difficulty: 'medium',
    question: 'Which NHL franchise has won the most Stanley Cup championships in history?',
    correct: 'Montreal Canadiens',
    incorrect: ['Toronto Maple Leafs', 'Detroit Red Wings', 'Edmonton Oilers'],
  },
  {
    pack: 'sports',
    category: 'Sports',
    difficulty: 'medium',
    question: 'In golf, what is the term for finishing a hole two strokes under par?',
    correct: 'Eagle',
    incorrect: ['Birdie', 'Albatross', 'Bogey'],
  },
  {
    pack: 'sports',
    category: 'Sports',
    difficulty: 'medium',
    question: 'Which Olympic swimmer won a record 23 gold medals across his career?',
    correct: 'Michael Phelps',
    incorrect: ['Ian Thorpe', 'Ryan Lochte', 'Caeleb Dressel'],
  },
  {
    pack: 'sports',
    category: 'Sports',
    difficulty: 'medium',
    question: 'Which Grand Slam tennis tournament is played on grass courts every summer in London?',
    correct: 'Wimbledon',
    incorrect: ['Roland-Garros', 'US Open', 'Australian Open'],
  },
  {
    pack: 'sports',
    category: 'Sports',
    difficulty: 'hard',
    question: 'Who is the only NHL player to score 200 or more points in a single regular season?',
    correct: 'Wayne Gretzky',
    incorrect: ['Mario Lemieux', 'Connor McDavid', 'Gordie Howe'],
  },
  {
    pack: 'sports',
    category: 'Sports',
    difficulty: 'hard',
    question: 'In Formula 1, which driver shares the record of seven World Drivers’ Championships with Michael Schumacher?',
    correct: 'Lewis Hamilton',
    incorrect: ['Max Verstappen', 'Sebastian Vettel', 'Ayrton Senna'],
  },
  {
    pack: 'sports',
    category: 'Sports',
    difficulty: 'medium',
    question: 'How long is a standard Olympic marathon in miles (rounded to the nearest tenth)?',
    correct: '26.2 miles',
    incorrect: ['24.5 miles', '25.0 miles', '28.4 miles'],
  },
  {
    pack: 'sports',
    category: 'Sports',
    difficulty: 'hard',
    question: 'Which two-way MLB superstar signed a record-shattering $700 million contract with the Los Angeles Dodgers in December 2023?',
    correct: 'Shohei Ohtani',
    incorrect: ['Aaron Judge', 'Juan Soto', 'Mike Trout'],
  },

  // ---- Gaming (14) ----
  {
    pack: 'gaming',
    category: 'Video Games',
    difficulty: 'easy',
    question: 'What is the best-selling video game of all time across all platforms?',
    correct: 'Minecraft',
    incorrect: ['Grand Theft Auto V', 'Tetris', 'Wii Sports'],
  },
  {
    pack: 'gaming',
    category: 'Video Games',
    difficulty: 'easy',
    question: 'In "The Legend of Zelda" series, what is the name of the playable hero in the green tunic?',
    correct: 'Link',
    incorrect: ['Zelda', 'Ganon', 'Epona'],
  },
  {
    pack: 'gaming',
    category: 'Video Games',
    difficulty: 'easy',
    question: 'Which studio developed "Elden Ring", "Dark Souls", and "Bloodborne"?',
    correct: 'FromSoftware',
    incorrect: ['Capcom', 'Square Enix', 'Bethesda'],
  },
  {
    pack: 'gaming',
    category: 'Video Games',
    difficulty: 'easy',
    question: 'In "Pokémon", which original starter is #001 in the National Pokédex?',
    correct: 'Bulbasaur',
    incorrect: ['Pikachu', 'Charmander', 'Squirtle'],
  },
  {
    pack: 'gaming',
    category: 'Video Games',
    difficulty: 'medium',
    question: 'What is the name of the fictional city where "Grand Theft Auto V" takes place?',
    correct: 'Los Santos',
    incorrect: ['Vice City', 'Liberty City', 'San Fierro'],
  },
  {
    pack: 'gaming',
    category: 'Video Games',
    difficulty: 'medium',
    question: 'Which indie hit by Team Cherry takes place in the subterranean insect kingdom of Hallownest?',
    correct: 'Hollow Knight',
    incorrect: ['Celeste', 'Hades', 'Ori and the Blind Forest'],
  },
  {
    pack: 'gaming',
    category: 'Video Games',
    difficulty: 'medium',
    question: 'In the Mario Kart series, which item locks onto and targets the racer currently in 1st place?',
    correct: 'Spiny Shell (Blue Shell)',
    incorrect: ['Red Shell', 'Lightning Bolt', 'Bullet Bill'],
  },
  {
    pack: 'gaming',
    category: 'Video Games',
    difficulty: 'medium',
    question: 'Which 2023 RPG developed by Larian Studios swept The Game Awards including Game of the Year?',
    correct: "Baldur's Gate 3",
    incorrect: ['Tears of the Kingdom', 'Alan Wake 2', 'Starfield'],
  },
  {
    pack: 'gaming',
    category: 'Video Games',
    difficulty: 'medium',
    question: 'In "Portal", what is the name of the sarcastic AI overseeing the Aperture Science test chambers?',
    correct: 'GLaDOS',
    incorrect: ['SHODAN', 'Cortana', 'Wheatley'],
  },
  {
    pack: 'gaming',
    category: 'Video Games',
    difficulty: 'hard',
    question: 'What year was the original Nintendo Entertainment System (NES) first launched in North America?',
    correct: '1985',
    incorrect: ['1983', '1987', '1989'],
  },
  {
    pack: 'gaming',
    category: 'Video Games',
    difficulty: 'medium',
    question: 'In "Valorant", how many players are on each team in a standard match?',
    correct: '5',
    incorrect: ['4', '6', '8'],
  },
  {
    pack: 'gaming',
    category: 'Video Games',
    difficulty: 'hard',
    question: 'What is the name of the protagonist you play as in "Hades" by Supergiant Games?',
    correct: 'Zagreus',
    incorrect: ['Thanatos', 'Achilles', 'Orpheus'],
  },
  {
    pack: 'gaming',
    category: 'Video Games',
    difficulty: 'hard',
    question: 'Which classic 1998 stealth game introduced Solid Snake on the original PlayStation?',
    correct: 'Metal Gear Solid',
    incorrect: ['Splinter Cell', 'Syphon Filter', 'Tenchu'],
  },
  {
    pack: 'gaming',
    category: 'Video Games',
    difficulty: 'medium',
    question: 'In "Animal Crossing: New Horizons", what is the name of the raccoon real-estate mogul you owe Bells to?',
    correct: 'Tom Nook',
    incorrect: ['Blathers', 'Isabelle', 'K.K. Slider'],
  },

  // ---- General Knowledge / History / Geography (12) ----
  {
    pack: 'general',
    category: 'Geography',
    difficulty: 'easy',
    question: 'What is the capital city of Australia?',
    correct: 'Canberra',
    incorrect: ['Sydney', 'Melbourne', 'Brisbane'],
  },
  {
    pack: 'general',
    category: 'Geography',
    difficulty: 'easy',
    question: 'Which river flows through the city of Cairo in Egypt?',
    correct: 'Nile River',
    incorrect: ['Tigris River', 'Congo River', 'Jordan River'],
  },
  {
    pack: 'general',
    category: 'History',
    difficulty: 'easy',
    question: 'In which year did the Apollo 11 astronauts first land on the Moon?',
    correct: '1969',
    incorrect: ['1965', '1971', '1973'],
  },
  {
    pack: 'general',
    category: 'Geography',
    difficulty: 'medium',
    question: 'Which country has the longest coastline in the world?',
    correct: 'Canada',
    incorrect: ['Indonesia', 'Russia', 'Australia'],
  },
  {
    pack: 'general',
    category: 'General Knowledge',
    difficulty: 'medium',
    question: 'How many keys are on a standard full-size acoustic piano?',
    correct: '88',
    incorrect: ['76', '84', '92'],
  },
  {
    pack: 'general',
    category: 'History',
    difficulty: 'medium',
    question: 'Which ancient civilization built the mountaintop citadel of Machu Picchu?',
    correct: 'Inca',
    incorrect: ['Maya', 'Aztec', 'Olmec'],
  },
  {
    pack: 'general',
    category: 'Food & Drink',
    difficulty: 'medium',
    question: 'Saffron, the world’s most expensive spice by weight, is harvested from which flower?',
    correct: 'Crocus',
    incorrect: ['Orchid', 'Hibiscus', 'Marigold'],
  },
  {
    pack: 'general',
    category: 'Geography',
    difficulty: 'hard',
    question: 'Which sovereign nation is completely surrounded by South Africa?',
    correct: 'Lesotho',
    incorrect: ['Botswana', 'Eswatini', 'Namibia'],
  },
  {
    pack: 'general',
    category: 'Art',
    difficulty: 'easy',
    question: 'Who painted "The Starry Night" in 1889?',
    correct: 'Vincent van Gogh',
    incorrect: ['Claude Monet', 'Pablo Picasso', 'Salvador Dalí'],
  },
  {
    pack: 'general',
    category: 'History',
    difficulty: 'hard',
    question: 'In what year did the Berlin Wall fall?',
    correct: '1989',
    incorrect: ['1985', '1991', '1993'],
  },
  {
    pack: 'general',
    category: 'Mythology',
    difficulty: 'medium',
    question: 'In Norse mythology, what is the name of Thor’s enchanted hammer?',
    correct: 'Mjölnir',
    incorrect: ['Gungnir', 'Stormbreaker', 'Bifröst'],
  },
  {
    pack: 'general',
    category: 'General Knowledge',
    difficulty: 'hard',
    question: 'Which city is the only major metropolis in the world that straddles both Europe and Asia?',
    correct: 'Istanbul',
    incorrect: ['Athens', 'Baku', 'Cairo'],
  },
];

const PACK_OPENTDB_CATEGORIES: Record<TriviaCategoryPack, number[]> = {
  mixed: [],
  entertainment: [11, 12, 14, 31],
  science: [17, 18],
  sports: [21],
  gaming: [15],
};

const DIFFICULTY_RANK: Record<'easy' | 'medium' | 'hard', number> = {
  easy: 0,
  medium: 1,
  hard: 2,
};

const openTdbPool = new Map<TriviaCategoryPack, RawTriviaQuestion[]>();
const openTdbCategoryCursor = new Map<TriviaCategoryPack, number>();
let lastOpenTdbFetchAt = 0;

function sortByDifficultyCurve(deck: PreparedQuestion[]): PreparedQuestion[] {
  return [...deck].sort((a, b) => DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty]);
}

function drawFromOpenTdbPool(
  pack: TriviaCategoryPack,
  count: number,
  rng: () => number
): PreparedQuestion[] | null {
  const pool = openTdbPool.get(pack);
  if (!pool || pool.length < count) return null;

  const shuffled = shuffleWithRng(pool, rng);
  let picked = shuffled.slice(0, count);
  let remaining = shuffled.slice(count);

  // Ensure the final question in the drawn slice is medium or hard whenever available in pool
  if (picked.every((q) => q.difficulty === 'easy')) {
    const harderIdx = remaining.findIndex((q) => q.difficulty !== 'easy');
    if (harderIdx !== -1) {
      const swapOut = picked[picked.length - 1];
      picked[picked.length - 1] = remaining[harderIdx];
      remaining[harderIdx] = swapOut;
    }
  }

  openTdbPool.set(pack, remaining);

  const prepared = picked.map((raw) =>
    prepareFromRaw(raw.category, raw.difficulty, raw.question, raw.correct, [...raw.incorrect], rng)
  );
  return sortByDifficultyCurve(prepared);
}

function appendToOpenTdbPool(pack: TriviaCategoryPack, items: RawTriviaQuestion[]): void {
  const existing = openTdbPool.get(pack) ?? [];
  const seen = new Set(existing.map((q) => q.question.trim().toLowerCase()));
  const merged = [...existing];
  for (const item of items) {
    const key = item.question.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  openTdbPool.set(pack, merged);
}

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function isTestEnvironment(): boolean {
  return process.env.NODE_ENV === 'test' || Boolean(process.env.NODE_TEST_CONTEXT);
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function prepareFromRaw(
  category: string,
  difficulty: 'easy' | 'medium' | 'hard',
  question: string,
  correct: string,
  incorrect: string[],
  rng: () => number
): PreparedQuestion {
  const combined = shuffleWithRng([correct, ...incorrect.slice(0, 3)], rng);
  const correctIndex = Math.max(0, combined.indexOf(correct));
  return {
    category,
    difficulty,
    question,
    choices: combined,
    correctIndex,
  };
}

interface OpenTdbApiResponse {
  response_code: number;
  results?: Array<{
    category: string;
    difficulty: string;
    question: string;
    correct_answer: string;
    incorrect_answers: string[];
  }>;
}

async function fetchOpenTdbIntoPool(pack: TriviaCategoryPack): Promise<boolean> {
  if (isTestEnvironment()) return false;

  const now = Date.now();
  if (now - lastOpenTdbFetchAt < OPENTDB_RATE_LIMIT_MS) {
    return false;
  }
  lastOpenTdbFetchAt = now;

  const cats = PACK_OPENTDB_CATEGORIES[pack];
  let categoryId: number | null = null;
  if (cats.length > 0) {
    const cursor = openTdbCategoryCursor.get(pack) ?? 0;
    categoryId = cats[cursor % cats.length];
    openTdbCategoryCursor.set(pack, (cursor + 1) % cats.length);
  }

  const url =
    categoryId !== null
      ? `https://opentdb.com/api.php?amount=${OPENTDB_FETCH_AMOUNT}&type=multiple&encode=url3986&category=${categoryId}`
      : `https://opentdb.com/api.php?amount=${OPENTDB_FETCH_AMOUNT}&type=multiple&encode=url3986`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OPENTDB_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return false;
    const json = (await res.json()) as OpenTdbApiResponse;
    if (json.response_code !== 0 || !Array.isArray(json.results) || json.results.length === 0) {
      return false;
    }

    const rawItems: RawTriviaQuestion[] = [];
    for (const r of json.results) {
      if (
        !r.question ||
        !r.correct_answer ||
        !Array.isArray(r.incorrect_answers) ||
        r.incorrect_answers.length < 3
      ) {
        continue;
      }
      const diffRaw = safeDecode(r.difficulty);
      const difficulty: 'easy' | 'medium' | 'hard' =
        diffRaw === 'easy' || diffRaw === 'hard' ? diffRaw : 'medium';
      const category = safeDecode(r.category)
        .replace(/^Entertainment:\s*/i, '')
        .replace(/^Science:\s*/i, '');
      const decodedIncorrect = r.incorrect_answers.slice(0, 3).map(safeDecode);
      rawItems.push({
        category,
        difficulty,
        question: safeDecode(r.question),
        correct: safeDecode(r.correct_answer),
        incorrect: [decodedIncorrect[0], decodedIncorrect[1], decodedIncorrect[2]],
      });
    }

    if (rawItems.length === 0) return false;
    appendToOpenTdbPool(pack, rawItems);
    return true;
  } catch {
    clearTimeout(timeout);
    return false;
  }
}

export class TriviaShowdownGame implements ManagedMinigameEngine {
  readonly kind = 'trivia-showdown' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly timerMultiplier: number;
  private readonly players = new Map<string, TriviaPlayerState>();
  private readonly answeredAt = new Map<string, number>();

  private pack: TriviaCategoryPack = 'mixed';
  private dataSource: 'opentdb' | 'fallback' = 'fallback';
  private packEpoch = 0;
  private questions: PreparedQuestion[] = [];

  private phase: TriviaShowdownState['phase'] = 'countdown';
  private roundIndex = 0;
  private phaseStartedAt = 0;
  private phaseEndsAt = 0;
  private phaseDurationMs = 0;
  private winnerIds: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pendingNext: (() => void) | null = null;
  private disposed = false;

  constructor(players: Player[], options: TriviaShowdownOptions = {}) {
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
        score: 0,
        streak: 0,
        bestStreak: 0,
        wager: null,
        lockedAnswerIndex: null,
        lastCorrect: null,
        lastRoundPoints: 0,
      });
    }

    this.initPack(options.initialPack ?? 'mixed');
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

  private emit(): void {
    if (!this.disposed) this.onStateChange?.();
  }

  private buildFallbackDeck(pack: TriviaCategoryPack): PreparedQuestion[] {
    const primary =
      pack === 'mixed'
        ? [...OFFLINE_QUESTION_BANK]
        : OFFLINE_QUESTION_BANK.filter((q) => q.pack === pack);
    const secondary =
      pack === 'mixed'
        ? []
        : OFFLINE_QUESTION_BANK.filter((q) => q.pack !== pack);

    const ordered = [
      ...shuffleWithRng(primary, this.rng),
      ...shuffleWithRng(secondary, this.rng),
    ].slice(0, TOTAL_ROUNDS);

    const prepared = ordered.map((item) =>
      prepareFromRaw(
        item.category,
        item.difficulty,
        item.question,
        item.correct,
        [...item.incorrect],
        this.rng
      )
    );
    return sortByDifficultyCurve(prepared);
  }

  private initPack(pack: TriviaCategoryPack): void {
    this.clearTimer();
    this.pack = pack;
    this.packEpoch += 1;
    const epoch = this.packEpoch;
    this.roundIndex = 0;
    this.winnerIds = [];
    this.answeredAt.clear();

    for (const p of this.players.values()) {
      p.score = 0;
      p.streak = 0;
      p.bestStreak = 0;
      p.wager = null;
      p.lockedAnswerIndex = null;
      p.lastCorrect = null;
      p.lastRoundPoints = 0;
    }

    // Draw immediately from cached OpenTDB pool with zero network delay when >= 8 unused questions exist
    const cachedDeck = !isTestEnvironment()
      ? drawFromOpenTdbPool(pack, TOTAL_ROUNDS, this.rng)
      : null;

    if (cachedDeck) {
      this.questions = cachedDeck;
      this.dataSource = 'opentdb';
    } else {
      this.questions = this.buildFallbackDeck(pack);
      this.dataSource = 'fallback';
    }

    this.phase = 'countdown';
    const countdownMs = isTestEnvironment() ? 2400 : COUNTDOWN_MS;
    this.schedule(countdownMs, () => this.startRound(0));
    this.emit();

    // If cache did not satisfy this match, kick off live OpenTDB fetch (amount=24) respecting 5s rate limit
    if (!isTestEnvironment() && !cachedDeck) {
      void fetchOpenTdbIntoPool(pack).then((fetched) => {
        if (!fetched || this.disposed || this.packEpoch !== epoch) return;
        if (this.phase === 'countdown' && this.roundIndex === 0) {
          const liveDeck = drawFromOpenTdbPool(pack, TOTAL_ROUNDS, this.rng);
          if (liveDeck) {
            this.questions = liveDeck;
            this.dataSource = 'opentdb';
            this.emit();
          }
        } else if (this.roundIndex === 0) {
          // Already in Round 1: keep active Round 1 question, swap live questions into upcoming rounds 2..8
          const upcoming = drawFromOpenTdbPool(pack, TOTAL_ROUNDS - 1, this.rng);
          if (upcoming && this.questions.length > 0) {
            this.questions = [this.questions[0], ...upcoming];
            this.dataSource = 'opentdb';
            this.emit();
          }
        }
      });
    }
  }

  private isFinalRound(idx: number): boolean {
    return idx === TOTAL_ROUNDS - 1;
  }

  private startRound(idx: number): void {
    this.roundIndex = idx;
    this.answeredAt.clear();

    for (const p of this.players.values()) {
      p.wager = null;
      p.lockedAnswerIndex = null;
      p.lastCorrect = null;
      p.lastRoundPoints = 0;
    }

    if (this.isFinalRound(idx)) {
      this.phase = 'wager';
      const wagerMs = Math.round(WAGER_BASE_MS * this.timerMultiplier);
      this.schedule(wagerMs, () => this.startQuestionPhase());
      this.emit();
    } else {
      this.startQuestionPhase();
    }
  }

  private startQuestionPhase(): void {
    this.clearTimer();
    if (this.isFinalRound(this.roundIndex)) {
      // Default any unsubmitted wager to 0
      for (const p of this.players.values()) {
        if (p.wager === null) {
          p.wager = 0;
        }
      }
    }

    this.phase = 'question';
    const baseMs = this.isFinalRound(this.roundIndex)
      ? FINAL_QUESTION_BASE_MS
      : QUESTION_BASE_MS;
    const questionMs = Math.round(baseMs * this.timerMultiplier);
    this.schedule(questionMs, () => this.finishRound());
    this.emit();
  }

  private finishRound(): void {
    this.clearTimer();
    this.phase = 'round_result';

    const current = this.questions[this.roundIndex];
    const correctIdx = current ? current.correctIndex : 0;
    const isFinal = this.isFinalRound(this.roundIndex);
    const duration = Math.max(1, this.phaseDurationMs);

    for (const p of this.players.values()) {
      const correct = p.lockedAnswerIndex === correctIdx;
      if (isFinal) {
        const wager = p.wager ?? 0;
        if (correct) {
          p.streak += 1;
          p.bestStreak = Math.max(p.bestStreak, p.streak);
          p.score += wager;
          p.lastCorrect = true;
          p.lastRoundPoints = wager;
        } else {
          p.streak = 0;
          const nextScore = Math.max(0, p.score - wager);
          const delta = nextScore - p.score;
          p.score = nextScore;
          p.lastCorrect = false;
          p.lastRoundPoints = delta;
        }
      } else if (correct) {
        p.streak += 1;
        p.bestStreak = Math.max(p.bestStreak, p.streak);
        const ts = this.answeredAt.get(p.playerId) ?? this.phaseEndsAt;
        const elapsed = Math.max(0, ts - this.phaseStartedAt);
        const effectiveElapsed = Math.max(0, elapsed - SPEED_GRACE_MS);
        const effectiveDuration = Math.max(1, duration - SPEED_GRACE_MS);
        const remainingRatio = Math.max(0, Math.min(1, 1 - effectiveElapsed / effectiveDuration));
        const speedBonus = Math.round(remainingRatio * 400);
        const streakBonus = Math.min(300, (p.streak - 1) * 100);
        const pts = 500 + speedBonus + streakBonus;
        p.score += pts;
        p.lastCorrect = true;
        p.lastRoundPoints = pts;
      } else {
        p.streak = 0;
        p.lastCorrect = false;
        p.lastRoundPoints = 0;
      }
    }

    this.schedule(RESULT_MS, () => {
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

  private getSortedPlayers(): TriviaPlayerState[] {
    return Array.from(this.players.values())
      .map((p) => ({ ...p }))
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.bestStreak - a.bestStreak ||
          a.name.localeCompare(b.name)
      );
  }

  skipRound(): void {
    if (this.disposed || this.phase === 'game_over') return;
    const next = this.pendingNext;
    this.clearTimer();
    next?.();
  }

  handleAction(
    playerId: string | null,
    isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string } {
    if (action === 'set_pack') {
      if (!isHostOrVip) {
        return { ok: false, error: 'Only Host or VIP can switch trivia packs.' };
      }
      const nextPack: TriviaCategoryPack =
        data?.pack === 'entertainment' ||
        data?.pack === 'science' ||
        data?.pack === 'sports' ||
        data?.pack === 'gaming'
          ? data.pack
          : 'mixed';
      if (nextPack === this.pack) {
        return { ok: true, data: { pack: this.pack } };
      }
      if (this.phase !== 'countdown' && this.phase !== 'game_over' && !data?.force) {
        return {
          ok: false,
          error: 'Finish or confirm restart to switch packs mid-match.',
        };
      }
      this.initPack(nextPack);
      return { ok: true, data: { pack: nextPack } };
    }

    if (!playerId) return { ok: false, error: 'Player required.' };
    const player = this.players.get(playerId);
    if (!player) return { ok: false, error: 'Player not in match.' };

    if (action === 'wager') {
      if (this.phase !== 'wager') return { ok: false, error: 'Not in wager phase.' };
      if (player.wager !== null) return { ok: false, error: 'Wager already locked.' };

      const raw = Number(data?.amount);
      if (!Number.isFinite(raw)) return { ok: false, error: 'Invalid wager amount.' };

      const maxWager = Math.max(500, player.score);
      const clamped = Math.max(0, Math.min(maxWager, Math.round(raw)));
      player.wager = clamped;

      const active = Array.from(this.players.values()).filter((p) => p.connected);
      if (active.length > 0 && active.every((p) => p.wager !== null)) {
        this.startQuestionPhase();
      } else {
        this.emit();
      }
      return { ok: true, data: { wager: clamped, maxWager } };
    }

    if (action === 'answer') {
      if (this.phase !== 'question') return { ok: false, error: 'Answers are locked.' };
      if (player.lockedAnswerIndex !== null) {
        return { ok: false, error: 'Already answered.' };
      }

      const choiceIndex = Number(data?.choiceIndex);
      if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex > 3) {
        return { ok: false, error: 'Choice index must be 0 to 3.' };
      }

      player.lockedAnswerIndex = choiceIndex;
      this.answeredAt.set(playerId, this.now());

      const active = Array.from(this.players.values()).filter((p) => p.connected);
      if (active.length > 0 && active.every((p) => p.lockedAnswerIndex !== null)) {
        this.finishRound();
      } else {
        this.emit();
      }
      return { ok: true, data: { choiceIndex } };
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

    const active = Array.from(this.players.values()).filter((p) => p.connected);
    if (this.phase === 'wager' && active.length > 0 && active.every((p) => p.wager !== null)) {
      this.startQuestionPhase();
      return;
    }
    if (
      this.phase === 'question' &&
      active.length > 0 &&
      active.every((p) => p.lockedAnswerIndex !== null)
    ) {
      this.finishRound();
      return;
    }

    this.emit();
  }

  getState(): TriviaShowdownState {
    const q = this.questions[this.roundIndex] ?? null;
    const reveal = this.phase === 'round_result' || this.phase === 'game_over';
    const isFinal = this.isFinalRound(this.roundIndex);

    let currentQuestion: TriviaQuestionPublic | null = null;
    if (q && this.phase !== 'countdown') {
      currentQuestion = {
        roundNumber: this.roundIndex + 1,
        category: q.category,
        difficulty: q.difficulty,
        // Hide the actual Final Wager question text & choices while players pick their wager!
        question: this.phase === 'wager' ? `Final Wager Category: ${q.category}` : q.question,
        choices: this.phase === 'wager' ? [] : [...q.choices],
        isFinalWager: isFinal,
        correctIndex: reveal ? q.correctIndex : null,
      };
    }

    return {
      phase: this.phase,
      pack: this.pack,
      dataSource: this.dataSource,
      roundNumber: this.roundIndex + 1,
      totalRounds: TOTAL_ROUNDS,
      currentQuestion,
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
