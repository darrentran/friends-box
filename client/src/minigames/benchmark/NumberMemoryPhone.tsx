import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  generateNumberMemoryLevel,
  type BenchmarkState,
  type Player,
} from '@friends-box/shared';
import { getSocket } from '../../lib/socket';
import { playSfx } from '../../lib/audio';
import { vibrate } from './benchmarkHelpers';

interface NumberMemoryPhoneProps {
  game: BenchmarkState;
  me: Player;
}

const MAX_LIVES = 3;

export function NumberMemoryPhone({ game, me }: NumberMemoryPhoneProps) {
  const [level, setLevel] = useState(1);
  const [bestDigits, setBestDigits] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [retrySalt, setRetrySalt] = useState(0);
  const [stage, setStage] = useState<'show' | 'input' | 'correct' | 'wrong'>('show');
  const [guess, setGuess] = useState('');
  const [lastGuess, setLastGuess] = useState('');
  const [showProgress, setShowProgress] = useState(1);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const myState = game.players.find((p) => p.playerId === me.id);
  const finished = lives <= 0 || Boolean(myState?.finished);

  useEffect(() => {
    setLevel(1);
    setBestDigits(0);
    setLives(MAX_LIVES);
    setScore(0);
    setRetrySalt(0);
    setStage('show');
    setGuess('');
    setLastGuess('');
  }, [game.seed]);

  const prompt = useMemo(
    () => generateNumberMemoryLevel(game.seed + retrySalt * 1009, level),
    [game.seed, retrySalt, level]
  );

  // Smooth countdown bar during memorize stage
  useEffect(() => {
    if (finished || stage !== 'show') return;
    setGuess('');
    setShowProgress(1);

    const start = performance.now();
    let rafId = 0;
    const tick = () => {
      const elapsed = performance.now() - start;
      const p = Math.max(0, 1 - elapsed / prompt.showMs);
      setShowProgress(p);
      if (elapsed >= prompt.showMs) {
        setStage('input');
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [stage, level, retrySalt, prompt.showMs, finished]);

  // Auto-focus numeric input when memorize stage finishes
  useEffect(() => {
    if (stage === 'input') {
      const id = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      return () => window.clearTimeout(id);
    }
  }, [stage]);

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
      detail: `${next.levelCleared} digit${next.levelCleared === 1 ? '' : 's'}`,
    });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (finished || stage !== 'input') return;

    const clean = guess.replace(/\D/g, '');
    if (!clean) {
      vibrate(20);
      return;
    }
    setLastGuess(clean);

    if (clean === prompt.digits) {
      const nextBest = Math.max(bestDigits, level);
      const nextScore = score + level * 150;
      setBestDigits(nextBest);
      setScore(nextScore);
      setStage('correct');
      playSfx('correct');
      vibrate([25, 30, 35]);

      emitUpdate({
        levelCleared: nextBest,
        lives,
        score: nextScore,
      });

      window.setTimeout(() => {
        setLevel((l) => l + 1);
        setStage('show');
      }, 700);
      return;
    }

    const nextLives = Math.max(0, lives - 1);
    setLives(nextLives);
    setStage('wrong');
    playSfx('wrong');
    vibrate([70, 40, 100]);

    emitUpdate({
      levelCleared: bestDigits,
      lives: nextLives,
      score,
      finished: nextLives <= 0,
    });
  }

  function handleRetryLevel() {
    if (lives <= 0) return;
    setRetrySalt((s) => s + 1);
    setStage('show');
  }

  if (finished) {
    return (
      <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-3 border-[#A970FF]/55">
        <span className="rounded-full bg-white/10 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-[#D8BFFF]">
          Out of Lives!
        </span>
        <div className="font-display text-5xl text-[#FFC947]">
          {bestDigits} Digit{bestDigits === 1 ? '' : 's'}
        </div>
        <p className="text-xs text-[#9A93C2] m-0">
          Waiting for the other players to finish…
        </p>
      </div>
    );
  }

  return (
    <div className="arcade-panel rounded-3xl p-5 sm:p-6 flex flex-col items-center gap-4 text-center border-[#A970FF]/50">
      <span className="rounded-full bg-[#A970FF]/20 border border-[#A970FF]/55 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.16em] text-[#D8BFFF]">
        Level {level} • {level} Digit{level === 1 ? '' : 's'}
      </span>

      {stage === 'show' && (
        <div className="w-full flex flex-col items-center gap-4 py-2">
          <div className="font-display text-4xl sm:text-5xl text-white tracking-[0.12em] break-all">
            {prompt.digits}
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#120F24] overflow-hidden border border-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#A970FF] to-[#4EA8FF]"
              style={{ width: `${showProgress * 100}%` }}
            />
          </div>
          <button
            type="button"
            onClick={() => setStage('input')}
            className="btn-tactile btn-secondary rounded-full px-4 py-1.5 text-xs"
          >
            Got it! Skip →
          </button>
        </div>
      )}

      {stage === 'input' && (
        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-3.5">
          <p className="text-xs font-bold text-[#B9B4D9] m-0">
            What was the {level}-digit number?
          </p>
          <input
            ref={inputRef}
            id="number-memory-input"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            enterKeyHint="send"
            maxLength={level + 4}
            value={guess}
            onChange={(e) => setGuess(e.target.value.replace(/\D/g, ''))}
            placeholder="Type digits…"
            className="w-full rounded-2xl bg-[#120F26] border-2 border-[#A970FF]/60 focus:border-[#2CEAA3] focus:outline-none px-4 py-4 text-center font-display text-3xl text-white tracking-[0.14em]"
          />
          <button
            type="submit"
            className="btn-tactile btn-primary-mint w-full rounded-2xl py-4 text-xl"
          >
            SUBMIT
          </button>
        </form>
      )}

      {stage === 'correct' && (
        <div className="py-4 flex flex-col items-center gap-2 animate-pop-in">
          <span className="rounded-full bg-[#2CEAA3] text-[#0D211B] px-4 py-1 text-xs font-extrabold uppercase tracking-widest">
            Correct!
          </span>
          <div className="font-display text-3xl text-white tracking-widest">
            {prompt.digits}
          </div>
          <p className="text-xs text-[#2CEAA3] font-bold m-0">
            Next up: {level + 1} digits…
          </p>
        </div>
      )}

      {stage === 'wrong' && (
        <div className="w-full flex flex-col items-center gap-3 py-1 animate-shake">
          <span className="rounded-full bg-[#FF5C8A] text-white px-4 py-1 text-xs font-extrabold uppercase tracking-widest">
            Not Quite • -1 ♥
          </span>

          <div className="w-full rounded-2xl bg-[#120F26] border border-white/10 p-3.5 flex flex-col gap-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#9A93C2] font-bold">
                Actual Number
              </div>
              <div className="font-display text-2xl text-[#2CEAA3] tracking-[0.12em] break-all">
                {prompt.digits}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#9A93C2] font-bold">
                Your Answer
              </div>
              <div className="font-display text-2xl tracking-[0.12em] break-all">
                {(lastGuess || '—').split('').map((ch, idx) => (
                  <span
                    key={idx}
                    className={
                      ch === prompt.digits[idx]
                        ? 'text-white'
                        : 'text-[#FF5C8A] line-through'
                    }
                  >
                    {ch}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRetryLevel}
            className="btn-tactile btn-primary-gold w-full rounded-2xl py-3.5 text-base"
          >
            TRY LEVEL {level} AGAIN →
          </button>
        </div>
      )}
    </div>
  );
}
