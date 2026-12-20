import { useEffect, useRef, useState } from 'react';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import {
  HostGameOverPodium,
  HostGameTopBar,
  emitMinigameAction,
  emitMinigamePlayAgain,
  useCountdownMs,
} from './newGameShared';

const CLIP_STEPS = [0.5, 1, 2, 4, 8];

function playSynthMelody(notes: number[], durationSec: number) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const noteDur = Math.max(0.14, Math.min(0.4, durationSec / Math.max(1, notes.length)));
    let t = ctx.currentTime;
    const endAt = t + durationSec;
    let idx = 0;
    while (t < endAt) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = notes[idx % notes.length] ?? 440;
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + noteDur * 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + noteDur);
      t += noteDur;
      idx++;
    }
    setTimeout(() => ctx.close().catch(() => {}), durationSec * 1000 + 300);
  } catch {
    // Ignore autoplay restrictions
  }
}

export function SongBlitzHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.songBlitz;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [playingAudio, setPlayingAudio] = useState(false);

  const round = game?.currentRound ?? null;

  function playSnippet(seconds: number) {
    if (!round) return;
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    if (audioRef.current) {
      audioRef.current.pause();
    }

    if (round.previewUrl) {
      const audio = new Audio(round.previewUrl);
      audioRef.current = audio;
      audio.currentTime = 0;
      setPlayingAudio(true);
      audio.play().catch(() => {
        playSynthMelody(round.synthNotes, seconds);
      });
      stopTimerRef.current = setTimeout(() => {
        audio.pause();
        setPlayingAudio(false);
      }, seconds * 1000);
    } else {
      setPlayingAudio(true);
      playSynthMelody(round.synthNotes, seconds);
      stopTimerRef.current = setTimeout(() => setPlayingAudio(false), seconds * 1000);
    }
  }

  useEffect(() => {
    if (game?.phase === 'listening' && round) {
      playSnippet(round.clipSeconds);
    } else if (game?.phase === 'round_result' && round?.previewUrl) {
      playSnippet(4);
    }
    return () => {
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
      if (audioRef.current) audioRef.current.pause();
    };
  }, [game?.phase, round?.roundNumber, round?.clipStep, round?.previewUrl]);

  if (!game) return null;

  if (game.phase === 'game_over') {
    return (
      <HostGameOverPodium
        title="SONG BLITZ"
        accent="#1DB954"
        winnerIds={game.winnerIds}
        rows={game.players.map((p) => ({
          playerId: p.playerId,
          name: p.name,
          avatarId: p.avatarId,
          headline: `${p.score.toLocaleString()} pts`,
          subtext: p.streak > 1 ? `🔥 ${p.streak} streak` : undefined,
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
        title="SONG BLITZ"
        accent="#1DB954"
        subtitle={`Track ${game.roundNumber}/${game.totalRounds} • Earlier clip guesses score bigger points!`}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      {game.phase === 'countdown' && (
        <div className="arcade-panel rounded-3xl p-10 text-center">
          <div className="text-5xl mb-2">🎧</div>
          <div className="font-display text-6xl font-bold text-[#1DB954]">
            {Math.max(1, secs)}
          </div>
          <p className="text-sm text-[#C7C2E6] mt-2">Turn up the TV volume — Song Blitz starting!</p>
        </div>
      )}

      {(game.phase === 'listening' || game.phase === 'round_result') && round && (
        <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4">
          <div className="arcade-panel rounded-3xl p-6 flex flex-col items-center justify-center text-center gap-4">
            {game.phase === 'round_result' && round.revealedTrack ? (
              <>
                {round.revealedTrack.artworkUrl ? (
                  <img
                    src={round.revealedTrack.artworkUrl}
                    alt={round.revealedTrack.title}
                    className="w-36 h-36 rounded-2xl shadow-xl border-2 border-[#1DB954]"
                  />
                ) : (
                  <div className="w-28 h-28 rounded-2xl bg-[#1DB954]/20 flex items-center justify-center text-5xl">
                    🎵
                  </div>
                )}
                <div>
                  <div className="font-display text-3xl font-bold text-white">
                    {round.revealedTrack.title}
                  </div>
                  <div className="text-base font-bold text-[#1DB954] mt-0.5">
                    {round.revealedTrack.artist} ({round.revealedTrack.year})
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between w-full text-xs font-extrabold">
                  <span className="text-[#1DB954]">
                    🔊 CLIP: {round.clipSeconds}s ({round.previewUrl ? 'iTunes Audio' : 'Synth Melody'})
                  </span>
                  <span className="font-display text-2xl text-[#FFC947]">{secs}s</span>
                </div>

                {/* Clip step progress bars */}
                <div className="grid grid-cols-5 gap-2 w-full">
                  {CLIP_STEPS.map((dur, idx) => {
                    const active = idx < round.clipStep;
                    return (
                      <div
                        key={dur}
                        className={`rounded-xl py-2 text-xs font-extrabold border ${
                          active
                            ? 'bg-[#1DB954]/25 border-[#1DB954] text-[#2CEAA3]'
                            : 'bg-black/30 border-white/10 text-[#71717A]'
                        }`}
                      >
                        {dur}s
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => playSnippet(round.clipSeconds)}
                    className="btn-tactile btn-primary-mint rounded-2xl px-6 py-3 text-base"
                  >
                    {playingAudio ? '🔊 PLAYING…' : `▶ REPLAY ${round.clipSeconds}s CLIP`}
                  </button>
                  {round.clipStep < CLIP_STEPS.length && (
                    <button
                      type="button"
                      onClick={() => emitMinigameAction('extend_clip')}
                      className="btn-tactile btn-secondary rounded-2xl px-4 py-3 text-sm"
                    >
                      + More Audio
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-2">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A93C2]">
              Standings ({game.players.filter((p) => p.guessedCurrentRound).length}/{game.players.length} locked)
            </div>
            {game.players.map((p) => (
              <div
                key={p.playerId}
                className="rounded-2xl bg-[#16132E] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarArt avatarId={p.avatarId} size={32} className="rounded-xl shrink-0" />
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-white truncate">{p.name}</div>
                    <div className="text-[11px] text-[#A59FCE]">
                      {game.phase === 'round_result'
                        ? p.correctCurrentRound
                          ? `✓ +${p.lastRoundPoints} pts`
                          : '✗ Missed'
                        : p.guessedCurrentRound
                          ? '✓ Locked in!'
                          : 'Listening…'}
                    </div>
                  </div>
                </div>
                <span className="font-display text-lg font-bold text-[#1DB954] shrink-0">
                  {p.score.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function SongBlitzPlayerView({
  room,
  me,
  onVipBackToVoting,
}: PlayerMinigameProps) {
  const game = room.songBlitz;
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;
  const round = game?.currentRound ?? null;

  if (!game || !myState) return null;

  if (game.phase === 'game_over') {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-5 text-center flex flex-col gap-4">
        <div className="text-xs font-extrabold uppercase text-[#1DB954]">Song Blitz Complete</div>
        <div className="font-display text-5xl font-bold text-[#FFC947]">
          {myState.score.toLocaleString()} pts
        </div>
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
      <div className="arcade-panel rounded-2xl p-3 flex items-center justify-between text-xs font-extrabold">
        <span className="text-[#1DB954]">
          🎧 TRACK {game.roundNumber}/{game.totalRounds} • {round?.clipSeconds ?? 0.5}s CLIP
        </span>
        <span className="text-[#FFC947]">{myState.score.toLocaleString()} pts</span>
      </div>

      {game.phase === 'listening' && round && !myState.guessedCurrentRound && (
        <div className="flex flex-col gap-2">
          {round.choices.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => emitMinigameAction('guess', { songId: c.id })}
              className="btn-tactile w-full text-left rounded-2xl bg-[#1A1638] hover:bg-[#262052] border-2 border-white/15 hover:border-[#1DB954] px-4 py-3 cursor-pointer"
            >
              <div className="font-display text-base font-bold text-white leading-tight">
                {c.title}
              </div>
              <div className="text-xs text-[#A59FCE] mt-0.5">{c.artist}</div>
            </button>
          ))}
        </div>
      )}

      {(myState.guessedCurrentRound || game.phase === 'round_result') && (
        <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col gap-2">
          <div
            className={`font-display text-2xl font-bold ${
              myState.correctCurrentRound ? 'text-[#2CEAA3]' : 'text-[#FF5C8A]'
            }`}
          >
            {myState.correctCurrentRound
              ? `🎵 NAILED IT! (+${myState.lastRoundPoints})`
              : myState.guessedCurrentRound
                ? 'Locked in!'
                : 'Time up!'}
          </div>
          {round?.revealedTrack && (
            <div className="text-sm font-bold text-white">
              {round.revealedTrack.title} — {round.revealedTrack.artist}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
