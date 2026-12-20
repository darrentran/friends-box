import { useEffect, useMemo, useState } from 'react';
import {
  generateChimpTestLevel,
  type BenchmarkState,
  type Player,
} from '@friends-box/shared';
import { getSocket } from '../../lib/socket';
import { playSfx } from '../../lib/audio';
import { vibrate } from './benchmarkHelpers';

interface ChimpTestPhoneProps {
  game: BenchmarkState;
  me: Player;
}

const MAX_LIVES = 3;

export function ChimpTestPhone({ game, me }: ChimpTestPhoneProps) {
  const [level, setLevel] = useState(1);
  const [bestCount, setBestCount] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [nextExpected, setNextExpected] = useState(1);
  const [hidden, setHidden] = useState(false);
  const [stage, setStage] = useState<'playing' | 'cleared' | 'failed'>('playing');
  const [wrongCell, setWrongCell] = useState<number | null>(null);
  const [retrySeedOffset, setRetrySeedOffset] = useState(0);

  const myState = game.players.find((p) => p.playerId === me.id);
  const finished = lives <= 0 || Boolean(myState?.finished);

  useEffect(() => {
    setLevel(1);
    setBestCount(0);
    setLives(MAX_LIVES);
    setScore(0);
    setNextExpected(1);
    setHidden(false);
    setStage('playing');
    setWrongCell(null);
    setRetrySeedOffset(0);
  }, [game.seed]);

  const board = useMemo(
    () => generateChimpTestLevel(game.seed + retrySeedOffset * 997, level),
    [game.seed, retrySeedOffset, level]
  );

  function emitUpdate(next: {
    levelCleared: number;
    bestMetric: number;
    lives: number;
    score: number;
    finished?: boolean;
  }) {
    getSocket().emit('benchmark:memory_update', {
      levelCleared: next.levelCleared,
      bestMetric: next.bestMetric,
      lives: next.lives,
      score: next.score,
      finished: next.finished,
      detail: `${next.bestMetric} tiles max`,
    });
  }

  function handleCellTap(cellIdx: number) {
    if (finished || stage !== 'playing') return;
    const value = board.placements[cellIdx];
    if (value === undefined || value < nextExpected) return;

    if (value === nextExpected) {
      playSfx('click');
      vibrate(15);
      if (value === 1 && board.hideAfterFirst) {
        setHidden(true);
      }

      if (value === board.count) {
        const nextBest = Math.max(bestCount, board.count);
        const nextScore = score + board.count * 40;
        setBestCount(nextBest);
        setScore(nextScore);
        setNextExpected(value + 1);
        setStage('cleared');
        playSfx('correct');
        vibrate([25, 30, 35]);

        emitUpdate({
          levelCleared: level,
          bestMetric: nextBest,
          lives,
          score: nextScore,
        });

        window.setTimeout(() => {
          setLevel((l) => l + 1);
          setNextExpected(1);
          setHidden(false);
          setWrongCell(null);
          setStage('playing');
        }, 550);
      } else {
        setNextExpected(value + 1);
      }
      return;
    }

    // Wrong tile tapped!
    playSfx('wrong');
    vibrate([60, 40, 80]);
    const nextLives = Math.max(0, lives - 1);
    setWrongCell(cellIdx);
    setHidden(false); // Reveal numbers so player sees what they missed
    setLives(nextLives);
    setStage('failed');

    emitUpdate({
      levelCleared: Math.max(0, level - 1),
      bestMetric: bestCount,
      lives: nextLives,
      score,
      finished: nextLives <= 0,
    });

    if (nextLives > 0) {
      window.setTimeout(() => {
        setRetrySeedOffset((r) => r + 1);
        setNextExpected(1);
        setHidden(false);
        setWrongCell(null);
        setStage('playing');
      }, 950);
    }
  }

  if (finished) {
    return (
      <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-3 border-[#FF8A3D]/55">
        <span className="rounded-full bg-white/10 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-[#FFC194]">
          Out of Lives!
        </span>
        <div className="font-display text-5xl text-[#FFC947]">
          {bestCount} Numbers
        </div>
        <p className="text-xs text-[#9A93C2] m-0">
          Waiting for the other players to finish…
        </p>
      </div>
    );
  }

  const totalCells = board.cols * board.rows;

  return (
    <div className="arcade-panel rounded-3xl p-4 sm:p-5 flex flex-col items-center gap-3 border-[#FF8A3D]/45">
      <div className="w-full flex items-center justify-between text-xs font-bold">
        <span className="rounded-full bg-[#FF8A3D]/20 border border-[#FF8A3D]/55 px-3 py-1 text-[#FFC194]">
          {board.count} NUMBERS
        </span>
        <span className="text-[#B9B4D9]">
          {stage === 'cleared'
            ? 'CLEARED! +1'
            : stage === 'failed'
              ? 'WRONG TILE! -1 ♥'
              : nextExpected === 1 && board.hideAfterFirst
                ? 'Tap 1 — others hide!'
                : `Tap ${nextExpected} next`}
        </span>
      </div>

      <div
        className="w-full max-w-[340px] grid gap-1.5"
        style={{
          gridTemplateColumns: `repeat(${board.cols}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: totalCells }).map((_, idx) => {
          const val = board.placements[idx];
          const isPresent = val !== undefined && val >= nextExpected;
          const isWrong = wrongCell === idx;

          if (!isPresent) {
            return <div key={idx} className="aspect-square rounded-xl bg-white/[0.03]" />;
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={stage !== 'playing'}
              onPointerDown={() => handleCellTap(idx)}
              aria-label={hidden ? 'Hidden tile' : `Number ${val}`}
              className={`aspect-square rounded-xl border-2 font-display text-xl sm:text-2xl flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation select-none active:scale-95 ${
                isWrong
                  ? 'bg-[#FF5C8A] border-[#FFD0DE] text-white animate-shake'
                  : hidden
                    ? 'bg-white border-[#FFD45A] text-transparent shadow-[0_4px_0_rgba(12,8,28,0.45)]'
                    : 'bg-[#25204A] border-[#FF8A3D]/75 text-white shadow-[0_4px_0_rgba(12,8,28,0.5)]'
              }`}
            >
              {hidden ? '•' : val}
            </button>
          );
        })}
      </div>
    </div>
  );
}
