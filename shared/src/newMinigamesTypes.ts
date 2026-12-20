import type { AvatarId } from './avatars.js';

// ============================================================
// 1. Perceptle (perceptle.com clone)
// ============================================================
export type PerceptleTestKind = 'count' | 'split' | 'angle' | 'track' | 'tempo';

export interface PerceptleDot {
  x: number; // 0..100
  y: number; // 0..100
  r: number; // radius in px-equivalent
}

export interface PerceptleRoundConfig {
  roundNumber: number;
  kind: PerceptleTestKind;
  title: string;
  instruction: string;
  /** Count: target dot count & dot positions */
  dots?: PerceptleDot[];
  targetCount?: number;
  /** Split: target fraction (0.12..0.88 or >1 up to 1.85), direction ('left' -> right, 'right' -> left) */
  targetFraction?: number;
  targetFractionLabel?: string;
  targetFractionNum?: number;
  targetFractionDen?: number;
  targetSplitDirection?: 'left' | 'right';
  splitMaxScale?: number;
  /** Angle: target counterclockwise degrees (variety of <360° and >360°!) */
  targetAngleDeg?: number;
  /** Background distractor rotation seed for Angle */
  angleDistractorSeed?: number;
  /** Track: projectile launch params -> vanishes mid-flight, lands at targetX (52..90) */
  trackStartX?: number;
  trackStartY?: number;
  trackTargetX?: number;
  trackArcHeight?: number;
  /** Fraction of arc (0.38..0.50) after which ball disappears */
  trackVanishT?: number;
  /** Tempo: target BPM (76..126), intervalMs, sync beats (4), silent beats (8) */
  targetIntervalMs?: number;
  referenceBeats?: number;
  silentBeats?: number;
}

export interface PerceptlePlayerRoundResult {
  roundNumber: number;
  kind: PerceptleTestKind;
  guessValue: number;
  score: number; // 0..100
  errorText: string;
  /** Optional per-beat ms offsets for Tempo reveal plot */
  tempoOffsetsMs?: number[];
}

export interface PerceptlePlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  totalScore: number; // 0..500
  grade: 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
  submittedCurrentRound: boolean;
  roundResults: PerceptlePlayerRoundResult[];
}

export interface PerceptleState {
  phase: 'countdown' | 'playing' | 'round_result' | 'game_over';
  roundNumber: number;
  totalRounds: number;
  currentRound: PerceptleRoundConfig | null;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: PerceptlePlayerState[];
  winnerIds: string[];
}

// ============================================================
// 2. Chrome Dinosaur Runner (Dino Run)
// ============================================================
export interface DinoPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  alive: boolean;
  distance: number; // meters/score
  survivalMs: number;
  diedAt: number | null;
  eliminationOrder: number | null;
}

export interface DinoRunState {
  phase: 'countdown' | 'running' | 'game_over';
  seed: number;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: DinoPlayerState[];
  winnerIds: string[];
}

// ============================================================
// 3. Captcha Duel (Bracket 1v1 + Free-for-All Rush)
// ============================================================
export type CaptchaDuelMode = 'bracket' | 'ffa';

export type CaptchaModifier =
  | 'moving'
  | 'dark'
  | 'tiny'
  | 'low_contrast'
  | 'rotated'
  | 'noise';

export interface CaptchaChallenge {
  id: string;
  prompt: string; // rendered with distortions on canvas/SVG
  difficulty: number; // 1..10+
  modifiers: CaptchaModifier[];
  seed: number;
}

export interface CaptchaBracketMatch {
  matchId: string;
  roundIndex: number; // 0 = first round, etc.
  slotIndex: number;
  player1Id: string | null;
  player2Id: string | null;
  player1Score: number;
  player2Score: number;
  winnerId: string | null;
  status: 'pending' | 'active' | 'done';
}

export interface CaptchaDuelPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  solvedCount: number;
  mistakes: number;
  eliminated: boolean;
  currentChallenge: CaptchaChallenge | null;
  lastSolvedAt: number | null;
}

