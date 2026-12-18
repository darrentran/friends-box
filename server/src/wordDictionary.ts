import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Modern everyday & party-game words often absent from classic Webster's word lists.
 */
const MODERN_WORDS: readonly string[] = [
  // Common everyday words & irregular forms missing from classic Webster's
  'box', 'mom', 'dad', 'cookie', 'yogurt', 'granola', 'veggie', 'veggies',
  'okay', 'yay', 'oops', 'haha', 'bro', 'yup', 'nah', 'meh', 'hmm',
  'shh', 'ooh', 'ahh', 'yikes', 'aww', 'hooray', 'woohoo', 'cheers', 'ciao',
  'aloha', 'hola', 'amigo', 'fiesta', 'siesta', 'paid', 'began', 'blew',
  'held', 'heard', 'women', 'feet', 'teeth', 'mice', 'geese', 'children',
  'people', 'oxen', 'dice', 'went', 'ate', 'saw', 'ran', 'swam', 'flew',
  'drove', 'wrote', 'spoke', 'broke', 'bought', 'brought', 'thought',
  'caught', 'taught', 'fought', 'built', 'felt', 'kept', 'left', 'met',
  'said', 'sent', 'slept', 'spent', 'stood', 'told', 'understood', 'won',
  'lost', 'drank', 'sang', 'sank', 'rang', 'stole', 'chose', 'froze',
  'woke', 'wore', 'tore', 'swore', 'knew', 'grew', 'threw', 'drew', 'hid',
  'bit', 'fed', 'led', 'sold', 'found', 'better', 'best', 'worse', 'worst',
  'more', 'most', 'less', 'least', 'been', 'done', 'gone', 'seen', 'taken',
  'given', 'known', 'shown', 'grown', 'thrown', 'blown', 'drawn', 'driven',
  'written', 'spoken', 'broken', 'stolen', 'chosen', 'frozen', 'woken',
  'worn', 'torn', 'sworn', 'hidden', 'bitten', 'eaten', 'fallen', 'gotten',
  'forgotten', 'beaten', 'ridden', 'risen', 'shaken', 'mistaken', 'proven',
  // Food & drinks
  'taco', 'tacos', 'sushi', 'ramen', 'boba', 'nacho', 'nachos', 'burrito',
  'quesadilla', 'guacamole', 'avocado', 'espresso', 'latte', 'cappuccino',
  'smoothie', 'milkshake', 'cupcake', 'brownie', 'donut', 'doughnut', 'bagel',
  'croissant', 'pretzel', 'popcorn', 'cheesecake', 'tiramisu', 'gelato',
  'sorbet', 'churro', 'waffle', 'pancake', 'omelette', 'falafel', 'hummus',
  'kebab', 'pho', 'kimchi', 'matcha', 'mochi', 'teriyaki', 'tempura',
  'wasabi', 'edamame', 'dumpling', 'noodle', 'pasta', 'lasagna', 'risotto',
  'gnocchi', 'ravioli', 'salsa', 'cilantro', 'jalapeno', 'sriracha',
  'ketchup', 'mayo', 'mustard', 'gravy', 'bacon', 'steak', 'burger',
  'fries', 'nugget', 'hotdog', 'mango', 'kiwi', 'papaya', 'lychee', 'guava',
  'coconut', 'pistachio', 'cashew', 'almond', 'walnut', 'pecan', 'peanut',
  'hazelnut', 'cocoa', 'chai', 'brunch', 'snack', 'pizza', 'pizzas',
  // Tech & internet
  'emoji', 'meme', 'memes', 'selfie', 'wifi', 'podcast', 'blog', 'vlog',
  'gamer', 'avatar', 'pixel', 'laser', 'radar', 'scuba', 'internet', 'email',
  'laptop', 'tablet', 'smartphone', 'app', 'apps', 'browser', 'crypto',
  'bitcoin', 'drone', 'robot', 'cyborg', 'hologram', 'playlist', 'hashtag',
  'influencer', 'streamer', 'viral', 'trending', 'troll', 'spam', 'phishing',
  'malware', 'firewall', 'router', 'modem', 'bluetooth', 'charger', 'earbuds',
  'headphones', 'glitch', 'lag', 'ping', 'respawn', 'speedrun', 'noob',
  'nerf', 'buff', 'loot', 'codec', 'server', 'widget', 'plugin', 'cyber',
  // Pop culture, lifestyle & party slang
  'anime', 'manga', 'cosplay', 'karaoke', 'origami', 'sudoku', 'parkour',
  'zumba', 'pilates', 'crossfit', 'skateboard', 'snowboard', 'surfboard',
  'hoverboard', 'hoodie', 'sneakers', 'joggers', 'leggings', 'beanie',
  'backpack', 'velcro', 'frisbee', 'boomerang', 'jacuzzi', 'sauna', 'spa',
  'treadmill', 'dumbbell', 'kettlebell', 'protein', 'vibe', 'vibes', 'chill',
  'flex', 'yeet', 'bruh', 'ghosted', 'salty', 'hangry',
  'goat', 'slay', 'rizz', 'sus', 'bestie', 'cringe', 'banger', 'squad',
  'hype', 'amped', 'stoked', 'groovy', 'lit', 'legit', 'mega', 'uber',
  'awesome', 'epic', 'chaotic', 'unhinged', 'iconic', 'wholesome', 'cozy',
  'spooky', 'quirky', 'snazzy', 'jazzy', 'funky', 'zesty', 'spicy',
  // Common profanity / swear words (explicitly kept; slurs are filtered separately)
  'fuck', 'fucker', 'fucking', 'fucked', 'fuckwit', 'fuckface', 'motherfucker',
  'clusterfuck', 'shit', 'shitty', 'shitting', 'shite', 'bullshit', 'horseshit',
  'batshit', 'apeshit', 'dipshit', 'shithead', 'shitface', 'asshole', 'arse',
  'arsehole', 'dumbass', 'smartass', 'badass', 'bitchy', 'bitching', 'dammit',
  'goddamn', 'cunt', 'douchebag', 'dickhead', 'cocksucker', 'wanker', 'bollocks',
  'bugger', 'tosser', 'bellend', 'knobhead', 'pissed',
  // Online slang, Gen-Z / Gen-Alpha & meme lingo
  'rizzler', 'skibidi', 'gyatt', 'sigma', 'delulu', 'bussin', 'goated',
  'cooked', 'aura', 'glaze', 'glazing', 'glazed', 'based', 'copium',
  'hopium', 'ratio', 'ratioed', 'stan', 'stanning', 'simp', 'simping',
  'gaslight', 'gatekeep', 'girlboss', 'finna', 'gonna', 'wanna', 'gotta',
  'kinda', 'sorta', 'dunno', 'lowkey', 'highkey', 'deadass',
  'nocap', 'cap', 'cappin', 'bet', 'bop', 'slaps', 'mid', 'brah', 'fam',
  'broski', 'bruv', 'dawg', 'homie', 'homies', 'peeps', 'cuz', 'sis',
  'baddie', 'shawty', 'shorty', 'zaddy', 'boujee', 'bougie', 'cheugy',
  'drip', 'drippy', 'fit', 'fits', 'turnt', 'crunk', 'vibin', 'vibing',
  'chillin', 'trippin', 'wildin', 'buggin', 'tweaking', 'crashout',
  'pressed', 'shook', 'snatched', 'petty', 'shady', 'ick', 'icks',
  'periodt', 'purr', 'yass', 'yaas', 'yasss', 'sheesh', 'oof', 'welp',
  'aight', 'ight', 'ayo', 'eyo', 'innit', 'fax', 'valid', 'feral',
  'goblin', 'gremlin', 'yap', 'yapper', 'yapping', 'mog', 'mogged',
  'mogging', 'mewing', 'looksmax', 'brainrot', 'doomscroll', 'doomscrolling',
  'ragebait', 'clickbait', 'shitpost', 'copypasta', 'rickroll', 'dank',
  'blursed', 'cursed', 'normie', 'boomer', 'zoomer', 'doomer', 'karen',
  'chad', 'moots', 'mutuals', 'finsta', 'headcanon', 'lore',
  'ship', 'shipping', 'fancam', 'dupes', 'dupe', 'mukbang', 'unboxing',
  'lofi', 'hyperpop', 'vaporwave', 'synthwave', 'cottagecore',
  'goblincore', 'normcore', 'doggo', 'pupper', 'chonk', 'chonky', 'smol',
  'blep', 'boop', 'adulting', 'catfish', 'catfished', 'dox', 'doxx',
  'doxxed', 'shadowban', 'shadowbanned', 'cancel', 'canceled', 'cancelled',
  'lurk', 'lurker', 'lurking', 'memer', 'trolling', 'bot', 'bots',
  // Gaming, Twitch & anime culture
  'pwn', 'pwned', 'rekt', 'clutch', 'clutched', 'washed', 'cracked',
  'sweaty', 'tryhard', 'meta', 'cheese', 'cheesing', 'camper', 'gank',
  'ganked', 'aggro', 'kite', 'kiting', 'diff',
  'gapped', 'inting', 'grief', 'griefer', 'griefing', 'smurf', 'smurfing',
  'scrim', 'scrims', 'miniboss', 'mob', 'mobs', 'mana',
  'cooldown', 'hitbox', 'hurtbox', 'nerfed', 'buffed',
  'rework', 'hotfix', 'gacha', 'whaling', 'despawn', 'mod', 'mods',
  'modding', 'addon', 'emote', 'emotes', 'pog', 'poggers', 'pogchamp',
  'kappa', 'kek', 'pepe', 'sadge', 'monkas', 'omegalul', 'lul', 'lulz',
  'rawr', 'senpai', 'waifu', 'husbando', 'otaku', 'weeb', 'weeaboo',
  'chibi', 'kawaii', 'isekai', 'shonen', 'shojo', 'mecha', 'kaiju',
  'tsundere', 'yandere', 'bento', 'onigiri', 'takoyaki', 'gyoza', 'udon',
  'soba', 'katsu', 'yuzu', 'ube', 'taro',
  // Social platforms, modern tech & internet culture
  'tiktok', 'tiktoker', 'youtuber', 'twitch', 'discord', 'reddit',
  'redditor', 'subreddit', 'upvote', 'downvote', 'repost', 'retweet',
  'subtweet', 'reels', 'livestream', 'sub', 'subs',
  'collab', 'patreon', 'paywall', 'algo', 'deepfake', 'chatbot',
  'prompting', 'metaverse', 'blockchain',
  'altcoin', 'memecoin', 'hodl', 'stonks',
  'tendies', 'bagholder', 'airdrop', 'staking', 'minting', 'devops',
  'frontend', 'backend', 'fullstack',
  'startup', 'async', 'sync', 'webhook', 'oauth', 'regex',
  'sudo', 'repo', 'repos', 'rebase', 'debug', 'refactor',
  'linter', 'bundler', 'venmo', 'paypal', 'zelle', 'airbnb', 'netflix',
  'spotify', 'iphone', 'ipad', 'macbook', 'airpods', 'android', 'xbox',
  'playstation', 'nintendo', 'roblox', 'minecraft', 'fortnite', 'valorant',
  'pokemon', 'zelda', 'pikachu',
];

