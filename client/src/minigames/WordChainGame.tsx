import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type {
  WordChainPlayerState,
  WordChainPrompt,
  WordChainState,
} from '@friends-box/shared';
import { AvatarArt } from '../components/AvatarArt';
import { getSocket } from '../lib/socket';
import { playSfx } from '../lib/audio';
import type {
  HostMinigameProps,
  PlayerMinigameProps,
} from './EmptyMinigameShell';

/**
 * Computes a smooth, clock-skew-corrected countdown for the current phase.
 */
function usePhaseTimer(game: WordChainState | null): {
  remainingMs: number;
  progress: number;
} {
  const offsetRef = useRef<number>(0);

  useEffect(() => {
    if (!game) return;
    offsetRef.current = game.serverNow - Date.now();
  }, [game?.serverNow, game?.phase, game?.roundNumber]);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!game || game.phase === 'game_over' || game.phaseDurationMs <= 0) {
      return;
    }
    let rafId = 0;
    const tick = () => {
      setNowMs(Date.now());
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [game?.phase, game?.phaseEndsAt, game?.phaseDurationMs]);

  if (!game || game.phaseDurationMs <= 0) {
    return { remainingMs: 0, progress: 0 };
  }

  const syncedNow = nowMs + offsetRef.current;
  const remainingMs = Math.max(0, game.phaseEndsAt - syncedNow);
  const progress = Math.max(0, Math.min(1, remainingMs / game.phaseDurationMs));
  return { remainingMs, progress };
}

function vibrate(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported devices
  }
}

function formatSeconds(ms: number): string {
  return (ms / 1000).toFixed(1);
}

function Hearts({
  lives,
  maxLives,
  size = 'md',
}: {
  lives: number;
  maxLives: number;
  size?: 'sm' | 'md';
}) {
  const cls = size === 'sm' ? 'text-xs' : 'text-sm sm:text-base';
  return (
    <span
      className={`inline-flex items-center gap-0.5 ${cls}`}
      aria-label={`${lives} of ${maxLives} lives remaining`}
    >
      {Array.from({ length: maxLives }).map((_, i) => (
        <span
          key={i}
          className={
            i < lives
              ? 'text-[#FF5C8A] drop-shadow-[0_0_6px_rgba(255,92,138,0.65)]'
              : 'text-white/18'
          }
        >
          ♥
        </span>
      ))}
    </span>
  );
}

function FuseBar({
  progress,
  remainingMs,
  compact = false,
}: {
  progress: number;
  remainingMs: number;
  compact?: boolean;
}) {
  const urgent = remainingMs > 0 && remainingMs <= 3500;
  const warning = remainingMs > 3500 && remainingMs <= 6500;

  const barGradient = urgent
    ? 'linear-gradient(90deg, #ff3b6b 0%, #ff7a3d 100%)'
    : warning
      ? 'linear-gradient(90deg, #ff8a3d 0%, #ffc947 100%)'
      : 'linear-gradient(90deg, #4ea8ff 0%, #2ceaa3 100%)';

  return (
    <div className="w-full flex items-center gap-3">
      <div
        className={`relative flex-1 rounded-full bg-[#120F24] border border-white/12 overflow-hidden ${
          compact ? 'h-3' : 'h-4 sm:h-5'
        }`}
      >
        <div
          className="h-full rounded-full transition-[background] duration-200 relative"
          style={{
            width: `${Math.max(0, Math.min(100, progress * 100))}%`,
            background: barGradient,
            boxShadow: urgent ? '0 0 18px rgba(255,92,138,0.85)' : undefined,
          }}
        >
          {progress > 0.03 && (
            <span
              className={`absolute right-0 top-1/2 -translate-y-1/2 rounded-full bg-white ${
                urgent ? 'w-3.5 h-3.5 shadow-[0_0_12px_#fff]' : 'w-2.5 h-2.5'
              }`}
            />
          )}
        </div>
      </div>
      <span
        className={`font-display font-bold tabular-nums min-w-[3.4rem] text-right ${
          compact ? 'text-base' : 'text-lg sm:text-2xl'
        } ${urgent ? 'text-[#FF5C8A] animate-pulse' : 'text-white'}`}
      >
        {formatSeconds(remainingMs)}s
      </span>
    </div>
  );
}

function promptAccent(prompt: WordChainPrompt): {
  border: string;
  bg: string;
  pillBg: string;
  pillText: string;
} {
  switch (prompt.kind) {
    case 'math':
      return {
        border: 'border-[#FFC947]/55',
        bg: 'from-[#3A2B16]/80 via-[#242044]/95 to-[#1A1634]/95',
        pillBg: 'bg-[#FFC947]/20 border-[#FFC947]/50',
        pillText: 'text-[#FFD978]',
      };
    case 'chaos_cluster':
      return {
        border: 'border-[#A970FF]/60',
        bg: 'from-[#341E52]/85 via-[#242044]/95 to-[#1A1634]/95',
        pillBg: 'bg-[#A970FF]/20 border-[#A970FF]/55',
        pillText: 'text-[#D8BFFF]',
      };
    case 'chaos_length':
      return {
        border: 'border-[#FF8A3D]/60',
        bg: 'from-[#42221B]/85 via-[#242044]/95 to-[#1A1634]/95',
        pillBg: 'bg-[#FF8A3D]/20 border-[#FF8A3D]/55',
        pillText: 'text-[#FFC194]',
      };
    case 'last_letter':
    default:
      return {
        border: 'border-[#4EA8FF]/55',
        bg: 'from-[#182B4B]/85 via-[#242044]/95 to-[#1A1634]/95',
        pillBg: 'bg-[#4EA8FF]/20 border-[#4EA8FF]/50',
        pillText: 'text-[#9CD1FF]',
      };
  }
}