export interface CaptchaDuelState {
  phase: 'mode_select' | 'countdown' | 'active' | 'match_result' | 'game_over';
  mode: CaptchaDuelMode;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  /** Bracket state (when mode === 'bracket') */
  bracket: CaptchaBracketMatch[];
  activeMatchId: string | null;
  bracketRoundLabel: string | null;
  lastMatchWinnerId: string | null;
  players: CaptchaDuelPlayerState[];
  winnerIds: string[];
}

// ============================================================
// 4. Pictionary
// ============================================================
export interface DrawStroke {
  id: string;
  color: string;
  size: number;
  /** Normalized 0..1 coordinates [x, y] */
  points: Array<[number, number]>;
  /** When true, fills the entire canvas background with `color` */
  isFill?: boolean;
}

export interface PictionaryGuessMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  correct: boolean;
  timestamp: number;
}

export interface PictionaryPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  score: number;
  guessedCurrentRound: boolean;
  roundsDrawn: number;
}

export interface PictionaryState {
  phase: 'countdown' | 'word_select' | 'drawing' | 'round_result' | 'game_over';
  roundNumber: number;
  totalRounds: number;
  drawerId: string | null;
  drawerName: string | null;
  category: string;
  /** Masked hint e.g. "_ _ _   _ _ _ _" (revealed letters gradually!) */
  maskedWord: string;
  wordLength: number;
  /** Revealed only during round_result */
  revealedWord: string | null;
  strokes: DrawStroke[];
  guesses: PictionaryGuessMessage[];
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: PictionaryPlayerState[];
  winnerIds: string[];
}

export interface PictionaryWordOption {
  word: string;
  category: string;
}

export interface PictionaryPrivateState {
  minigameId: 'pictionary';
  isDrawer: boolean;
  secretWord: string | null;
  wordOptions: PictionaryWordOption[];
}

// ============================================================
// Playing Cards (shared by Blackjack & Texas Hold'em Poker)
// ============================================================
export type CardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type CardRank =
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K'
  | 'A';

export interface PlayingCard {
  rank: CardRank;
  suit: CardSuit;
}

// ============================================================
// Gambling Sub-Modes (shared by Blackjack, Poker, Mines, Rocket Crash)
// ============================================================
export type GamblingSubMode = 'target_race' | 'turbo_knockout' | 'pot_showdown';

// ============================================================
// 5. Blackjack
// ============================================================
export type BlackjackHandStatus =
  | 'betting'
  | 'playing'
  | 'stood'
  | 'busted'
  | 'blackjack'
  | 'sitting_out';

export type BlackjackRoundOutcome =
  | 'win'
  | 'blackjack'
  | 'push'
  | 'lose'
  | 'bust'
  | null;

export interface BlackjackPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  bankroll: number;
  profit: number;
  bet: number;
  hand: PlayingCard[];
  handValue: number;
  isSoft: boolean;
  status: BlackjackHandStatus;
  doubled: boolean;
  lastOutcome: BlackjackRoundOutcome;
  lastDelta: number;
  handsWon: number;
}

export interface BlackjackState {
  phase: 'mode_select' | 'betting' | 'playing' | 'dealer_turn' | 'round_result' | 'game_over';
  mode: GamblingSubMode;
  targetBankroll: number | null;
  minBet: number;
  pot: number;
  roundNumber: number;
  totalRounds: number;
  startingBankroll: number;
  dealerHand: PlayingCard[];
  dealerHiddenCount: number;
  dealerValue: number;
  roundSummary: string | null;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: BlackjackPlayerState[];
  winnerIds: string[];
}

// ============================================================
// 6. Texas Hold'em Poker
// ============================================================
export type PokerStreet = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';

export interface PokerPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  isBot?: boolean;
  chips: number;
  profit: number;
  currentBet: number;
  totalContribution: number;
  folded: boolean;
  allIn: boolean;
  busted: boolean;
  hasActed: boolean;
  lastAction: string | null;
  /** Revealed only at showdown */
  revealedCards: PlayingCard[] | null;
  bestHandName: string | null;
  wonLastPot: number;
}

