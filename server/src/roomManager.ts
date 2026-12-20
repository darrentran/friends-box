import crypto from 'node:crypto';
import {
  AVATARS,
  GAME_MODE_MAP,
  MAX_PLAYERS,
  MINIGAMES,
  PLAYABLE_MINIGAME_IDS,
  ROOM_CODE_LENGTH,
  isBenchmarkMinigame,
  isValidAvatarId,
  isValidGameMode,
  isValidMinigameId,
  type AvatarId,
  type BenchmarkKind,
  type BlackjackState,
  type BluffBoxState,
  type CaptchaDuelState,
  type ColorMatchState,
  type CompletedMinigameRecord,
  type DinoRunState,
  type EdmontonTapPack,
  type GameMode,
  type GarticPhoneState,
  type HigherLowerState,
  type KnockoutArenaState,
  type MinesState,
  type MinigameId,
  type MinigamePrivateState,
  type PerceptleState,
  type PictionaryState,
  type Player,
  type PokePriceGuessAck,
  type PokerState,
  type RocketCrashState,
  type RoomSettings,
  type RoomState,
  type SessionLeaderboardEntry,
  type SessionState,
  type SongBlitzState,
  type TriviaShowdownState,
  type VibeCheckState,
  type VoteOutcome,
  type WordChainSubmitAck,
} from '@friends-box/shared';
import { WordChainGame } from './wordChainEngine.js';
import { BenchmarkGame } from './benchmarkEngine.js';
import { PokePriceGame } from './pokePriceEngine.js';
import { EdmontonMapTapGame } from './edmontonMapTapEngine.js';
import { TcgCsvCatalogService } from './tcgcsvService.js';
import { HallOfFameService } from './hallOfFame.js';
import type { ManagedMinigameEngine } from './minigameEngine.js';
import { PerceptleGame } from './perceptleEngine.js';
import { DinoRunGame } from './dinoRunEngine.js';
import { CaptchaDuelGame } from './captchaDuelEngine.js';
import { PictionaryGame } from './pictionaryEngine.js';
import { BlackjackGame } from './blackjackEngine.js';
import { PokerGame } from './pokerEngine.js';
import { MinesGame } from './minesEngine.js';
import { RocketCrashGame } from './rocketCrashEngine.js';
import { SongBlitzGame } from './songBlitzEngine.js';
import { HigherLowerGame } from './higherLowerEngine.js';
import { ColorMatchGame } from './colorMatchEngine.js';
import { GarticPhoneGame } from './garticPhoneEngine.js';
import { BluffBoxGame } from './bluffBoxEngine.js';
import { VibeCheckGame } from './vibeCheckEngine.js';
import { TriviaShowdownGame } from './triviaShowdownEngine.js';
import { KnockoutArenaGame } from './knockoutArenaEngine.js';

/** Unambiguous alphabet for readability across a living room (no I or O). */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

const BLOCKED_CODES = new Set([
  'FUCK',
  'SHIT',
  'CUNT',
  'DICK',
  'COCK',
  'PISS',
  'SLUT',
  'WHOR',
  'NAZI',
  'KYSX',
  'RAPE',
  'FAGS',
  'TWAT',
  'ARSE',
]);

interface InternalPlayer extends Player {
  socketId: string | null;
}

interface InternalLeaderboardEntry {
  playerId: string;
  name: string;
  avatarId: AvatarId;
  wins: number;
  points: number;
  secondPlaces: number;
  thirdPlaces: number;
  gamesPlayed: number;
  wonMinigames: MinigameId[];
}

interface InternalSession {
  mode: GameMode;
  targetGames: number | null;
  gamesCompleted: number;
  currentGameRecorded: boolean;
  playedMinigameIds: MinigameId[];
  queue: MinigameId[];
  standings: Map<string, InternalLeaderboardEntry>;
  history: CompletedMinigameRecord[];
  startedAt: number | null;
}

interface ExtractedGameOutcome {
  minigameId: MinigameId;
  winnerIds: string[];
  placements: Array<{
    playerId: string;
    name: string;
    avatarId: AvatarId;
    rank: number;
  }>;
  winningDetail: string | null;
}

const SESSION_POINTS_BY_RANK: Record<number, number> = {
  1: 100,
  2: 50,
  3: 25,
};

interface InternalRoom {
  code: string;
  hostToken: string;
  hostSocketId: string | null;
  phase: RoomState['phase'];
  maxPlayers: number;
  players: Map<string, InternalPlayer>;
  settings: RoomSettings;
  votes: Map<string, MinigameId>;
  activeMinigameId: MinigameId | null;
  lastVoteOutcome: VoteOutcome | null;
  shellPings: RoomState['shellPings'];
  wordChainGame: WordChainGame | null;
  benchmarkGame: BenchmarkGame | null;
  pokePriceGame: PokePriceGame | null;
  edmontonTapGame: EdmontonMapTapGame | null;
  customGame: ManagedMinigameEngine | null;
  session: InternalSession;
  modeLeaderboards: Record<GameMode, Map<string, InternalLeaderboardEntry>>;
  createdAt: number;
  lastActivityAt: number;
}

export interface SocketBinding {
  role: 'host' | 'player';
  code: string;
  playerId?: string;
}

export class RoomManager {
  private readonly rooms = new Map<string, InternalRoom>();
  private readonly socketBindings = new Map<string, SocketBinding>();
  private readonly rng: () => number;
  private readonly onRoomStateChange?: (code: string) => void;
  readonly pokeCatalog: TcgCsvCatalogService;
  readonly hallOfFame: HallOfFameService;

  constructor(
    rng: () => number = Math.random,
    onRoomStateChange?: (code: string) => void,
    pokeCatalog: TcgCsvCatalogService = new TcgCsvCatalogService(),
    hallOfFame: HallOfFameService = new HallOfFameService()
  ) {
    this.rng = rng;
    this.onRoomStateChange = onRoomStateChange;
    this.pokeCatalog = pokeCatalog;
    this.hallOfFame = hallOfFame;
  }

  private getOrderedPlayers(room: InternalRoom): Player[] {
    return Array.from(room.players.values())
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map(({ socketId: _ignored, ...player }) => player);
  }

  private stopMinigame(room: InternalRoom): void {
    if (room.wordChainGame) {
      room.wordChainGame.dispose();
      room.wordChainGame = null;
    }
    if (room.benchmarkGame) {
      room.benchmarkGame.dispose();
      room.benchmarkGame = null;
    }
    if (room.pokePriceGame) {
      room.pokePriceGame.dispose();
      room.pokePriceGame = null;
    }
    if (room.edmontonTapGame) {
      room.edmontonTapGame.dispose();
      room.edmontonTapGame = null;
    }
    if (room.customGame) {
      room.customGame.dispose();
      room.customGame = null;
    }
  }