/** Friendly starter words whose last letters have plenty of English continuations. */
export const SEED_WORDS: readonly string[] = [
  'PARTY', 'PIZZA', 'TIGER', 'LASER', 'MUSIC', 'ROBOT', 'COMET', 'MAGIC',
  'STORM', 'SPARK', 'MANGO', 'PANDA', 'DISCO', 'LEMON', 'BEACH', 'PLANET',
  'ARCADE', 'DRAGON', 'ROCKET', 'BANANA', 'GUITAR', 'NINJA', 'CASTLE',
  'PIRATE', 'TROPHY', 'JUNGLE', 'CACTUS', 'WAFFLE', 'TURTLE', 'ANCHOR',
];

/** High-frequency letter clusters with hundreds of everyday English matches. */
export const CHAOS_CLUSTERS: readonly string[] = [
  'ST', 'TR', 'CH', 'SH', 'TH', 'PL', 'GR', 'BR', 'CR', 'DR', 'FR', 'PR',
  'SP', 'CL', 'FL', 'BL', 'GL', 'AR', 'ER', 'OR', 'AN', 'EN', 'IN', 'ON',
  'AT', 'ET', 'IT', 'OT', 'AL', 'EL', 'EA', 'OO', 'EE', 'OU', 'AI', 'ING',
  'CK', 'ND', 'NT', 'RT', 'LD', 'MP', 'NG', 'OW', 'AY', 'LE',
];