export interface PokerState {
  phase: 'mode_select' | 'playing' | 'hand_result' | 'game_over';
  mode: GamblingSubMode;
  targetChips: number | null;
  ante: number;
  street: PokerStreet;
  handNumber: number;
  totalHands: number;
  startingChips: number;
  smallBlind: number;
  bigBlind: number;
  pot: number;
  currentBet: number;
  minRaise: number;
  dealerIndex: number;
  activePlayerId: string | null;
  communityCards: PlayingCard[];
  lastSummary: string | null;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: PokerPlayerState[];
  winnerIds: string[];
}

export interface PokerPrivateState {
  minigameId: 'poker';
  holeCards: PlayingCard[];
  currentBestHand: string | null;
}

// ============================================================
// 7. Mines (Stake.com style profit race)
// ============================================================
export interface MinesActiveBoardPublic {
  mineCount: number;
  bet: number;
  revealedSafe: number[];
  revealedMines: number[];
  currentMultiplier: number;
  nextMultiplier: number;
  potentialPayout: number;
  status: 'idle' | 'active' | 'cashed_out' | 'busted';
  lastDelta: number;
}

export interface MinesPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  bankroll: number;
  profit: number;
  bestMultiplier: number;
  roundsCashedOut: number;
  roundsBusted: number;
  boardsUsed: number;
  board: MinesActiveBoardPublic;
}

export interface MinesState {
  phase: 'mode_select' | 'countdown' | 'playing' | 'game_over';
  mode: GamblingSubMode;
  targetBankroll: number | null;
  minBet: number;
  minMines: number;
  fixedBet: number | null;
  maxBoards: number | null;
  startingBankroll: number;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: MinesPlayerState[];
  winnerIds: string[];
}

// ============================================================
// 8. Rocket Crash (DraftKings Rocket clone)
// ============================================================
export interface RocketPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  bankroll: number;
  profit: number;
  bet: number;
  autoBailAt: number | null;
  status: 'waiting' | 'riding' | 'bailed' | 'crashed';
  bailedMultiplier: number | null;
  lastPayout: number;
  lastDelta: number;
  bestMultiplier: number;
}

export interface RocketBailEvent {
  playerId: string;
  playerName: string;
  multiplier: number;
  profit: number;
}

export interface RocketCrashState {
  phase: 'mode_select' | 'betting' | 'flying' | 'crashed' | 'game_over';
  mode: GamblingSubMode;
  targetBankroll: number | null;
  minBet: number;
  pot: number;
  roundNumber: number;
  totalRounds: number;
  startingBankroll: number;
  /** Timestamp when rocket lifted off (for smooth client multiplier curve) */
  launchStartedAt: number | null;
  currentMultiplier: number;
  /** Revealed only after crash */
  crashMultiplier: number | null;
  crashHistory: number[];
  roundBails: RocketBailEvent[];
  roundWinnerNames: string[];
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: RocketPlayerState[];
  winnerIds: string[];
}

// ============================================================
// 9. Song Blitz (Heardle-style Music Snippet Race)
// ============================================================
export interface SongBlitzChoice {
  id: string;
  title: string;
  artist: string;
}

export interface SongBlitzRoundPublic {
  roundNumber: number;
  /** Unlocked clip duration in seconds (0.5 -> 1 -> 2 -> 4 -> 8) */
  clipSeconds: number;
  clipStep: number; // 1..5
  previewUrl: string | null;
  /** Fallback synth melody notes (Hz) when offline */
  synthNotes: number[];
  choices: SongBlitzChoice[];
  /** True on late rounds (4–5) featuring harder / more niche tracks */
  isHardRound?: boolean;
  /** Blurred album artwork clue unlocked on clip step 4–5 (4s / 8s) */
  hintArtworkUrl?: string | null;
  /** Revealed only on round_result / game_over */
  revealedTrack: {
    title: string;
    artist: string;
    artworkUrl: string | null;
    year: number;
  } | null;
}

export interface SongBlitzPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  score: number;
  streak: number;
  guessedCurrentRound: boolean;
  correctCurrentRound: boolean;
  lastRoundPoints: number;
}

export type SongBlitzPack = 'all' | 'edm' | 'throwbacks' | 'japanese' | 'pop';

