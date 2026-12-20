import type { AvatarId } from './avatars.js';
import type { BenchmarkKind, GameMode, MinigameId } from './minigames.js';
import type {
  BlackjackState,
  BluffBoxState,
  CaptchaDuelState,
  ColorMatchState,
  DinoRunState,
  GarticPhoneState,
  HigherLowerState,
  KnockoutArenaState,
  MinesState,
  MinigamePrivateState,
  PerceptleState,
  PictionaryState,
  PokerState,
  RocketCrashState,
  SongBlitzState,
  TriviaShowdownState,
  VibeCheckState,
} from './newMinigamesTypes.js';

export const MAX_PLAYERS = 16;
export const ROOM_CODE_LENGTH = 4;

export type LobbyPhase = 'lobby' | 'voting' | 'in_game' | 'session_over';

export interface SessionLeaderboardEntry {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  /** Number of 1st-place minigame wins */
  wins: number;
  /** Total session points (1st = +100, 2nd = +50, 3rd = +25) */
  points: number;
  secondPlaces: number;
  thirdPlaces: number;
  gamesPlayed: number;
  /** Minigames won */
  wonMinigames: MinigameId[];
}

export interface CompletedMinigameRecord {
  gameNumber: number;
  minigameId: MinigameId;
  winnerIds: string[];
  winnerNames: string[];
  /** Headline stat from the minigame (e.g. "4,250 pts" or "215 ms") */
  winningDetail: string | null;
  completedAt: number;
}

export interface SessionState {
  mode: GameMode;
  /** Target minigame count (5 for blitz, all playable for full, null for unlimited) */
  targetGames: number | null;
  /** Completed minigames so far in this session */
  gamesCompleted: number;
  /** Whether the currently active minigame has already been scored */
  currentGameRecorded: boolean;
  /** Minigames completed in this session */
  playedMinigameIds: MinigameId[];
  /** Ordered tour queue (populated for 'full' mode) */
  queue: MinigameId[];
  /** Ranked standings for this session */
  leaderboard: SessionLeaderboardEntry[];
  /** Chronological recap of completed games */
  history: CompletedMinigameRecord[];
  /** True once gamesCompleted reaches targetGames */
  isComplete: boolean;
  /** Current #1 playerId(s) */
  leaderIds: string[];
  startedAt: number | null;
}

export interface Player {
  id: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  isVip: boolean;
  joinedAt: number;
}

export interface MinigamePing {
  id: string;
  playerId: string;
  playerName: string;
  avatarId: AvatarId;
  timestamp: number;
}

export interface VoteOutcome {
  winnerId: MinigameId;
  wasTie: boolean;
  tiedIds: MinigameId[];
}

export type WordChainPhase = 'countdown' | 'active' | 'round_result' | 'game_over';

export type WordChainPromptKind =
  | 'last_letter'
  | 'chaos_cluster'
  | 'chaos_length'
  | 'math';

export interface WordChainPrompt {
  kind: WordChainPromptKind;
  badge: string;
  instruction: string;
  requiredStartLetter?: string;
  requiredCluster?: string;
  minLength?: number;
  mathExpression?: string;
}

export interface WordChainSubmission {
  playerId: string;
  playerName: string;
  avatarId: AvatarId;
  answer: string;
  elapsedMs: number;
  rank: number;
  pointsAwarded: number;
}

export interface WordChainPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  lives: number;
  maxLives: number;
  eliminated: boolean;
  score: number;
  streak: number;
  wordsSubmitted: number;
  fastestMs: number | null;
}

export interface WordChainRoundSummary {
  roundNumber: number;
  prompt: WordChainPrompt;
  mathAnswer?: number;
  submissions: WordChainSubmission[];
  lostLifeIds: string[];
  lossReasons: Record<string, 'timeout' | 'slowest'>;
  fastestPlayerId: string | null;
  nextChainWord: string | null;
  suddenEnd: boolean;
}

export interface WordChainHistoryEntry {
  roundNumber: number;
  word: string;
  playerName: string | null;
  kind: WordChainPromptKind;
}

export interface WordChainState {
  phase: WordChainPhase;
  roundNumber: number;
  currentWord: string;
  chainHistory: WordChainHistoryEntry[];
  prompt: WordChainPrompt | null;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: WordChainPlayerState[];
  lockedInPlayerIds: string[];
  usedWordCount: number;
  lastRoundSummary: WordChainRoundSummary | null;
  winnerIds: string[];
  soloMode: boolean;
}

export interface WordChainSubmitAck {
  acceptedAnswer: string;
  rank: number;
  pointsAwarded: number;
}

export type BenchmarkPhase = 'countdown' | 'playing' | 'round_result' | 'game_over';

