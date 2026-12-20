import { useEffect, useRef, useState } from 'react';
import {
  evaluateTypingSubmission,
  normalizeTypingInput,
  type BenchmarkState,
  type Player,
} from '@friends-box/shared';
import { getSocket } from '../../lib/socket';
import { playSfx } from '../../lib/audio';
import { vibrate } from './benchmarkHelpers';

interface TypingSprintPhoneProps {
  game: BenchmarkState;
  me: Player;
}

export function TypingSprintPhone({ game, me }: TypingSprintPhoneProps) {
  const passage = game.passage ?? '';
  const [typed, setTyped] = useState('');
  const [done, setDone] = useState(false);

  const startedAtRef = useRef<number>(performance.now());
  const lastEmitRef = useRef<number>(0);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const myState = game.players.find((p) => p.playerId === me.id);
  const isFinished = done || Boolean(myState?.finished);

  useEffect(() => {
    startedAtRef.current = performance.now();
    lastEmitRef.current = 0;
    setTyped('');
    setDone(false);
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(id);
  }, [game.seed, passage]);

  const elapsedMs = Math.max(1000, performance.now() - startedAtRef.current);
  const localStats = evaluateTypingSubmission(passage, typed, elapsedMs);

  function handleChange(rawValue: string) {
    if (isFinished) return;
    const nextValue = normalizeTypingInput(rawValue);
    setTyped(nextValue);

    const nowPerf = performance.now();
    const elapsed = Math.max(1000, Math.round(nowPerf - startedAtRef.current));
    const stats = evaluateTypingSubmission(passage, nextValue, elapsed);
    const reachedEndClean = nextValue.length >= passage.length && stats.accuracy >= 85;

    if (reachedEndClean) {
      setDone(true);
      playSfx('correct');
      vibrate(30);
      getSocket().emit('benchmark:typing_progress', {
        typedText: nextValue,
        elapsedMs: elapsed,
        final: true,
      });
      return;
    }

    if (nowPerf - lastEmitRef.current >= 420) {
      lastEmitRef.current = nowPerf;
      getSocket().emit('benchmark:typing_progress', {
        typedText: nextValue,
        elapsedMs: elapsed,
        final: false,
      });
    }
  }

  if (isFinished) {
    return (
      <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-3 border-[#2CEAA3]/55">
        <span className="rounded-full bg-[#2CEAA3]/20 border border-[#2CEAA3]/55 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-[#2CEAA3]">
          Sprint Finished!
        </span>
        <div className="font-display text-5xl text-[#FFC947]">
          {myState?.bestMetric ?? localStats.netWpm} WPM
        </div>
        <p className="text-sm font-bold text-[#9CD1FF] m-0">
          {myState?.typingAccuracy ?? localStats.accuracy}% accuracy
        </p>
        <p className="text-xs text-[#9A93C2] m-0 mt-1">
          Waiting for other racers or timer to finish…
        </p>
      </div>
    );
  }

  return (
    <div className="arcade-panel rounded-3xl p-4 sm:p-5 flex flex-col gap-3.5 border-[#FFC947]/45">
      {/* Live WPM / Accuracy strip */}
      <div className="flex items-center justify-between gap-2 text-xs font-bold">
        <span className="rounded-full bg-[#FFC947]/18 border border-[#FFC947]/45 px-3 py-1 text-[#FFD978] tabular-nums">
          {localStats.netWpm} WPM
        </span>
        <span className="rounded-full bg-white/8 px-3 py-1 text-[#9CD1FF] tabular-nums">
          {localStats.accuracy}% acc
        </span>
        <span className="text-[#9A93C2] tabular-nums">
          {Math.min(typed.length, passage.length)}/{passage.length}
        </span>
      </div>

      {/* Live Highlighted Passage */}
      <div
        onClick={() => inputRef.current?.focus()}
        className="rounded-2xl bg-[#120F26] border border-white/12 p-3.5 text-base sm:text-lg leading-relaxed font-medium select-none cursor-text"
      >
        {passage.split('').map((ch, idx) => {
          let cls = 'text-[#8D87B5]';
          if (idx < typed.length) {
            cls =
              typed[idx] === ch
                ? 'text-[#2CEAA3]'
                : 'text-[#FFD0DE] bg-[#FF5C8A]/45 rounded-sm';
          } else if (idx === typed.length) {
            cls = 'text-white bg-[#FFC947]/35 border-b-2 border-[#FFC947] rounded-sm';
          }
          return (
            <span key={idx} className={cls}>
              {ch}
            </span>
          );
        })}
      </div>

      <textarea
        ref={inputRef}
        id="typing-sprint-input"
        rows={3}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        value={typed}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="Start typing the passage above…"
        className="w-full rounded-2xl bg-[#16132E] border-2 border-[#FFC947]/45 focus:border-[#2CEAA3] focus:outline-none p-3.5 text-base text-white font-medium resize-none"
      />
    </div>
  );
}