export interface SongBlitzState {
  phase: 'countdown' | 'listening' | 'round_result' | 'game_over';
  pack?: SongBlitzPack;
  roundNumber: number;
  totalRounds: number;
  currentRound: SongBlitzRoundPublic | null;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: SongBlitzPlayerState[];
  winnerIds: string[];
}

// ============================================================
// 10. Higher or Lower (Viral Searches & Pop-Culture Stats)
// ============================================================
export interface HigherLowerItem {
  id: string;
  label: string;
  subtitle: string;
  category: string;
  emoji: string;
  value: number;
  unit: string;
}

export interface HigherLowerPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  score: number;
  streak: number;
  bestStreak: number;
  lockedChoice: 'higher' | 'lower' | null;
  lastCorrect: boolean | null;
  lastPoints: number;
}

export type HigherLowerDeck = 'searches' | 'wiki' | 'countries';

export interface HigherLowerState {
  phase: 'countdown' | 'choosing' | 'round_result' | 'game_over';
  deck?: HigherLowerDeck;
  dataSource?: 'live' | 'curated';
  roundNumber: number;
  totalRounds: number;
  leftItem: HigherLowerItem | null;
  /** Right item value is null during choosing, revealed on round_result */
  rightItem: (Omit<HigherLowerItem, 'value'> & { value: number | null }) | null;
  correctAnswer: 'higher' | 'lower' | null;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: HigherLowerPlayerState[];
  winnerIds: string[];
}

// ============================================================
// 11. Color Match (Perceptual RGB / HSL Swatch Guesser)
// ============================================================
export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface ColorMatchPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  score: number;
  lockedInCurrentRound: boolean;
  lastGuess: RgbColor | null;
  lastMatchPct: number | null;
  lastPoints: number;
}

export interface ColorMatchState {
  phase: 'countdown' | 'memorize' | 'mixing' | 'round_result' | 'game_over';
  roundNumber: number;
  totalRounds: number;
  /** Target color is visible during memorize & round_result, hidden during mixing! */
  targetColor: RgbColor | null;
  targetName: string | null; // revealed on round_result
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: ColorMatchPlayerState[];
  winnerIds: string[];
}

// ============================================================
// 12. Gartic Phone (Write -> Draw -> Guess -> Reveal & Vote)
// ============================================================
export interface GarticStepItem {
  kind: 'prompt' | 'drawing' | 'guess';
  authorId: string;
  authorName: string;
  authorAvatarId: AvatarId;
  text?: string;
  strokes?: DrawStroke[];
}

export interface GarticBookPublic {
  bookId: string;
  ownerId: string;
  ownerName: string;
  ownerAvatarId: AvatarId;
  steps: GarticStepItem[];
  votes: number;
}

export interface GarticPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  submittedCurrentPhase: boolean;
  votedBookId: string | null;
  score: number;
}

export interface GarticPhoneState {
  phase: 'write' | 'draw' | 'guess' | 'reveal' | 'game_over';
  revealBookIndex: number;
  totalBooks: number;
  /** Books revealed during reveal & game_over */
  books: GarticBookPublic[];
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: GarticPlayerState[];
  winnerIds: string[];
}

export interface GarticPrivateState {
  minigameId: 'gartic-phone';
  phase: GarticPhoneState['phase'];
  assignedBookId: string | null;
  /** In 'draw' phase: the prompt text to draw */
  promptToDraw: string | null;
  /** In 'guess' phase: the strokes to guess */
  strokesToGuess: DrawStroke[];
}

// ============================================================
// 13. Bluff Box (Fibbage / Quiplash Comedy Bluffing Hybrid)
// ============================================================
export interface BluffBoxOption {
  id: string;
  text: string;
  /** Revealed only on round_result / game_over */
  isTruth?: boolean;
  authorIds?: string[];
  authorNames?: string[];
  voterIds?: string[];
  voterNames?: string[];
  likeCount?: number;
}

export interface BluffBoxPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  score: number;
  submittedLie: boolean;
  votedOptionId: string | null;
  likedOptionId: string | null;
  fooledCount: number;
  lastRoundPoints: number;
  foundTruthLastRound: boolean;
}

