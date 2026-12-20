import type {
  BluffBoxOption,
  BluffBoxPlayerState,
  BluffBoxPrivateState,
  BluffBoxState,
  Player,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

const TOTAL_ROUNDS = 5;
const COUNTDOWN_MS = 2400;
const WRITING_BASE_MS = 28_000;
const VOTING_BASE_MS = 20_000;
const RESULT_MS = 9000;
const RECENT_PROMPT_LRU_MAX = 15;

const recentPromptKeys: string[] = [];

interface BluffPrompt {
  category: string;
  promptText: string;
  truth: string;
  funFact: string;
  houseLies: [string, string, string, ...string[]];
}

const BLUFF_PROMPTS: readonly BluffPrompt[] = [
  {
    category: 'Weird History',
    promptText: 'In 1932, the Australian military famously went to war against ______ and lost.',
    truth: 'emus',
    funFact: 'The Great Emu War saw soldiers with machine guns outmaneuvered by roughly 20,000 flightless birds.',
    houseLies: ['kangaroos', 'wild camels', 'giant cane toads', 'rogue sheep'],
  },
  {
    category: 'Bizarre Laws',
    promptText: 'In Switzerland, it is illegal to own just one ______ because they get lonely.',
    truth: 'guinea pig',
    funFact: 'Swiss animal welfare laws classify guinea pigs as social species, so rent-a-guinea-pig services exist.',
    houseLies: ['goldfish', 'ferret', 'parakeet', 'miniature pony'],
  },
  {
    category: 'Food Origins',
    promptText: 'In the 1830s, ketchup was sold in pharmacies as a medicine to cure ______.',
    truth: 'diarrhea',
    funFact: 'Dr. John Cook Bennett marketed tomato ketchup pills as a cure-all for indigestion and diarrhea.',
    houseLies: ['baldness', 'hiccups', 'bad breath', 'seasickness'],
  },
  {
    category: 'Animal Facts',
    promptText: 'Wombats are the only known animals in the world that produce ______-shaped poop.',
    truth: 'cube',
    funFact: 'Cube-shaped droppings keep their territory markers from rolling off rocks and logs.',
    houseLies: ['star', 'pyramid', 'spiral', 'doughnut'],
  },
  {
    category: 'Space Oddities',
    promptText: 'Astronauts returning from spacewalks report that outer space smells faintly like ______.',
    truth: 'seared steak',
    funFact: 'High-energy reactions on spacesuits create compounds reminiscent of hot metal and seared steak.',
    houseLies: ['burnt popcorn', 'wet pennies', 'cotton candy', 'pine needles'],
  },
  {
    category: 'Royalty',
    promptText: 'King Charles VI of France was convinced for years that his body was made entirely of ______.',
    truth: 'glass',
    funFact: 'He had iron rods sewn into his clothes so he would not shatter if someone bumped into him.',
    houseLies: ['porcelain', 'butter', 'parchment', 'beeswax'],
  },
  {
    category: 'Inventions',
    promptText: 'Bubble wrap was originally invented in 1957 to be sold as textured ______.',
    truth: 'wallpaper',
    funFact: 'When 3D plastic wallpaper flopped, the inventors tried greenhouse insulation before IBM used it for computers.',
    houseLies: ['bath mats', 'shoe insoles', 'shower curtains', 'yoga mats'],
  },
  {
    category: 'Weird Sports',
    promptText: 'Between 1912 and 1948, the Olympic Games awarded official medals for ______.',
    truth: 'town planning',
    funFact: 'Art competitions including architecture, literature, music, and town planning were official Olympic events.',
    houseLies: ['competitive ironing', 'pigeon racing', 'rope climbing in tuxedos', 'speed knitting'],
  },
  {
    category: 'Science Quirks',
    promptText: 'Oxford University is older than the Aztec Empire and older than the invention of ______.',
    truth: 'eyeglasses',
    funFact: 'Teaching at Oxford began around 1096, roughly two centuries before wearable spectacles appeared in Italy.',
    houseLies: ['paper money', 'chess', 'gunpowder', 'the wheelbarrow'],
  },
  {
    category: 'Animal Kingdom',
    promptText: 'A group of flamingos is officially known as a ______.',
    truth: 'flamboyance',
    funFact: 'Few collective nouns fit their subject as accurately as a flamboyance of bright pink flamingos.',
    houseLies: ['disco', 'parade', 'chandelier', 'cocktail'],
  },
  {
    category: 'Strange Politics',
    promptText: 'In 1997, the town of Talkeetna, Alaska elected a ______ as its honorary mayor for 20 years.',
    truth: 'stub-tailed cat',
    funFact: 'Mayor Stubbs survived multiple assassination attempts by dogs and remained hugely popular with tourists.',
    houseLies: ['retired sled dog', 'pet moose', 'talking parrot', 'garden gnome'],
  },
  {
    category: 'Food & Drink',
    promptText: 'The inventor of the Pringles can had part of his ashes buried inside a ______.',
    truth: 'Pringles can',
    funFact: 'Fredric Baur was so proud of his hyperbolic paraboloid tube that his family honored his wish in 2008.',
    houseLies: ['bowling ball', 'vending machine', 'giant pretzel tin', 'mailbox'],
  },
  {
    category: 'Ancient World',
    promptText: 'Ancient Romans used crushed ______ as a common ingredient in their toothpaste.',
    truth: 'mouse brains',
    funFact: 'Pliny the Elder recorded recipes calling for ashes of burnt mouse heads mixed with honey.',
    houseLies: ['volcanic glass', 'olive pits', 'beetle shells', 'dried starfish'],
  },
  {
    category: 'Tech Lore',
    promptText: 'The very first webcam at Cambridge University was invented solely to watch a ______.',
    truth: 'coffee pot',
    funFact: 'Researchers in the Trojan Room did not want to walk down several flights of stairs only to find an empty carafe.',
    houseLies: ['office cat', 'parking spot', 'vending machine', 'microwave'],
  },
  {
    category: 'Nature',
    promptText: 'Sea otters hold hands while sleeping in the water so they do not ______.',
    truth: 'drift apart',
    funFact: 'They also wrap themselves in kelp forests like a natural sleeping anchor.',
    houseLies: ['drop their favorite rock', 'get mistaken for logs', 'snore underwater', 'roll upside down'],
  },
  {
    category: 'Weird Jobs',
    promptText: 'In 18th-century Britain, wealthy landowners paid men to live in their gardens dressed as ______.',
    truth: 'ornamental hermits',
    funFact: 'Garden hermits were hired to grow long beards, never cut their nails, and look mysterious near fake ruins.',
    houseLies: ['living statues', 'royal wizards', 'haunted ghosts', 'pirate captains'],
  },
  {
    category: 'Pop Culture',
    promptText: 'Before settling on Nintendo, the company started in 1889 making handmade ______.',
    truth: 'playing cards',
    funFact: 'Nintendo originally crafted Japanese Hanafuda flower cards long before Mario ever existed.',
    houseLies: ['wooden tops', 'paper lanterns', 'bicycle bells', 'porcelain dolls'],
  },
  {
    category: 'Geography',
    promptText: 'Canada has more ______ than the rest of the entire world combined.',
    truth: 'natural lakes',
    funFact: 'Canada contains over 60% of all natural lakes on Earth—more than 879,000 large lakes.',
    houseLies: ['donut shops per capita', 'moose crossings', 'pinecones', 'curling rinks'],
  },
  {
    category: 'Medical History',
    promptText: 'Chainsaws were originally invented in the 1780s to assist doctors with ______.',
    truth: 'childbirth',
    funFact: 'Two Scottish doctors created a hand-cranked chain blade to widen the pelvic bone during difficult deliveries.',
    houseLies: ['removing plaster casts', 'amputating frostbite', 'carving ice packs', 'pulling wisdom teeth'],
  },
  {
    category: 'Weird Laws',
    promptText: 'In Singapore, selling or importing ______ has been banned since 1992.',
    truth: 'chewing gum',
    funFact: 'The ban was sparked after vandals jammed transit train doors by sticking gum on the sensors.',
    houseLies: ['silly string', 'glitter bombs', 'whoopee cushions', 'glow sticks'],
  },
  {
    category: 'Animal Facts',
    promptText: 'Octopuses have three hearts, blue blood, and ______ brains.',
    truth: 'nine',
    funFact: 'One central brain controls the nervous system while eight mini-brains operate each arm independently.',
    houseLies: ['four', 'two', 'sixteen', 'zero'],
  },
  {
    category: 'Strange Competitions',
    promptText: 'Every year in Gloucestershire, England, people sprint down a steep hill chasing a ______.',
    truth: 'wheel of cheese',
    funFact: 'The Double Gloucester cheese can reach speeds over 70 mph while competitors tumble dramatically after it.',
    houseLies: ['bowling pin', 'giant turnip', 'stuffed badger', 'loaf of sourdough'],
  },
  {
    category: 'Space History',
    promptText: 'NASA once had to rename urine-collection sleeve sizes because astronauts refused to pick "small," changing them to large, gigantic, and ______.',
    truth: 'humongous',
    funFact: 'The ego-saving rebrand ensured everyone actually picked the properly fitting size in microgravity.',
    houseLies: ['colossal', 'galactic', 'titanic', 'cosmic'],
  },
  {
    category: 'Food Quirks',
    promptText: 'Bananas are botanically classified as berries, while ______ are technically not berries at all.',
    truth: 'strawberries',
    funFact: 'Strawberries are "aggregate accessory fruits" because their seeds grow on the outside.',
    houseLies: ['watermelons', 'grapes', 'tomatoes', 'avocados'],
  },
  {
    category: 'Weird Science',
    promptText: 'Honey found inside 3,000-year-old Egyptian tombs was discovered to still be completely ______.',
    truth: 'edible',
    funFact: 'Honey’s low moisture and acidic chemistry make it practically immortal when sealed tightly.',
    houseLies: ['magnetic', 'glowing', 'carbonated', 'warm'],
  },
  {
    category: 'Corporate Quirks',
    promptText: 'The tire company Michelin started publishing restaurant guides just to get French drivers to ______.',
    truth: 'wear out their tires',
    funFact: 'Encouraging road trips to distant restaurants meant motorists needed replacement Michelin tires sooner.',
    houseLies: ['buy spare rims', 'visit gas stations', 'avoid train tickets', 'test snow chains'],
  },
  {
    category: 'Odd Names',
    promptText: 'The official national animal of Scotland is the ______.',
    truth: 'unicorn',
    funFact: 'Chosen in the 14th century, the unicorn symbolized purity, pride, and untamable courage.',
    houseLies: ['Loch Ness monster', 'red squirrel', 'highland cow', 'golden eagle'],
  },
  {
    category: 'Animal Facts',
    promptText: 'Cows have ______ and get visibly stressed when separated from them.',
    truth: 'best friends',
    funFact: 'Studies showed cows have lower heart rates and cortisol levels when penned next to their preferred buddy.',
    houseLies: ['favorite songs', 'lucky rocks', 'seasonal allergies', 'regional accents'],
  },
  {
    category: 'Weird History',
    promptText: 'Napoleon Bonaparte was once attacked and forced to retreat by a horde of ______.',
    truth: 'tame rabbits',
    funFact: 'His chief of staff bought domesticated bunnies for a celebratory hunt, and they swarmed Napoleon expecting food.',
    houseLies: ['angry swans', 'escaped circus monkeys', 'feral goats', 'beehives'],
  },
  {
    category: 'Tech Trivia',
    promptText: 'The tiny plastic or metal tip at the end of a shoelace is called a(n) ______.',
    truth: 'aglet',
    funFact: 'Phineas and Ferb even dedicated an entire musical episode to making sure everyone remembers this word.',
    houseLies: ['oogle', 'spindle', 'ferrule', 'snubbin'],
  },
  {
    category: 'Bizarre Architecture',
    promptText: 'The Eiffel Tower grows up to six inches taller during the summer because of ______.',
    truth: 'thermal expansion',
    funFact: 'As summer heat warms the puddle iron, the metal expands and even tilts slightly away from the sun.',
    houseLies: ['tourist foot traffic', 'fresh paint layers', 'wind pressure', 'foundation shifting'],
  },
  {
    category: 'Pop Culture',
    promptText: 'France executed its final prisoner by guillotine in 1977, the very same year ______ premiered in theaters.',
    truth: 'Star Wars',
    funFact: 'Star Wars hit cinemas in May 1977, and France’s last guillotine execution took place four months later in September 1977.',
    houseLies: ['Jurassic Park', 'The Godfather', 'Jaws', 'Back to the Future'],
  },
  {
    category: 'Weird Science',
    promptText: 'Sharks have existed on Earth longer than ______.',
    truth: 'trees',
    funFact: 'Shark fossils date back over 400 million years, whereas the earliest trees appeared around 350 million years ago.',
    houseLies: ['oceans', 'volcanoes', 'jellyfish', 'insects'],
  },
  {
    category: 'Food Origins',
    promptText: 'Play-Doh was originally invented in the 1930s as a putty for cleaning ______.',
    truth: 'soot off wallpaper',
    funFact: 'When homes switched away from coal heating, a teacher discovered kids loved molding the leftover cleaner.',
    houseLies: ['typewriter keys', 'bowling balls', 'chalkboards', 'car windshields'],
  },
  {
    category: 'Animal Facts',
    promptText: 'A shrimp’s heart is located inside its ______.',
    truth: 'head',
    funFact: 'Along with its brain and stomach, the shrimp’s heart sits protected inside its armored cephalothorax.',
    houseLies: ['tail fin', 'left antenna', 'eyestalk', 'front claw'],
  },
  {
    category: 'Weird History',
    promptText: 'In 1895, the entire state of Ohio had only two cars on the road, and they managed to ______.',
    truth: 'crash into each other',
    funFact: 'Despite having the whole state to themselves, both drivers collided in an early automotive mishap.',
    houseLies: ['get stuck in the same puddle', 'run out of gas at once', 'race a steam train', 'get ticketed for 5 mph'],
  },
  {
    category: 'Language',
    promptText: 'The fear of long words is ironically named ______.',
    truth: 'hippopotomonstrosesquippedaliophobia',
    funFact: 'Linguists definitely had a wicked sense of humor when coining a 36-letter phobia name.',
    houseLies: ['megalexicophobia', 'syllabusterror', 'verbofrightia', 'encyclopediaphobia'],
  },
  {
    category: 'Weird Sports',
    promptText: 'In Finland, there is an annual world championship dedicated to ______.',
    truth: 'wife carrying',
    funFact: 'The winner traditionally receives their partner’s weight in beer.',
    houseLies: ['sauna chess', 'reindeer curling', 'mud wrestling on skis', 'synchronized snow shoveling'],
  },
  {
    category: 'Science',
    promptText: 'A single cumulus cloud floating in the sky weighs roughly the same as ______.',
    truth: '100 elephants',
    funFact: 'Average fluffy clouds hold over a million pounds of water droplets spread across vast volume.',
    houseLies: ['three school buses', 'a bowling ball', 'a cruise ship', 'two giraffes'],
  },
  {
    category: 'Food Quirks',
    promptText: 'Competitive eating legend Joey Chestnut once ate 76 ______ in ten minutes.',
    truth: 'hot dogs',
    funFact: 'He set the Nathan’s Famous Hot Dog Eating Contest world record in 2021, bun and all.',
    houseLies: ['glazed donuts', 'hard-boiled eggs', 'cheese pizzas', 'burritos'],
  },
  {
    category: 'Weird Geography',
    promptText: 'In Norway, there is a small town officially named ______.',
    truth: 'Hell',
    funFact: 'Tourists love taking photos at the local train station sign, especially when Hell literally freezes over in winter.',
    houseLies: ['Oops', 'Boring', 'Toast', 'Sneeze'],
  },
  {
    category: 'Animal Kingdom',
    promptText: 'Dolphins give each other unique ______ and call out to one another with them.',
    truth: 'signature whistles',
    funFact: 'Each bottlenose dolphin develops a personal name whistle that friends mimic to get their attention.',
    houseLies: ['high-fives', 'seaweed bracelets', 'bubble rings', 'tail nicknames'],
  },
  {
    category: 'Odd Inventions',
    promptText: 'The inventor of the microwave oven discovered it after a ______ melted in his pocket near radar equipment.',
    truth: 'chocolate bar',
    funFact: 'Percy Spencer noticed a peanut cluster candy bar liquefied in his pocket while testing a magnetron in 1945.',
    houseLies: ['stick of butter', 'gummy bear', 'crayon', 'lip balm'],
  },
  {
    category: 'Weird Laws',
    promptText: 'In Japan, it is considered a compliment to ______ loudly while eating noodles.',
    truth: 'slurp',
    funFact: 'Slurping cools piping-hot ramen and aerates the broth to enhance flavor.',
    houseLies: ['clap twice', 'burp once', 'hum a tune', 'tap the bowl'],
  },
  {
    category: 'Space Facts',
    promptText: 'On Venus, a single day is longer than an entire ______.',
    truth: 'year',
    funFact: 'Venus spins so slowly on its axis that it completes an orbit around the Sun before finishing one rotation.',
    houseLies: ['decade', 'lunar eclipse', 'century', 'week'],
  },
  {
    category: 'Pop Culture',
    promptText: 'The iconic roar of the T. Rex in Jurassic Park was created using a baby elephant, a tiger, and ______.',
    truth: 'an alligator',
    funFact: 'Sound designer Gary Rydstrom blended recordings of a baby elephant, a tiger, and an alligator for the famous roar.',
    houseLies: ['a vacuum cleaner', 'a rusty hinge', 'a didgeridoo', 'a walrus'],
  },
  {
    category: 'Weird History',
    promptText: 'Before alarm clocks became cheap, people in industrial Britain paid "knocker-uppers" to wake them by ______.',
    truth: 'shooting dried peas at windows',
    funFact: 'Knocker-uppers used long bamboo poles or peashooters to tap upstairs bedroom glass until the worker waved back.',
    houseLies: ['ringing cowbells indoors', 'tossing pebbles down chimneys', 'singing outside doors', 'whistling through keyholes'],
  },
  {
    category: 'Nature',
    promptText: 'Butterflies taste their food using sensors located on their ______.',
    truth: 'feet',
    funFact: 'Standing on a leaf immediately tells a butterfly whether it is safe to eat or lay eggs on.',
    houseLies: ['wings', 'knees', 'eyelashes', 'ears'],
  },
  {
    category: 'Weird Trivia',
    promptText: 'In 2006, someone tried to sell ______ on eBay before the auction was taken down.',
    truth: 'New Zealand',
    funFact: 'An Australian prankster listed the entire country starting at one cent, and bids reached $3,000 before removal.',
    houseLies: ['the Moon', 'a haunted toaster', 'Mount Everest', 'the Pacific Ocean'],
  },
  {
    category: 'Food Facts',
    promptText: 'Carrots were originally mostly ______ before Dutch farmers bred them to be bright orange.',
    truth: 'purple',
    funFact: 'Wild carrots were purple and yellow for centuries until 17th-century Dutch growers popularized orange varieties.',
    houseLies: ['white', 'neon green', 'crimson red', 'sky blue'],
  },
  {
    category: 'Weird Science',
    promptText: 'Humans share roughly 60% of their DNA with a ______.',
    truth: 'banana',
    funFact: 'Basic cellular machinery like DNA repair and metabolism uses ancient shared genes across living organisms.',
    houseLies: ['jellyfish', 'mushroom', 'goldfish', 'cactus'],
  },
  {
    category: 'Odd Traditions',
    promptText: 'In Denmark, friends traditionally cover unmarried people in ______ on their 25th birthday.',
    truth: 'cinnamon',
    funFact: 'If you are still single at 30, Danish tradition upgrades the spice shower to ground pepper.',
    houseLies: ['confetti', 'oatmeal', 'maple syrup', 'glitter'],
  },
  {
    category: 'Animal Facts',
    promptText: 'Sloths can hold their breath underwater longer than ______ can.',
    truth: 'dolphins',
    funFact: 'By slowing their heart rate down drastically, sloths can stay submerged up to 40 minutes, vs ~10 for dolphins.',
    houseLies: ['penguins', 'hippos', 'seals', 'alligators'],
  },
  {
    category: 'Weird History',
    promptText: 'President Abraham Lincoln is enshrined in the National ______ Hall of Fame.',
    truth: 'Wrestling',
    funFact: 'Before politics, Lincoln was an elite frontier wrestler who reportedly won around 300 matches.',
    houseLies: ['Bowling', 'Arm Wrestling', 'Axe Throwing', 'Checkers'],
  },
  {
    category: 'Gaming Lore',
    promptText: 'The creator of Pac-Man came up with the character’s shape after looking at a ______.',
    truth: 'pizza missing a slice',
    funFact: 'Toru Iwatani wanted a friendly game that appealed to everyone, inspired during a lunch break over pizza.',
    houseLies: ['half-eaten donut', 'crescent moon', 'pie chart', 'fortune cookie'],
  },
];

interface InternalOption {
  id: string;
  text: string;
  normalized: string;
  isTruth: boolean;
  authorIds: string[];
  voterIds: string[];
  likerIds: string[];
}

function normalizeAnswer(raw: string): string {
  let s = raw
    .toLowerCase()
    .replace(/['"`“”‘’]/g, '')
    .replace(/[.,!?;:()[\]{}\-—–/\\]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  s = s.replace(/^(?:a|an|the)\s+/, '').trim();
  if (s.length > 3 && s.endsWith('s') && !s.endsWith('ss')) {
    s = s.slice(0, -1);
  }
  return s;
}

export class BluffBoxGame implements ManagedMinigameEngine {
  readonly kind = 'bluff-box' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly timerMultiplier: number;
  private readonly players = new Map<string, BluffBoxPlayerState>();
  private readonly prompts: BluffPrompt[];

  private phase: BluffBoxState['phase'] = 'countdown';
  private roundIndex = 0;
  private submittedLies = new Map<string, string>(); // playerId -> lie text
  private usedFakeForMe = new Set<string>();
  private usedHouseLies = new Set<string>();
  private options: InternalOption[] = [];

  private phaseStartedAt = 0;
  private phaseEndsAt = 0;
  private phaseDurationMs = 0;
  private winnerIds: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pendingNext: (() => void) | null = null;
  private disposed = false;

  constructor(players: Player[], options: EngineCallbacks = {}) {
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
        submittedLie: false,
        votedOptionId: null,
        likedOptionId: null,
        fooledCount: 0,
        lastRoundPoints: 0,
        foundTruthLastRound: false,
      });
    }

    const recentSet = new Set(recentPromptKeys);
    const unseen = BLUFF_PROMPTS.filter((p) => !recentSet.has(p.promptText));
    const seen = BLUFF_PROMPTS.filter((p) => recentSet.has(p.promptText));

    const shuffle = <T,>(arr: T[]): T[] => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const deck = [...shuffle(unseen), ...shuffle(seen)];
    this.prompts = deck.slice(0, TOTAL_ROUNDS);

    for (const p of this.prompts) {
      const existingIdx = recentPromptKeys.indexOf(p.promptText);
      if (existingIdx !== -1) {
        recentPromptKeys.splice(existingIdx, 1);
      }
      recentPromptKeys.push(p.promptText);
    }
    if (recentPromptKeys.length > RECENT_PROMPT_LRU_MAX) {
      recentPromptKeys.splice(0, recentPromptKeys.length - RECENT_PROMPT_LRU_MAX);
    }

    this.phase = 'countdown';
    this.schedule(COUNTDOWN_MS, () => this.startRound(0));
    this.emit();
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

  private currentPrompt(): BluffPrompt {
    return this.prompts[this.roundIndex] ?? BLUFF_PROMPTS[0];
  }

  private isFinalRound(): boolean {
    return this.roundIndex === this.prompts.length - 1;
  }

  private startRound(idx: number): void {
    this.roundIndex = idx;
    this.phase = 'writing';
    this.submittedLies.clear();
    this.usedFakeForMe.clear();
    this.usedHouseLies.clear();
    this.options = [];

    for (const p of this.players.values()) {
      p.submittedLie = false;
      p.votedOptionId = null;
      p.likedOptionId = null;
      p.lastRoundPoints = 0;
      p.foundTruthLastRound = false;
    }

    const writingMs = Math.round(WRITING_BASE_MS * this.timerMultiplier);
    this.schedule(writingMs, () => this.startVoting());
    this.emit();
  }

  private startVoting(): void {
    this.clearTimer();
    this.phase = 'voting';
    const prompt = this.currentPrompt();
    const truthNorm = normalizeAnswer(prompt.truth);

    const byNorm = new Map<string, InternalOption>();
    let optSeq = 1;

    // 1. Add the real truth
    const truthOpt: InternalOption = {
      id: `opt-${this.roundIndex + 1}-truth`,
      text: prompt.truth,
      normalized: truthNorm,
      isTruth: true,
      authorIds: [],
      voterIds: [],
      likerIds: [],
    };
    byNorm.set(truthNorm, truthOpt);

    // 2. Add player lies, deduplicating identical lies
    for (const [playerId, lieText] of this.submittedLies.entries()) {
      const norm = normalizeAnswer(lieText);
      if (!norm || norm === truthNorm) continue;
      const existing = byNorm.get(norm);
      if (existing) {
        if (!existing.authorIds.includes(playerId)) {
          existing.authorIds.push(playerId);
        }
      } else {
        byNorm.set(norm, {
          id: `opt-${this.roundIndex + 1}-${optSeq++}`,
          text: lieText,
          normalized: norm,
          isTruth: false,
          authorIds: [playerId],
          voterIds: [],
          likerIds: [],
        });
      }
    }

    // 3. Top up with unused house lies so there are always at least 4 options (3 lies + truth)
    const minOptions = 4;
    if (byNorm.size < minOptions) {
      const pool = [...prompt.houseLies];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      for (const lie of pool) {
        if (byNorm.size >= minOptions) break;
        const norm = normalizeAnswer(lie);
        if (!norm || byNorm.has(norm)) continue;
        byNorm.set(norm, {
          id: `opt-${this.roundIndex + 1}-${optSeq++}`,
          text: lie,
          normalized: norm,
          isTruth: false,
          authorIds: [],
          voterIds: [],
          likerIds: [],
        });
      }
    }

    // Shuffle options for presentation
    const list = Array.from(byNorm.values());
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    this.options = list;

    const extraVotingMs = Math.min(12_000, Math.max(0, this.options.length - 6) * 1000);
    const votingMs = Math.round((VOTING_BASE_MS + extraVotingMs) * this.timerMultiplier);
    this.schedule(votingMs, () => this.finishRound());
    this.emit();
  }

  private finishRound(): void {
    this.clearTimer();
    this.phase = 'round_result';

    for (const p of this.players.values()) {
      p.lastRoundPoints = 0;
      p.foundTruthLastRound = false;
    }

    const optById = new Map(this.options.map((o) => [o.id, o]));
    const mult = this.isFinalRound() ? 2 : 1;

    // Score votes
    for (const voter of this.players.values()) {
      if (!voter.votedOptionId) continue;
      const picked = optById.get(voter.votedOptionId);
      if (!picked) continue;

      if (picked.isTruth) {
        const truthPts = 1000 * mult;
        voter.score += truthPts;
        voter.lastRoundPoints += truthPts;
        voter.foundTruthLastRound = true;
      } else {
        for (const authorId of picked.authorIds) {
          if (authorId === voter.playerId) continue;
          const author = this.players.get(authorId);
          if (!author) continue;
          const baseFooled = this.usedFakeForMe.has(authorId) ? 250 : 500;
          const fooledPts = baseFooled * mult;
          author.score += fooledPts;
          author.lastRoundPoints += fooledPts;
          author.fooledCount += 1;
        }
      }
    }

    this.schedule(RESULT_MS, () => {
      if (this.roundIndex + 1 < this.prompts.length) {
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

  private getSortedPlayers(): BluffBoxPlayerState[] {
    return Array.from(this.players.values())
      .map((p) => ({ ...p }))
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.fooledCount - a.fooledCount ||
          a.name.localeCompare(b.name)
      );
  }

  private checkAutoAdvanceWriting(): void {
    const active = Array.from(this.players.values()).filter((p) => p.connected);
    if (active.length > 0 && active.every((p) => p.submittedLie)) {
      this.startVoting();
    } else {
      this.emit();
    }
  }

  private checkAutoAdvanceVoting(): void {
    const active = Array.from(this.players.values()).filter((p) => p.connected);
    if (active.length > 0 && active.every((p) => p.votedOptionId !== null)) {
      this.finishRound();
    } else {
      this.emit();
    }
  }

  skipRound(): void {
    if (this.disposed || this.phase === 'game_over') return;
    const next = this.pendingNext;
    this.clearTimer();
    next?.();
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

    if (action === 'submit_lie') {
      if (this.phase !== 'writing') return { ok: false, error: 'Not in writing phase.' };
      if (player.submittedLie) return { ok: false, error: 'Already submitted a lie.' };

      const raw = typeof data?.text === 'string' ? data.text : '';
      const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 64);
      if (!cleaned) return { ok: false, error: 'Write a fake answer first!' };

      const prompt = this.currentPrompt();
      if (normalizeAnswer(cleaned) === normalizeAnswer(prompt.truth)) {
        return { ok: false, error: 'You found the truth! Write a fake lie instead!' };
      }

      this.submittedLies.set(playerId, cleaned);
      player.submittedLie = true;
      this.checkAutoAdvanceWriting();
      return { ok: true, data: { text: cleaned } };
    }

    if (action === 'fake_for_me') {
      if (this.phase !== 'writing') return { ok: false, error: 'Not in writing phase.' };
      if (player.submittedLie) return { ok: false, error: 'Already submitted a lie.' };

      const prompt = this.currentPrompt();
      const takenNorms = new Set<string>();
      for (const lie of this.submittedLies.values()) {
        takenNorms.add(normalizeAnswer(lie));
      }
      for (const used of this.usedHouseLies) {
        takenNorms.add(used);
      }

      const available = prompt.houseLies.filter((h) => !takenNorms.has(normalizeAnswer(h)));
      const source = available.length > 0 ? available : prompt.houseLies;
      const chosen = source[Math.floor(this.rng() * source.length)];

      this.usedHouseLies.add(normalizeAnswer(chosen));
      this.usedFakeForMe.add(playerId);
      this.submittedLies.set(playerId, chosen);
      player.submittedLie = true;
      this.checkAutoAdvanceWriting();
      return { ok: true, data: { text: chosen } };
    }

    if (action === 'vote') {
      if (this.phase !== 'voting') return { ok: false, error: 'Not in voting phase.' };
      if (player.votedOptionId !== null) return { ok: false, error: 'Already voted.' };

      const optionId = typeof data?.optionId === 'string' ? data.optionId : '';
      const option = this.options.find((o) => o.id === optionId);
      if (!option) return { ok: false, error: 'Invalid option.' };
      if (option.authorIds.includes(playerId)) {
        return { ok: false, error: 'You cannot vote for your own lie!' };
      }

      player.votedOptionId = option.id;
      if (!option.voterIds.includes(playerId)) {
        option.voterIds.push(playerId);
      }
      this.checkAutoAdvanceVoting();
      return { ok: true };
    }

    if (action === 'like') {
      if (this.phase !== 'round_result') {
        return { ok: false, error: 'Funniest likes are only open during round reveal.' };
      }
      if (player.likedOptionId !== null) return { ok: false, error: 'Already gave your thumbs-up.' };

      const optionId = typeof data?.optionId === 'string' ? data.optionId : '';
      const option = this.options.find((o) => o.id === optionId);
      if (!option) return { ok: false, error: 'Invalid option.' };
      if (option.isTruth) {
        return { ok: false, error: 'You can only like player lies, not the real truth.' };
      }
      if (option.authorIds.length === 0) {
        return { ok: false, error: 'You cannot give Funniest to a House Lie.' };
      }
      if (option.authorIds.includes(playerId)) {
        return { ok: false, error: 'You cannot like your own lie.' };
      }

      player.likedOptionId = option.id;
      if (!option.likerIds.includes(playerId)) {
        option.likerIds.push(playerId);
      }

      for (const authorId of option.authorIds) {
        if (authorId === playerId) continue;
        const author = this.players.get(authorId);
        if (!author) continue;
        author.score += 100;
        author.lastRoundPoints += 100;
      }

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
    if (this.phase === 'writing') {
      this.checkAutoAdvanceWriting();
    } else if (this.phase === 'voting') {
      this.checkAutoAdvanceVoting();
    } else {
      this.emit();
    }
  }

  getPrivateState(playerId: string): BluffBoxPrivateState {
    const myOption = this.options.find((o) => o.authorIds.includes(playerId));
    return {
      minigameId: 'bluff-box',
      roundNumber: this.roundIndex + 1,
      myLieText: this.submittedLies.get(playerId) ?? null,
      myOptionId: myOption ? myOption.id : null,
      usedFakeForMe: this.usedFakeForMe.has(playerId),
    };
  }

  getState(): BluffBoxState {
    const prompt = this.currentPrompt();
    const reveal = this.phase === 'round_result' || this.phase === 'game_over';
    const showOptions = this.phase === 'voting' || reveal;

    const publicOptions: BluffBoxOption[] = showOptions
      ? this.options.map((o) => {
          if (!reveal) {
            return {
              id: o.id,
              text: o.text,
            };
          }
          return {
            id: o.id,
            text: o.text,
            isTruth: o.isTruth,
            authorIds: [...o.authorIds],
            authorNames: o.authorIds.map((id) => this.players.get(id)?.name ?? 'House Lie'),
            voterIds: [...o.voterIds],
            voterNames: o.voterIds.map((id) => this.players.get(id)?.name ?? 'Player'),
            likeCount: o.likerIds.length,
          };
        })
      : [];

    return {
      phase: this.phase,
      roundNumber: this.roundIndex + 1,
      totalRounds: this.prompts.length,
      isFinalRound: this.isFinalRound(),
      category: prompt.category,
      promptText: prompt.promptText,
      truthText: reveal ? prompt.truth : null,
      funFact: reveal ? prompt.funFact : null,
      options: publicOptions,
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