export interface ReactionRoundResultEntry {
  playerId: string;
  playerName: string;
  avatarId: AvatarId;
  reactionMs: number | null;
  falseStart: boolean;
  timedOut: boolean;
}

export interface ReactionRoundState {
  roundNumber: number;
  totalRounds: number;
  /** Server timestamp (ms) when screen flips from red to green */
  goAt: number;
  /** Server timestamp (ms) when the round times out */
  roundEndsAt: number;
  /** Players who already tapped or false-started this round */
  tappedPlayerIds: string[];
  /** Revealed results for the current/just-finished round */
  results: ReactionRoundResultEntry[];
}

export interface BenchmarkPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  /** Normalized ranking score */
  score: number;
  /** Highest level / stage cleared */
  level: number;
  /** Headline stat (avg ms for reaction, Net WPM for typing, level/count/digits for memory) */
  bestMetric: number | null;
  /** Optional subtitle shown on leaderboard cards */
  secondaryMetric: string | null;
  lives: number;
  maxLives: number;
  /** 0..100 live progress bar (primarily for Typing Sprint) */
  progressPct: number;
  finished: boolean;
  /** Per-round reaction results in ms (null if missed/false-start) */
  reactionTimes: (number | null)[];
  reactionFalseStarts: number;
  typingAccuracy: number | null;
  typingGrossWpm: number | null;
  lastUpdateAt: number;
}

export interface BenchmarkState {
  kind: BenchmarkKind;
  phase: BenchmarkPhase;
  seed: number;
  passage: string | null;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  reaction: ReactionRoundState | null;
  players: BenchmarkPlayerState[];
  winnerIds: string[];
}

export type PokePricePhase = 'countdown' | 'guessing' | 'round_result' | 'game_over';

export type PokePriceItemKind = 'raw' | 'sealed';

export type PokePriceClueTemp = 'hit' | 'close' | 'far';

export type PokePriceClueDir = 'exact' | 'higher' | 'lower';

/** Public item metadata sent during guessing (actual price is omitted until round_result!) */
export interface PokePricePublicItem {
  productId: number;
  name: string;
  setName: string;
  /** Pokémon TCG era label (e.g. "Classic WotC", "Sun & Moon", "Sword & Shield", "Scarlet & Violet") */
  era: string;
  kind: PokePriceItemKind;
  imageUrl: string;
  /** e.g. "Special Illustration Rare • #199/165" or "Elite Trainer Box" */
  subtitle: string;
  /** Helpful market price tier / release clue revealed on Guess #4+ */
  priceBracketHint?: string | null;
  source: 'tcgcsv' | 'fallback';
}

export interface PokePriceGuessClue {
  guessNumber: number;
  /** Visible to the guessing player and revealed on round_result; masked on TV during active guessing */
  amount: number;
  temp: PokePriceClueTemp;
  dir: PokePriceClueDir;
  /** Absolute percentage difference (0.042 = 4.2%) */
  pctDiff: number;
}

export interface PokePricePlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  score: number;
  itemsSolved: number;
  /** Current round clues (temp & dir always visible for Costcodle colored boxes!) */
  currentGuesses: PokePriceGuessClue[];
  solvedCurrentRound: boolean;
  finishedCurrentRound: boolean;
  lastRoundPoints: number;
  lastRoundClosestGuess: number | null;
}

export interface PokePriceRoundReveal {
  roundNumber: number;
  item: PokePricePublicItem;
  marketPrice: number;
  lowPrice: number | null;
  highPrice: number | null;
  productUrl: string | null;
  winnerPlayerIds: string[];
}

export interface PokePriceState {
  phase: PokePricePhase;
  roundNumber: number;
  totalRounds: number;
  maxGuesses: number;
  /** Tolerance threshold as fraction (0.05 = within 5%) */
  winTolerance: number;
  currency: 'CAD' | 'USD';
  /** Exchange rate applied from TCGplayer USD to display currency (e.g. 1.44 for CAD) */
  fxRate: number;
  currentItem: PokePricePublicItem | null;
  lastReveal: PokePriceRoundReveal | null;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: PokePricePlayerState[];
  winnerIds: string[];
  dataSource: 'tcgcsv' | 'fallback';
}

export interface PokePriceGuessAck {
  clue: PokePriceGuessClue;
  solved: boolean;
  guessesRemaining: number;
  pointsAwarded: number;
}

export type EdmontonTapPhase = 'countdown' | 'pinning' | 'round_result' | 'game_over';
export type EdmontonTapPack = 'all' | 'friends' | 'food' | 'landmarks' | 'global';

export interface EdmontonLandmarkPublic {
  id: string;
  name: string;
  category: string;
  hint: string;
}

