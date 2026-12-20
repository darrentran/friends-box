import { useEffect, useMemo, useState } from 'react';
import {
  generateSequenceMemory,
  type BenchmarkState,
  type Player,
} from '@friends-box/shared';
import { getSocket } from '../../lib/socket';
import { playSfx } from '../../lib/audio';
import { vibrate } from './benchmarkHelpers';

interface SequenceMemoryPhoneProps {
  game: BenchmarkState;
  me: Player;
}

const MAX_LIVES = 3;

const PAD_FREQS = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0];

function playPadTone(tileIdx: number) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = PAD_FREQS[tileIdx % PAD_FREQS.length] ?? 440;
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
    setTimeout(() => ctx.close().catch(() => {}), 260);
  } catch {
    // Ignore autoplay restrictions
  }
}

export function SequenceMemoryPhone({ game, me }: SequenceMemoryPhoneProps) {
  const [level, setLevel] = useState(1);
  const [bestCleared, setBestCleared] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [replayCount, setReplayCount] = useState(0);
  const [stage, setStage] = useState<'showing' | 'input' | 'cleared' | 'failed'>('showing');
  const [litTile, setLitTile] = useState<number | null>(null);
  const [tappedTile, setTappedTile] = useState<number | null>(null);
  const [wrongTile, setWrongTile] = useState<number | null>(null);
  const [stepIndex, setStepIndex] = useState(0);

  const myState = game.players.find((p) => p.playerId === me.id);
  const finished = lives <= 0 || Boolean(myState?.finished);

  useEffect(() => {
    setLevel(1);
    setBestCleared(0);
    setLives(MAX_LIVES);
    setScore(0);
    setReplayCount(0);
    setStage('showing');
    setLitTile(null);
    setWrongTile(null);
    setStepIndex(0);
  }, [game.seed]);

  const sequence = useMemo(
    () => generateSequenceMemory(game.seed, level),
    [game.seed, level]
  );

  // Playback animation for current level sequence
  useEffect(() => {
    if (finished || stage !== 'showing') return;

    setStepIndex(0);
    setWrongTile(null);
    setLitTile(null);

    const onMs = Math.max(290, 480 - level * 14);
    const gapMs = Math.max(120, 180 - level * 5);
    const timers: number[] = [];

    let cursor = 340;
    for (let i = 0; i < sequence.length; i++) {
      const tile = sequence[i];
      timers.push(
        window.setTimeout(() => {
          setLitTile(tile);
          playPadTone(tile);
        }, cursor)
      );
      cursor += onMs;
      timers.push(
        window.setTimeout(() => {
          setLitTile(null);
        }, cursor)
      );
      cursor += gapMs;
    }

    timers.push(
      window.setTimeout(() => {
        setLitTile(null);
        setStage('input');
      }, cursor)
    );

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [stage, level, replayCount, sequence, finished]);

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
      detail: `${next.levelCleared} steps`,
    });
  }

  function handlePadTap(tileIdx: number) {
    if (finished || stage !== 'input') return;

    const expected = sequence[stepIndex];
    if (tileIdx === expected) {
      playPadTone(tileIdx);
      vibrate(15);
      setTappedTile(tileIdx);
      window.setTimeout(() => setTappedTile((cur) => (cur === tileIdx ? null : cur)), 170);

      const nextStep = stepIndex + 1;
      if (nextStep >= sequence.length) {
        const nextBest = Math.max(bestCleared, level);
        const nextScore = score + level * 130;
        setBestCleared(nextBest);
        setScore(nextScore);
        setStepIndex(nextStep);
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
          setStage('showing');
        }, 560);
      } else {
        setStepIndex(nextStep);
      }
      return;
    }

    // Wrong tile
    playSfx('wrong');
    vibrate([60, 40, 90]);
    const nextLives = Math.max(0, lives - 1);
    setWrongTile(tileIdx);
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
        setReplayCount((r) => r + 1);
        setStage('showing');
      }, 850);
    }
  }

  if (finished) {
    return (
      <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-3 border-[#FF5C8A]/55">
        <span className="rounded-full bg-white/10 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-[#FFB5CA]">
          Out of Lives!
        </span>
        <div className="font-display text-5xl text-[#FFC947]">
          Sequence {bestCleared}
        </div>
        <p className="text-xs text-[#9A93C2] m-0">
          Waiting for the other players to finish…
        </p>
      </div>
    );
  }

  return (
    <div className="arcade-panel rounded-3xl p-4 sm:p-5 flex flex-col items-center gap-4 border-[#FF5C8A]/45">
      <div className="w-full flex items-center justify-between text-xs font-bold">
        <span className="rounded-full bg-[#FF5C8A]/20 border border-[#FF5C8A]/55 px-3 py-1 text-[#FFB5CA]">
          LEVEL {level}
        </span>
        <span className="text-[#B9B4D9]">
          {stage === 'showing'
            ? 'WATCH CLOSELY…'
            : stage === 'cleared'
              ? 'PERFECT! +1'
              : stage === 'failed'
                ? 'WRONG! -1 ♥'
                : `TAP ${stepIndex + 1} / ${sequence.length}`}
        </span>
      </div>

      {/* 3x3 Simon Pad */}
      <div className="w-full max-w-[310px] aspect-square grid grid-cols-3 gap-3">
        {Array.from({ length: 9 }).map((_, idx) => {
          const isLit = litTile === idx;
          const isTapped = tappedTile === idx;
          const isWrong = wrongTile === idx;

          let cls =
            'bg-[#171432] border-white/15 active:scale-95';
          if (stage === 'cleared') {
            cls = 'bg-[#2CEAA3]/85 border-[#8EFFD0] shadow-[0_0_20px_rgba(44,234,163,0.55)]';
          } else if (isWrong) {
            cls = 'bg-[#FF5C8A] border-[#FFD0DE] animate-shake';
          } else if (isLit || isTapped) {
            cls =
              'bg-white border-[#FF9BB8] shadow-[0_0_26px_rgba(255,255,255,0.85)] scale-[1.04]';
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={stage !== 'input'}
              onPointerDown={() => handlePadTap(idx)}
              aria-label={`Sequence pad ${idx + 1}`}
              className={`rounded-2xl border-2 transition-all duration-100 cursor-pointer touch-manipulation select-none ${cls}`}
            />
          );
        })}
      </div>
    </div>
  );
}
