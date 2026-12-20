import { useEffect, useMemo, useState } from 'react';
import {
  generateVisualMemoryLevel,
  type BenchmarkState,
  type Player,
} from '@friends-box/shared';
import { getSocket } from '../../lib/socket';
import { playSfx } from '../../lib/audio';
import { vibrate } from './benchmarkHelpers';

interface VisualMemoryPhoneProps {
  game: BenchmarkState;
  me: Player;
}

const MAX_LIVES = 3;
const WRONG_TAPS_PER_LIFE = 3;

export function VisualMemoryPhone({ game, me }: VisualMemoryPhoneProps) {
  const [level, setLevel] = useState(1);
  const [bestCleared, setBestCleared] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [stage, setStage] = useState<'preview' | 'guess' | 'cleared' | 'failed'>('preview');
  const [found, setFound] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number[]>([]);

  const myState = game.players.find((p) => p.playerId === me.id);
  const finished = lives <= 0 || Boolean(myState?.finished);

  // Reset when a brand-new match starts
  useEffect(() => {
    setLevel(1);
    setBestCleared(0);
    setLives(MAX_LIVES);
    setScore(0);
    setAttempt(0);
    setStage('preview');
    setFound([]);
    setWrong([]);
  }, [game.seed]);

  const board = useMemo(
    () => generateVisualMemoryLevel(game.seed, level + attempt * 0.0001),
    // Keep same grid on retry of the same level
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game.seed, level]
  );

  // Preview flash timer
  useEffect(() => {
    if (finished || stage !== 'preview') return;
    setFound([]);
    setWrong([]);
    const id = window.setTimeout(() => {
      setStage('guess');
    }, board.previewMs);
    return () => window.clearTimeout(id);
  }, [stage, level, attempt, board.previewMs, finished]);

  function emitUpdate(next: {
    levelCleared: number;
    lives: number;
    score: number;
    finished?: boolean;
  }) {
    getSocket().emit('benchmark:memory_update', {
      levelCleared: next.levelCleared,
      bestMetric: next.levelCleared,
      lives: next.lives,
      score: next.score,
      finished: next.finished,
      detail: `${board.gridSize}×${board.gridSize} grid`,
    });
  }

  function handleTileTap(cellIdx: number) {
    if (finished || stage !== 'guess') return;
    if (found.includes(cellIdx) || wrong.includes(cellIdx)) return;

    const isTarget = board.targets.includes(cellIdx);
    if (isTarget) {
      playSfx('click');
      vibrate(15);
      const nextFound = [...found, cellIdx];
      setFound(nextFound);

      if (nextFound.length === board.targets.length) {
        const nextBest = Math.max(bestCleared, level);
        const nextScore = score + level * 120 + (wrong.length === 0 ? 50 : 0);
        setBestCleared(nextBest);
        setScore(nextScore);
        setStage('cleared');
        playSfx('correct');
        vibrate([25, 30, 35]);

        emitUpdate({
          levelCleared: nextBest,
          lives,
          score: nextScore,
        });

        window.setTimeout(() => {
          setLevel((l) => l + 1);
          setStage('preview');
        }, 620);
      }
      return;
    }

    // Wrong tile
    playSfx('wrong');
    vibrate([45, 30, 45]);
    const nextWrong = [...wrong, cellIdx];
    setWrong(nextWrong);

    if (nextWrong.length >= WRONG_TAPS_PER_LIFE) {
      const nextLives = Math.max(0, lives - 1);
      setLives(nextLives);
      setStage('failed');

      emitUpdate({
        levelCleared: bestCleared,
        lives: nextLives,
        score,
        finished: nextLives <= 0,
      });

      if (nextLives > 0) {
        window.setTimeout(() => {
          setAttempt((a) => a + 1);
          setStage('preview');
        }, 850);
      }
    }
  }

  if (finished) {
    return (
      <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-3 border-[#58C4FF]/55">
        <span className="rounded-full bg-white/10 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-[#9CD1FF]">
          Out of Lives!
        </span>
        <div className="font-display text-5xl text-[#FFC947]">
          Level {bestCleared}
        </div>
        <p className="text-xs text-[#9A93C2] m-0">
          Waiting for the other players to finish…
        </p>
      </div>
    );
  }

  const totalCells = board.gridSize * board.gridSize;
  const remainingTargets = board.targets.length - found.length;

  return (
    <div className="arcade-panel rounded-3xl p-4 sm:p-5 flex flex-col items-center gap-4 border-[#58C4FF]/45">
      <div className="w-full flex items-center justify-between text-xs font-bold">
        <span className="rounded-full bg-[#58C4FF]/20 border border-[#58C4FF]/50 px-3 py-1 text-[#9CD1FF]">
          LEVEL {level} ({board.gridSize}×{board.gridSize})
        </span>
        <span className="text-[#B9B4D9]">
          {stage === 'preview'
            ? 'MEMORIZE!'
            : stage === 'cleared'
              ? 'NICE! +1'
              : stage === 'failed'
                ? '3 MISSES! -1 ♥'
                : `${remainingTargets} left • ${WRONG_TAPS_PER_LIFE - wrong.length} misses left`}
        </span>
      </div>

      <div
        className="w-full max-w-[330px] aspect-square grid gap-2"
        style={{
          gridTemplateColumns: `repeat(${board.gridSize}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: totalCells }).map((_, idx) => {
          const isTarget = board.targets.includes(idx);
          const isFound = found.includes(idx);
          const isWrong = wrong.includes(idx);
          const showLit =
            (stage === 'preview' && isTarget) ||
            isFound ||
            (stage === 'failed' && isTarget);

          let cls =
            'bg-[#171432] border-white/12 hover:border-white/25 active:scale-95';
          if (stage === 'cleared' && isTarget) {
            cls =
              'bg-[#2CEAA3] border-[#8EFFD0] shadow-[0_0_18px_rgba(44,234,163,0.65)] scale-[1.03]';
          } else if (isWrong) {
            cls = 'bg-[#FF5C8A]/85 border-[#FFB5CA] animate-shake';
          } else if (showLit) {
            cls =
              'bg-white border-[#9CD1FF] shadow-[0_0_18px_rgba(255,255,255,0.55)] scale-[1.02]';
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={stage !== 'guess'}
              onPointerDown={() => handleTileTap(idx)}
              aria-label={`Grid tile ${idx + 1}`}
              className={`rounded-xl border-2 transition-all duration-150 cursor-pointer touch-manipulation select-none ${cls}`}
            />
          );
        })}
      </div>
    </div>
  );
}