export interface EdmontonTapGuessReveal {
  playerId: string;
  playerName: string;
  avatarId: AvatarId;
  lat: number;
  lng: number;
  distanceKm: number;
  pointsAwarded: number;
}

export interface EdmontonTapPlayerState {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  connected: boolean;
  score: number;
  lockedInCurrentRound: boolean;
  totalDistanceKm: number;
  roundsGuessed: number;
  bestDistanceKm: number | null;
  lastRoundDistanceKm: number | null;
  lastRoundPoints: number;
}

export interface EdmontonTapRoundReveal {
  roundNumber: number;
  landmark: EdmontonLandmarkPublic;
  targetLat: number;
  targetLng: number;
  guesses: EdmontonTapGuessReveal[];
  closestPlayerId: string | null;
}

export interface EdmontonTapState {
  phase: EdmontonTapPhase;
  pack?: EdmontonTapPack;
  roundNumber: number;
  totalRounds: number;
  currentLandmark: EdmontonLandmarkPublic | null;
  lastReveal: EdmontonTapRoundReveal | null;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseDurationMs: number;
  serverNow: number;
  players: EdmontonTapPlayerState[];
  winnerIds: string[];
}

export type TimerSpeedPreset = 'chill' | 'normal' | 'turbo';

export interface RoomSettings {
  blitzTargetGames: 3 | 5 | 7;
  timerSpeed: TimerSpeedPreset;
  disabledMinigames: MinigameId[];
}

export interface HallOfFamePlayer {
  name: string;
  avatarId: AvatarId;
  wins: number;
  points: number;
  gamesPlayed: number;
  lastPlayedAt: number;
}

export interface HallOfFameRecord {
  key: string;
  label: string;
  icon: string;
  playerName: string;
  avatarId: AvatarId;
  displayValue: string;
  numericValue: number;
  achievedAt: number;
}

export interface HallOfFameData {
  updatedAt: number;
  topPlayers: HallOfFamePlayer[];
  records: HallOfFameRecord[];
}

export interface RoomState {
  code: string;
  phase: LobbyPhase;
  maxPlayers: number;
  players: Player[];
  settings?: RoomSettings;
  /** playerId -> minigameId */
  votes: Record<string, MinigameId>;
  activeMinigameId: MinigameId | null;
  lastVoteOutcome: VoteOutcome | null;
  shellPings: MinigamePing[];
  wordChain: WordChainState | null;
  benchmark: BenchmarkState | null;
  pokePrice: PokePriceState | null;
  edmontonTap: EdmontonTapState | null;
  perceptle: PerceptleState | null;
  dinoRun: DinoRunState | null;
  captchaDuel: CaptchaDuelState | null;
  pictionary: PictionaryState | null;
  blackjack: BlackjackState | null;
  poker: PokerState | null;
  mines: MinesState | null;
  rocketCrash: RocketCrashState | null;
  songBlitz: SongBlitzState | null;
  higherLower: HigherLowerState | null;
  colorMatch: ColorMatchState | null;
  garticPhone: GarticPhoneState | null;
  bluffBox: BluffBoxState | null;
  vibeCheck: VibeCheckState | null;
  triviaShowdown: TriviaShowdownState | null;
  knockoutArena: KnockoutArenaState | null;
  session: SessionState;
  /** Cumulative leaderboards tracked separately for each game mode in this room */
  modeLeaderboards: Record<GameMode, SessionLeaderboardEntry[]>;
  createdAt: number;
}

export interface RoomReaction {
  id: string;
  emoji: string;
  playerId: string;
  playerName: string;
  avatarId: AvatarId;
  timestamp: number;
}

export interface AckSuccess<T = Record<string, never>> {
  ok: true;
  data: T;
}

export interface AckError {
  ok: false;
  error: string;
}

export type AckResponse<T = Record<string, never>> = AckSuccess<T> | AckError;

export interface HostCreateAck {
  room: RoomState;
  hostToken: string;
}

export interface PlayerJoinAck {
  room: RoomState;
  player: Player;
}