/**
 * Hate-speech slurs (racial, ethnic, homophobic, transphobic, ableist) and
 * common variants excluded from the game dictionary.
 */
const BLOCKED_SLURS = new Set<string>([
  // Racial & ethnic slurs
  'nigger', 'nigga', 'niggah', 'niggar', 'niglet', 'niggra', 'niggard', 'niggardly',
  'negro', 'negroid', 'coon', 'jigaboo', 'jiggaboo', 'sambo', 'darky', 'darkie',
  'pickaninny', 'piccaninny', 'golliwog', 'wog', 'kaffir', 'kafir', 'coolie',
  'mulatto', 'quadroon', 'octoroon', 'tarbaby', 'porchmonkey', 'sandnigger',
  'chink', 'chinaman', 'gook', 'jap', 'zipperhead',
  'kike', 'kyke', 'hebe', 'sheeny', 'yid', 'hymie',
  'spic', 'spick', 'spik', 'wetback', 'beaner',
  'wop', 'dago', 'polack', 'kraut', 'honky', 'honkey',
  'redskin', 'injun', 'squaw',
  'raghead', 'towelhead', 'paki', 'boong', 'abo',
  // Homophobic & transphobic slurs
  'fag', 'faggot', 'fagot', 'faggy', 'faggotry', 'dyke', 'homo',
  'tranny', 'trannie', 'shemale', 'ladyboy',
  // Ableist slurs
  'retard', 'retarded', 'tard', 'mongoloid', 'spaz', 'spastic',
]);

