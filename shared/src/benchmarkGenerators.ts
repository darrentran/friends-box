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
  level: number,
  attempt = 0
): VisualMemoryLevel {
  const safeLevel = Math.max(1, Math.floor(level));
  const safeAttempt = Math.max(0, Math.floor(attempt));
  let gridSize = 3;
  if (safeLevel >= 3 && safeLevel <= 5) gridSize = 4;
  else if (safeLevel >= 6 && safeLevel <= 9) gridSize = 5;
  else if (safeLevel >= 10 && safeLevel <= 14) gridSize = 6;
  else if (safeLevel >= 15) gridSize = 7;

  const totalCells = gridSize * gridSize;
  const targetCount = Math.min(Math.floor(totalCells * 0.55), safeLevel + 2);

  const rng = createSeededRng(hashSeed(seed, safeLevel * 31 + 7 + safeAttempt * 997));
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
  'Steaming bowls of rich tonkotsu ramen and crispy gyoza bring the whole crew together on a freezing winter night.',
  'A fearless penguin slid down the icy glacier dodging three snowballs before landing a perfect double backflip.',
  'Never trust a friend who claims they have never played this minigame before and then casually doubles your high score.',
  'Crisp autumn wind rattled the maple leaves across the river valley while runners sprinted toward the glowing bridge.',
  'Nothing builds more tension in a crowded living room than watching a rising multiplier climb past five times your bet.',
  'An ambitious raccoon unlocked the back door and walked away with an entire box of warm cinnamon sugar donuts.',
  'Small mistakes vanish quickly when you stay calm breathe through the rush and lock onto the next short phrase.',
  'Heavy bass echoed through the dark arcade as flashing laser beams swept across the crowded championship stage.',
  'Two sleepy cats claimed the warmest keyboard in the house and accidentally typed a flawless paragraph of gibberish.',
  'Every road trip feels twice as fun when everyone argues over the playlist and sings every throwback chorus out loud.',
  'A shiny holographic dragon card sat quietly inside a dusty shoebox for twenty years before shocking the entire table.',
  'Quick hands win the opening sprint but steady nerves always decide who takes home the golden trophy at midnight.',
  'Hot buttered waffles topped with ripe strawberries and cold vanilla ice cream deserve a spot in the breakfast hall of fame.',
  'Sunlight bounced off the glass pyramids downtown while cyclists coasted down the steep hill toward the river trail.',
  'Sometimes the boldest bluff at the poker table works only because nobody believes you would actually risk every chip.',
  'Blinking traffic lights reflected off the wet asphalt as a late night cab raced toward the glowing concert marquee.',
  'A clever octopus solved the glass jar puzzle in four seconds flat and swam off carrying a shiny silver spoon.',
  'Remember to keep your shoulders relaxed and let each word flow naturally instead of hammering the screen in panic.',
  'Freshly brewed espresso fills the cozy corner cafe with warm roasted aromas before the morning rush even begins.',
  'Giant paper lanterns swayed above the bustling night market while sizzling skewers perfumed the narrow stone alley.',
  'Winning by a single millisecond feels sweeter than blowing out the lobby by fifty points on an easy warm up round.',
  'A brave little toaster launched into low orbit determined to find the finest sourdough bread in the entire galaxy.',
  'Sparkling turquoise waves rolled gently across the sandy cove while distant seagulls circled above the wooden pier.',
  'Nobody remembers who finished second once the victory horn blasts and the golden crown drops onto your avatar.',
  'Crunchy garlic fries dipped in spicy mayo disappear faster than anyone can finish explaining the rules of the next game.',
  'Purple dusk settled over the snowy skyline as warm streetlamps flickered awake along every quiet avenue.',
  'The loudest trash talker on the couch almost always hits a cactus on the very first jump of the dinosaur race.',
  'Type cleanly from left to right and watch your progress bar rocket past every rival on the big television screen.',
  'A polite robot barista poured a flawless swan into the oat latte and wished every customer a productive morning.',
  'Wild thunder rumbled beyond the tall pine forest while hikers zipped up their waterproof jackets and jogged back to camp.',
  'Good luck beats careful math about once an hour which is exactly why everyone demands just one more rematch.',
  'Velvet curtains parted slowly under a single bright spotlight as the mystery magician revealed a completely empty hat.',
  'Sweet mango sticky rice and iced jasmine tea make an unbeatable reward after a long afternoon of climbing routes.',
  'Focus on clean spacing between short words because one skipped space can tangle your whole rhythm in a hurry.',
  'Neon pink reflections danced across the rain soaked sidewalk outside the retro bowling alley on Friday evening.',
  'Three determined squirrels formed a tactical alliance to raid the bird feeder hanging from the highest oak branch.',
  'When the final countdown hits five seconds trust your instincts commit to every letter and sprint straight through the line.',
  'Great party nights are never about perfect scores they are about chaotic photo finishes and unforgettable couch laughs.',
];

