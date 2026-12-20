import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  EdmontonTapPack,
  EdmontonTapPlayerState,
  EdmontonTapState,
} from '@friends-box/shared';
import { AvatarArt } from '../components/AvatarArt';
import { MinigameIcon } from '../components/MinigameIcon';
import { FullscreenToggleButton } from '../components/PartyEffects';
import { getSocket } from '../lib/socket';
import { playSfx } from '../lib/audio';
import type {
  HostMinigameProps,
  PlayerMinigameProps,
} from './EmptyMinigameShell';
import { EDMONTON_CENTER, EdmontonSlippyMap } from './EdmontonSlippyMap';

function useEdmontonTimer(game: EdmontonTapState | null): {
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
    if (!game || game.phase === 'game_over' || game.phaseDurationMs <= 0) return;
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

function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(2)} km`;
}

function vibrate(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported browsers
  }
}

// ============================================================================
// HOST TV VIEW
// ============================================================================

export function EdmontonTapHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.edmontonTap;
  const { remainingMs, progress } = useEdmontonTimer(game);

  const winners = useMemo(() => {
    if (!game) return [];
    const winSet = new Set(game.winnerIds);
    return game.players.filter((p) => winSet.has(p.playerId));
  }, [game]);

  function handlePlayAgain() {
    getSocket().emit('edmonton_tap:play_again');
  }

  function handleSelectPack(pack: EdmontonTapPack) {
    playSfx('click');
    getSocket().emit('edmonton_tap:set_pack', { pack });
  }

  if (!game) {
    return (
      <div className="w-full max-w-4xl mx-auto arcade-panel rounded-3xl p-8 text-center">
        <p className="text-[#C7C2E6] font-semibold">Loading YEG Map Tap…</p>
      </div>
    );
  }

  const countdownSec = Math.max(1, Math.ceil(remainingMs / 1000));
  const timerSec = Math.ceil(remainingMs / 1000);
  const reveal = game.lastReveal;
  const lockedCount = game.players.filter((p) => p.lockedInCurrentRound).length;
  const isDense = game.players.length > 8;

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col gap-4 sm:gap-5 animate-pop-in">
      {/* Top Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#38BDF8]/18 border border-[#38BDF8]/50 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.14em] text-[#7DD3FC]">
            <MinigameIcon id="edmonton-tap" size={18} />
            YEG Map Tap
          </span>
          {game.roundNumber > 0 && (
            <span className="rounded-full bg-[#242044] border border-white/12 px-3.5 py-1 text-xs font-bold text-white">
              ROUND {game.roundNumber} / {game.totalRounds}
            </span>
          )}
          <span className="rounded-full bg-[#242044] border border-white/12 px-3 py-1 text-[11px] font-semibold text-[#B9B4D9]">
            {game.pack === 'global' ? 'World & Canada • Roads Only' : 'Edmonton, AB • Roads Only'}
          </span>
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

      {/* Location Pack Switcher */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {(
          [
            { id: 'all', label: '🗺️ All YEG' },
            { id: 'friends', label: "🏠 Friends' Houses" },
            { id: 'food', label: '🍜 Food & Drinks' },
            { id: 'landmarks', label: '🏛️ Landmarks' },
            { id: 'global', label: '🌍 World & Canada' },
          ] as const
        ).map((p) => {
          const active = (game.pack ?? 'all') === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPack(p.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#38BDF8] text-[#111827] border-[#38BDF8]'
                  : 'bg-white/8 text-[#C7C2E6] border-white/15 hover:bg-white/15'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {game.players.length === 0 ? (
        <div className="arcade-panel rounded-3xl p-8 text-center flex flex-col items-center gap-4">
          <h1 className="font-display text-3xl text-white m-0">
            Waiting for Players to Join!
          </h1>
          <p className="text-[#B9B4D9] max-w-md m-0">
            Join room <strong className="text-[#FFC947]">{room.code}</strong> on a phone, then hit Restart or head back to Lobby.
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
        <div className="arcade-panel rounded-3xl p-8 sm:p-10 text-center flex flex-col items-center gap-5 border-[#38BDF8]/50">
          <div className="w-20 h-20 rounded-3xl bg-[#38BDF8]/20 flex items-center justify-center">
            <MinigameIcon id="edmonton-tap" size={56} />
          </div>
          <div>
            <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#7DD3FC]">
              Edmonton, Alberta
            </span>
            <h1 className="font-display text-3xl sm:text-5xl text-white m-0 mt-1">
              YEG Map Tap
            </h1>
          </div>
          <div className="font-display text-7xl sm:text-8xl text-white animate-pop-in">
            {countdownSec}
          </div>
          <p className="text-sm sm:text-base text-[#C7C2E6] max-w-xl m-0">
            5 Edmonton landmarks! No street names or labels — just roads, the River Valley, and building outlines. Drop your pin as close as possible!
          </p>
        </div>
      ) : game.phase === 'pinning' && game.currentLandmark ? (
        <div className="flex flex-col gap-4">
          <div className="arcade-panel rounded-3xl p-5 sm:p-7 border-[#38BDF8]/50 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="flex-1 h-3.5 rounded-full bg-[#120F24] overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${progress * 100}%`,
                    background:
                      remainingMs <= 7_000
                        ? 'linear-gradient(90deg, #ff3b6b, #ff8a3d)'
                        : 'linear-gradient(90deg, #38bdf8, #2ceaa3)',
                  }}
                />
              </div>
              <span
                className={`font-display text-xl sm:text-2xl tabular-nums min-w-[3.2rem] text-right ${
                  remainingMs <= 7_000 ? 'text-[#FF5C8A] animate-pulse' : 'text-white'
                }`}
              >
                {timerSec}s
              </span>
            </div>

            <div className="text-center flex flex-col items-center gap-2 py-2">
              <span className="rounded-full bg-[#38BDF8]/20 border border-[#38BDF8]/50 px-3.5 py-0.5 text-xs font-extrabold uppercase tracking-[0.16em] text-[#7DD3FC]">
                {game.currentLandmark.category}
              </span>
              <h1 className="font-display text-3xl sm:text-5xl text-white m-0">
                {game.currentLandmark.name}
              </h1>
              <p className="text-sm sm:text-base text-[#C7C2E6] m-0 max-w-xl">
                {game.currentLandmark.hint}
              </p>
              <span className="mt-2 rounded-full bg-black/35 border border-white/12 px-4 py-1 text-xs sm:text-sm font-bold text-[#2CEAA3]">
                {lockedCount} / {game.players.length} PINS LOCKED IN
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {game.players.map((p: EdmontonTapPlayerState) => (
              <div
                key={p.playerId}
                className={`rounded-2xl p-3 border flex items-center justify-between gap-2 transition-all ${
                  p.lockedInCurrentRound
                    ? 'bg-[#2CEAA3]/14 border-[#2CEAA3]/60'
                    : 'arcade-card'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AvatarArt avatarId={p.avatarId} size={34} className="rounded-xl shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">{p.name}</div>
                    <div className="text-[11px] font-bold text-[#FFC947] tabular-nums">
                      {p.score.toLocaleString()} pts
                    </div>
                  </div>
                </div>
                {p.lockedInCurrentRound ? (
                  <span className="rounded-full bg-[#2CEAA3] text-[#0D211B] px-2 py-0.5 text-[10px] font-extrabold shrink-0">
                    PINNED ✓
                  </span>
                ) : (
                  <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#38BDF8] animate-pulse shrink-0" />
                )}
              </div>
            ))}
          </div>
        </div>
      ) : game.phase === 'round_result' && reveal ? (
        <div className="arcade-panel rounded-3xl p-5 sm:p-6 flex flex-col gap-4 border-[#2CEAA3]/55">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#2CEAA3]">
                Round {reveal.roundNumber} Reveal
              </span>
              <h2 className="font-display text-2xl sm:text-3xl text-white m-0 mt-0.5">
                {reveal.landmark.name}
              </h2>
            </div>
            <span className="rounded-full bg-white/8 px-3.5 py-1.5 text-xs font-bold text-[#B9B4D9]">
              {reveal.roundNumber < game.totalRounds
                ? `Next landmark in ${Math.max(1, Math.ceil(remainingMs / 1000))}s…`
                : `Final podium in ${Math.max(1, Math.ceil(remainingMs / 1000))}s…`}
            </span>
          </div>

          <EdmontonSlippyMap
            tileStyle="labeled"
            interactive={false}
            isGlobal={game.pack === 'global'}
            initialCenter={game.pack === 'global' ? { lat: 28, lng: 0 } : undefined}
            initialZoom={game.pack === 'global' ? 1.8 : 11}
            targetPin={{
              lat: reveal.targetLat,
              lng: reveal.targetLng,
              label: reveal.landmark.name,
            }}
            revealGuesses={reveal.guesses}
            className="h-[320px] sm:h-[380px]"
          />

          <div
            className={`grid ${
              isDense
                ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5'
            }`}
          >
            {reveal.guesses.map((g, idx) => (
              <div
                key={g.playerId}
                className={`rounded-2xl border flex items-center justify-between gap-2 animate-pop-in ${
                  isDense ? 'p-2' : 'p-3 gap-2.5'
                } ${
                  idx === 0
                    ? 'bg-[#2CEAA3]/14 border-[#2CEAA3]/55'
                    : 'bg-[#171430]/90 border-white/10'
                }`}
              >
                <div className={`flex items-center min-w-0 ${isDense ? 'gap-2' : 'gap-2.5'}`}>
                  <span className={`font-display text-[#9A93C2] shrink-0 ${isDense ? 'text-xs w-5' : 'text-sm w-5'}`}>
                    #{idx + 1}
                  </span>
                  <AvatarArt
                    avatarId={g.avatarId}
                    size={isDense ? 26 : 32}
                    className="rounded-xl shrink-0"
                  />
                  <div className="min-w-0">
                    <div className={`font-bold text-white truncate ${isDense ? 'text-xs' : 'text-sm'}`}>
                      {g.playerName}
                    </div>
                    <div className={`font-bold text-[#7DD3FC] truncate ${isDense ? 'text-[10px]' : 'text-[11px]'}`}>
                      {formatDistance(g.distanceKm)} away
                    </div>
                  </div>
                </div>
                <span className={`font-display text-[#2CEAA3] shrink-0 ${isDense ? 'text-sm' : 'text-base'}`}>
                  +{g.pointsAwarded}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Game Over Podium */
        <div className="arcade-panel rounded-3xl p-6 sm:p-8 text-center flex flex-col items-center gap-5 border-[#38BDF8]/60">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#38BDF8]/20 border border-[#38BDF8]/50 px-4 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-[#7DD3FC]">
            YEG Map Tap Complete
          </span>

          <h1 className="font-display text-3xl sm:text-5xl text-white m-0">
            {winners.length === 1
              ? `${winners[0].name} Knows Edmonton!`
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
                  <div className="p-1 rounded-3xl bg-gradient-to-b from-[#38BDF8] to-[#2CEAA3] shadow-[0_0_28px_rgba(56,189,248,0.45)]">
                    <AvatarArt avatarId={w.avatarId} size={76} className="rounded-2xl" />
                  </div>
                  <span className="font-display text-xl text-[#FFC947]">
                    {w.score.toLocaleString()} pts
                  </span>
                  {w.bestDistanceKm !== null && (
                    <span className="text-xs font-bold text-[#2CEAA3]">
                      Best pin: {formatDistance(w.bestDistanceKm)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          <div
            className={
              isDense
                ? 'w-full grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 text-left mt-1'
                : 'w-full max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left mt-1'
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
                    size={isDense ? 26 : 32}
                    className="rounded-lg shrink-0"
                  />
                  <div className="min-w-0">
                    <div className={`font-bold text-white truncate ${isDense ? 'text-xs' : 'text-sm'}`}>
                      {p.name}
                    </div>
                    <div className="text-[10px] text-[#9A93C2] truncate">
                      {p.roundsGuessed > 0
                        ? `Avg ${formatDistance(p.totalDistanceKm / p.roundsGuessed)}`
                        : 'No pins'}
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
              id="yeg-host-play-again-btn"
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

// ============================================================================
// MOBILE PHONE CONTROLLER VIEW
// ============================================================================

export function EdmontonTapPlayerView({
  room,
  me,
  onVipBackToVoting,
  onVipBackToLobby,
}: PlayerMinigameProps) {
  const game = room.edmontonTap;
  const { remainingMs, progress } = useEdmontonTimer(game);

  const [draftPin, setDraftPin] = useState<{ lat: number; lng: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!game) return;
    if (game.phase === 'pinning' || game.phase === 'countdown' || game.phase === 'game_over') {
      setDraftPin(null);
      setSubmitting(false);
      setError(null);
    }
  }, [game?.phase, game?.roundNumber]);

  // Auto-lock draftPin right before timer hits 0 so players tweaking a pin never get 0 pts!
  useEffect(() => {
    if (
      game?.phase === 'pinning' &&
      draftPin &&
      !submitting &&
      !game.players.find((p) => p.playerId === me.id)?.lockedInCurrentRound &&
      remainingMs > 0 &&
      remainingMs <= 350
    ) {
      setSubmitting(true);
      getSocket().emit('edmonton_tap:submit', draftPin, () => {
        setSubmitting(false);
      });
    }
  }, [game?.phase, draftPin, submitting, remainingMs, me.id, game?.players]);

  if (!game) {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-6 text-center">
        <p className="text-sm text-[#C7C2E6]">Syncing YEG Map Tap…</p>
      </div>
    );
  }

  const myState = game.players.find((p) => p.playerId === me.id) ?? null;
  const isLocked = Boolean(myState?.lockedInCurrentRound);
  const isWinner = game.winnerIds.includes(me.id);
  const timerSec = Math.ceil(remainingMs / 1000);
  const reveal = game.lastReveal;

  function handleLockPin() {
    if (!draftPin || isLocked || submitting) return;
    setSubmitting(true);
    setError(null);
    getSocket().emit('edmonton_tap:submit', draftPin, (res) => {
      setSubmitting(false);
      if (!res || !res.ok) {
        setError(res?.error ?? 'Could not lock pin.');
        playSfx('wrong');
        vibrate(40);
        return;
      }
      playSfx('lock');
      vibrate(25);
    });
  }

  function handleVipPlayAgain() {
    getSocket().emit('edmonton_tap:play_again');
  }

  return (
    <div className="w-full max-w-md mx-auto flex-1 flex flex-col justify-between gap-2.5 pb-2 safe-bottom animate-pop-in">
      {/* Compact HUD */}
      <div className="flex flex-col gap-1.5">
        <div className="rounded-2xl bg-[#1D1938]/95 border border-white/12 px-3.5 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MinigameIcon id="edmonton-tap" size={22} />
            <span className="font-display text-sm text-white">
              {game.roundNumber > 0
                ? `Round ${game.roundNumber}/${game.totalRounds}`
                : 'YEG Map Tap'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold">
            {myState && (
              <span className="font-display text-sm text-[#FFC947] tabular-nums">
                {myState.score} pts
              </span>
            )}
            {game.phase === 'pinning' && (
              <span
                className={`tabular-nums font-extrabold ${
                  remainingMs <= 7_000 ? 'text-[#FF5C8A] animate-pulse' : 'text-[#9A93C2]'
                }`}
              >
                {timerSec}s
              </span>
            )}
            <FullscreenToggleButton />
          </div>
        </div>

        {game.phase === 'pinning' && (
          <div className="h-2 w-full rounded-full bg-[#120F24] overflow-hidden border border-white/10">
            <div
              className="h-full rounded-full"
              style={{
                width: `${progress * 100}%`,
                background:
                  remainingMs <= 7_000
                    ? 'linear-gradient(90deg, #ff3b6b, #ff8a3d)'
                    : 'linear-gradient(90deg, #38bdf8, #2ceaa3)',
              }}
            />
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col justify-center">
        {game.phase === 'countdown' && (
          <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-4 border-[#38BDF8]/50">
            <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#7DD3FC]">
              Get Ready!
            </span>
            <div className="font-display text-7xl text-white">
              {Math.max(1, Math.ceil(remainingMs / 1000))}
            </div>
            <p className="text-xs text-[#C7C2E6] m-0">
              Pin 5 Edmonton landmarks on a label-free city map!
            </p>
          </div>
        )}

        {game.phase === 'pinning' && game.currentLandmark && (
          <div className="arcade-panel rounded-3xl p-3.5 flex flex-col gap-3 border-[#38BDF8]/45">
            <div className="text-center">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#7DD3FC]">
                {game.currentLandmark.category}
              </span>
              <h2 className="font-display text-xl text-white m-0 leading-tight mt-0.5">
                {game.currentLandmark.name}
              </h2>
              <p className="text-[11px] text-[#B9B4D9] m-0 mt-0.5">
                {game.currentLandmark.hint}
              </p>
            </div>

            {isLocked ? (
              <div className="rounded-2xl bg-[#2CEAA3]/16 border border-[#2CEAA3]/55 p-6 text-center flex flex-col items-center gap-2">
                <span className="rounded-full bg-[#2CEAA3] text-[#0D211B] px-3.5 py-1 text-xs font-extrabold uppercase tracking-widest">
                  Pin Locked In!
                </span>
                <p className="text-xs text-[#C7C2E6] m-0">
                  Waiting for other players to place their pins…
                </p>
              </div>
            ) : (
              <>
                <EdmontonSlippyMap
                  tileStyle="nolabels"
                  interactive
                  isGlobal={game.pack === 'global'}
                  initialCenter={game.pack === 'global' ? { lat: 28, lng: 0 } : EDMONTON_CENTER}
                  initialZoom={game.pack === 'global' ? 1.8 : 11}
                  selectedPin={draftPin}
                  onSelectPin={(pin) => {
                    setDraftPin(pin);
                    setError(null);
                    vibrate(12);
                  }}
                  className="h-[340px] sm:h-[380px]"
                />

                {error && (
                  <div className="text-center text-xs font-bold text-[#FFB5CA]">
                    {error}
                  </div>
                )}

                <button
                  id="yeg-lock-pin-btn"
                  type="button"
                  disabled={!draftPin || submitting}
                  onClick={handleLockPin}
                  className="btn-tactile btn-primary-mint w-full rounded-2xl py-3.5 text-lg"
                >
                  {submitting
                    ? 'LOCKING…'
                    : draftPin
                      ? 'LOCK IN PIN!'
                      : 'TAP MAP TO DROP PIN'}
                </button>
              </>
            )}
          </div>
        )}

        {game.phase === 'round_result' && reveal && (
          <div className="arcade-panel rounded-3xl p-4 flex flex-col gap-3 text-center border-[#2CEAA3]/55">
            <span className="text-xs font-extrabold uppercase tracking-widest text-[#2CEAA3]">
              {reveal.landmark.name}
            </span>

            <EdmontonSlippyMap
              tileStyle="labeled"
              interactive={false}
              isGlobal={game.pack === 'global'}
              initialCenter={game.pack === 'global' ? { lat: 28, lng: 0 } : undefined}
              initialZoom={game.pack === 'global' ? 1.8 : 11}
              targetPin={{
                lat: reveal.targetLat,
                lng: reveal.targetLng,
                label: reveal.landmark.name,
              }}
              revealGuesses={reveal.guesses.filter((g) => g.playerId === me.id)}
              className="h-[220px]"
            />

            {myState && myState.lastRoundDistanceKm !== null ? (
              <div className="rounded-2xl bg-[#14112B] border border-white/10 p-3">
                <div className="font-display text-2xl text-[#2CEAA3]">
                  +{myState.lastRoundPoints} pts
                </div>
                <div className="text-xs font-bold text-[#7DD3FC]">
                  {formatDistance(myState.lastRoundDistanceKm)} from target
                </div>
              </div>
            ) : (
              <div className="text-xs font-bold text-[#FFB5CA]">
                No pin dropped this round (+0 pts)
              </div>
            )}

            <p className="text-xs text-[#9A93C2] m-0">
              {reveal.roundNumber < game.totalRounds
                ? `Next landmark in ${Math.max(1, Math.ceil(remainingMs / 1000))}s…`
                : 'Final standings next…'}
            </p>
          </div>
        )}

        {game.phase === 'game_over' && (
          <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-4 border-[#38BDF8]/55">
            <span className="rounded-full bg-[#38BDF8]/20 border border-[#38BDF8]/50 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-[#7DD3FC]">
              {isWinner ? 'YEG Navigator!' : 'Match Over'}
            </span>
            <h2 className="font-display text-3xl text-white m-0">
              {isWinner ? 'YOU WON!' : 'Good Game!'}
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
                    Best Pin
                  </div>
                  <div className="font-display text-xl text-[#2CEAA3]">
                    {myState.bestDistanceKm !== null
                      ? formatDistance(myState.bestDistanceKm)
                      : '—'}
                  </div>
                </div>
              </div>
            )}

            {me.isVip ? (
              <div className="w-full flex flex-col gap-2.5 mt-1">
                <button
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
