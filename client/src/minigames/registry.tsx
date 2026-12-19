import type { ComponentType } from 'react';
import type { MinigameId } from '@friends-box/shared';
import {
  EmptyHostMinigameShell,
  EmptyPlayerMinigameShell,
  type HostMinigameProps,
  type PlayerMinigameProps,
} from './EmptyMinigameShell';
import { WordChainHostView, WordChainPlayerView } from './WordChainGame';
import { BenchmarkHostView } from './benchmark/BenchmarkHostView';
import { BenchmarkPlayerView } from './benchmark/BenchmarkPlayerView';
import { PokePriceHostView, PokePricePlayerView } from './PokePriceGame';
import {
  EdmontonTapHostView,
  EdmontonTapPlayerView,
} from './EdmontonMapTapGame';

export interface MinigameModule {
  HostView: ComponentType<HostMinigameProps>;
  PlayerView: ComponentType<PlayerMinigameProps>;
}

/**
 * Plug-and-play minigame registry.
 * Swap out EmptyHostMinigameShell / EmptyPlayerMinigameShell per game
 * as you implement each minigame!
 */
export const MINIGAME_MODULES: Record<MinigameId, MinigameModule> = {
  'trivia-blitz': {
    HostView: EmptyHostMinigameShell,
    PlayerView: EmptyPlayerMinigameShell,
  },
  'sketch-mash': {
    HostView: EmptyHostMinigameShell,
    PlayerView: EmptyPlayerMinigameShell,
  },
  'hot-takes': {
    HostView: EmptyHostMinigameShell,
    PlayerView: EmptyPlayerMinigameShell,
  },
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
};