let cachedDict: Set<string> | null = null;

function loadDictionary(): Set<string> {
  if (cachedDict) return cachedDict;

  const dict = new Set<string>();
  const dataPath = path.resolve(__dirname, '../data/words.txt.gz');

  if (fs.existsSync(dataPath)) {
    const compressed = fs.readFileSync(dataPath);
    const content = zlib.gunzipSync(compressed).toString('utf8');
    for (const line of content.split('\n')) {
      if (line.length >= 3 && !BLOCKED_SLURS.has(line)) {
        dict.add(line);
      }
    }
  }

  for (const word of MODERN_WORDS) {
    const lower = word.toLowerCase();
    if (!BLOCKED_SLURS.has(lower)) {
      dict.add(lower);
    }
  }
  for (const seed of SEED_WORDS) {
    dict.add(seed.toLowerCase());
  }

  cachedDict = dict;
  return dict;
}

function isAllowedRoot(dict: Set<string>, root: string): boolean {
  return !BLOCKED_SLURS.has(root) && dict.has(root);
}

/**
 * Checks whether a normalized lowercase alphabetic word exists in our offline
 * dictionary, allowing common regular English inflections (-s, -es, -ies,
 * -ves, -ed, -ied, -ing, -er, -est, -ly) when the root word is in the dictionary.
 */