function ChainWordTiles({
  word,
  highlightLast = true,
  size = 'lg',
}: {
  word: string;
  highlightLast?: boolean;
  size?: 'sm' | 'lg';
}) {
  const letters = word.toUpperCase().split('');
  const tileClass =
    size === 'sm'
      ? 'w-8 h-9 text-lg rounded-lg'
      : 'w-10 h-12 sm:w-14 sm:h-16 text-2xl sm:text-4xl rounded-xl sm:rounded-2xl';

  return (
    <div className="inline-flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
      {letters.map((ch, idx) => {
        const isLast = highlightLast && idx === letters.length - 1;
        return (
          <span
            key={`${ch}-${idx}`}
            className={`code-tile inline-flex items-center justify-center ${tileClass} ${
              isLast
                ? 'bg-gradient-to-b from-[#FFD45A] to-[#FF8A3D] scale-110 ring-2 ring-[#FFC947]/70'
                : 'bg-gradient-to-b from-[#3A346B] to-[#252049]'
            }`}
          >
            {ch}
          </span>
        );
      })}
    </div>
  );
}

// ============================================================================
// HOST TV VIEW
// ============================================================================

export function WordChainHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.wordChain;
  const { remainingMs, progress } = usePhaseTimer(game);
  const [typingIds, setTypingIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const socket = getSocket();
    const onTyping = ({ playerId, isTyping }: { playerId: string; isTyping: boolean }) => {
      setTypingIds((prev) => {
        if (Boolean(prev[playerId]) === isTyping) return prev;
        return { ...prev, [playerId]: isTyping };
      });
    };
    socket.on('word_chain:typing_state', onTyping);
    return () => {
      socket.off('word_chain:typing_state', onTyping);
    };
  }, []);

  useEffect(() => {
    if (game?.phase !== 'active') setTypingIds({});
  }, [game?.phase, game?.roundNumber]);

  function handlePlayAgain() {
    getSocket().emit('word_chain:play_again');
  }

  const winners = useMemo(() => {
    if (!game) return [];
    const winSet = new Set(game.winnerIds);
    return game.players.filter((p) => winSet.has(p.playerId));
  }, [game]);

  const sortedLeaderboard = useMemo(() => {
    if (!game) return [];
    return [...game.players].sort((a, b) => {
      const aWin = game.winnerIds.includes(a.playerId) ? 1 : 0;
      const bWin = game.winnerIds.includes(b.playerId) ? 1 : 0;
      if (bWin !== aWin) return bWin - aWin;
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (b.lives !== a.lives) return b.lives - a.lives;
      return b.score - a.score;
    });
  }, [game]);

  if (!game) {
    return (
      <div className="w-full max-w-4xl mx-auto arcade-panel rounded-3xl p-8 text-center">
        <p className="text-[#C7C2E6] font-semibold">Starting Word Chain…</p>
      </div>
    );
  }

  const alivePlayers = game.players.filter((p) => !p.eliminated);
  const lockedInSet = new Set(game.lockedInPlayerIds);
  const lastSummary = game.lastRoundSummary;
  const isDense = game.players.length > 8;

  const countdownSec = Math.max(1, Math.ceil(remainingMs / 1000));

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col gap-4 sm:gap-5 animate-pop-in">
      {/* Top Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#4EA8FF]/18 border border-[#4EA8FF]/45 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.14em] text-[#9CD1FF]">
            Word Chain Rush
          </span>
          {game.roundNumber > 0 && (
            <span className="rounded-full bg-[#242044] border border-white/12 px-3.5 py-1 text-xs font-bold text-white">
              ROUND {game.roundNumber}
            </span>
          )}
          <span className="rounded-full bg-[#242044] border border-white/12 px-3.5 py-1 text-xs font-semibold text-[#B9B4D9]">
            {alivePlayers.length} alive • {game.usedWordCount} words claimed
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            id="wc-host-vote-next-btn"
            type="button"
            onClick={onBackToVoting}
            className="btn-tactile btn-secondary rounded-full px-3.5 py-1.5 text-xs"
          >
            Switch Game
          </button>
          <button
            id="wc-host-lobby-btn"
            type="button"
            onClick={onBackToLobby}
            className="btn-tactile btn-secondary rounded-full px-3.5 py-1.5 text-xs"
          >
            Lobby
          </button>
        </div>
      </div>

      {/* Main Stage Card */}
      {game.players.length === 0 ? (
        <div className="arcade-panel rounded-3xl p-8 text-center flex flex-col items-center gap-4">
          <h1 className="font-display text-3xl text-white m-0">
            Waiting for Players to Join!
          </h1>
          <p className="text-[#B9B4D9] max-w-md m-0">
            Have at least 1 phone join room <strong className="text-[#FFC947]">{room.code}</strong>, then hit Play Again or return to the lobby.
          </p>
          <div className="flex gap-3 mt-2">
            <button
              type="button"
              onClick={handlePlayAgain}
              className="btn-tactile btn-primary-mint rounded-2xl px-6 py-3 text-base"
            >
              Restart Match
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
        <div className="arcade-panel rounded-3xl p-6 sm:p-10 text-center flex flex-col items-center gap-5 border-[#4EA8FF]/45">
          <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#FFC947]">
            Thumbs on Keyboards!
          </span>
          <div className="font-display text-6xl sm:text-8xl text-white drop-shadow-[0_6px_0_rgba(10,8,24,0.8)] animate-pop-in">
            {countdownSec}
          </div>
          <div className="flex flex-col items-center gap-2">
            <span className="text-xs uppercase tracking-[0.16em] text-[#9A93C2] font-bold">
              Starting Word
            </span>
            <ChainWordTiles word={game.currentWord} highlightLast />
          </div>
          <p className="text-sm sm:text-base text-[#C7C2E6] max-w-xl m-0">
            {game.soloMode
              ? 'Solo Survival: beat the fuse through Word Chains, Chaos Prompts, and Math Blitz!'
              : 'Everyone types at once! Beat the fuse — the slowest player or anyone who misses loses a ♥.'}
          </p>
        </div>
      ) : game.phase === 'active' && game.prompt ? (
        (() => {
          const theme = promptAccent(game.prompt);
          return (
            <div
              className={`rounded-3xl p-6 sm:p-8 border-2 bg-gradient-to-b shadow-[0_20px_48px_rgba(7,5,19,0.5)] flex flex-col items-center gap-5 text-center ${theme.border} ${theme.bg}`}
            >
              <FuseBar progress={progress} remainingMs={remainingMs} />

              <span
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-1 text-xs sm:text-sm font-extrabold uppercase tracking-[0.18em] ${theme.pillBg} ${theme.pillText}`}
              >
                {game.prompt.kind === 'math'
                  ? '⚡ '
                  : game.prompt.kind === 'last_letter'
                    ? '🔗 '
                    : '🔥 '}
                {game.prompt.badge}
              </span>

              {game.prompt.kind === 'math' ? (
                <div className="py-2">
                  <div className="font-display text-5xl sm:text-7xl tracking-wide text-white drop-shadow-[0_5px_0_rgba(12,8,28,0.8)]">
                    {game.prompt.mathExpression}
                  </div>
                  <p className="text-sm sm:text-base text-[#FFD978] font-semibold mt-3 mb-0">
                    {game.prompt.instruction}
                  </p>
                </div>
              ) : game.prompt.kind === 'chaos_cluster' ? (
                <div className="flex flex-col items-center gap-3 py-1">
                  <div className="text-sm sm:text-base text-[#D8BFFF] font-semibold">
                    Any real English word containing:
                  </div>
                  <div className="code-tile rounded-2xl bg-gradient-to-b from-[#A970FF] to-[#6B35D9] px-7 py-3 text-5xl sm:text-6xl tracking-widest">
                    {game.prompt.requiredCluster}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 py-1">
                  <ChainWordTiles word={game.currentWord} highlightLast />
                  <div className="flex flex-wrap items-center justify-center gap-2 text-base sm:text-xl font-bold text-white mt-1">
                    <span>Start with</span>
                    <span className="inline-flex items-center justify-center rounded-xl bg-[#FFC947] text-[#1A132C] font-display px-3 py-0.5 text-xl sm:text-2xl">
                      {game.prompt.requiredStartLetter}
                    </span>
                    {game.prompt.kind === 'chaos_length' && game.prompt.minLength && (
                      <span className="rounded-xl bg-[#FF8A3D]/25 border border-[#FF8A3D]/60 text-[#FFC194] px-3 py-0.5 text-base sm:text-lg font-extrabold">
                        {game.prompt.minLength}+ LETTERS!
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <span className="rounded-full bg-black/35 border border-white/12 px-4 py-1.5 text-xs sm:text-sm font-bold text-[#2CEAA3]">
                  {game.lockedInPlayerIds.length} / {alivePlayers.length} LOCKED IN
                </span>
                <span className="text-xs text-[#9A93C2]">
                  Answers stay hidden until the round ends!
                </span>
              </div>
            </div>
          );
        })()
      ) : game.phase === 'round_result' && lastSummary ? (
        <div className="arcade-panel rounded-3xl p-5 sm:p-7 flex flex-col gap-4 border-white/18">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#FFC947]">
                Round {lastSummary.roundNumber} Results
              </span>
              <h2 className="font-display text-2xl sm:text-3xl text-white m-0 mt-0.5">
                {lastSummary.prompt.kind === 'math'
                  ? `${lastSummary.prompt.mathExpression?.replace('?', String(lastSummary.mathAnswer ?? ''))}`
                  : lastSummary.nextChainWord
                    ? `Next Chain Word: ${lastSummary.nextChainWord}`
                    : 'Nobody Locked In!'}
              </h2>
            </div>
            <div className="text-xs font-bold text-[#9A93C2] rounded-full bg-white/6 border border-white/10 px-3.5 py-1.5">
              Next round in {Math.max(1, Math.ceil(remainingMs / 1000))}s…
            </div>
          </div>

          {lastSummary.submissions.length > 0 ? (
            <div
              className={`grid ${
                isDense
                  ? 'grid-cols-2 lg:grid-cols-4 gap-2'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5'
              }`}
            >
              {lastSummary.submissions.map((sub) => {
                const reason = lastSummary.lossReasons[sub.playerId];
                const isFastest =
                  lastSummary.fastestPlayerId === sub.playerId &&
                  lastSummary.submissions.length > 1;
                return (
                  <div
                    key={sub.playerId}
                    className={`rounded-2xl border flex items-center justify-between gap-2 animate-pop-in ${
                      isDense ? 'p-2' : 'p-3 gap-3'
                    } ${
                      reason === 'slowest'
                        ? 'bg-[#FF5C8A]/14 border-[#FF5C8A]/55'
                        : isFastest
                          ? 'bg-[#2CEAA3]/12 border-[#2CEAA3]/50'
                          : 'bg-[#171430]/90 border-white/10'
                    }`}
                  >
                    <div className={`flex items-center min-w-0 ${isDense ? 'gap-2' : 'gap-2.5'}`}>
                      <AvatarArt
                        avatarId={sub.avatarId}
                        size={isDense ? 26 : 36}
                        className="rounded-xl shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className={`font-bold text-[#B9B4D9] truncate ${isDense ? 'text-[11px]' : 'text-xs'}`}>
                            #{sub.rank} {sub.playerName}
                          </span>
                          {isFastest && (
                            <span className="text-[9px] font-extrabold rounded-full bg-[#2CEAA3] text-[#0D211B] px-1.5 py-0.5 shrink-0">
                              FAST
                            </span>
                          )}
                          {reason === 'slowest' && (
                            <span className="text-[9px] font-extrabold rounded-full bg-[#FF5C8A] text-white px-1.5 py-0.5 shrink-0">
                              -1♥
                            </span>
                          )}
                        </div>
                        <div className={`font-display text-white tracking-wide truncate ${isDense ? 'text-sm' : 'text-lg'}`}>
                          {sub.answer}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`font-bold text-[#9CD1FF] tabular-nums ${isDense ? 'text-[10px]' : 'text-xs'}`}>
                        {formatSeconds(sub.elapsedMs)}s
                      </div>
                      <div className={`font-extrabold text-[#2CEAA3] ${isDense ? 'text-[10px]' : 'text-xs'}`}>
                        +{sub.pointsAwarded}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl bg-[#FF5C8A]/12 border border-[#FF5C8A]/40 p-4 text-center text-sm font-bold text-[#FFC2D3]">
              BOOM! Everyone ran out of time and lost a ♥!
            </div>
          )}

          {lastSummary.lostLifeIds.some((id) => lastSummary.lossReasons[id] === 'timeout') && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#FF5C8A]">
                Timed Out (-1♥):
              </span>
              {lastSummary.lostLifeIds
                .filter((id) => lastSummary.lossReasons[id] === 'timeout')
                .map((id) => {
                  const p = game.players.find((pl) => pl.playerId === id);
                  if (!p) return null;
                  return (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5C8A]/18 border border-[#FF5C8A]/45 pl-1 pr-2.5 py-0.5 text-xs font-bold text-[#FFD0DE]"
                    >
                      <AvatarArt avatarId={p.avatarId} size={20} className="rounded-full" />
                      {p.name}
                    </span>
                  );
                })}
            </div>
          )}
        </div>
      ) : (
        /* Game Over Podium */
        <div className="arcade-panel rounded-3xl p-6 sm:p-8 text-center flex flex-col items-center gap-5 border-[#FFC947]/55">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC947]/20 border border-[#FFC947]/50 px-4 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-[#FFD978]">
            {game.soloMode ? 'Solo Run Complete' : 'Match Complete'}
          </span>

          <h1 className="font-display text-3xl sm:text-5xl text-white m-0">
            {winners.length === 1
              ? game.soloMode
                ? `${winners[0].name} Survived ${game.roundNumber} Round${game.roundNumber === 1 ? '' : 's'}!`
                : `${winners[0].name} Wins!`
              : winners.length > 1
                ? `Tie Champions: ${
                    winners.length > 3
                      ? `${winners
                          .slice(0, 3)
                          .map((w) => w.name)
                          .join(', ')} +${winners.length - 3} more`
                      : winners.map((w) => w.name).join(' & ')
                  }!`
                : 'Game Over!'}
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
                  <span className="font-display text-lg text-[#FFC947]">
                    {w.score.toLocaleString()} pts
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Standings */}
          <div
            className={
              isDense
                ? 'w-full grid grid-cols-2 lg:grid-cols-4 gap-2 text-left mt-1'
                : 'w-full max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left mt-1'
            }
          >
            {sortedLeaderboard.map((p, idx) => (
              <div
                key={p.playerId}
                className={`rounded-2xl bg-[#16132E]/90 border border-white/10 flex items-center justify-between gap-2 ${
                  isDense ? 'px-2.5 py-2' : 'px-3.5 py-2.5'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`font-display text-[#9A93C2] shrink-0 ${isDense ? 'text-xs w-5' : 'text-sm w-5'}`}>
                    #{idx + 1}
                  </span>
                  <AvatarArt
                    avatarId={p.avatarId}
                    size={isDense ? 26 : 32}
                    className="rounded-lg shrink-0"
                  />
                  <div className="min-w-0">
                    <div className={`font-bold text-white truncate ${isDense ? 'text-xs' : 'text-sm'}`}>
                      {p.name}
                    </div>
                    <div className="text-[10px] text-[#9A93C2] truncate">
                      {p.wordsSubmitted} solved
                      {p.fastestMs !== null ? ` • ${formatSeconds(p.fastestMs)}s` : ''}
                    </div>
                  </div>
                </div>
                <span className={`font-display text-[#FFC947] shrink-0 ${isDense ? 'text-sm' : 'text-base'}`}>
                  {p.score.toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              id="wc-host-play-again-btn"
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

      {/* Recent Chain Trail */}
      {game.chainHistory.length > 0 && game.phase !== 'game_over' && (
        <div className="rounded-2xl bg-[#181432]/85 border border-white/10 px-4 py-2.5 flex items-center gap-2 overflow-x-auto">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#8D87B5] shrink-0">
            Chain:
          </span>
          {game.chainHistory.slice(-8).map((entry, idx, arr) => (
            <div key={`${entry.roundNumber}-${entry.word}-${idx}`} className="flex items-center gap-2 shrink-0">
              <span
                className={`rounded-lg px-2.5 py-0.5 text-xs font-extrabold tracking-wider ${
                  idx === arr.length - 1
                    ? 'bg-[#FFC947]/20 border border-[#FFC947]/50 text-[#FFD978]'
                    : 'bg-white/7 text-[#D6D2F0]'
                }`}
              >
                {entry.word}
              </span>
              {idx < arr.length - 1 && (
                <span className="text-[#6F6899] text-xs">→</span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Live 16-Player Roster (hidden during round_result when >8 players to avoid duplicating results grid) */}
      {game.players.length > 0 &&
        game.phase !== 'game_over' &&
        !(game.phase === 'round_result' && isDense) && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-2.5">
          {game.players.map((p: WordChainPlayerState) => {
            const isLocked = game.phase === 'active' && lockedInSet.has(p.playerId);
            const lostThisRound =
              game.phase === 'round_result' &&
              Boolean(lastSummary?.lostLifeIds.includes(p.playerId));

            return (
              <div
                key={p.playerId}
                className={`rounded-2xl p-3 border transition-all flex items-center justify-between gap-2.5 ${
                  p.eliminated
                    ? 'bg-[#141127]/65 border-white/6 opacity-45 grayscale-[40%]'
                    : lostThisRound
                      ? 'bg-[#FF5C8A]/18 border-[#FF5C8A]/65 animate-shake'
                      : isLocked
                        ? 'bg-[#2CEAA3]/14 border-[#2CEAA3]/60 shadow-[0_0_18px_rgba(44,234,163,0.18)]'
                        : 'arcade-card'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarArt
                    avatarId={p.avatarId}
                    size={38}
                    className="rounded-xl shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-white truncate">
                        {p.name}
                      </span>
                      {p.streak >= 2 && !p.eliminated && (
                        <span className="text-[10px] font-extrabold text-[#FFC947]">
                          🔥{p.streak}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Hearts lives={p.lives} maxLives={p.maxLives} size="sm" />
                      <span className="text-[11px] font-bold text-[#9A93C2] tabular-nums">
                        {p.score}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  {p.eliminated ? (
                    <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px] font-extrabold text-[#9A93C2]">
                      OUT
                    </span>
                  ) : isLocked ? (
                    <span className="rounded-full bg-[#2CEAA3] text-[#0D211B] px-2 py-0.5 text-[10px] font-extrabold">
                      LOCKED ✓
                    </span>
                  ) : lostThisRound ? (
                    <span className="rounded-full bg-[#FF5C8A] text-white px-2 py-0.5 text-[10px] font-extrabold">
                      -1 ♥
                    </span>
                  ) : game.phase === 'active' && typingIds[p.playerId] ? (
                    <span className="rounded-full bg-[#4EA8FF]/20 border border-[#4EA8FF]/45 px-2 py-0.5 text-[10px] font-extrabold text-[#9AD0FF] animate-pulse">
                      ✍️ typing…
                    </span>
                  ) : game.phase === 'active' ? (
                    <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#FFC947] animate-pulse" />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// MOBILE PHONE CONTROLLER VIEW
// ============================================================================

export function WordChainPlayerView({
  room,
  me,
  onVipBackToVoting,
  onVipBackToLobby,
}: PlayerMinigameProps) {
  const game = room.wordChain;
  const { remainingMs, progress } = usePhaseTimer(game);

  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [myAccepted, setMyAccepted] = useState<{
    round: number;
    answer: string;
    rank: number;
    pointsAwarded: number;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) {
        window.clearTimeout(typingTimerRef.current);
      }
    };
  }, []);

  // Clear input & focus automatically at the start of every active round
  useEffect(() => {
    if (!game) return;
    if (game.phase === 'active') {
      setInput('');
      setError(null);
      setSubmitting(false);
      // Small delay helps mobile browsers focus reliably on phase transitions
      const id = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(id);
    }
    if (game.phase === 'countdown' || game.phase === 'game_over') {
      setInput('');
      setError(null);
      setMyAccepted(null);
    }
  }, [game?.phase, game?.roundNumber]);

  // Trigger subtle haptic alert if player lost a life on round result
  useEffect(() => {
    if (
      game?.phase === 'round_result' &&
      game.lastRoundSummary?.lostLifeIds.includes(me.id)
    ) {
      vibrate([80, 50, 120]);
    }
  }, [game?.phase, game?.roundNumber, game?.lastRoundSummary, me.id]);

  if (!game) {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-6 text-center">
        <p className="text-sm text-[#C7C2E6]">Syncing Word Chain…</p>
      </div>
    );
  }

  const myState = game.players.find((p) => p.playerId === me.id) ?? null;
  const isEliminated = !myState || myState.eliminated;
  const isLockedIn = game.lockedInPlayerIds.includes(me.id);
  const aliveCount = game.players.filter((p) => !p.eliminated).length;
  const isMath = game.prompt?.kind === 'math';

  function notifyTyping(nextVal: string) {
    const socket = getSocket();
    if (typingTimerRef.current) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (nextVal.trim().length > 0) {
      socket.emit('word_chain:typing', { isTyping: true });
      typingTimerRef.current = window.setTimeout(() => {
        socket.emit('word_chain:typing', { isTyping: false });
      }, 1600);
    } else {
      socket.emit('word_chain:typing', { isTyping: false });
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!game || game.phase !== 'active' || isEliminated || isLockedIn || submitting) {
      return;
    }
    notifyTyping('');

    const trimmed = input.trim();
    if (!trimmed) {
      setError(isMath ? 'Type a number!' : 'Type a word!');
      setShakeKey((k) => k + 1);
      vibrate(40);
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setError(null);

    getSocket().emit('word_chain:submit', { answer: trimmed }, (res) => {
      setSubmitting(false);
      if (!res || !res.ok) {
        setError(res?.error ?? 'Try another answer!');
        setShakeKey((k) => k + 1);
        playSfx('wrong');
        vibrate([35, 30, 35]);
        inputRef.current?.focus();
        inputRef.current?.select();
        return;
      }
      playSfx('correct');
      vibrate(25);
      setMyAccepted({
        round: game.roundNumber,
        answer: res.data.acceptedAnswer,
        rank: res.data.rank,
        pointsAwarded: res.data.pointsAwarded,
      });
    });
  }

  function handleVipPlayAgain() {
    getSocket().emit('word_chain:play_again');
  }

  // Live helper preview on word inputs
  const cleanedDraft = input.trim().toUpperCase();
  const minLen = game.prompt?.minLength ?? 3;
  const startMatches =
    !game.prompt?.requiredStartLetter ||
    cleanedDraft.startsWith(game.prompt.requiredStartLetter);
  const clusterMatches =
    !game.prompt?.requiredCluster ||
    cleanedDraft.includes(game.prompt.requiredCluster);
  const lenMatches = cleanedDraft.length >= minLen;

  const lastSummary = game.lastRoundSummary;
  const myRoundSubmission = lastSummary?.submissions.find(
    (s) => s.playerId === me.id
  );
  const myLossReason = lastSummary?.lossReasons[me.id];
  const isWinner = game.winnerIds.includes(me.id);

  return (
    <div className="w-full max-w-md mx-auto flex-1 flex flex-col justify-between gap-3 pb-2 safe-bottom animate-pop-in">
      {/* Compact Player HUD */}
      <div className="flex flex-col gap-2">
        <div className="rounded-2xl bg-[#1D1938]/95 border border-white/12 px-3.5 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {myState ? (
              <Hearts lives={myState.lives} maxLives={myState.maxLives} />
            ) : (
              <span className="text-xs font-bold text-[#9A93C2]">SPECTATOR</span>
            )}
            {myState && myState.streak >= 2 && !myState.eliminated && (
              <span className="rounded-full bg-[#FFC947]/18 border border-[#FFC947]/45 px-2 py-0.5 text-[10px] font-extrabold text-[#FFD978]">
                🔥{myState.streak}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5 text-xs font-bold">
            {game.roundNumber > 0 && (
              <span className="text-[#9A93C2]">R{game.roundNumber}</span>
            )}
            {myState && (
              <span className="font-display text-sm text-[#FFC947]">
                {myState.score} pts
              </span>
            )}
          </div>
        </div>

        {game.phase === 'active' && (
          <FuseBar progress={progress} remainingMs={remainingMs} compact />
        )}
      </div>

      {/* Main Phone Interactive Area */}
      <div className="flex-1 flex flex-col justify-center">
        {game.phase === 'countdown' && (
          <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-4">
            <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#FFC947]">
              Get Ready!
            </span>
            <div className="font-display text-7xl text-white">
              {Math.max(1, Math.ceil(remainingMs / 1000))}
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <span className="text-[11px] uppercase tracking-widest text-[#9A93C2] font-bold">
                Starting Word
              </span>
              <ChainWordTiles word={game.currentWord} highlightLast size="sm" />
            </div>
            <p className="text-xs text-[#C7C2E6] m-0">
              {game.soloMode
                ? 'Type fast before the fuse blows!'
                : 'Everyone races at once — don’t be last!'}
            </p>
          </div>
        )}

        {game.phase === 'active' && game.prompt && (
          isEliminated ? (
            <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-3">
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-extrabold uppercase tracking-widest text-[#B9B4D9]">
                Eliminated • Spectating
              </span>
              <h2 className="font-display text-2xl text-white m-0">
                {game.prompt.kind === 'math'
                  ? game.prompt.mathExpression
                  : game.prompt.instruction}
              </h2>
              <p className="text-xs text-[#9A93C2] m-0">
                {game.lockedInPlayerIds.length} / {aliveCount} players locked in
              </p>
            </div>
          ) : isLockedIn ? (
            <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-3 border-[#2CEAA3]/55">
              <span className="rounded-full bg-[#2CEAA3]/20 border border-[#2CEAA3]/55 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-[#2CEAA3]">
                Locked In!
                {myAccepted?.round === game.roundNumber ? ` #${myAccepted.rank}` : ''}
              </span>
              {myAccepted?.round === game.roundNumber && (
                <>
                  <div className="font-display text-4xl text-white tracking-wide">
                    {myAccepted.answer}
                  </div>
                  <div className="text-sm font-extrabold text-[#FFC947]">
                    +{myAccepted.pointsAwarded} pts
                  </div>
                </>
              )}
              <p className="text-xs text-[#B9B4D9] m-0 mt-1">
                Waiting on {Math.max(0, aliveCount - game.lockedInPlayerIds.length)}{' '}
                more player{aliveCount - game.lockedInPlayerIds.length === 1 ? '' : 's'}…
              </p>
            </div>
          ) : (
            (() => {
              const theme = promptAccent(game.prompt);
              return (
                <form
                  onSubmit={handleSubmit}
                  className={`rounded-3xl p-5 border-2 bg-gradient-to-b flex flex-col gap-4 ${theme.border} ${theme.bg}`}
                >
                  <div className="text-center flex flex-col items-center gap-2">
                    <span
                      className={`rounded-full border px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.16em] ${theme.pillBg} ${theme.pillText}`}
                    >
                      {game.prompt.badge}
                    </span>

                    {game.prompt.kind === 'math' ? (
                      <div className="font-display text-4xl sm:text-5xl text-white tracking-wide py-1">
                        {game.prompt.mathExpression}
                      </div>
                    ) : game.prompt.kind === 'chaos_cluster' ? (
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-xs font-semibold text-[#D8BFFF]">
                          Word containing:
                        </span>
                        <span className="code-tile rounded-xl bg-gradient-to-b from-[#A970FF] to-[#6B35D9] px-5 py-1.5 text-3xl tracking-widest">
                          {game.prompt.requiredCluster}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-xs font-semibold text-[#B9B4D9]">
                          Chain from <strong className="text-white">{game.currentWord}</strong>
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">Start with</span>
                          <span className="code-tile rounded-xl bg-gradient-to-b from-[#FFD45A] to-[#FF8A3D] px-3.5 py-1 text-3xl">
                            {game.prompt.requiredStartLetter}
                          </span>
                          {game.prompt.kind === 'chaos_length' && (
                            <span className="rounded-lg bg-[#FF8A3D]/25 border border-[#FF8A3D]/60 px-2.5 py-1 text-xs font-extrabold text-[#FFC194]">
                              {minLen}+ chars
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div key={shakeKey} className={error ? 'animate-shake' : ''}>
                    <input
                      ref={inputRef}
                      id="wc-player-answer-input"
                      type="text"
                      inputMode={isMath ? 'numeric' : 'text'}
                      pattern={isMath ? '[0-9]*' : undefined}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize={isMath ? 'off' : 'characters'}
                      spellCheck={false}
                      enterKeyHint="send"
                      maxLength={isMath ? 8 : 24}
                      value={input}
                      onChange={(e) => {
                        setInput(e.target.value);
                        notifyTyping(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder={
                        isMath
                          ? 'Type answer…'
                          : game.prompt.requiredStartLetter
                            ? `${game.prompt.requiredStartLetter}…`
                            : 'Type word…'
                      }
                      className={`w-full rounded-2xl bg-[#120F26] border-2 px-4 py-4 text-center font-display text-2xl sm:text-3xl text-white uppercase tracking-wider focus:outline-none ${
                        error
                          ? 'border-[#FF5C8A]'
                          : 'border-white/20 focus:border-[#2CEAA3]'
                      }`}
                    />
                  </div>

                  {/* Live word checklist badges */}
                  {!isMath && cleanedDraft.length > 0 && !error && (
                    <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold">
                      {game.prompt.requiredStartLetter && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 ${
                            startMatches
                              ? 'bg-[#2CEAA3]/20 text-[#2CEAA3]'
                              : 'bg-[#FF5C8A]/20 text-[#FF9CB8]'
                          }`}
                        >
                          {startMatches ? '✓' : '✗'} Starts with {game.prompt.requiredStartLetter}
                        </span>
                      )}
                      {game.prompt.requiredCluster && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 ${
                            clusterMatches
                              ? 'bg-[#2CEAA3]/20 text-[#2CEAA3]'
                              : 'bg-[#FF5C8A]/20 text-[#FF9CB8]'
                          }`}
                        >
                          {clusterMatches ? '✓' : '✗'} Has "{game.prompt.requiredCluster}"
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 ${
                          lenMatches
                            ? 'bg-[#2CEAA3]/20 text-[#2CEAA3]'
                            : 'bg-white/10 text-[#B9B4D9]'
                        }`}
                      >
                        {cleanedDraft.length}/{minLen}+ letters
                      </span>
                    </div>
                  )}

                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl bg-[#FF5C8A]/20 border border-[#FF5C8A]/55 px-3 py-2 text-center text-xs font-extrabold text-[#FFD0DE]"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    id="wc-player-submit-btn"
                    type="submit"
                    disabled={submitting}
                    className="btn-tactile btn-primary-mint w-full rounded-2xl py-4 text-xl"
                  >
                    {submitting ? 'CHECKING…' : 'LOCK IN!'}
                  </button>
                </form>
              );
            })()
          )
        )}

        {game.phase === 'round_result' && lastSummary && (
          <div
            className={`arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-3 ${
              myLossReason
                ? 'border-[#FF5C8A]/65'
                : myRoundSubmission
                  ? 'border-[#2CEAA3]/55'
                  : 'border-white/15'
            }`}
          >
            {myLossReason === 'timeout' ? (
              <>
                <span className="rounded-full bg-[#FF5C8A] text-white px-4 py-1 text-xs font-extrabold uppercase tracking-widest">
                  Time Out • -1 ♥
                </span>
                <h2 className="font-display text-3xl text-white m-0">BOOM!</h2>
                <p className="text-sm text-[#FFC2D3] m-0">
                  {myState && myState.lives > 0
                    ? `${myState.lives} ${myState.lives === 1 ? 'life' : 'lives'} left — stay sharp!`
                    : 'Out of lives! You’re spectating.'}
                </p>
              </>
            ) : myLossReason === 'slowest' ? (
              <>
                <span className="rounded-full bg-[#FF5C8A] text-white px-4 py-1 text-xs font-extrabold uppercase tracking-widest">
                  Slowest Finisher • -1 ♥
                </span>
                <h2 className="font-display text-3xl text-white m-0">TOO SLOW!</h2>
                <p className="text-sm text-[#FFC2D3] m-0">
                  You locked in <strong>{myRoundSubmission?.answer}</strong> in{' '}
                  {formatSeconds(myRoundSubmission?.elapsedMs ?? 0)}s, but everyone else beat you!
                </p>
              </>
            ) : myRoundSubmission ? (
              <>
                <span className="rounded-full bg-[#2CEAA3]/20 border border-[#2CEAA3]/50 text-[#2CEAA3] px-4 py-1 text-xs font-extrabold uppercase tracking-widest">
                  Safe! Rank #{myRoundSubmission.rank}
                </span>
                <div className="font-display text-3xl text-white">
                  {myRoundSubmission.answer}
                </div>
                <p className="text-sm font-bold text-[#FFC947] m-0">
                  +{myRoundSubmission.pointsAwarded} pts ({formatSeconds(myRoundSubmission.elapsedMs)}s)
                </p>
              </>
            ) : (
              <>
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[#B9B4D9]">
                  Round {lastSummary.roundNumber} Complete
                </span>
                <p className="text-sm text-[#C7C2E6] m-0">
                  {lastSummary.nextChainWord
                    ? `Next chain word: ${lastSummary.nextChainWord}`
                    : 'Get ready for the next round!'}
                </p>
              </>
            )}

            {lastSummary.prompt.kind === 'math' && lastSummary.mathAnswer !== undefined && (
              <div className="rounded-xl bg-[#FFC947]/15 border border-[#FFC947]/40 px-4 py-1.5 text-xs font-extrabold text-[#FFD978]">
                Answer: {lastSummary.mathAnswer}
              </div>
            )}

            <p className="text-xs text-[#9A93C2] m-0 mt-1">
              Next round in {Math.max(1, Math.ceil(remainingMs / 1000))}s…
            </p>
          </div>
        )}

        {game.phase === 'game_over' && (
          <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-4 border-[#FFC947]/55">
            <span className="rounded-full bg-[#FFC947]/20 border border-[#FFC947]/50 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-[#FFD978]">
              {isWinner ? (game.soloMode ? 'Run Complete' : 'Champion!') : 'Match Over'}
            </span>
            <h2 className="font-display text-3xl text-white m-0">
              {isWinner
                ? game.soloMode
                  ? `${game.roundNumber} Rounds!`
                  : 'YOU WON!'
                : 'Good Game!'}
            </h2>
            {myState && (
              <div className="w-full grid grid-cols-2 gap-2.5 text-center">
                <div className="rounded-2xl bg-[#15122C] border border-white/10 p-3">
                  <div className="text-[11px] uppercase tracking-wider text-[#9A93C2] font-bold">
                    Score
                  </div>
                  <div className="font-display text-2xl text-[#FFC947]">
                    {myState.score}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#15122C] border border-white/10 p-3">
                  <div className="text-[11px] uppercase tracking-wider text-[#9A93C2] font-bold">
                    Solved
                  </div>
                  <div className="font-display text-2xl text-[#2CEAA3]">
                    {myState.wordsSubmitted}
                  </div>
                </div>
              </div>
            )}

            {me.isVip ? (
              <div className="w-full flex flex-col gap-2.5 mt-1">
                <button
                  id="wc-vip-play-again-btn"
                  type="button"
                  onClick={handleVipPlayAgain}
                  className="btn-tactile btn-primary-mint w-full rounded-2xl py-4 text-lg"
                >
                  VIP: PLAY AGAIN
                </button>
                <button
                  type="button"
                  onClick={onVipBackToVoting}
                  className="btn-tactile btn-primary-gold w-full rounded-2xl py-3 text-sm"
                >
                  VIP: Vote Another Game
                </button>
                <button
                  type="button"
                  onClick={onVipBackToLobby}
                  className="btn-tactile btn-secondary w-full rounded-2xl py-2.5 text-xs"
                >
                  VIP: Return to Lobby
                </button>
              </div>
            ) : (
              <p className="text-xs text-[#9A93C2] m-0">
                Waiting for the Host or VIP to start the next match…
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