  private shufflePlayableIds(disabled: readonly MinigameId[] = []): MinigameId[] {
    const disabledSet = new Set(disabled);
    const filtered = PLAYABLE_MINIGAME_IDS.filter((id) => !disabledSet.has(id));
    const copy = filtered.length > 0 ? [...filtered] : [...PLAYABLE_MINIGAME_IDS];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  private getTimerMultiplier(settings: RoomSettings): number {
    if (settings.timerSpeed === 'chill') return 1.45;
    if (settings.timerSpeed === 'turbo') return 0.75;
    return 1;
  }

  private createFreshSession(
    mode: GameMode,
    startedAt: number | null,
    settings: RoomSettings = { blitzTargetGames: 5, timerSpeed: 'normal', disabledMinigames: [] }
  ): InternalSession {
    const def = GAME_MODE_MAP[mode];
    const queue = mode === 'full' ? this.shufflePlayableIds(settings.disabledMinigames) : [];
    const targetGames =
      mode === 'blitz'
        ? settings.blitzTargetGames
        : mode === 'full'
          ? queue.length
          : def.targetGames;
    return {
      mode,
      targetGames,
      gamesCompleted: 0,
      currentGameRecorded: false,
      playedMinigameIds: [],
      queue,
      standings: new Map(),
      history: [],
      startedAt,
    };
  }

  private isSessionComplete(session: InternalSession): boolean {
    return session.targetGames !== null && session.gamesCompleted >= session.targetGames;
  }

  private buildRankedPlacements<
    T extends { playerId: string; name: string; avatarId: AvatarId }
  >(
    orderedPlayers: T[],
    winnerIds: string[],
    getRankKey: (player: T) => number
  ): ExtractedGameOutcome['placements'] {
    const winnerSet = new Set(winnerIds);
    const placements: ExtractedGameOutcome['placements'] = [];

    for (const p of orderedPlayers) {
      if (winnerSet.has(p.playerId)) {
        placements.push({
          playerId: p.playerId,
          name: p.name,
          avatarId: p.avatarId,
          rank: 1,
        });
      }
    }

    const nonWinners = orderedPlayers.filter((p) => !winnerSet.has(p.playerId));
    let currentRank = 2;
    let prevKey: number | null = null;
    for (let i = 0; i < nonWinners.length; i++) {
      const p = nonWinners[i];
      const key = getRankKey(p);
      if (prevKey !== null && key !== prevKey) {
        currentRank = Math.min(4, currentRank + 1);
      }
      placements.push({
        playerId: p.playerId,
        name: p.name,
        avatarId: p.avatarId,
        rank: currentRank,
      });
      prevKey = key;
    }

    return placements;
  }

  private extractCompletedGameOutcome(room: InternalRoom): ExtractedGameOutcome | null {
    const gameId = room.activeMinigameId;
    if (!gameId) return null;

    if (gameId === 'word-chain' && room.wordChainGame) {
      const state = room.wordChainGame.getState();
      if (state.phase !== 'game_over') return null;
      const ordered = [...state.players].sort((a, b) => {
        if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
        if (b.score !== a.score) return b.score - a.score;
        return b.wordsSubmitted - a.wordsSubmitted;
      });
      const top = ordered.find((p) => state.winnerIds.includes(p.playerId)) ?? ordered[0];
      return {
        minigameId: gameId,
        winnerIds: [...state.winnerIds],
        placements: this.buildRankedPlacements(ordered, state.winnerIds, (p) => p.score),
        winningDetail: top ? `${top.score.toLocaleString()} pts` : null,
      };
    }

    if (isBenchmarkMinigame(gameId) && room.benchmarkGame) {
      const state = room.benchmarkGame.getState();
      if (state.phase !== 'game_over') return null;
      const ordered = state.players;
      const top = ordered.find((p) => state.winnerIds.includes(p.playerId)) ?? ordered[0];
      let winningDetail: string | null = null;
      if (top && top.bestMetric !== null) {
        if (state.kind === 'reaction-time') winningDetail = `${top.bestMetric} ms avg`;
        else if (state.kind === 'typing-test') winningDetail = `${top.bestMetric} WPM`;
        else if (state.kind === 'chimp-test') winningDetail = `${top.bestMetric} numbers`;
        else if (state.kind === 'number-memory') winningDetail = `${top.bestMetric} digits`;
        else winningDetail = `Level ${top.bestMetric}`;
      }
      return {
        minigameId: gameId,
        winnerIds: [...state.winnerIds],
        placements: this.buildRankedPlacements(ordered, state.winnerIds, (p) => p.score),
        winningDetail,
      };
    }

    if (gameId === 'poke-price' && room.pokePriceGame) {
      const state = room.pokePriceGame.getState();
      if (state.phase !== 'game_over') return null;
      const ordered = state.players;
      const top = ordered.find((p) => state.winnerIds.includes(p.playerId)) ?? ordered[0];
      return {
        minigameId: gameId,
        winnerIds: [...state.winnerIds],
        placements: this.buildRankedPlacements(ordered, state.winnerIds, (p) => p.score),
        winningDetail: top
          ? `${top.score.toLocaleString()} pts (${top.itemsSolved}/${state.totalRounds})`
          : null,
      };
    }

    if (gameId === 'edmonton-tap' && room.edmontonTapGame) {
      const state = room.edmontonTapGame.getState();
      if (state.phase !== 'game_over') return null;
      const ordered = state.players;
      const top = ordered.find((p) => state.winnerIds.includes(p.playerId)) ?? ordered[0];
      return {
        minigameId: gameId,
        winnerIds: [...state.winnerIds],
        placements: this.buildRankedPlacements(ordered, state.winnerIds, (p) => p.score),
        winningDetail: top ? `${top.score.toLocaleString()} pts` : null,
      };
    }

    if (room.customGame && room.customGame.kind === gameId) {
      const outcome = room.customGame.getCompletionOutcome();
      if (!outcome) return null;
      return {
        minigameId: gameId,
        winnerIds: outcome.winnerIds,
        placements: this.buildRankedPlacements(
          outcome.orderedPlayers,
          outcome.winnerIds,
          (p) => p.score
        ),
        winningDetail: outcome.winningDetail,
      };
    }

    return null;
  }

  private applyOutcomeToStandings(
    standings: Map<string, InternalLeaderboardEntry>,
    room: InternalRoom,
    outcome: ExtractedGameOutcome
  ): void {
    for (const p of outcome.placements) {
      const livePlayer = room.players.get(p.playerId);
      const existing = standings.get(p.playerId) ?? {
        playerId: p.playerId,
        name: livePlayer?.name ?? p.name,
        avatarId: livePlayer?.avatarId ?? p.avatarId,
        wins: 0,
        points: 0,
        secondPlaces: 0,
        thirdPlaces: 0,
        gamesPlayed: 0,
        wonMinigames: [],
      };

      if (livePlayer) {
        existing.name = livePlayer.name;
        existing.avatarId = livePlayer.avatarId;
      }

      existing.gamesPlayed += 1;
      const pts = SESSION_POINTS_BY_RANK[p.rank] ?? 0;
      existing.points += pts;

      if (p.rank === 1) {
        existing.wins += 1;
        existing.wonMinigames.push(outcome.minigameId);
      } else if (p.rank === 2) {
        existing.secondPlaces += 1;
      } else if (p.rank === 3) {
        existing.thirdPlaces += 1;
      }

      standings.set(p.playerId, existing);
    }
  }

  private maybeRecordActiveGameResult(room: InternalRoom): void {
    if (room.phase !== 'in_game' || !room.activeMinigameId || room.session.currentGameRecorded) {
      return;
    }

    const outcome = this.extractCompletedGameOutcome(room);
    if (!outcome) return;

    if (room.session.startedAt === null) {
      room.session.startedAt = Date.now();
    }

    this.applyOutcomeToStandings(room.session.standings, room, outcome);
    this.applyOutcomeToStandings(room.modeLeaderboards[room.session.mode], room, outcome);

    room.session.gamesCompleted += 1;
    room.session.currentGameRecorded = true;
    if (!room.session.playedMinigameIds.includes(outcome.minigameId)) {
      room.session.playedMinigameIds.push(outcome.minigameId);
    }

    const winnerNames = outcome.winnerIds.map(
      (id) =>
        room.players.get(id)?.name ??
        outcome.placements.find((p) => p.playerId === id)?.name ??
        'Player'
    );

    room.session.history.push({
      gameNumber: room.session.gamesCompleted,
      minigameId: outcome.minigameId,
      winnerIds: outcome.winnerIds,
      winnerNames,
      winningDetail: outcome.winningDetail,
      completedAt: Date.now(),
    });

    // Persist All-Time Hall of Fame standings & records
    this.hallOfFame.recordMatchPlacements(
      outcome.placements.map((p) => ({
        name: room.players.get(p.playerId)?.name ?? p.name,
        avatarId: room.players.get(p.playerId)?.avatarId ?? p.avatarId,
        rank: p.rank,
        pointsAwarded: SESSION_POINTS_BY_RANK[p.rank] ?? 0,
      }))
    );
    this.recordHallOfFameHighlights(room);
  }

  private recordHallOfFameHighlights(room: InternalRoom): void {
    const gameId = room.activeMinigameId;
    if (!gameId) return;

    if (room.benchmarkGame) {
      const st = room.benchmarkGame.getState();
      if (st.kind === 'reaction-time') {
        for (const p of st.players) {
          if (p.level > 0 && p.bestMetric !== null && p.bestMetric > 60) {
            this.hallOfFame.maybeUpdateRecord({
              key: 'fastest_reaction',
              label: 'Fastest Reaction',
              icon: '⚡',
              playerName: p.name,
              avatarId: p.avatarId,
              numericValue: p.bestMetric,
              displayValue: `${Math.round(p.bestMetric)} ms`,
              lowerIsBetter: true,
            });
          }
        }
      } else if (st.kind === 'typing-test') {
        for (const p of st.players) {
          if (p.bestMetric !== null && p.bestMetric > 0) {
            this.hallOfFame.maybeUpdateRecord({
              key: 'highest_typing',
              label: 'Fastest Typing',
              icon: '⌨️',
              playerName: p.name,
              avatarId: p.avatarId,
              numericValue: p.bestMetric,
              displayValue: `${Math.round(p.bestMetric)} WPM`,
            });
          }
        }
      }
    } else if (room.edmontonTapGame) {
      const st = room.edmontonTapGame.getState();
      for (const p of st.players) {
        if (p.bestDistanceKm !== null && p.bestDistanceKm >= 0) {
          const disp =
            p.bestDistanceKm < 1
              ? `${Math.round(p.bestDistanceKm * 1000)} m`
              : `${p.bestDistanceKm.toFixed(2)} km`;
          this.hallOfFame.maybeUpdateRecord({
            key: 'closest_yeg_pin',
            label: 'Closest YEG Pin',
            icon: '📍',
            playerName: p.name,
            avatarId: p.avatarId,
            numericValue: p.bestDistanceKm,
            displayValue: disp,
            lowerIsBetter: true,
          });
        }
      }
    } else if (room.customGame) {
      if (gameId === 'perceptle') {
        const st = room.customGame.getState() as PerceptleState;
        for (const p of st.players) {
          if (p.totalScore > 0) {
            this.hallOfFame.maybeUpdateRecord({
              key: 'highest_perceptle',
              label: 'Top Perceptle',
              icon: '🎯',
              playerName: p.name,
              avatarId: p.avatarId,
              numericValue: p.totalScore,
              displayValue: `${p.totalScore} / 500 (${p.grade})`,
            });
          }
        }
      } else if (gameId === 'dino-run') {
        const st = room.customGame.getState() as DinoRunState;
        for (const p of st.players) {
          if (p.distance > 0) {
            this.hallOfFame.maybeUpdateRecord({
              key: 'longest_dino',
              label: 'Longest Dino Run',
              icon: '🦖',
              playerName: p.name,
              avatarId: p.avatarId,
              numericValue: p.distance,
              displayValue: `${p.distance} m`,
            });
          }
        }
      } else if (gameId === 'color-match') {
        const st = room.customGame.getState() as ColorMatchState;
        for (const p of st.players) {
          if (p.score > 0) {
            this.hallOfFame.maybeUpdateRecord({
              key: 'best_color_match',
              label: 'Top Color Match',
              icon: '🎨',
              playerName: p.name,
              avatarId: p.avatarId,
              numericValue: p.score,
              displayValue: `${p.score.toLocaleString()} pts`,
            });
          }
        }
      } else if (
        gameId === 'blackjack' ||
        gameId === 'poker' ||
        gameId === 'mines' ||
        gameId === 'rocket-crash'
      ) {
        const st = room.customGame.getState() as {
          players: Array<{ name: string; avatarId: AvatarId; profit: number; isBot?: boolean }>;
        };
        for (const p of st.players) {
          if (!p.isBot && p.profit > 0) {
            this.hallOfFame.maybeUpdateRecord({
              key: 'biggest_casino',
              label: 'Biggest Casino Profit',
              icon: '🎰',
              playerName: p.name,
              avatarId: p.avatarId,
              numericValue: p.profit,
              displayValue: `+$${p.profit.toLocaleString()}`,
            });
          }
        }
      } else if (gameId === 'bluff-box') {
        const st = room.customGame.getState() as BluffBoxState;
        for (const p of st.players) {
          if (p.score > 0) {
            this.hallOfFame.maybeUpdateRecord({
              key: 'best_bluff_box',
              label: 'Master Bluffer',
              icon: '🎭',
              playerName: p.name,
              avatarId: p.avatarId,
              numericValue: p.score,
              displayValue: `${p.score.toLocaleString()} pts`,
            });
          }
        }
      } else if (gameId === 'vibe-check') {
        const st = room.customGame.getState() as VibeCheckState;
        for (const p of st.players) {
          if (p.score > 0) {
            this.hallOfFame.maybeUpdateRecord({
              key: 'best_vibe_check',
              label: 'Top Mind-Reader',
              icon: '📡',
              playerName: p.name,
              avatarId: p.avatarId,
              numericValue: p.score,
              displayValue: `${p.score.toLocaleString()} pts`,
            });
          }
        }
      } else if (gameId === 'trivia-showdown') {
        const st = room.customGame.getState() as TriviaShowdownState;
        for (const p of st.players) {
          if (p.score > 0) {
            this.hallOfFame.maybeUpdateRecord({
              key: 'best_trivia_showdown',
              label: 'Trivia Legend',
              icon: '❓',
              playerName: p.name,
              avatarId: p.avatarId,
              numericValue: p.score,
              displayValue: `${p.score.toLocaleString()} pts`,
            });
          }
        }
      } else if (gameId === 'knockout-arena') {
        const st = room.customGame.getState() as KnockoutArenaState;
        for (const p of st.players) {
          if (!p.isBot && p.knockouts > 0) {
            this.hallOfFame.maybeUpdateRecord({
              key: 'most_knockouts',
              label: 'Ring-Out Champ',
              icon: '💥',
              playerName: p.name,
              avatarId: p.avatarId,
              numericValue: p.knockouts,
              displayValue: `${p.knockouts} KO${p.knockouts === 1 ? '' : 's'}`,
            });
          }
        }
      }
    }
  }

  private serializeLeaderboard(
    room: InternalRoom,
    standings: Map<string, InternalLeaderboardEntry>,
    includeCurrentPlayers: boolean
  ): SessionLeaderboardEntry[] {
    const merged = new Map<string, SessionLeaderboardEntry>();

    for (const entry of standings.values()) {
      const live = room.players.get(entry.playerId);
      merged.set(entry.playerId, {
        playerId: entry.playerId,
        name: live?.name ?? entry.name,
        avatarId: live?.avatarId ?? entry.avatarId,
        connected: live?.connected ?? false,
        wins: entry.wins,
        points: entry.points,
        secondPlaces: entry.secondPlaces,
        thirdPlaces: entry.thirdPlaces,
        gamesPlayed: entry.gamesPlayed,
        wonMinigames: [...entry.wonMinigames],
      });
    }

    if (includeCurrentPlayers) {
      for (const player of room.players.values()) {
        if (!merged.has(player.id)) {
          merged.set(player.id, {
            playerId: player.id,
            name: player.name,
            avatarId: player.avatarId,
            connected: player.connected,
            wins: 0,
            points: 0,
            secondPlaces: 0,
            thirdPlaces: 0,
            gamesPlayed: 0,
            wonMinigames: [],
          });
        }
      }
    }

    return Array.from(merged.values()).sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.secondPlaces !== a.secondPlaces) return b.secondPlaces - a.secondPlaces;
      if (b.thirdPlaces !== a.thirdPlaces) return b.thirdPlaces - a.thirdPlaces;
      return a.name.localeCompare(b.name);
    });
  }

  private startWordChain(room: InternalRoom): void {
    this.stopMinigame(room);
    const players = this.getOrderedPlayers(room);
    room.wordChainGame = new WordChainGame(players, {
      rng: this.rng,
      onStateChange: () => {
        room.lastActivityAt = Date.now();
        this.maybeRecordActiveGameResult(room);
        this.onRoomStateChange?.(room.code);
      },
    });
  }

  private startBenchmark(room: InternalRoom, kind: BenchmarkKind): void {
    this.stopMinigame(room);
    const players = this.getOrderedPlayers(room);
    room.benchmarkGame = new BenchmarkGame(kind, players, {
      rng: this.rng,
      onStateChange: () => {
        room.lastActivityAt = Date.now();
        this.maybeRecordActiveGameResult(room);
        this.onRoomStateChange?.(room.code);
      },
    });
  }

  private startPokePrice(room: InternalRoom): void {
    this.stopMinigame(room);
    const players = this.getOrderedPlayers(room);
    const { items, source, currency, fxRate } = this.pokeCatalog.pickMatchItems(5, this.rng);
    room.pokePriceGame = new PokePriceGame(players, items, source, {
      currency,
      fxRate,
      onStateChange: () => {
        room.lastActivityAt = Date.now();
        this.maybeRecordActiveGameResult(room);
        this.onRoomStateChange?.(room.code);
      },
    });
  }

  private startEdmontonTap(
    room: InternalRoom,
    pack: EdmontonTapPack = 'all'
  ): void {
    this.stopMinigame(room);
    const players = this.getOrderedPlayers(room);
    room.edmontonTapGame = new EdmontonMapTapGame(players, {
      totalRounds: 5,
      pack,
      rng: this.rng,
      onStateChange: () => {
        room.lastActivityAt = Date.now();
        this.maybeRecordActiveGameResult(room);
        this.onRoomStateChange?.(room.code);
      },
    });
  }

  private startCustomMinigame(room: InternalRoom, gameId: MinigameId): boolean {
    const prevTriviaPack =
      gameId === 'trivia-showdown' && room.customGame?.kind === 'trivia-showdown'
        ? (room.customGame.getState() as TriviaShowdownState).pack
        : undefined;
    this.stopMinigame(room);
    const players = this.getOrderedPlayers(room);
    const callbacks = {
      rng: this.rng,
      timerMultiplier: this.getTimerMultiplier(room.settings),
      onStateChange: () => {
        room.lastActivityAt = Date.now();
        this.maybeRecordActiveGameResult(room);
        this.onRoomStateChange?.(room.code);
      },
    };

    switch (gameId) {
      case 'perceptle':
        room.customGame = new PerceptleGame(players, callbacks);
        return true;
      case 'dino-run':
        room.customGame = new DinoRunGame(players, callbacks);
        return true;
      case 'captcha-duel':
        room.customGame = new CaptchaDuelGame(players, callbacks);
        return true;
      case 'pictionary':
        room.customGame = new PictionaryGame(players, callbacks);
        return true;
      case 'blackjack':
        room.customGame = new BlackjackGame(players, callbacks);
        return true;
      case 'poker':
        room.customGame = new PokerGame(players, callbacks);
        return true;
      case 'mines':
        room.customGame = new MinesGame(players, callbacks);
        return true;
      case 'rocket-crash':
        room.customGame = new RocketCrashGame(players, callbacks);
        return true;
      case 'song-blitz':
        room.customGame = new SongBlitzGame(players, callbacks);
        return true;
      case 'higher-lower':
        room.customGame = new HigherLowerGame(players, callbacks);
        return true;
      case 'color-match':
        room.customGame = new ColorMatchGame(players, callbacks);
        return true;
      case 'gartic-phone':
        room.customGame = new GarticPhoneGame(players, callbacks);
        return true;
      case 'bluff-box':
        room.customGame = new BluffBoxGame(players, callbacks);
        return true;
      case 'vibe-check':
        room.customGame = new VibeCheckGame(players, callbacks);
        return true;
      case 'trivia-showdown':
        room.customGame = new TriviaShowdownGame(players, {
          ...callbacks,
          initialPack: prevTriviaPack,
        });
        return true;
      case 'knockout-arena':
        room.customGame = new KnockoutArenaGame(players, callbacks);
        return true;
      default:
        return false;
    }
  }

  private generateCode(): string {
    for (let attempt = 0; attempt < 200; attempt++) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        const idx = Math.floor(this.rng() * CODE_ALPHABET.length);
        code += CODE_ALPHABET[idx];
      }
      if (!this.rooms.has(code) && !BLOCKED_CODES.has(code)) {
        return code;
      }
    }
    throw new Error('Unable to generate a unique room code');
  }

  private toPublicState(room: InternalRoom): RoomState {
    const players = this.getOrderedPlayers(room);

    const votes: Record<string, MinigameId> = {};
    for (const [playerId, minigameId] of room.votes.entries()) {
      if (room.players.has(playerId)) {
        votes[playerId] = minigameId;
      }
    }

    const sessionLeaderboard = this.serializeLeaderboard(
      room,
      room.session.standings,
      true
    );
    const topEntry = sessionLeaderboard[0];
    const leaderIds =
      room.session.gamesCompleted > 0 && topEntry && (topEntry.points > 0 || topEntry.wins > 0)
        ? sessionLeaderboard
            .filter((e) => e.points === topEntry.points && e.wins === topEntry.wins)
            .map((e) => e.playerId)
        : [];

    const session: SessionState = {
      mode: room.session.mode,
      targetGames: room.session.targetGames,
      gamesCompleted: room.session.gamesCompleted,
      currentGameRecorded: room.session.currentGameRecorded,
      playedMinigameIds: [...room.session.playedMinigameIds],
      queue: [...room.session.queue],
      leaderboard: sessionLeaderboard,
      history: [...room.session.history],
      isComplete: this.isSessionComplete(room.session),
      leaderIds,
      startedAt: room.session.startedAt,
    };

    const modeLeaderboards: Record<GameMode, SessionLeaderboardEntry[]> = {
      blitz: this.serializeLeaderboard(room, room.modeLeaderboards.blitz, false),
      full: this.serializeLeaderboard(room, room.modeLeaderboards.full, false),
      unlimited: this.serializeLeaderboard(room, room.modeLeaderboards.unlimited, false),
    };

    return {
      code: room.code,
      phase: room.phase,
      maxPlayers: room.maxPlayers,
      players,
      settings: {
        blitzTargetGames: room.settings.blitzTargetGames,
        timerSpeed: room.settings.timerSpeed,
        disabledMinigames: [...room.settings.disabledMinigames],
      },
      votes,
      activeMinigameId: room.activeMinigameId,
      lastVoteOutcome: room.lastVoteOutcome,
      shellPings: [...room.shellPings],
      wordChain: room.wordChainGame ? room.wordChainGame.getState() : null,
      benchmark: room.benchmarkGame ? room.benchmarkGame.getState() : null,
      pokePrice: room.pokePriceGame ? room.pokePriceGame.getState() : null,
      edmontonTap: room.edmontonTapGame ? room.edmontonTapGame.getState() : null,
      perceptle:
        room.customGame?.kind === 'perceptle'
          ? (room.customGame.getState() as PerceptleState)
          : null,
      dinoRun:
        room.customGame?.kind === 'dino-run'
          ? (room.customGame.getState() as DinoRunState)
          : null,
      captchaDuel:
        room.customGame?.kind === 'captcha-duel'
          ? (room.customGame.getState() as CaptchaDuelState)
          : null,
      pictionary:
        room.customGame?.kind === 'pictionary'
          ? (room.customGame.getState() as PictionaryState)
          : null,
      blackjack:
        room.customGame?.kind === 'blackjack'
          ? (room.customGame.getState() as BlackjackState)
          : null,
      poker:
        room.customGame?.kind === 'poker'
          ? (room.customGame.getState() as PokerState)
          : null,
      mines:
        room.customGame?.kind === 'mines'
          ? (room.customGame.getState() as MinesState)
          : null,
      rocketCrash:
        room.customGame?.kind === 'rocket-crash'
          ? (room.customGame.getState() as RocketCrashState)
          : null,
      songBlitz:
        room.customGame?.kind === 'song-blitz'
          ? (room.customGame.getState() as SongBlitzState)
          : null,
      higherLower:
        room.customGame?.kind === 'higher-lower'
          ? (room.customGame.getState() as HigherLowerState)
          : null,
      colorMatch:
        room.customGame?.kind === 'color-match'
          ? (room.customGame.getState() as ColorMatchState)
          : null,
      garticPhone:
        room.customGame?.kind === 'gartic-phone'
          ? (room.customGame.getState() as GarticPhoneState)
          : null,
      bluffBox:
        room.customGame?.kind === 'bluff-box'
          ? (room.customGame.getState() as BluffBoxState)
          : null,
      vibeCheck:
        room.customGame?.kind === 'vibe-check'
          ? (room.customGame.getState() as VibeCheckState)
          : null,
      triviaShowdown:
        room.customGame?.kind === 'trivia-showdown'
          ? (room.customGame.getState() as TriviaShowdownState)
          : null,
      knockoutArena:
        room.customGame?.kind === 'knockout-arena'
          ? (room.customGame.getState() as KnockoutArenaState)
          : null,
      session,
      modeLeaderboards,
      createdAt: room.createdAt,
    };
  }

  private ensureVip(room: InternalRoom): void {
    const ordered = Array.from(room.players.values()).sort(
      (a, b) => a.joinedAt - b.joinedAt
    );
    const currentConnectedVip = ordered.find((p) => p.isVip && p.connected);
    if (currentConnectedVip) {
      for (const p of ordered) {
        p.isVip = p.id === currentConnectedVip.id;
      }
      return;
    }

    const nextCandidate = ordered.find((p) => p.connected) ?? ordered[0] ?? null;
    for (const p of ordered) {
      p.isVip = nextCandidate !== null && p.id === nextCandidate.id;
    }
  }

  createRoom(hostSocketId: string): { room: RoomState; hostToken: string } {
    this.unbindSocket(hostSocketId);

    const code = this.generateCode();
    const hostToken = crypto.randomBytes(16).toString('hex');
    const now = Date.now();

    const room: InternalRoom = {
      code,
      hostToken,
      hostSocketId,
      phase: 'lobby',
      maxPlayers: MAX_PLAYERS,
      players: new Map(),
      settings: {
        blitzTargetGames: 5,
        timerSpeed: 'normal',
        disabledMinigames: [],
      },
      votes: new Map(),
      activeMinigameId: null,
      lastVoteOutcome: null,
      shellPings: [],
      wordChainGame: null,
      benchmarkGame: null,
      pokePriceGame: null,
      edmontonTapGame: null,
      customGame: null,
      session: this.createFreshSession('blitz', null),
      modeLeaderboards: {
        blitz: new Map(),
        full: new Map(),
        unlimited: new Map(),
      },
      createdAt: now,
      lastActivityAt: now,
    };

    this.rooms.set(code, room);
    this.socketBindings.set(hostSocketId, { role: 'host', code });

    return { room: this.toPublicState(room), hostToken };
  }

  resumeHost(
    hostSocketId: string,
    rawCode: string,
    hostToken: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'Room no longer exists.' };
    }
    if (room.hostToken !== hostToken) {
      return { ok: false, error: 'Invalid host session for this room.' };
    }

    this.unbindSocket(hostSocketId);
    if (room.hostSocketId && room.hostSocketId !== hostSocketId) {
      this.socketBindings.delete(room.hostSocketId);
    }
    room.hostSocketId = hostSocketId;
    room.lastActivityAt = Date.now();
    this.socketBindings.set(hostSocketId, { role: 'host', code });

    return { ok: true, room: this.toPublicState(room) };
  }

  joinRoom(
    socketId: string,
    params: {
      code: string;
      name: string;
      avatarId: string;
      playerId?: string;
    }
  ): { ok: true; room: RoomState; player: Player } | { ok: false; error: string } {
    const code = params.code.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Room "${code}" not found. Double-check the 4-letter code.` };
    }

    const cleanName = params.name.trim().replace(/\s+/g, ' ').slice(0, 16);
    if (!cleanName) {
      return { ok: false, error: 'Please enter a display name.' };
    }

    // Prevent duplicate names among connected players in the same lobby
    const lowerName = cleanName.toLowerCase();
    for (const existingPlayer of room.players.values()) {
      if (
        existingPlayer.connected &&
        existingPlayer.id !== params.playerId &&
        existingPlayer.name.toLowerCase() === lowerName
      ) {
        return {
          ok: false,
          error: `"${cleanName}" is already taken in this lobby. Choose another name!`,
        };
      }
    }

    const avatarId: AvatarId = isValidAvatarId(params.avatarId)
      ? params.avatarId
      : AVATARS[room.players.size % AVATARS.length].id;

    // Reconnect existing player slot if playerId matches
    if (params.playerId && room.players.has(params.playerId)) {
      const existing = room.players.get(params.playerId)!;
      if (existing.socketId && existing.socketId !== socketId) {
        this.socketBindings.delete(existing.socketId);
      }
      existing.socketId = socketId;
      existing.connected = true;
      existing.name = cleanName;
      existing.avatarId = avatarId;
      room.lastActivityAt = Date.now();
      this.ensureVip(room);
      this.socketBindings.set(socketId, {
        role: 'player',
        code,
        playerId: existing.id,
      });
      room.wordChainGame?.syncPlayers(this.getOrderedPlayers(room));
      room.benchmarkGame?.syncPlayers(this.getOrderedPlayers(room));
      room.pokePriceGame?.syncPlayers(this.getOrderedPlayers(room));
      room.edmontonTapGame?.syncPlayers(this.getOrderedPlayers(room));
      room.customGame?.syncPlayers(this.getOrderedPlayers(room));

      const { socketId: _s, ...publicPlayer } = existing;
      return { ok: true, room: this.toPublicState(room), player: publicPlayer };
    }

    if (room.players.size >= room.maxPlayers) {
      return {
        ok: false,
        error: `Lobby is full (${room.maxPlayers}/${room.maxPlayers} players).`,
      };
    }

    this.unbindSocket(socketId);

    const playerId = crypto.randomUUID();
    const player: InternalPlayer = {
      id: playerId,
      name: cleanName,
      avatarId,
      connected: true,
      isVip: false,
      joinedAt: Date.now(),
      socketId,
    };

    room.players.set(playerId, player);
    room.lastActivityAt = Date.now();
    this.ensureVip(room);
    this.socketBindings.set(socketId, { role: 'player', code, playerId });
    room.wordChainGame?.syncPlayers(this.getOrderedPlayers(room));
    room.benchmarkGame?.syncPlayers(this.getOrderedPlayers(room));
    room.pokePriceGame?.syncPlayers(this.getOrderedPlayers(room));
    room.edmontonTapGame?.syncPlayers(this.getOrderedPlayers(room));
    room.customGame?.syncPlayers(this.getOrderedPlayers(room));

    const { socketId: _s, ...publicPlayer } = player;
    return { ok: true, room: this.toPublicState(room), player: publicPlayer };
  }

  getBinding(socketId: string): SocketBinding | undefined {
    return this.socketBindings.get(socketId);
  }

  getRoomState(rawCode: string): RoomState | null {
    const room = this.rooms.get(rawCode.trim().toUpperCase());
    return room ? this.toPublicState(room) : null;
  }

  getPlayerSocketId(code: string, playerId: string): string | null {
    return this.rooms.get(code)?.players.get(playerId)?.socketId ?? null;
  }

  isVip(code: string, playerId: string): boolean {
    return this.rooms.get(code)?.players.get(playerId)?.isVip ?? false;
  }

  setGameMode(
    code: string,
    mode: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (!isValidGameMode(mode)) {
      return { ok: false, error: 'Unknown game mode.' };
    }

    // If switching modes in lobby, session_over, or before any games have been played, reset the session cleanly
    if (
      room.phase === 'lobby' ||
      room.phase === 'session_over' ||
      room.session.gamesCompleted === 0
    ) {
      room.session = this.createFreshSession(
        mode,
        room.phase === 'voting' ? Date.now() : null,
        room.settings
      );
    } else {
      room.session = this.createFreshSession(mode, Date.now(), room.settings);
    }
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  updateSettings(
    code: string,
    patch: Partial<RoomSettings>
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };

    if (
      patch.blitzTargetGames === 3 ||
      patch.blitzTargetGames === 5 ||
      patch.blitzTargetGames === 7
    ) {
      room.settings.blitzTargetGames = patch.blitzTargetGames;
    }
    if (
      patch.timerSpeed === 'chill' ||
      patch.timerSpeed === 'normal' ||
      patch.timerSpeed === 'turbo'
    ) {
      room.settings.timerSpeed = patch.timerSpeed;
    }
    if (Array.isArray(patch.disabledMinigames)) {
      const valid = patch.disabledMinigames.filter((id): id is MinigameId =>
        isValidMinigameId(id)
      );
      if (valid.length < PLAYABLE_MINIGAME_IDS.length) {
        room.settings.disabledMinigames = Array.from(new Set(valid));
      }
    }

    if (room.phase === 'lobby' || room.session.gamesCompleted === 0) {
      room.session = this.createFreshSession(
        room.session.mode,
        room.session.startedAt,
        room.settings
      );
    }
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  skipActiveRound(
    code: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'in_game' || !room.activeMinigameId) {
      return { ok: false, error: 'No active minigame to skip.' };
    }
    if (room.customGame?.skipRound) {
      room.customGame.skipRound();
    } else if (room.edmontonTapGame) {
      room.edmontonTapGame.skipCurrentRound();
    } else if (room.pokePriceGame) {
      room.pokePriceGame.skipCurrentRound();
    } else if (room.wordChainGame) {
      room.wordChainGame.skipCurrentRound();
    } else if (room.benchmarkGame) {
      room.benchmarkGame.skipCurrentRound();
    } else {
      return { ok: false, error: 'Round skip is not available for this game.' };
    }
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  clearLeaderboards(
    code: string,
    scope: 'current' | 'all' = 'all'
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };

    room.session.standings.clear();
    room.session.history = [];
    room.session.gamesCompleted = 0;
    room.session.playedMinigameIds = [];
    room.session.currentGameRecorded = false;
    room.modeLeaderboards.blitz.clear();
    room.modeLeaderboards.full.clear();
    room.modeLeaderboards.unlimited.clear();

    if (scope === 'all') {
      this.hallOfFame.reset();
    }

    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  startSession(
    code: string,
    overrideMode?: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };

    const mode: GameMode =
      overrideMode && isValidGameMode(overrideMode) ? overrideMode : room.session.mode;

    this.stopMinigame(room);
    room.votes.clear();
    room.lastVoteOutcome = null;
    room.shellPings = [];
    room.session = this.createFreshSession(mode, Date.now(), room.settings);
    room.lastActivityAt = Date.now();

    // Full mode plays through all playable minigames automatically via its shuffled tour queue
    if (mode === 'full' && room.session.queue.length > 0) {
      const firstGame = room.session.queue[0];
      const launch = this.launchGame(code, firstGame);
      if (!launch.ok) return launch;
      return { ok: true, room: launch.room };
    }

    room.phase = 'voting';
    room.activeMinigameId = null;
    return { ok: true, room: this.toPublicState(room) };
  }

  advanceSession(
    code: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };

    this.maybeRecordActiveGameResult(room);

    if (this.isSessionComplete(room.session)) {
      this.stopMinigame(room);
      room.phase = 'session_over';
      room.activeMinigameId = null;
      room.votes.clear();
      room.shellPings = [];
      room.lastActivityAt = Date.now();
      return { ok: true, room: this.toPublicState(room) };
    }

    if (room.session.mode === 'full') {
      const nextQueued = room.session.queue.find(
        (id) => !room.session.playedMinigameIds.includes(id)
      );
      if (!nextQueued) {
        this.stopMinigame(room);
        room.phase = 'session_over';
        room.activeMinigameId = null;
        room.lastActivityAt = Date.now();
        return { ok: true, room: this.toPublicState(room) };
      }
      const launch = this.launchGame(code, nextQueued);
      if (!launch.ok) return launch;
      return { ok: true, room: launch.room };
    }

    // Blitz & Unlimited open voting for the next minigame
    this.stopMinigame(room);
    room.phase = 'voting';
    room.activeMinigameId = null;
    room.lastVoteOutcome = null;
    room.votes.clear();
    room.shellPings = [];
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  endSession(
    code: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };

    this.maybeRecordActiveGameResult(room);
    this.stopMinigame(room);
    room.phase = 'session_over';
    room.activeMinigameId = null;
    room.votes.clear();
    room.shellPings = [];
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  openVoting(code: string): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };

    this.maybeRecordActiveGameResult(room);
    if (this.isSessionComplete(room.session)) {
      room.session = this.createFreshSession(room.session.mode, Date.now());
    } else if (room.session.startedAt === null) {
      room.session.startedAt = Date.now();
    }

    this.stopMinigame(room);
    room.phase = 'voting';
    room.activeMinigameId = null;
    room.lastVoteOutcome = null;
    room.votes.clear();
    room.shellPings = [];
    room.lastActivityAt = Date.now();

    return { ok: true, room: this.toPublicState(room) };
  }

  castVote(
    code: string,
    playerId: string,
    minigameId: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (!room.players.has(playerId)) return { ok: false, error: 'Player not in room.' };
    if (room.phase !== 'voting') {
      return { ok: false, error: 'Voting is not currently open.' };
    }
    if (!isValidMinigameId(minigameId)) {
      return { ok: false, error: 'Unknown minigame.' };
    }

    if (
      room.session.mode === 'blitz' &&
      room.session.playedMinigameIds.includes(minigameId) &&
      PLAYABLE_MINIGAME_IDS.some((id) => !room.session.playedMinigameIds.includes(id))
    ) {
      return {
        ok: false,
        error: 'Already played in this Blitz session — vote for a new game!',
      };
    }

    const currentVote = room.votes.get(playerId);
    if (currentVote === minigameId) {
      room.votes.delete(playerId);
    } else {
      room.votes.set(playerId, minigameId);
    }
    room.lastActivityAt = Date.now();

    return { ok: true, room: this.toPublicState(room) };
  }

  resetVotes(code: string): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    room.votes.clear();
    room.lastVoteOutcome = null;
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  launchGame(
    code: string,
    overrideMinigameId?: string
  ):
    | { ok: true; room: RoomState; outcome: VoteOutcome }
    | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };

    let outcome: VoteOutcome;

    if (overrideMinigameId) {
      if (!isValidMinigameId(overrideMinigameId)) {
        return { ok: false, error: 'Unknown minigame.' };
      }
      outcome = {
        winnerId: overrideMinigameId,
        wasTie: false,
        tiedIds: [overrideMinigameId],
      };
    } else {
      const counts = new Map<MinigameId, number>();
      for (const game of MINIGAMES) {
        counts.set(game.id, 0);
      }
      for (const [playerId, gameId] of room.votes.entries()) {
        if (room.players.has(playerId)) {
          counts.set(gameId, (counts.get(gameId) ?? 0) + 1);
        }
      }

      let maxVotes = 0;
      for (const count of counts.values()) {
        if (count > maxVotes) maxVotes = count;
      }

      const tiedIds = Array.from(counts.entries())
        .filter(([, count]) => count === maxVotes)
        .map(([id]) => id);

      // When 0 votes were cast, prefer unplayed playable minigames so random pick always launches a real game
      let candidateIds = tiedIds;
      if (maxVotes === 0) {
        const unplayedPlayable = PLAYABLE_MINIGAME_IDS.filter(
          (id) => !room.session.playedMinigameIds.includes(id)
        );
        if (unplayedPlayable.length > 0) {
          candidateIds = [...unplayedPlayable];
        } else {
          candidateIds = [...PLAYABLE_MINIGAME_IDS];
        }
      }

      const winnerIndex = Math.floor(this.rng() * candidateIds.length);
      const winnerId = candidateIds[winnerIndex] ?? MINIGAMES[0].id;

      outcome = {
        winnerId,
        wasTie: candidateIds.length > 1,
        tiedIds: candidateIds,
      };
    }

    if (room.session.startedAt === null) {
      room.session.startedAt = Date.now();
    }
    room.session.currentGameRecorded = false;

    this.stopMinigame(room);
    room.phase = 'in_game';
    room.activeMinigameId = outcome.winnerId;
    room.lastVoteOutcome = outcome;
    room.shellPings = [];
    room.lastActivityAt = Date.now();

    if (outcome.winnerId === 'word-chain') {
      this.startWordChain(room);
    } else if (outcome.winnerId === 'poke-price') {
      this.startPokePrice(room);
    } else if (outcome.winnerId === 'edmonton-tap') {
      this.startEdmontonTap(room);
    } else if (isBenchmarkMinigame(outcome.winnerId)) {
      this.startBenchmark(room, outcome.winnerId);
    } else {
      this.startCustomMinigame(room, outcome.winnerId);
    }

    return { ok: true, room: this.toPublicState(room), outcome };
  }

  returnToLobby(
    code: string,
    toVoting = false
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };

    this.maybeRecordActiveGameResult(room);
    this.stopMinigame(room);
    if (toVoting && this.isSessionComplete(room.session)) {
      room.phase = 'session_over';
    } else {
      room.phase = toVoting ? 'voting' : 'lobby';
    }
    room.activeMinigameId = null;
    room.lastVoteOutcome = null;
    room.votes.clear();
    room.shellPings = [];
    room.lastActivityAt = Date.now();

    return { ok: true, room: this.toPublicState(room) };
  }

  submitWordChainAnswer(
    code: string,
    playerId: string,
    answer: string
  ): { ok: true; data: WordChainSubmitAck; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.phase !== 'in_game' || room.activeMinigameId !== 'word-chain' || !room.wordChainGame) {
      return { ok: false, error: 'Word Chain is not active.' };
    }
    const result = room.wordChainGame.submitAnswer(playerId, answer);
    if (!result.ok) {
      return result;
    }
    room.lastActivityAt = Date.now();
    return { ok: true, data: result.data, room: this.toPublicState(room) };
  }

  restartWordChain(
    code: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.phase !== 'in_game' || room.activeMinigameId !== 'word-chain') {
      return { ok: false, error: 'Word Chain is not active.' };
    }
    this.maybeRecordActiveGameResult(room);
    if (!this.isSessionComplete(room.session)) {
      room.session.currentGameRecorded = false;
    }
    this.startWordChain(room);
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  submitBenchmarkReactionTap(
    code: string,
    playerId: string,
    payload: { roundNumber: number; reactionMs: number | null; falseStart?: boolean }
  ): { ok: true } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room || !room.benchmarkGame) {
      return { ok: false, error: 'No active benchmark match.' };
    }
    const res = room.benchmarkGame.submitReactionTap(playerId, payload);
    if (res.ok) room.lastActivityAt = Date.now();
    return res;
  }

  updateBenchmarkTyping(
    code: string,
    playerId: string,
    payload: { typedText: string; elapsedMs: number; final?: boolean }
  ): { ok: true } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room || !room.benchmarkGame) {
      return { ok: false, error: 'No active benchmark match.' };
    }
    const res = room.benchmarkGame.updateTypingProgress(playerId, payload);
    if (res.ok) room.lastActivityAt = Date.now();
    return res;
  }

  updateBenchmarkMemory(
    code: string,
    playerId: string,
    payload: {
      levelCleared: number;
      bestMetric: number;
      lives: number;
      score: number;
      finished?: boolean;
      detail?: string;
    }
  ): { ok: true } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room || !room.benchmarkGame) {
      return { ok: false, error: 'No active benchmark match.' };
    }
    const res = room.benchmarkGame.updateMemoryProgress(playerId, payload);
    if (res.ok) room.lastActivityAt = Date.now();
    return res;
  }

  restartBenchmark(
    code: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (
      room.phase !== 'in_game' ||
      !room.activeMinigameId ||
      !isBenchmarkMinigame(room.activeMinigameId)
    ) {
      return { ok: false, error: 'No benchmark game is active.' };
    }
    this.maybeRecordActiveGameResult(room);
    if (!this.isSessionComplete(room.session)) {
      room.session.currentGameRecorded = false;
    }
    this.startBenchmark(room, room.activeMinigameId);
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  submitPokePriceGuess(
    code: string,
    playerId: string,
    amount: number
  ): { ok: true; data: PokePriceGuessAck } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room || !room.pokePriceGame) {
      return { ok: false, error: 'PokéPrice is not active.' };
    }
    const res = room.pokePriceGame.submitGuess(playerId, amount);
    if (res.ok) room.lastActivityAt = Date.now();
    return res;
  }

  restartPokePrice(
    code: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.phase !== 'in_game' || room.activeMinigameId !== 'poke-price') {
      return { ok: false, error: 'PokéPrice is not active.' };
    }
    this.maybeRecordActiveGameResult(room);
    if (!this.isSessionComplete(room.session)) {
      room.session.currentGameRecorded = false;
    }
    this.startPokePrice(room);
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  submitEdmontonTapPin(
    code: string,
    playerId: string,
    lat: number,
    lng: number
  ): { ok: true } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room || !room.edmontonTapGame) {
      return { ok: false, error: 'YEG Map Tap is not active.' };
    }
    const res = room.edmontonTapGame.submitPin(playerId, lat, lng);
    if (res.ok) room.lastActivityAt = Date.now();
    return res;
  }

  restartEdmontonTap(
    code: string,
    pack?: EdmontonTapPack
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.phase !== 'in_game' || room.activeMinigameId !== 'edmonton-tap') {
      return { ok: false, error: 'YEG Map Tap is not active.' };
    }
    const nextPack = pack ?? room.edmontonTapGame?.getState().pack ?? 'all';
    this.maybeRecordActiveGameResult(room);
    if (!this.isSessionComplete(room.session)) {
      room.session.currentGameRecorded = false;
    }
    this.startEdmontonTap(room, nextPack);
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  getPlayerInfo(code: string, playerId: string): Player | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    const p = room.players.get(playerId);
    if (!p) return null;
    const { socketId: _s, ...pub } = p;
    return pub;
  }

  handleMinigameAction(
    code: string,
    playerId: string | null,
    isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'in_game' || !room.customGame) {
      return { ok: false, error: 'No active minigame.' };
    }
    const res = room.customGame.handleAction(playerId, isHostOrVip, action, data);
    if (res.ok) {
      room.lastActivityAt = Date.now();
    }
    return res;
  }

  restartCustomMinigame(
    code: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.phase !== 'in_game' || !room.activeMinigameId || !room.customGame) {
      return { ok: false, error: 'No active minigame to restart.' };
    }
    this.maybeRecordActiveGameResult(room);
    if (!this.isSessionComplete(room.session)) {
      room.session.currentGameRecorded = false;
    }
    this.startCustomMinigame(room, room.activeMinigameId);
    room.lastActivityAt = Date.now();
    return { ok: true, room: this.toPublicState(room) };
  }

  getPrivateStateDeliveries(
    rawCode: string
  ): Array<{ socketId: string; payload: MinigamePrivateState | null }> {
    const room = this.rooms.get(rawCode.trim().toUpperCase());
    if (!room) return [];
    const deliveries: Array<{ socketId: string; payload: MinigamePrivateState | null }> = [];
    for (const player of room.players.values()) {
      if (!player.socketId) continue;
      const payload =
        room.phase === 'in_game' && room.customGame?.getPrivateState
          ? room.customGame.getPrivateState(player.id)
          : null;
      deliveries.push({ socketId: player.socketId, payload });
    }
    return deliveries;
  }

  recordShellPing(
    code: string,
    playerId: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.phase !== 'in_game') {
      return { ok: false, error: 'No minigame is active.' };
    }
    const player = room.players.get(playerId);
    if (!player) return { ok: false, error: 'Player not found.' };

    room.shellPings.unshift({
      id: crypto.randomUUID(),
      playerId: player.id,
      playerName: player.name,
      avatarId: player.avatarId,
      timestamp: Date.now(),
    });
    if (room.shellPings.length > 16) {
      room.shellPings.length = 16;
    }
    room.lastActivityAt = Date.now();

    return { ok: true, room: this.toPublicState(room) };
  }

  removePlayer(
    code: string,
    playerId: string
  ): { room: RoomState; removedSocketId: string | null } | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player) return null;

    const removedSocketId = player.socketId;
    if (removedSocketId) {
      this.socketBindings.delete(removedSocketId);
    }
    room.players.delete(playerId);
    room.votes.delete(playerId);
    room.lastActivityAt = Date.now();
    this.ensureVip(room);
    room.wordChainGame?.syncPlayers(this.getOrderedPlayers(room));
    room.benchmarkGame?.syncPlayers(this.getOrderedPlayers(room));
    room.pokePriceGame?.syncPlayers(this.getOrderedPlayers(room));
    room.edmontonTapGame?.syncPlayers(this.getOrderedPlayers(room));
    room.customGame?.syncPlayers(this.getOrderedPlayers(room));

    return { room: this.toPublicState(room), removedSocketId };
  }

  handleDisconnect(socketId: string): { code: string; room: RoomState } | null {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return null;
    this.socketBindings.delete(socketId);

    const room = this.rooms.get(binding.code);
    if (!room) return null;

    if (binding.role === 'host') {
      if (room.hostSocketId === socketId) {
        room.hostSocketId = null;
      }
      return null;
    }

    if (binding.playerId) {
      const player = room.players.get(binding.playerId);
      if (player && player.socketId === socketId) {
        player.connected = false;
        player.socketId = null;
        this.ensureVip(room);
        room.wordChainGame?.syncPlayers(this.getOrderedPlayers(room));
        room.benchmarkGame?.syncPlayers(this.getOrderedPlayers(room));
        room.pokePriceGame?.syncPlayers(this.getOrderedPlayers(room));
        room.edmontonTapGame?.syncPlayers(this.getOrderedPlayers(room));
        room.customGame?.syncPlayers(this.getOrderedPlayers(room));
        return { code: room.code, room: this.toPublicState(room) };
      }
    }

    return null;
  }

  private unbindSocket(socketId: string): void {
    const existing = this.socketBindings.get(socketId);
    if (!existing) return;
    this.socketBindings.delete(socketId);

    const room = this.rooms.get(existing.code);
    if (!room) return;

    if (existing.role === 'host' && room.hostSocketId === socketId) {
      room.hostSocketId = null;
    } else if (existing.role === 'player' && existing.playerId) {
      const player = room.players.get(existing.playerId);
      if (player && player.socketId === socketId) {
        player.connected = false;
        player.socketId = null;
        this.ensureVip(room);
        room.wordChainGame?.syncPlayers(this.getOrderedPlayers(room));
        room.benchmarkGame?.syncPlayers(this.getOrderedPlayers(room));
        room.pokePriceGame?.syncPlayers(this.getOrderedPlayers(room));
        room.edmontonTapGame?.syncPlayers(this.getOrderedPlayers(room));
        room.customGame?.syncPlayers(this.getOrderedPlayers(room));
      }
    }
  }

  /** Clean up stale rooms older than ttlMs with no active host or players. */
  pruneStaleRooms(ttlMs = 1000 * 60 * 60 * 3): number {
    const cutoff = Date.now() - ttlMs;
    let removed = 0;
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected =
        room.hostSocketId !== null ||
        Array.from(room.players.values()).some((p) => p.connected);
      if (!anyConnected && room.lastActivityAt < cutoff) {
        this.stopMinigame(room);
        this.rooms.delete(code);
        removed++;
      }
    }
    return removed;
  }
}
