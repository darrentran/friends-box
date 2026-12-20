import type { ComponentType } from 'react';
import type { MinigameId } from '@friends-box/shared';
import type {
  HostMinigameProps,
  PlayerMinigameProps,
} from './EmptyMinigameShell';
import { WordChainHostView, WordChainPlayerView } from './WordChainGame';
import { BenchmarkHostView } from './benchmark/BenchmarkHostView';
import { BenchmarkPlayerView } from './benchmark/BenchmarkPlayerView';
import { PokePriceHostView, PokePricePlayerView } from './PokePriceGame';
import {
  EdmontonTapHostView,
  EdmontonTapPlayerView,
} from './EdmontonMapTapGame';
import { PerceptleHostView, PerceptlePlayerView } from './PerceptleGame';
import { DinoRunHostView, DinoRunPlayerView } from './DinoRunGame';
import { CaptchaDuelHostView, CaptchaDuelPlayerView } from './CaptchaDuelGame';
import { PictionaryHostView, PictionaryPlayerView } from './PictionaryGame';
import { BlackjackHostView, BlackjackPlayerView } from './BlackjackGame';
import { PokerHostView, PokerPlayerView } from './PokerGame';
import { MinesHostView, MinesPlayerView } from './MinesGame';
import { RocketCrashHostView, RocketCrashPlayerView } from './RocketCrashGame';
import { SongBlitzHostView, SongBlitzPlayerView } from './SongBlitzGame';
import { HigherLowerHostView, HigherLowerPlayerView } from './HigherLowerGame';
import { ColorMatchHostView, ColorMatchPlayerView } from './ColorMatchGame';
import { GarticPhoneHostView, GarticPhonePlayerView } from './GarticPhoneGame';
import { BluffBoxHostView, BluffBoxPlayerView } from './BluffBoxGame';
import { VibeCheckHostView, VibeCheckPlayerView } from './VibeCheckGame';
import {
  TriviaShowdownHostView,
  TriviaShowdownPlayerView,
} from './TriviaShowdownGame';
import {
  KnockoutArenaHostView,
  KnockoutArenaPlayerView,
} from './KnockoutArenaGame';

export interface MinigameModule {
  HostView: ComponentType<HostMinigameProps>;
  PlayerView: ComponentType<PlayerMinigameProps>;
}

/**
 * Plug-and-play minigame registry covering all 25 playable minigames.
 */
export const MINIGAME_MODULES: Record<MinigameId, MinigameModule> = {
  'word-chain': {
    HostView: WordChainHostView,
    PlayerView: WordChainPlayerView,
  },
  'reaction-time': {
    HostView: BenchmarkHostView,
    PlayerView: BenchmarkPlayerView,
  },
  'visual-memory': {
    HostView: BenchmarkHostView,
    PlayerView: BenchmarkPlayerView,
  },
  'typing-test': {
    HostView: BenchmarkHostView,
    PlayerView: BenchmarkPlayerView,
  },
  'chimp-test': {
    HostView: BenchmarkHostView,
    PlayerView: BenchmarkPlayerView,
  },
  'number-memory': {
    HostView: BenchmarkHostView,
    PlayerView: BenchmarkPlayerView,
  },
  'sequence-memory': {
    HostView: BenchmarkHostView,
    PlayerView: BenchmarkPlayerView,
  },
  'poke-price': {
    HostView: PokePriceHostView,
    PlayerView: PokePricePlayerView,
  },
  'edmonton-tap': {
    HostView: EdmontonTapHostView,
    PlayerView: EdmontonTapPlayerView,
  },
  perceptle: {
    HostView: PerceptleHostView,
    PlayerView: PerceptlePlayerView,
  },
  'dino-run': {
    HostView: DinoRunHostView,
    PlayerView: DinoRunPlayerView,
  },
  'captcha-duel': {
    HostView: CaptchaDuelHostView,
    PlayerView: CaptchaDuelPlayerView,
  },
  pictionary: {
    HostView: PictionaryHostView,
    PlayerView: PictionaryPlayerView,
  },
  blackjack: {
    HostView: BlackjackHostView,
    PlayerView: BlackjackPlayerView,
  },
  poker: {
    HostView: PokerHostView,
    PlayerView: PokerPlayerView,
  },
  mines: {
    HostView: MinesHostView,
    PlayerView: MinesPlayerView,
  },
  'rocket-crash': {
    HostView: RocketCrashHostView,
    PlayerView: RocketCrashPlayerView,
  },
  'song-blitz': {
    HostView: SongBlitzHostView,
    PlayerView: SongBlitzPlayerView,
  },
  'higher-lower': {
    HostView: HigherLowerHostView,
    PlayerView: HigherLowerPlayerView,
  },
  'color-match': {
    HostView: ColorMatchHostView,
    PlayerView: ColorMatchPlayerView,
  },
  'gartic-phone': {
    HostView: GarticPhoneHostView,
    PlayerView: GarticPhonePlayerView,
  },
  'bluff-box': {
    HostView: BluffBoxHostView,
    PlayerView: BluffBoxPlayerView,
  },
  'vibe-check': {
    HostView: VibeCheckHostView,
    PlayerView: VibeCheckPlayerView,
  },
  'trivia-showdown': {
    HostView: TriviaShowdownHostView,
    PlayerView: TriviaShowdownPlayerView,
  },
  'knockout-arena': {
    HostView: KnockoutArenaHostView,
    PlayerView: KnockoutArenaPlayerView,
  },
};
