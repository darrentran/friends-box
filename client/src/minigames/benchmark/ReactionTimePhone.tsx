import { useEffect, useRef, useState } from 'react';
import type { BenchmarkState, Player } from '@friends-box/shared';
import { getSocket } from '../../lib/socket';
import { playSfx } from '../../lib/audio';
import { vibrate } from './benchmarkHelpers';

interface ReactionTimePhoneProps {
  game: BenchmarkState;
  me: Player;
  syncedNow: number;
}

export function ReactionTimePhone({
  game,
  me,
  syncedNow,
}: ReactionTimePhoneProps) {
  const reaction = game.reaction;
  const roundNumber = reaction?.roundNumber ?? 0;

  const [isGreen, setIsGreen] = useState(false);
  const [localResult, setLocalResult] = useState<{
    round: number;
    reactionMs: number | null;
    falseStart: boolean;
  } | null>(null);

  const greenPerfRef = useRef<number | null>(null);
  const tappedRoundRef = useRef<number>(0);

  // Reset tap guard on new match (Play Again)
  useEffect(() => {
    tappedRoundRef.current = 0;
    setLocalResult(null);
  }, [game.seed]);

  // Schedule exact green transition locally for crisp zero-jitter timing
  useEffect(() => {
    if (!reaction || game.phase !== 'playing') {
      setIsGreen(false);
      greenPerfRef.current = null;
      return;
    }

    setIsGreen(false);
    greenPerfRef.current = null;
    setLocalResult(null);

    const delayMs = Math.max(0, reaction.goAt - syncedNow);
    const timer = window.setTimeout(() => {
      greenPerfRef.current = performance.now();
      setIsGreen(true);
    }, delayMs);

    return () => window.clearTimeout(timer);
    // Re-arm only when a new reaction drop starts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.phase, roundNumber, reaction?.goAt]);

  if (!reaction) {
    return null;
  }

  const alreadyTapped =
    tappedRoundRef.current === roundNumber ||
    reaction.tappedPlayerIds.includes(me.id) ||
    localResult?.round === roundNumber;

  function handlePointerDown() {
    if (!reaction || game.phase !== 'playing' || alreadyTapped) return;

    tappedRoundRef.current = reaction.roundNumber;

    if (!isGreen || greenPerfRef.current === null) {
      playSfx('wrong');
      vibrate([60, 40, 90]);
      setLocalResult({
        round: reaction.roundNumber,
        reactionMs: null,
        falseStart: true,
      });
      getSocket().emit('benchmark:reaction_tap', {
        roundNumber: reaction.roundNumber,
        reactionMs: null,
        falseStart: true,
      });
      return;
    }

    const elapsed = Math.max(60, Math.round(performance.now() - greenPerfRef.current));
    playSfx('correct');
    vibrate(25);
    setLocalResult({
      round: reaction.roundNumber,
      reactionMs: elapsed,
      falseStart: false,
    });
    getSocket().emit('benchmark:reaction_tap', {
      roundNumber: reaction.roundNumber,
      reactionMs: elapsed,
      falseStart: false,
    });
  }

  if (game.phase === 'round_result') {
    const myEntry = reaction.results.find((r) => r.playerId === me.id);
    const myRank = reaction.results.findIndex((r) => r.playerId === me.id) + 1;
    const isBest = myRank === 1 && myEntry?.reactionMs !== null;

    return (
      <div
        className={`arcade-panel rounded-3xl p-6 text-center flex flex-col items-center justify-center gap-3 min-h-[300px] ${
          myEntry?.falseStart || myEntry?.timedOut
            ? 'border-[#FF5C8A]/65'
            : isBest
              ? 'border-[#2CEAA3]/65'
              : 'border-white/15'
        }`}
      >
        <span className="rounded-full bg-white/10 px-3.5 py-1 text-xs font-extrabold uppercase tracking-widest text-[#B9B4D9]">
          Drop {reaction.roundNumber} / {reaction.totalRounds}
        </span>

        {myEntry?.falseStart ? (
          <>
            <div className="font-display text-4xl text-[#FF5C8A]">TOO SOON!</div>
            <p className="text-sm text-[#FFC2D3] m-0">
              False start (+650 ms penalty). Wait for green next drop!
            </p>
          </>
        ) : myEntry?.timedOut ? (
          <>
            <div className="font-display text-4xl text-[#FF5C8A]">MISSED!</div>
            <p className="text-sm text-[#FFC2D3] m-0">
              You didn’t tap in time this drop.
            </p>
          </>
        ) : (
          <>
            <div className="font-display text-6xl text-[#2CEAA3]">
              {myEntry?.reactionMs ?? localResult?.reactionMs} ms
            </div>
            <p className="text-sm font-bold text-[#FFC947] m-0">
              {isBest ? '⚡ Fastest in the room!' : `Rank #${myRank} this drop`}
            </p>
          </>
        )}

        <p className="text-xs text-[#9A93C2] m-0 mt-2">
          {reaction.roundNumber < reaction.totalRounds
            ? 'Get ready for the next drop…'
            : 'Tallying final averages…'}
        </p>
      </div>
    );
  }

  // Playing phase: full giant tap surface
  const bgClass = alreadyTapped
    ? localResult?.falseStart
      ? 'bg-gradient-to-b from-[#6B1D36] to-[#411224] border-[#FF5C8A]'
      : 'bg-gradient-to-b from-[#1D3E5E] to-[#132642] border-[#4EA8FF]'
    : isGreen
      ? 'bg-gradient-to-b from-[#1CE291] to-[#0FA968] border-[#8EFFD0]'
      : 'bg-gradient-to-b from-[#D42A4E] to-[#941A37] border-[#FF7898]';

  return (
    <button
      id="reaction-tap-pad"
      type="button"
      onPointerDown={handlePointerDown}
      className={`w-full flex-1 min-h-[340px] rounded-3xl border-2 p-6 flex flex-col items-center justify-center gap-3 text-center select-none touch-manipulation cursor-pointer shadow-[0_18px_40px_rgba(0,0,0,0.45)] transition-colors duration-75 ${bgClass}`}
    >
      <span className="rounded-full bg-black/25 px-4 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-white/95">
        Drop {reaction.roundNumber} of {reaction.totalRounds}
      </span>

      {alreadyTapped ? (
        localResult?.falseStart ? (
          <>
            <span className="font-display text-4xl text-[#FFB5CA]">TOO SOON!</span>
            <span className="text-sm font-semibold text-white/85">
              Jumped the gun! Waiting on others…
            </span>
          </>
        ) : (
          <>
            <span className="font-display text-6xl text-white">
              {localResult?.reactionMs != null ? `${localResult.reactionMs} ms` : '✓'}
            </span>
            <span className="text-sm font-semibold text-[#9CD1FF]">
              Locked in! Waiting on other players…
            </span>
          </>
        )
      ) : isGreen ? (
        <>
          <span className="font-display text-6xl text-white drop-shadow-[0_4px_0_rgba(0,0,0,0.28)]">
            TAP!
          </span>
          <span className="text-base font-extrabold text-white/95">
            NOW! NOW! NOW!
          </span>
        </>
      ) : (
        <>
          <span className="font-display text-4xl text-white drop-shadow-[0_3px_0_rgba(0,0,0,0.28)]">
            WAIT FOR GREEN…
          </span>
          <span className="text-sm font-semibold text-white/85">
            Tap anywhere on this pad the instant it turns green
          </span>
        </>
      )}
    </button>
  );
}