export function isValidEnglishWord(raw: string): boolean {
  const word = raw.trim().toLowerCase();
  if (!/^[a-z]{3,24}$/.test(word)) {
    return false;
  }

  if (BLOCKED_SLURS.has(word)) {
    return false;
  }

  const dict = loadDictionary();
  if (dict.has(word)) {
    return true;
  }

  // Plurals & 3rd-person singular: -s, -es, -ies -> -y, -ves -> -f / -fe
  if (word.endsWith('ves') && word.length >= 5) {
    const stem = word.slice(0, -3);
    if (isAllowedRoot(dict, `${stem}f`) || isAllowedRoot(dict, `${stem}fe`)) return true;
  }
  if (word.endsWith('ies') && word.length >= 5) {
    const root = `${word.slice(0, -3)}y`;
    if (isAllowedRoot(dict, root)) return true;
  }
  if (word.endsWith('es') && word.length >= 4) {
    const root = word.slice(0, -2);
    if (isAllowedRoot(dict, root)) return true;
  }
  if (word.endsWith('s') && !word.endsWith('ss') && word.length >= 4) {
    const root = word.slice(0, -1);
    if (isAllowedRoot(dict, root)) return true;
  }

  // Past tense / participles: -ed, -d, -ied -> -y, doubled consonant + -ed
  if (word.endsWith('ied') && word.length >= 5) {
    const root = `${word.slice(0, -3)}y`;
    if (isAllowedRoot(dict, root)) return true;
  }
  if (word.endsWith('ed') && word.length >= 5) {
    const root = word.slice(0, -2);
    if (isAllowedRoot(dict, root)) return true;
    const rootWithE = `${root}e`;
    if (isAllowedRoot(dict, rootWithE)) return true;
    if (root.length >= 3 && root[root.length - 1] === root[root.length - 2]) {
      const undoubled = root.slice(0, -1);
      if (isAllowedRoot(dict, undoubled)) return true;
    }
  }

  // Gerunds / progressive: -ing, -ing -> -e, doubled consonant + -ing
  if (word.endsWith('ing') && word.length >= 6) {
    const root = word.slice(0, -3);
    if (isAllowedRoot(dict, root)) return true;
    if (isAllowedRoot(dict, `${root}e`)) return true;
    if (root.length >= 3 && root[root.length - 1] === root[root.length - 2]) {
      const undoubled = root.slice(0, -1);
      if (isAllowedRoot(dict, undoubled)) return true;
    }
  }

  // Comparatives / superlatives / agent nouns / adverbs
  if (word.endsWith('ier') && word.length >= 5) {
    if (isAllowedRoot(dict, `${word.slice(0, -3)}y`)) return true;
  }
  if (word.endsWith('iest') && word.length >= 6) {
    if (isAllowedRoot(dict, `${word.slice(0, -4)}y`)) return true;
  }
  if (word.endsWith('er') && word.length >= 5) {
    const root = word.slice(0, -2);
    if (isAllowedRoot(dict, root) || isAllowedRoot(dict, `${root}e`)) return true;
    if (root.length >= 3 && root[root.length - 1] === root[root.length - 2]) {
      if (isAllowedRoot(dict, root.slice(0, -1))) return true;
    }
  }
  if (word.endsWith('est') && word.length >= 6) {
    const root = word.slice(0, -3);
    if (isAllowedRoot(dict, root) || isAllowedRoot(dict, `${root}e`)) return true;
    if (root.length >= 3 && root[root.length - 1] === root[root.length - 2]) {
      if (isAllowedRoot(dict, root.slice(0, -1))) return true;
    }
  }
  if (word.endsWith('ily') && word.length >= 5) {
    if (isAllowedRoot(dict, `${word.slice(0, -3)}y`)) return true;
  }
  if (word.endsWith('ly') && word.length >= 5) {
    if (isAllowedRoot(dict, word.slice(0, -2))) return true;
  }

  return false;
}

export function getDictionarySize(): number {
  return loadDictionary().size;
}