export interface ClientToServerEvents {
  'host:create_room': (ack: (res: AckResponse<HostCreateAck>) => void) => void;
  'host:resume_room': (
    payload: { code: string; hostToken: string },
    ack: (res: AckResponse<{ room: RoomState }>) => void
  ) => void;
  'host:open_voting': (ack?: (res: AckResponse) => void) => void;
  'host:set_game_mode': (
    payload: { mode: GameMode },
    ack?: (res: AckResponse) => void
  ) => void;
  'host:update_settings': (
    payload: Partial<RoomSettings>,
    ack?: (res: AckResponse) => void
  ) => void;
  'host:skip_round': (ack?: (res: AckResponse) => void) => void;
  'host:start_session': (
    payload?: { mode?: GameMode },
    ack?: (res: AckResponse) => void
  ) => void;
  'host:advance_session': (ack?: (res: AckResponse) => void) => void;
  'host:end_session': (ack?: (res: AckResponse) => void) => void;
  'host:launch_game': (
    payload: { minigameId?: MinigameId },
    ack?: (res: AckResponse<{ outcome: VoteOutcome }>) => void
  ) => void;
  'host:return_to_lobby': (
    payload?: { toVoting?: boolean },
    ack?: (res: AckResponse) => void
  ) => void;
  'host:reset_votes': (ack?: (res: AckResponse) => void) => void;
  'host:clear_leaderboards': (
    payload?: { scope?: 'current' | 'all' },
    ack?: (res: AckResponse) => void
  ) => void;
  'host:kick_player': (
    payload: { playerId: string },
    ack?: (res: AckResponse) => void
  ) => void;

  'player:join_room': (
    payload: {
      code: string;
      name: string;
      avatarId: AvatarId;
      playerId?: string;
    },
    ack: (res: AckResponse<PlayerJoinAck>) => void
  ) => void;
  'player:cast_vote': (
    payload: { minigameId: MinigameId },
    ack?: (res: AckResponse) => void
  ) => void;
  'player:vip_open_voting': (ack?: (res: AckResponse) => void) => void;
  'player:vip_set_game_mode': (
    payload: { mode: GameMode },
    ack?: (res: AckResponse) => void
  ) => void;
  'player:vip_start_session': (
    payload?: { mode?: GameMode },
    ack?: (res: AckResponse) => void
  ) => void;
  'player:vip_advance_session': (ack?: (res: AckResponse) => void) => void;
  'player:vip_end_session': (ack?: (res: AckResponse) => void) => void;
  'player:vip_launch_game': (
    payload?: { minigameId?: MinigameId },
    ack?: (res: AckResponse<{ outcome: VoteOutcome }>) => void
  ) => void;
  'player:vip_return_to_lobby': (
    payload?: { toVoting?: boolean },
    ack?: (res: AckResponse) => void
  ) => void;
  'player:shell_ping': (ack?: (res: AckResponse) => void) => void;
  'player:reaction': (
    payload: { emoji: string },
    ack?: (res: AckResponse) => void
  ) => void;
  'player:leave_room': (ack?: (res: AckResponse) => void) => void;

  'word_chain:submit': (
    payload: { answer: string },
    ack?: (res: AckResponse<WordChainSubmitAck>) => void
  ) => void;
  'word_chain:typing': (payload: { isTyping: boolean }) => void;
  'word_chain:play_again': (ack?: (res: AckResponse) => void) => void;

  'benchmark:reaction_tap': (
    payload: { roundNumber: number; reactionMs: number | null; falseStart?: boolean },
    ack?: (res: AckResponse) => void
  ) => void;
  'benchmark:typing_progress': (
    payload: { typedText: string; elapsedMs: number; final?: boolean },
    ack?: (res: AckResponse) => void
  ) => void;
  'benchmark:memory_update': (
    payload: {
      levelCleared: number;
      bestMetric: number;
      lives: number;
      score: number;
      finished?: boolean;
      detail?: string;
    },
    ack?: (res: AckResponse) => void
  ) => void;
  'benchmark:play_again': (ack?: (res: AckResponse) => void) => void;

  'poke_price:guess': (
    payload: { amount: number },
    ack?: (res: AckResponse<PokePriceGuessAck>) => void
  ) => void;
  'poke_price:play_again': (ack?: (res: AckResponse) => void) => void;

  'edmonton_tap:submit': (
    payload: { lat: number; lng: number },
    ack?: (res: AckResponse) => void
  ) => void;
  'edmonton_tap:set_pack': (
    payload: { pack: EdmontonTapPack },
    ack?: (res: AckResponse) => void
  ) => void;
  'edmonton_tap:play_again': (ack?: (res: AckResponse) => void) => void;

  'minigame:action': (
    payload: { action: string; data?: Record<string, unknown> },
    ack?: (res: AckResponse<Record<string, unknown>>) => void
  ) => void;
  'minigame:play_again': (ack?: (res: AckResponse) => void) => void;
}

export interface ServerToClientEvents {
  'room:state': (state: RoomState) => void;
  'minigame:private': (payload: MinigamePrivateState | null) => void;
  'room:reaction': (reaction: RoomReaction) => void;
  'word_chain:typing_state': (payload: { playerId: string; isTyping: boolean }) => void;
  'room:closed': (payload: { reason: string }) => void;
  'player:kicked': (payload: { reason: string }) => void;
}
