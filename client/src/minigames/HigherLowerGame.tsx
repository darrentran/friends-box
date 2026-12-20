import { useEffect, useRef, useState } from 'react';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import { playSfx } from '../lib/audio';
import {
  HostGameOverPodium,
  HostGameTopBar,
  PhoneTimerPill,
  emitMinigameAction,
  emitMinigamePlayAgain,
  useCountdownMs,
} from './newGameShared';

function formatSearches(valK: number): string {
  if (valK >= 1000) return `${(valK / 1000).toFixed(1)}M`;
  return `${valK.toLocaleString()}K`;
}

export function HigherLowerHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.higherLower;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  const [tickerValue, setTickerValue] = useState<number | null>(null);
  const [tickerDone, setTickerDone] = useState(false);

  const rightVal = game?.rightItem?.value ?? null;
  const roundNum = game?.roundNumber ?? 0;

  useEffect(() => {
    if (rightVal === null) {
      setTickerValue(null);
      setTickerDone(false);
      return;
    }
    setTickerDone(false);
    const start = performance.now();
    const duration = 850;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setTickerValue(Math.round(rightVal * eased));
      if (p < 1) {
        raf = requestAnimationFrame(step);
      } else {
        setTickerValue(rightVal);
        setTickerDone(true);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [rightVal, roundNum]);

  if (!game) return null;

  if (game.phase === 'game_over') {
    return (
      <HostGameOverPodium
        title="HIGHER OR LOWER"
        accent="#F97316"
        winnerIds={game.winnerIds}
        rows={game.players.map((p) => ({
          playerId: p.playerId,
          name: p.name,
          avatarId: p.avatarId,
          headline: `${p.score.toLocaleString()} pts`,
          subtext: `Best Streak: 🔥 ${p.bestStreak}`,
        }))}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />
    );
  }

  const secs = Math.ceil(remainingMs / 1000);

  return (
    <section className="w-full max-w-5xl mx-auto flex flex-col gap-4 animate-pop-in">
      <HostGameTopBar
        title="HIGHER OR LOWER"
        accent="#F97316"
        subtitle={`Round ${game.roundNumber}/${game.totalRounds} • Monthly Google Search Volume, Live Wikipedia & World Stats`}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      {/* Switchable Live / Curated Stat Decks */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {(
          [
            { id: 'searches', label: '🔍 Search Volume (218)' },
            { id: 'wiki', label: '📚 Live Wikipedia Views' },
            { id: 'countries', label: '🌍 World Populations' },
          ] as const
        ).map((dk) => {
          const active = (game.deck ?? 'searches') === dk.id;
          return (
            <button
              key={dk.id}
              type="button"
              onClick={() => emitMinigameAction('set_deck', { deck: dk.id })}
              className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#F97316] text-[#1D110A] border-[#F97316]'
                  : 'bg-white/8 text-[#C7C2E6] border-white/15 hover:bg-white/15'
              }`}
            >
              {dk.label}
            </button>
          );
        })}
        {game.dataSource === 'live' && (
          <span className="rounded-full bg-[#2CEAA3]/15 border border-[#2CEAA3]/40 px-2.5 py-1 text-[10px] font-extrabold text-[#2CEAA3]">
            🌐 LIVE API
          </span>
        )}
      </div>

      {game.phase === 'countdown' && (
        <div className="arcade-panel rounded-3xl p-10 text-center">
          <div className="font-display text-6xl font-bold text-[#F97316]">
            {Math.max(1, secs)}
          </div>
          <p className="text-sm text-[#C7C2E6] mt-2">Which topic gets more Google searches per month?</p>
        </div>
      )}

      {(game.phase === 'choosing' || game.phase === 'round_result') &&
        game.leftItem &&
        game.rightItem && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-center">
              {/* Left Known Item */}
              <div className="arcade-panel rounded-3xl p-6 text-center border-2 border-white/15 flex flex-col items-center gap-2">
                <span className="text-5xl">{game.leftItem.emoji}</span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#C7C2E6]">
                  {game.leftItem.category}
                </span>
                <div className="font-display text-3xl font-bold text-white">
                  {game.leftItem.label}
                </div>
                <div className="text-xs text-[#9A93C2]">{game.leftItem.subtitle}</div>
                <div className="mt-2 font-display text-5xl font-black text-[#FFC947]">
                  {formatSearches(game.leftItem.value)}
                </div>
                <div className="text-[11px] font-bold uppercase text-[#9A93C2]">
                  {game.deck === 'wiki'
                    ? 'wiki views / month'
                    : game.deck === 'countries'
                      ? 'population'
                      : 'searches / month'}
                </div>
              </div>

              <div className="flex flex-col items-center justify-center gap-1">
                <div className="w-14 h-14 rounded-full bg-[#FFC947] text-[#17122B] font-display text-2xl font-black flex items-center justify-center shadow-lg">
                  VS
                </div>
                <div className="font-display text-2xl font-bold text-white">{secs}s</div>
              </div>

              {/* Right Mystery / Revealed Item */}
              <div
                className={`arcade-panel rounded-3xl p-6 text-center border-2 flex flex-col items-center gap-2 transition-colors duration-300 ${
                  tickerDone && game.correctAnswer === 'higher'
                    ? 'border-[#2CEAA3] shadow-[0_0_24px_rgba(44,234,163,0.28)]'
                    : tickerDone && game.correctAnswer === 'lower'
                      ? 'border-[#F97316] shadow-[0_0_24px_rgba(249,115,22,0.28)]'
                      : 'border-[#F97316]/45'
                }`}
              >
                <span className="text-5xl">{game.rightItem.emoji}</span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#C7C2E6]">
                  {game.rightItem.category}
                </span>
                <div className="font-display text-3xl font-bold text-white">
                  {game.rightItem.label}
                </div>
                <div className="text-xs text-[#9A93C2]">{game.rightItem.subtitle}</div>
                <div
                  className={`mt-2 font-display text-5xl font-black tabular-nums ${
                    tickerValue !== null
                      ? tickerDone
                        ? game.correctAnswer === 'higher'
                          ? 'text-[#2CEAA3]'
                          : 'text-[#F97316]'
                        : 'text-[#FFC947]'
                      : 'text-white/40'
                  }`}
                >
                  {tickerValue !== null ? formatSearches(tickerValue) : '???'}
                </div>
                <div className="text-[11px] font-bold uppercase text-[#9A93C2]">
                  {tickerDone && game.correctAnswer
                    ? `✓ IT WAS ${game.correctAnswer.toUpperCase()}!`
                    : tickerValue !== null
                      ? 'counting searches…'
                      : 'higher or lower?'}
                </div>
              </div>
            </div>

            {/* Standings Strip */}
            <div className="arcade-panel rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {game.players.map((p) => (
                <div
                  key={p.playerId}
                  className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 ${
                    game.phase === 'round_result'
                      ? p.lastCorrect
                        ? 'bg-[#2CEAA3]/15 border-[#2CEAA3]/50'
                        : 'bg-[#FF5C8A]/15 border-[#FF5C8A]/45'
                      : 'bg-[#16132E] border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AvatarArt avatarId={p.avatarId} size={26} className="rounded-lg shrink-0" />
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-white truncate">{p.name}</div>
                      <div className="text-[10px] text-[#A59FCE]">
                        {p.streak > 0 ? `🔥 ${p.streak}` : p.lockedChoice ? '✓ locked' : '…'}
                      </div>
                    </div>
                  </div>
                  <span className="font-display font-bold text-sm text-[#FFC947]">{p.score}</span>
                </div>
              ))}
            </div>
          </>
        )}
    </section>
  );
}

export function HigherLowerPlayerView({
  room,
  me,
  onVipBackToVoting,
}: PlayerMinigameProps) {
  const game = room.higherLower;
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;
  const lastSoundRoundRef = useRef<number>(0);
  const [revealReady, setRevealReady] = useState(false);

  // Sync phone reveal + SFX with the TV's 850ms count-up ticker so phone doesn't spoil it!
  useEffect(() => {
    if (!game || !myState) return;
    if (game.phase !== 'round_result') {
      setRevealReady(false);
      return;
    }
    setRevealReady(false);
    const id = window.setTimeout(() => {
      setRevealReady(true);
      if (game.roundNumber !== lastSoundRoundRef.current) {
        lastSoundRoundRef.current = game.roundNumber;
        if (myState.lastCorrect === true) playSfx('correct');
        else if (myState.lastCorrect === false) playSfx('wrong');
      }
    }, 850);
    return () => window.clearTimeout(id);
  }, [game?.phase, game?.roundNumber, myState?.lastCorrect]);

  if (!game || !myState) return null;

  if (game.phase === 'game_over') {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-5 text-center flex flex-col gap-4">
        <div className="text-xs font-extrabold uppercase text-[#F97316]">Higher or Lower Over</div>
        <div className="font-display text-5xl font-bold text-[#FFC947]">
          {myState.score.toLocaleString()} pts
        </div>
        <div className="text-xs text-[#C7C2E6]">Best Streak: 🔥 {myState.bestStreak}</div>
        {me.isVip && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={emitMinigamePlayAgain}
              className="btn-tactile btn-primary-gold rounded-2xl py-3.5 text-base"
            >
              Play Again ↻
            </button>
            <button
              type="button"
              onClick={onVipBackToVoting}
              className="btn-tactile btn-secondary rounded-2xl py-3 text-sm"
            >
              Pick Another Game
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      <div className="arcade-panel rounded-2xl p-3 flex items-center justify-between text-xs font-extrabold gap-2">
        <span className="text-[#F97316]">ROUND {game.roundNumber}/{game.totalRounds}</span>
        <div className="flex items-center gap-2">
          <PhoneTimerPill phaseEndsAt={game.phaseEndsAt} serverNow={game.serverNow} />
          <span className="text-[#FFC947]">
            {myState.score} pts {myState.streak > 0 ? `• 🔥${myState.streak}` : ''}
          </span>
        </div>
      </div>

      {game.phase === 'countdown' ? (
        <div className="arcade-panel rounded-3xl p-8 text-center">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#F97316]">
            Get Ready!
          </div>
          <div className="font-display text-4xl font-bold text-white mt-2">
            Higher or Lower
          </div>
        </div>
      ) : (
        <>
          {game.leftItem && game.rightItem && (
            <div className="arcade-panel rounded-3xl p-4 text-center flex flex-col gap-2">
              <div className="text-xs text-[#9A93C2]">
                {game.leftItem.emoji} <strong>{game.leftItem.label}</strong>:{' '}
                <strong className="text-[#FFC947]">{formatSearches(game.leftItem.value)}</strong>
              </div>
              <div className="font-display text-2xl font-bold text-white">
                {game.rightItem.emoji} {game.rightItem.label}
              </div>
              <div className="text-xs text-[#B9B4D9]">
                {game.deck === 'wiki'
                  ? 'HIGHER or LOWER monthly Wikipedia views?'
                  : game.deck === 'countries'
                    ? 'HIGHER or LOWER population?'
                    : 'HIGHER or LOWER monthly searches?'}
              </div>
            </div>
          )}

          {game.phase === 'choosing' && !myState.lockedChoice ? (
            <div className="grid grid-cols-1 gap-3">
              <button
                type="button"
                onClick={() => emitMinigameAction('choose', { choice: 'higher' })}
                className="btn-tactile btn-primary-mint rounded-2xl py-6 text-2xl font-black"
              >
                ▲ HIGHER
              </button>
              <button
                type="button"
                onClick={() => emitMinigameAction('choose', { choice: 'lower' })}
                className="btn-tactile btn-primary-coral rounded-2xl py-6 text-2xl font-black"
              >
                ▼ LOWER
              </button>
            </div>
          ) : (
            <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col gap-1.5">
              {game.phase === 'round_result' ? (
                revealReady ? (
                  <>
                    <div
                      className={`font-display text-3xl font-bold ${
                        myState.lastCorrect ? 'text-[#2CEAA3]' : 'text-[#FF5C8A]'
                      }`}
                    >
                      {myState.lastCorrect ? `✓ CORRECT! +${myState.lastPoints}` : '✗ WRONG!'}
                    </div>
                    {game.rightItem?.value !== null && game.rightItem?.value !== undefined && (
                      <div className="text-xs font-bold text-[#FFC947]">
                        {game.rightItem.label}: {formatSearches(game.rightItem.value)}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="font-display text-xl font-bold text-[#FFC947] animate-pulse">
                    Counting on TV…
                  </div>
                )
              ) : (
                <div className="font-display text-2xl font-bold text-[#FFC947] uppercase">
                  Locked: {myState.lockedChoice ?? '…'}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
