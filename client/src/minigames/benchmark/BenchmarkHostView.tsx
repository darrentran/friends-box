import { useMemo } from 'react';
import { MINIGAME_MAP, type BenchmarkPlayerState } from '@friends-box/shared';
import { AvatarArt } from '../../components/AvatarArt';
import { MinigameIcon } from '../../components/MinigameIcon';
import { getSocket } from '../../lib/socket';
import type { HostMinigameProps } from '../EmptyMinigameShell';
import {
  formatMetricValue,
  getBenchmarkRulesCopy,
  useBenchmarkClock,
} from './benchmarkHelpers';

function Hearts({ lives, maxLives }: { lives: number; maxLives: number }) {
  if (maxLives <= 0) return null;
  return (
    <span className="inline-flex items-center gap-0.5 text-xs" aria-label={`${lives} lives`}>
      {Array.from({ length: maxLives }).map((_, i) => (
        <span
          key={i}
          className={
            i < lives
              ? 'text-[#FF5C8A] drop-shadow-[0_0_5px_rgba(255,92,138,0.65)]'
              : 'text-white/18'
          }
        >
          ♥
        </span>
      ))}
    </span>
  );
}

export function BenchmarkHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.benchmark;
  const { syncedNow, remainingMs, progress } = useBenchmarkClock(game);

  const winners = useMemo(() => {
    if (!game) return [];
    const winSet = new Set(game.winnerIds);
    return game.players.filter((p) => winSet.has(p.playerId));
  }, [game]);

  function handlePlayAgain() {
    getSocket().emit('benchmark:play_again');
  }

  if (!game) {
    return (
      <div className="w-full max-w-4xl mx-auto arcade-panel rounded-3xl p-8 text-center">
        <p className="text-[#C7C2E6] font-semibold">Starting Benchmark Challenge…</p>
      </div>
    );
  }

  const meta = MINIGAME_MAP[game.kind];
  const countdownSec = Math.max(1, Math.ceil(remainingMs / 1000));
  const timerSec = Math.ceil(remainingMs / 1000);
  const isDense = game.players.length > 8;
  const isReactionGreen =
    game.kind === 'reaction-time' &&
    game.phase === 'playing' &&
    game.reaction !== null &&
    syncedNow >= game.reaction.goAt;

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col gap-4 sm:gap-5 animate-pop-in">
      {/* Top Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.14em]"
            style={{
              backgroundColor: `${meta.accent}22`,
              borderColor: `${meta.accent}66`,
              color: meta.accent,
            }}
          >
            <MinigameIcon id={game.kind} size={18} />
            {meta.title}
          </div>

          {game.kind === 'reaction-time' && game.reaction && (
            <span className="rounded-full bg-[#242044] border border-white/12 px-3.5 py-1 text-xs font-bold text-white">
              DROP {game.reaction.roundNumber} / {game.reaction.totalRounds}
            </span>
          )}

          {game.kind !== 'reaction-time' && game.phase === 'playing' && (
            <span
              className={`rounded-full border px-3.5 py-1 text-xs font-extrabold tabular-nums ${
                remainingMs <= 10_000
                  ? 'bg-[#FF5C8A]/20 border-[#FF5C8A]/60 text-[#FFB5CA] animate-pulse'
                  : 'bg-[#242044] border-white/12 text-white'
              }`}
            >
              ⏱ {timerSec}s left
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToVoting}
            className="btn-tactile btn-secondary rounded-full px-3.5 py-1.5 text-xs"
          >
            Switch Game
          </button>
          <button
            type="button"
            onClick={onBackToLobby}
            className="btn-tactile btn-secondary rounded-full px-3.5 py-1.5 text-xs"
          >
            Lobby
          </button>
        </div>
      </div>

      {/* Empty room safeguard */}
      {game.players.length === 0 ? (
        <div className="arcade-panel rounded-3xl p-8 text-center flex flex-col items-center gap-4">
          <h1 className="font-display text-3xl text-white m-0">
            Need Players to Start!
          </h1>
          <p className="text-[#B9B4D9] max-w-md m-0">
            Have at least one phone join room{' '}
            <strong className="text-[#FFC947]">{room.code}</strong>, then hit Restart or return to Lobby.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={handlePlayAgain}
              className="btn-tactile btn-primary-mint rounded-2xl px-6 py-3 text-base"
            >
              Restart
            </button>
            <button
              type="button"
              onClick={onBackToLobby}
              className="btn-tactile btn-primary-gold rounded-2xl px-6 py-3 text-base"
            >
              Back to Lobby
            </button>
          </div>
        </div>
      ) : game.phase === 'countdown' ? (
        /* Countdown Splash */
        <div
          className="arcade-panel rounded-3xl p-8 sm:p-10 text-center flex flex-col items-center gap-5"
          style={{ borderColor: `${meta.accent}66` }}
        >
          <div
            className="w-20 h-20 rounded-3xl flex items-center justify-center"
            style={{ backgroundColor: `${meta.accent}24` }}
          >
            <MinigameIcon id={game.kind} size={54} />
          </div>
          <div>
            <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#FFC947]">
              Eyes on Your Phones!
            </span>
            <h1 className="font-display text-3xl sm:text-5xl text-white m-0 mt-1">
              {meta.title}
            </h1>
          </div>
          <div className="font-display text-7xl sm:text-8xl text-white drop-shadow-[0_6px_0_rgba(10,8,24,0.85)] animate-pop-in">
            {countdownSec}
          </div>
          <p className="text-sm sm:text-base text-[#C7C2E6] max-w-xl m-0">
            {getBenchmarkRulesCopy(game.kind)}
          </p>
        </div>
      ) : game.phase === 'playing' && game.kind === 'reaction-time' && game.reaction ? (
        /* Reaction Time Live Drop Stage */
        <div className="flex flex-col gap-4">
          <div
            className={`rounded-3xl p-10 sm:p-14 text-center border-2 transition-colors duration-75 shadow-[0_20px_50px_rgba(0,0,0,0.45)] flex flex-col items-center justify-center gap-4 min-h-[260px] ${
              isReactionGreen
                ? 'bg-gradient-to-b from-[#19D98A] to-[#0FA968] border-[#7DFFCA]'
                : 'bg-gradient-to-b from-[#C92A4C] to-[#8F1936] border-[#FF7092]'
            }`}
          >
            <span className="rounded-full bg-black/25 px-4 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-white/95">
              Drop {game.reaction.roundNumber} of {game.reaction.totalRounds}
            </span>
            <h1 className="font-display text-5xl sm:text-7xl text-white m-0 drop-shadow-[0_4px_0_rgba(0,0,0,0.35)]">
              {isReactionGreen ? 'TAP NOW!' : 'WAIT FOR GREEN…'}
            </h1>
            <span className="rounded-full bg-black/25 px-4 py-1.5 text-sm font-bold text-white">
              {game.reaction.tappedPlayerIds.length} / {game.players.length} tapped
            </span>
          </div>

          <LeaderboardGrid gameKind={game.kind} players={game.players} />
        </div>
      ) : game.phase === 'round_result' && game.kind === 'reaction-time' && game.reaction ? (
        /* Reaction Time Round Splits */
        <div className="flex flex-col gap-4">
          <div className="arcade-panel rounded-3xl p-6 flex flex-col gap-4 border-[#2CEAA3]/45">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#2CEAA3]">
                  Drop {game.reaction.roundNumber} Results
                </span>
                <h2 className="font-display text-2xl sm:text-3xl text-white m-0 mt-0.5">
                  {game.reaction.results[0]?.reactionMs !== null &&
                  game.reaction.results[0]?.reactionMs !== undefined
                    ? `Fastest: ${game.reaction.results[0].playerName} (${game.reaction.results[0].reactionMs} ms)`
                    : 'No Valid Taps This Drop!'}
                </h2>
              </div>
              <span className="rounded-full bg-white/8 px-3.5 py-1 text-xs font-bold text-[#B9B4D9]">
                {game.reaction.roundNumber < game.reaction.totalRounds
                  ? `Next drop in ${Math.max(1, Math.ceil(remainingMs / 1000))}s…`
                  : 'Final results next…'}
              </span>
            </div>

            <div
              className={`grid ${
                isDense
                  ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5'
              }`}
            >
              {game.reaction.results.map((r, idx) => (
                <div
                  key={r.playerId}
                  className={`rounded-2xl border flex items-center justify-between gap-2 animate-pop-in ${
                    isDense ? 'p-2' : 'p-3'
                  } ${
                    r.reactionMs !== null && idx === 0
                      ? 'bg-[#2CEAA3]/14 border-[#2CEAA3]/55'
                      : r.falseStart || r.timedOut
                        ? 'bg-[#FF5C8A]/14 border-[#FF5C8A]/50'
                        : 'bg-[#171430]/90 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AvatarArt
                      avatarId={r.avatarId}
                      size={isDense ? 28 : 36}
                      className="rounded-xl shrink-0"
                    />
                    <span className={`font-bold text-white truncate ${isDense ? 'text-xs' : 'text-sm'}`}>
                      {r.playerName}
                    </span>
                  </div>
                  <span
                    className={`font-display shrink-0 ${isDense ? 'text-sm' : 'text-lg'} ${
                      r.falseStart || r.timedOut
                        ? 'text-[#FF85A6]'
                        : idx === 0
                          ? 'text-[#2CEAA3]'
                          : 'text-white'
                    }`}
                  >
                    {r.falseStart
                      ? 'TOO SOON!'
                      : r.timedOut
                        ? 'MISSED'
                        : `${r.reactionMs} ms`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {!isDense && <LeaderboardGrid gameKind={game.kind} players={game.players} />}
        </div>
      ) : game.phase === 'playing' && game.kind === 'typing-test' ? (
        /* Typing Sprint Live Race Stage */
        <div className="flex flex-col gap-4">
          <div className="arcade-panel rounded-3xl p-5 sm:p-6 flex flex-col gap-4 border-[#FFC947]/45">
            <div className="flex items-center gap-3">
              <div className="flex-1 h-3 rounded-full bg-[#120F24] overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${progress * 100}%`,
                    background:
                      remainingMs <= 10_000
                        ? 'linear-gradient(90deg, #ff3b6b, #ff8a3d)'
                        : 'linear-gradient(90deg, #ffc947, #2ceaa3)',
                  }}
                />
              </div>
              <span className="font-display text-xl text-white tabular-nums min-w-[3rem] text-right">
                {timerSec}s
              </span>
            </div>

            {game.passage && (
              <div className="rounded-2xl bg-[#131026] border border-white/10 p-4 text-base sm:text-lg text-[#D6D2F0] leading-relaxed font-medium">
                “{game.passage}”
              </div>
            )}

            {/* Live Racer Lanes */}
            <div
              className={
                isDense
                  ? 'grid grid-cols-1 lg:grid-cols-2 gap-2'
                  : 'flex flex-col gap-2.5'
              }
            >
              {game.players.map((p, idx) => (
                <div
                  key={p.playerId}
                  className={`rounded-2xl bg-[#181432] border border-white/10 flex flex-col ${
                    isDense ? 'p-2 gap-1.5' : 'p-3 gap-2'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className={`flex items-center min-w-0 ${isDense ? 'gap-2' : 'gap-2.5'}`}>
                      <span className={`font-display text-[#9A93C2] shrink-0 ${isDense ? 'text-xs w-5' : 'text-sm w-6'}`}>
                        #{idx + 1}
                      </span>
                      <AvatarArt
                        avatarId={p.avatarId}
                        size={isDense ? 24 : 30}
                        className="rounded-lg shrink-0"
                      />
                      <span className={`font-bold text-white truncate ${isDense ? 'text-xs' : 'text-sm'}`}>
                        {p.name}
                      </span>
                      {p.finished && (
                        <span className="rounded-full bg-[#2CEAA3] text-[#0D211B] px-1.5 py-0.5 text-[9px] font-extrabold shrink-0">
                          DONE ✓
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {p.typingAccuracy !== null && (
                        <span className={`font-bold text-[#9CD1FF] ${isDense ? 'text-[10px]' : 'text-xs'}`}>
                          {p.typingAccuracy}%
                        </span>
                      )}
                      <span className={`font-display text-[#FFC947] tabular-nums ${isDense ? 'text-sm' : 'text-lg'}`}>
                        {p.bestMetric ?? 0} WPM
                      </span>
                    </div>
                  </div>
                  <div className={`w-full rounded-full bg-black/40 overflow-hidden ${isDense ? 'h-2' : 'h-2.5'}`}>
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${Math.max(3, p.progressPct)}%`,
                        background: p.finished
                          ? '#2CEAA3'
                          : idx === 0
                            ? 'linear-gradient(90deg, #ffc947, #ff8a3d)'
                            : 'linear-gradient(90deg, #4ea8ff, #a970ff)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : game.phase === 'playing' ? (
        /* Visual / Chimp / Number / Sequence Memory Live Stadium */
        <div className="flex flex-col gap-4">
          <div
            className="arcade-panel rounded-3xl p-5 sm:p-6 flex flex-col gap-4"
            style={{ borderColor: `${meta.accent}55` }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span
                  className="text-xs font-extrabold uppercase tracking-[0.16em]"
                  style={{ color: meta.accent }}
                >
                  Live Match in Progress
                </span>
                <h1 className="font-display text-2xl sm:text-4xl text-white m-0 mt-0.5">
                  {game.players[0] && (game.players[0].bestMetric ?? 0) > 0
                    ? `Leader: ${game.players[0].name} (${formatMetricValue(game.kind, game.players[0])})`
                    : `Everyone Plays the Same ${meta.title} Seed!`}
                </h1>
              </div>
              <div className="text-right">
                <div className="font-display text-3xl text-white tabular-nums">
                  {timerSec}s
                </div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9A93C2]">
                  {game.players.filter((p) => !p.finished).length} still playing
                </div>
              </div>
            </div>

            <div className="h-3 w-full rounded-full bg-[#120F24] overflow-hidden border border-white/10">
              <div
                className="h-full rounded-full transition-[background] duration-200"
                style={{
                  width: `${progress * 100}%`,
                  background:
                    remainingMs <= 12_000
                      ? 'linear-gradient(90deg, #ff3b6b, #ff8a3d)'
                      : `linear-gradient(90deg, ${meta.accent}, #2ceaa3)`,
                }}
              />
            </div>

            <LeaderboardGrid gameKind={game.kind} players={game.players} />
          </div>
        </div>
      ) : (
        /* Game Over Podium */
        <div
          className="arcade-panel rounded-3xl p-6 sm:p-8 text-center flex flex-col items-center gap-5"
          style={{ borderColor: `${meta.accent}66` }}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC947]/20 border border-[#FFC947]/50 px-4 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-[#FFD978]">
            {meta.title} Complete
          </span>

          <h1 className="font-display text-3xl sm:text-5xl text-white m-0">
            {winners.length === 1
              ? `${winners[0].name} Wins!`
              : winners.length > 1
                ? `Tie Champions: ${
                    winners.length > 3
                      ? `${winners
                          .slice(0, 3)
                          .map((w) => w.name)
                          .join(', ')} +${winners.length - 3} more`
                      : winners.map((w) => w.name).join(' & ')
                  }!`
                : 'Match Complete!'}
          </h1>

          {winners.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-4">
              {winners.slice(0, 6).map((w) => (
                <div
                  key={w.playerId}
                  className="flex flex-col items-center gap-1.5 animate-pop-in"
                >
                  <div className="p-1 rounded-3xl bg-gradient-to-b from-[#FFD45A] to-[#FF8A3D] shadow-[0_0_28px_rgba(255,201,71,0.45)]">
                    <AvatarArt avatarId={w.avatarId} size={76} className="rounded-2xl" />
                  </div>
                  <span className="font-display text-xl text-[#FFC947]">
                    {formatMetricValue(game.kind, w)}
                  </span>
                  {w.secondaryMetric && (
                    <span className="text-xs font-bold text-[#B9B4D9]">
                      {w.secondaryMetric}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Full Standings */}
          <div
            className={
              isDense
                ? 'w-full grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 text-left mt-1'
                : 'w-full max-w-3xl grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left mt-1'
            }
          >
            {game.players.map((p, idx) => (
              <div
                key={p.playerId}
                className={`rounded-2xl bg-[#16132E]/90 border border-white/10 flex items-center justify-between gap-2 ${
                  isDense ? 'px-2.5 py-2' : 'px-3.5 py-2.5'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`font-display text-[#9A93C2] shrink-0 ${isDense ? 'text-xs w-5' : 'text-sm w-6'}`}>
                    #{idx + 1}
                  </span>
                  <AvatarArt
                    avatarId={p.avatarId}
                    size={isDense ? 28 : 34}
                    className="rounded-lg shrink-0"
                  />
                  <div className="min-w-0">
                    <div className={`font-bold text-white truncate ${isDense ? 'text-xs' : 'text-sm'}`}>
                      {p.name}
                    </div>
                    <div className="text-[10px] text-[#9A93C2] flex items-center gap-1.5 truncate">
                      {p.secondaryMetric && <span className="truncate">{p.secondaryMetric}</span>}
                      {p.maxLives > 0 && <Hearts lives={p.lives} maxLives={p.maxLives} />}
                    </div>
                  </div>
                </div>
                <span className={`font-display text-[#FFC947] shrink-0 ${isDense ? 'text-sm' : 'text-base'}`}>
                  {formatMetricValue(game.kind, p)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              id="benchmark-host-play-again-btn"
              type="button"
              onClick={handlePlayAgain}
              className="btn-tactile btn-primary-mint rounded-2xl px-7 py-3.5 text-base sm:text-lg"
            >
              PLAY AGAIN
            </button>
            <button
              type="button"
              onClick={onBackToVoting}
              className="btn-tactile btn-primary-gold rounded-2xl px-6 py-3.5 text-base"
            >
              Vote Next Minigame
            </button>
            <button
              type="button"
              onClick={onBackToLobby}
              className="btn-tactile btn-secondary rounded-2xl px-6 py-3.5 text-base"
            >
              Back to Lobby
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function LeaderboardGrid({
  gameKind,
  players,
}: {
  gameKind: NonNullable<HostMinigameProps['room']['benchmark']>['kind'];
  players: BenchmarkPlayerState[];
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
      {players.map((p, idx) => (
        <div
          key={p.playerId}
          className={`rounded-2xl p-3 border flex items-center justify-between gap-2 transition-all ${
            p.finished
              ? 'bg-[#141127]/70 border-white/8 opacity-65'
              : idx === 0 && (p.bestMetric ?? 0) > 0
                ? 'bg-[#FFC947]/12 border-[#FFC947]/50'
                : 'arcade-card'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AvatarArt avatarId={p.avatarId} size={36} className="rounded-xl shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-extrabold text-[#9A93C2]">#{idx + 1}</span>
                <span className="text-sm font-bold text-white truncate">{p.name}</span>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                {p.maxLives > 0 && <Hearts lives={p.lives} maxLives={p.maxLives} />}
                {p.secondaryMetric && (
                  <span className="text-[11px] font-semibold text-[#9A93C2] truncate">
                    {p.secondaryMetric}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="font-display text-sm sm:text-base text-[#FFC947] tabular-nums">
              {formatMetricValue(gameKind, p)}
            </div>
            {p.finished && (
              <span className="text-[10px] font-extrabold text-[#9A93C2]">DONE</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
