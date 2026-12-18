import { useEffect, useRef, useState } from 'react';
import type {
  BenchmarkKind,
  BenchmarkPlayerState,
  BenchmarkState,
} from '@friends-box/shared';

/**
 * Clock-skew-corrected live timer synced to serverNow.
 */
export function useBenchmarkClock(game: BenchmarkState | null): {
  syncedNow: number;
  remainingMs: number;
  progress: number;
} {
  const offsetRef = useRef<number>(0);

  useEffect(() => {
    if (!game) return;
    offsetRef.current = game.serverNow - Date.now();
  }, [game?.serverNow, game?.phase, game?.reaction?.roundNumber]);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!game || game.phase === 'game_over') return;
    let rafId = 0;
    const tick = () => {
      setNowMs(Date.now());
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [game?.phase, game?.phaseEndsAt, game?.reaction?.roundNumber]);

  const syncedNow = nowMs + offsetRef.current;
  if (!game || game.phaseDurationMs <= 0) {
    return { syncedNow, remainingMs: 0, progress: 0 };
  }
  const remainingMs = Math.max(0, game.phaseEndsAt - syncedNow);
  const progress = Math.max(0, Math.min(1, remainingMs / game.phaseDurationMs));
  return { syncedNow, remainingMs, progress };
}

export function vibrate(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported browsers
  }
}

export function formatMetricValue(
  kind: BenchmarkKind,
  player: BenchmarkPlayerState
): string {
  if (kind === 'reaction-time') {
    if (player.bestMetric === null) return '—';
    return `${player.bestMetric} ms`;
  }
  if (kind === 'typing-test') {
    if (player.bestMetric === null) return '0 WPM';
    return `${player.bestMetric} WPM`;
  }
  const val = player.bestMetric ?? 0;
  if (kind === 'chimp-test') return val > 0 ? `${val} Nums` : '0';
  if (kind === 'number-memory') return val > 0 ? `${val} Digits` : '0';
  if (kind === 'sequence-memory') return `Seq ${val}`;
  return `Lvl ${val}`;
}

export function getBenchmarkRulesCopy(kind: BenchmarkKind): string {
  switch (kind) {
    case 'reaction-time':
      return '5 live drops! Wait for RED to flash GREEN, then tap as fast as humanly possible. Lowest average ms wins — don’t jump the gun!';
    case 'visual-memory':
      return 'Memorize the flashing white tiles and tap them back! Grids grow every level — 3 lives, highest level in 90 seconds wins.';
    case 'typing-test':
      return 'Everyone races the exact same passage! Type fast and clean — highest Net WPM takes the crown.';
    case 'chimp-test':
      return 'Tap tiles 1, 2, 3… in order! Starting at 5 numbers, all tiles hide the moment you tap 1. 3 lives, highest count wins!';
    case 'number-memory':
      return 'Each round flashes a number +1 digit longer than the last. Type it back from memory — 3 lives, longest number wins!';
    case 'sequence-memory':
      return 'Watch the 3×3 grid light up in sequence and repeat the pattern back! Adds +1 step each level — 3 lives, longest sequence wins.';
  }
}