export interface BluffBoxState {
  phase: 'countdown' | 'writing' | 'voting' | 'round_result' | 'game_over';
  roundNumber: number;
  totalRounds: number;
  isFinalRound?: boolean;
  category: string;
  /** Question sentence with "______" blank */
  promptText: string;
  /** Revealed on round_result */
  truthText: string | null;
  funFact: string | null;
  options: BluffBoxOption[];
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: BluffBoxPlayerState[];
  winnerIds: string[];
}

export interface BluffBoxPrivateState {
  minigameId: 'bluff-box';
  roundNumber: number;
  myLieText: string | null;
  myOptionId: string | null;
  usedFakeForMe: boolean;
}

// ============================================================
// 14. Vibe Check (Wavelength Spectrum Mind-Reading)
// ============================================================
export interface VibeCheckPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  score: number;
  lockedGuess: number | null; // 0..100
  lastRoundPoints: number;
  lastZone: 'bullseye' | 'close' | 'edge' | 'miss' | 'psychic' | null;
}

export interface VibeCheckState {
  phase: 'countdown' | 'clue' | 'guessing' | 'round_result' | 'game_over';
  roundNumber: number;
  totalRounds: number;
  psychicId: string | null;
  psychicName: string | null;
  leftLabel: string;
  rightLabel: string;
  clueText: string | null;
  /** Target center (0..100), revealed only on round_result / game_over */
  revealedTarget: number | null;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: VibeCheckPlayerState[];
  winnerIds: string[];
}

export interface VibeCheckPrivateState {
  minigameId: 'vibe-check';
  roundNumber: number;
  isPsychic: boolean;
  /** Target position (0..100), sent privately to the Psychic */
  secretTarget: number | null;
}

// ============================================================
// 15. Trivia Showdown (Open Trivia DB + Final All-In Wager)
// ============================================================
export type TriviaCategoryPack = 'mixed' | 'entertainment' | 'science' | 'sports' | 'gaming';

export interface TriviaQuestionPublic {
  roundNumber: number;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  question: string;
  choices: string[]; // 4 shuffled choices
  isFinalWager: boolean;
  /** Revealed on round_result / game_over */
  correctIndex: number | null;
}

export interface TriviaPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  score: number;
  streak: number;
  bestStreak: number;
  wager: number | null;
  lockedAnswerIndex: number | null;
  lastCorrect: boolean | null;
  lastRoundPoints: number;
}

export interface TriviaShowdownState {
  phase: 'countdown' | 'wager' | 'question' | 'round_result' | 'game_over';
  pack: TriviaCategoryPack;
  dataSource: 'opentdb' | 'fallback';
  roundNumber: number;
  totalRounds: number;
  currentQuestion: TriviaQuestionPublic | null;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: TriviaPlayerState[];
  winnerIds: string[];
}

// ============================================================
// 16. Knockout Arena (Simultaneous Slingshot Sumo Physics)
// ============================================================
export interface KnockoutPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  isBot?: boolean;
  score: number;
  knockouts: number;
  alive: boolean;
  lockedAim: boolean;
  /** Normalized arena position (-1..1, -1..1) */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Revealed aim vector during resolution */
  aimDx: number;
  aimDy: number;
  lastEliminatedBy: string | null;
  lastRoundPoints: number;
}

export interface KnockoutBumper {
  x: number;
  y: number;
  r: number;
}

export interface KnockoutArenaState {
  phase: 'countdown' | 'aiming' | 'resolving' | 'round_result' | 'game_over';
  roundNumber: number;
  totalRounds: number;
  turnNumber?: number;
  maxTurns?: number;
  /** Arena platform radius in normalized units (shrinks across rounds & turns!) */
  arenaRadius: number;
  bumpers: KnockoutBumper[];
  /** Indices of bumpers hit in the latest tick (for flash animation) */
  hitBumperIndices?: number[];
  /** Monotonically incrementing counter of puck/bumper collisions (triggers SFX/juice) */
  collisionCount?: number;
  lastEvents: string[];
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: KnockoutPlayerState[];
  winnerIds: string[];
}

export type MinigamePrivateState =
  | PictionaryPrivateState
  | PokerPrivateState
  | GarticPrivateState
  | BluffBoxPrivateState
  | VibeCheckPrivateState;