const MONKEYTYPE_WORDS: readonly string[] = [
  'about','above','after','again','ahead','alive','alone','along','always','amber','among','angle','apple','arena','arrow',
  'badge','baker','beach','berry','black','blade','blank','blast','blaze','blend','blink','block','bloom','board','boost',
  'brain','brave','bread','break','brick','brief','bring','broad','brown','brush','build','burst','cabin','cable','camel',
  'candy','cargo','carry','catch','cedar','chain','chair','chalk','champ','chaos','charm','chart','chase','cheap','check',
  'chess','chest','chill','chips','choir','chord','cider','civic','claim','clash','class','clean','clear','clerk','click',
  'cliff','climb','clock','close','cloth','cloud','clown','coach','coast','cobra','cocoa','comet','comic','coral','couch',
  'count','court','cover','craft','crane','crash','crate','crave','craze','cream','creek','crest','crisp','cross','crowd',
  'crown','crush','crust','cubic','curve','cycle','daily','dance','dealt','debut','decoy','delay','delta','dense','depot',
  'depth','derby','diner','disco','ditch','diver','dizzy','dodge','donut','doubt','dough','draft','drain','drake','drama',
  'drape','drawn','dream','dress','drift','drill','drink','drive','drone','drove','drown','drums','eager','eagle','early',
  'earth','easel','eaten','edges','eight','elbow','elder','elect','elite','ember','empty','enemy','enjoy','enter','entry',
  'equal','equip','erase','error','essay','event','every','exact','exams','exile','exist','extra','fable','facet','faint',
  'fairy','faith','false','fancy','fatal','fault','favor','feast','fence','ferry','fetch','fever','fiber','field','fiery',
  'fifth','fifty','fight','final','finch','first','fixed','fizzy','fjord','flack','flags','flair','flake','flame','flank',
  'flare','flash','flask','fleet','flesh','flick','flier','fling','flint','float','flock','flood','floor','flora','floss',
  'flour','flown','fluff','fluid','fluke','flung','flunk','flush','flute','focal','focus','foggy','folio','folks','force',
  'forge','forgo','forth','forty','forum','found','foyer','frail','frame','frank','fraud','freak','fresh','friar','fried',
  'frill','frisk','front','frost','froth','frown','froze','fruit','fudge','fuels','fully','fungi','funky','funny','furry',
  'fuzzy','gamer','gamma','gamut','gauge','gavel','gazer','gears','gecko','geese','genie','genre','ghost','giant','giddy',
  'gifts','gills','gimme','ginger','girth','given','giver','gizmo','glade','gland','glare','glass','glaze','gleam','glean',
  'glide','glint','gloat','globe','gloom','glory','gloss','glove','glyph','gnarl','gnome','goats','going','golem','golfer',
  'gonna','goods','gooey','goofy','goose','gorge','gouge','gourd','grace','grade','graft','grail','grain','grand','grant',
  'grape','graph','grasp','grass','grate','grave','gravy','graze','great','greed','green','greet','grief','grill','grime',
  'grind','gripe','grits','groan','groin','groom','grope','gross','group','grout','grove','growl','grown','gruel','gruff',
  'grump','grunt','guard','guava','guess','guest','guide','guild','guilt','guise','gulch','gully','gumbo','gummy','guppy',
  'gusto','gusty','gypsy','habit','hairy','halve','handy','happy','hardy','harem','harpy','harry','harsh','haste','hasty',
  'hatch','hater','haunt','haven','havoc','hazel','heady','heard','heart','heath','heave','heavy','hedge','hefty','heist',
  'helix','hello','hence','herbs','heron','hertz','hilly','hinge','hippo','hippy','hitch','hoard','hobby','hoist','holly',
  'homer','honey','honor','hoofs','hooks','hoops','horde','horny','horse','hotel','hotly','hound','house','hovel','hover',
  'howdy','human','humid','humor','humph','humus','hunch','hunky','hurry','husky','hussy','hutch','hydro','hyena','hymen',
  'hyper','icily','icing','ideal','idiom','idiot','idler','idyll','igloo','iliac','image','imbue','impel','imply','inane',
  'inbox','incur','index','inept','inert','infer','ingot','inlay','inlet','inner','input','inter','intro','ionic','irate',
  'irony','islet','issue','itchy','ivory','jaunt','jazzy','jelly','jerky','jetty','jewel','jiffy','joint','joist','joker',
  'jolly','joust','judge','juice','juicy','jumbo','jumpy','junta','junto','juror','kappa','karma','kayak','kebab','khaki',
  'kinky','kiosk','kitty','knack','knave','knead','kneed','kneel','knelt','knife','knock','knoll','known','koala','krill',
  'label','labor','laden','ladle','lager','lance','lanky','lapel','lapse','large','larva','lasso','latch','later','lathe',
  'latte','laugh','layer','leach','leafy','leaky','leant','leapt','learn','lease','leash','least','leave','ledge','leech',
  'leery','lefty','legal','leggy','lemon','lemur','leper','level','lever','libel','liege','light','liken','lilac','limbo',
  'limit','linen','liner','lingo','lipid','lithe','liver','livid','llama','loamy','loath','lobby','local','locus','lodge',
  'lofty','logic','login','loopy','loose','lorry','loser','louse','lousy','lover','lower','lowly','loyal','lucid','lucky',
  'lumen','lumpy','lunar','lunch','lunge','lupus','lurch','lurid','lusty','lying','lymph','lynch','lyric','macaw','macho',
  'macro','madam','madly','mafia','magic','magma','maize','major','maker','mambo','mamma','mammy','manga','mange','mango',
  'mangy','mania','manic','manly','manor','maple','march','marry','marsh','mason','masse','match','matey','mauve','maxim',
  'maybe','mayor','mealy','meant','meaty','mecca','medal','media','medic','melee','melon','mercy','merge','merit','merry',
  'metal','meter','metro','micro','midge','midst','might','milky','mimic','mince','miner','minim','minor','minty','minus',
  'mirth','miser','missy','mocha','modal','model','modem','mogul','moist','molar','moldy','money','month','moody','moose',
  'moral','moron','morph','mossy','motel','motif','motor','motto','moult','mound','mount','mourn','mouse','mouth','mover',
  'movie','mower','mucky','mucus','muddy','mulch','mummy','munch','mural','murky','mushy','music','musky','musty','myrrh',
  'nadir','naive','nanny','nasal','nasty','natal','naval','navel','needy','neigh','nerdy','nerve','never','newer','newly',
  'nicer','niche','niece','night','ninja','ninny','ninth','noble','nobly','noise','noisy','nomad','noose','north','nosey',
  'notch','novel','nudge','nurse','nutty','nylon','nymph','oaken','obese','occur','ocean','octal','octet','odder','oddly',
  'offal','offer','often','olden','older','olive','ombre','omega','onion','onset','opera','opine','opium','optic','orbit',
  'order','organ','other','otter','ought','ounce','outdo','outer','outgo','ovary','ovate','overt','ovine','ovoid','owing',
  'owner','oxide','ozone','paddy','pagan','paint','paler','palsy','panel','panic','pansy','papal','paper','parer','parka',
  'parry','parse','party','pasta','paste','pasty','patch','patio','patsy','patty','pause','payee','payer','peace','peach',
  'pearl','pecan','pedal','penal','pence','penne','penny','perch','peril','perky','pesky','pesto','petal','petty','phase',
  'phone','phony','photo','piano','picky','piece','piety','piggy','pilot','pinch','piney','pinky','pinto','piper','pique',
  'pitch','pithy','pivot','pixel','pixie','pizza','place','plaid','plain','plait','plane','plank','plant','plate','plaza',
  'plead','pleat','plied','plier','pluck','plumb','plume','plump','plunk','plush','poesy','point','poise','poker','polar',
  'polka','polyp','pooch','poppy','porch','poser','posit','posse','pouch','pound','pouty','power','prank','prawn','preen',
  'press','price','prick','pride','pried','prime','primo','print','prior','prism','privy','prize','probe','prone','prong',
  'proof','prose','proud','prove','prowl','proxy','prude','prune','psalm','pubic','pudgy','puffy','pulpy','pulse','punch',
  'pupil','puppy','puree','purer','purge','purse','pushy','putty','pygmy','quack','quail','quake','qualm','quark','quart',
  'quash','quasi','queen','queer','quell','query','quest','queue','quick','quiet','quill','quilt','quirk','quite','quota',
  'quote','quoth','rabbi','rabid','racer','radar','radii','radio','rainy','raise','rajah','rally','ralph','ramen','ranch',
  'randy','range','rapid','rarer','raspy','ratio','ratty','raven','rayon','razor','reach','react','ready','realm','rearm',
  'rebar','rebel','rebus','rebut','recap','recur','recut','reedy','refer','refit','regal','rehab','reign','relax','relay',
  'relic','remit','renal','renew','repay','repel','reply','rerun','reset','resin','retch','retro','retry','reuse','revel',
  'revue','rhino','rhyme','rider','ridge','rifle','right','rigid','rigor','rinse','ripen','riper','risen','riser','risky',
  'rival','river','rivet','roach','roast','robin','robot','rocky','rodeo','roger','rogue','roomy','roost','rotor','rouge',
  'rough','round','rouse','route','rover','rowdy','rower','royal','ruddy','ruder','rugby','ruler','rumba','rumor','rupee',
  'rural','rusty','sadly','safer','saint','salad','sally','salon','salsa','salty','salve','salvo','sandy','saner','sappy',
  'sassy','satin','satyr','sauce','saucy','sauna','saute','savor','savoy','savvy','scald','scale','scalp','scaly','scamp',
  'scant','scare','scarf','scary','scene','scent','scion','scoff','scold','scone','scoop','scope','score','scorn','scour',
  'scout','scowl','scram','scrap','scree','screw','scrub','scrum','scuba','sedan','seedy','segue','seize','semen','sense',
  'sepia','serif','serum','serve','setup','seven','sever','sewer','shack','shade','shady','shaft','shake','shaky','shale',
  'shall','shalt','shame','shank','shape','shard','share','shark','sharp','shave','shawl','shear','sheen','sheep','sheer',
  'sheet','sheik','shelf','shell','shied','shift','shine','shiny','shire','shirk','shirt','shoal','shock','shone','shook',
  'shoot','shore','shorn','short','shout','shove','shown','showy','shrew','shrub','shrug','shuck','shunt','shush','shyly',
  'siege','sieve','sight','sigma','silky','silly','since','sinew','singe','siren','sissy','sixth','sixty','skate','skier',
  'skiff','skill','skimp','skirt','skulk','skull','skunk','slack','slain','slang','slant','slash','slate','sleek','sleep',
  'sleet','slept','slice','slick','slide','slime','slimy','sling','slink','sloop','slope','slosh','sloth','slump','slung',
  'slunk','slurp','slush','slyly','smack','small','smart','smash','smear','smell','smelt','smile','smirk','smite','smith',
  'smock','smoke','smoky','smote','snack','snail','snake','snaky','snare','snarl','sneak','sneer','snide','sniff','snipe',
  'snoop','snore','snort','snout','snowy','snuck','snuff','soapy','sober','soggy','solar','solid','solve','sonar','sonic',
  'sooth','sooty','sorry','sound','south','sower','space','spade','spank','spare','spark','spasm','spawn','speak','spear',
  'speck','speed','spell','spelt','spend','spent','sperm','spice','spicy','spied','spiel','spike','spiky','spill','spilt',
  'spine','spiny','spire','spite','splat','split','spoil','spoke','spoof','spook','spool','spoon','spore','sport','spout',
  'spray','spree','sprig','spunk','spurn','spurt','squad','squat','squib','stack','staff','stage','staid','stain','stair',
  'stake','stale','stalk','stall','stamp','stand','stank','stare','stark','start','stash','state','stave','stead','steak',
  'steal','steam','steed','steel','steep','steer','stein','stern','stick','stiff','still','stilt','sting','stink','stint',
  'stock','stoic','stoke','stole','stomp','stone','stony','stood','stool','stoop','store','stork','storm','story','stout',
  'stove','strap','straw','stray','strip','strut','stuck','study','stuff','stump','stung','stunk','stunt','style','suave',
  'sugar','suing','suite','sulky','sully','sumac','sunny','super','surer','surge','surly','sushi','swami','swamp','swarm',
  'swash','swath','swear','sweat','sweep','sweet','swell','swept','swift','swill','swine','swing','swirl','swish','swoon',
  'swoop','sword','swore','sworn','swung','synod','syrup','tabby','table','taboo','tacit','tacky','taffy','taint','taken',
  'taker','tally','talon','tamer','tango','tangy','taper','tapir','tardy','tarot','taste','tasty','tatty','taunt','tawny',
  'teach','teary','tease','teddy','teeth','tempo','tenet','tenor','tense','tenth','tepee','tepid','terra','terse','testy',
  'thank','theft','their','theme','there','these','theta','thick','thief','thigh','thing','think','third','thong','thorn',
  'those','three','threw','throb','throw','thrum','thumb','thump','thyme','tiara','tibia','tidal','tiger','tight','tilde',
  'timer','timid','tipsy','titan','tithe','title','toast','today','toddy','token','tonal','tonga','tonic','tooth','topaz',
  'topic','torch','torso','torus','total','totem','touch','tough','towel','tower','toxic','toxin','trace','track','tract',
  'trade','trail','train','trait','tramp','trash','trawl','tread','treat','trend','triad','trial','tribe','trice','trick',
  'tried','tripe','trite','troll','troop','trope','trout','trove','truce','truck','truer','truly','trump','trunk','truss',
  'trust','truth','tryst','tubal','tuber','tulip','tulle','tumor','tunic','turbo','tutor','twang','tweak','tweed','tweet',
  'twice','twine','twirl','twist','twixt','tying','udder','ulcer','ultra','umbra','uncle','uncut','under','undid','undue',
  'unfed','unfit','unify','union','unite','unity','unlit','unmet','unset','untie','until','unwed','unzip','upper','upset',
  'urban','urine','usage','usher','using','usual','usurp','utile','utter','vague','valet','valid','valor','value','valve',
  'vapid','vapor','vault','vaunt','vegan','venom','venue','verge','verse','verso','verve','vicar','video','vigil','vigor',
  'villa','vinyl','viola','viper','viral','virus','visit','visor','vista','vital','vivid','vixen','vocal','vodka','vogue',
  'voice','voila','vomit','voter','vouch','vowel','vying','wacky','wafer','wager','wagon','waist','waive','waltz','warty',
  'waste','watch','water','waver','waxen','weary','weave','wedge','weedy','weigh','weird','welch','welsh','whack','whale',
  'wharf','wheat','wheel','whelp','where','which','whiff','while','whine','whiny','whirl','whisk','white','whole','whoop',
  'whose','widen','wider','widow','width','wield','wight','willy','wimpy','wince','winch','windy','wiser','wispy','witch',
  'witty','woken','woman','women','woody','wooer','wooly','woozy','wordy','world','worry','worse','worst','worth','would',
  'wound','woven','wrack','wrath','wreak','wreck','wrest','wring','wrist','write','wrong','wrote','wrung','wryly','yacht',
  'yearn','yeast','yield','young','youth','zebra','zesty','zonal',
];

/** Generates a Monkeytype-style lowercase word sprint string (~110 chars). */
export function generateTypingWordStream(rng: () => number, wordCount = 19): string {
  const words: string[] = [];
  const used = new Set<string>();
  while (words.length < wordCount) {
    const pick = MONKEYTYPE_WORDS[Math.floor(rng() * MONKEYTYPE_WORDS.length)];
    if (used.has(pick)) continue;
    used.add(pick);
    words.push(pick);
  }
  return words.join(' ');
}

export interface TypingScoreResult {
  grossWpm: number;
  netWpm: number;
  accuracy: number;
  correctChars: number;
  totalChars: number;
  completed: boolean;
}

export function normalizeTypingInput(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-');
}

export function evaluateTypingSubmission(
  passage: string,
  typed: string,
  elapsedMs: number
): TypingScoreResult {
  const cleanTyped = normalizeTypingInput(typed);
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
