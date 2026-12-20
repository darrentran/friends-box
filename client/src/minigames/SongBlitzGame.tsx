import { useEffect, useRef, useState } from 'react';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import {
  HostGameOverPodium,
  HostGameTopBar,
  PhoneTimerPill,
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
      let cancelled = false;
      const startStopClock = () => {
        if (cancelled || audioRef.current !== audio) return;
        setPlayingAudio(true);
        if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
        stopTimerRef.current = setTimeout(() => {
          audio.pause();
          setPlayingAudio(false);
        }, seconds * 1000);
      };
      audio
        .play()
        .then(startStopClock)
        .catch(() => {
          if (cancelled || audioRef.current !== audio) return;
          setPlayingAudio(true);
          playSynthMelody(round.synthNotes, seconds);
          stopTimerRef.current = setTimeout(() => setPlayingAudio(false), seconds * 1000);
        });
      audio.onpause = () => {
        cancelled = true;
      };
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
      setPlayingAudio(false);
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
  const isDense = game.players.length > 8;

  return (
    <section
      className={`w-full ${isDense ? 'max-w-6xl' : 'max-w-5xl'} mx-auto flex flex-col gap-4 animate-pop-in`}
    >
      <HostGameTopBar
        title="SONG BLITZ"
        accent="#1DB954"
        subtitle={`Track ${game.roundNumber}/${game.totalRounds} • Earlier clip guesses score bigger points!`}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      {/* Genre Pack Selector */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {(
          [
            { id: 'all', label: '🌍 All Mix (200)' },
            { id: 'edm', label: '🎧 EDM & Electronic (40)' },
            { id: 'throwbacks', label: '📼 Retro & Indie (84)' },
            { id: 'japanese', label: '🇯🇵 City Pop, J-Pop & Anime (35)' },
            { id: 'pop', label: '🎤 Pop, R&B & Soul (41)' },
          ] as const
        ).map((pk) => {
          const active = (game.pack ?? 'all') === pk.id;
          return (
            <button
              key={pk.id}
              type="button"
              onClick={() => emitMinigameAction('set_pack', { pack: pk.id })}
              className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1DB954] text-[#0A1F13] border-[#1DB954]'
                  : 'bg-white/8 text-[#C7C2E6] border-white/15 hover:bg-white/15'
              }`}
            >
              {pk.label}
            </button>
          );
        })}
      </div>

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
        <div
          className={
            isDense
              ? 'flex flex-col gap-4'
              : 'grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4'
          }
        >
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
                <div className="flex items-center justify-between w-full text-xs font-extrabold gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[#1DB954]">
                      🔊 CLIP: {round.clipSeconds}s ({round.previewUrl ? 'iTunes Audio' : 'Synth Melody'})
                    </span>
                    {round.isHardRound && (
                      <span className="rounded-full bg-[#FF5C8A]/20 border border-[#FF5C8A]/50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#FF9CB8]">
                        🔥 Hard Round • Deep Cut
                      </span>
                    )}
                  </div>
                  <span className="font-display text-2xl text-[#FFC947]">{secs}s</span>
                </div>

                {/* Spinning Vinyl Record, Blurred Album Art Clue (step 4-5) & Live Equalizer */}
                <div className="flex items-center justify-center gap-5 py-2 flex-wrap">
                  {round.hintArtworkUrl ? (
                    <div className="flex flex-col items-center gap-1.5">
                      <div className="relative w-28 h-28 rounded-2xl overflow-hidden border-2 border-[#1DB954]/60 shadow-2xl bg-black">
                        <img
                          src={round.hintArtworkUrl}
                          alt="Blurred album artwork clue"
                          className={`w-full h-full object-cover transition-all duration-700 select-none pointer-events-none ${
                            round.clipStep >= 5 ? 'blur-[6px] scale-105' : 'blur-[12px] scale-115'
                          }`}
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-black/70 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-[#2CEAA3]">
                          🎨 Cover Clue
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`relative w-24 h-24 rounded-full bg-gradient-to-br from-[#18181B] via-[#27272A] to-[#09090B] border-4 border-white/15 shadow-2xl flex items-center justify-center ${
                        playingAudio ? 'animate-spin-vinyl' : ''
                      }`}
                    >
                      <div className="w-16 h-16 rounded-full border border-white/10 flex items-center justify-center">
                        <div className="w-8 h-8 rounded-full bg-[#1DB954] border-2 border-[#0A1F13] flex items-center justify-center">
                          <div className="w-2 h-2 rounded-full bg-[#0A1F13]" />
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="flex items-end gap-1.5 h-16">
                    {[0.1, 0.35, 0.2, 0.5, 0.15, 0.4, 0.25].map((delay, idx) => (
                      <div
                        key={idx}
                        style={{
                          animationDelay: `${delay}s`,
                          height: playingAudio ? `${42 + (idx % 3) * 18}%` : '22%',
                        }}
                        className={`w-2.5 rounded-full bg-gradient-to-t from-[#1DB954] to-[#2CEAA3] transition-all ${
                          playingAudio ? 'animate-eq-bar' : 'opacity-40'
                        }`}
                      />
                    ))}
                  </div>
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

          <div className={`arcade-panel rounded-3xl flex flex-col gap-2 ${isDense ? 'p-4' : 'p-5'}`}>
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A93C2]">
              Standings ({game.players.filter((p) => p.guessedCurrentRound).length}/{game.players.length} locked)
            </div>
            <div
              className={
                isDense
                  ? 'grid grid-cols-2 lg:grid-cols-4 gap-2 max-h-[42vh] overflow-y-auto pr-1'
                  : 'flex flex-col gap-2'
              }
            >
              {game.players.map((p) => (
                <div
                  key={p.playerId}
                  className={`rounded-2xl bg-[#16132E] border border-white/10 flex items-center justify-between gap-2 ${
                    isDense ? 'px-2.5 py-2' : 'px-3.5 py-2.5'
                  }`}
                >
                  <div className={`flex items-center min-w-0 ${isDense ? 'gap-2' : 'gap-2.5'}`}>
                    <AvatarArt
                      avatarId={p.avatarId}
                      size={isDense ? 26 : 32}
                      className="rounded-xl shrink-0"
                    />
                    <div className="min-w-0">
                      <div className={`font-bold text-white truncate ${isDense ? 'text-xs' : 'text-sm'}`}>
                        {p.name}
                      </div>
                      <div className={`text-[#A59FCE] truncate ${isDense ? 'text-[10px]' : 'text-[11px]'}`}>
                        {game.phase === 'round_result'
                          ? p.correctCurrentRound
                            ? `✓ +${p.lastRoundPoints}`
                            : '✗ Missed'
                          : p.guessedCurrentRound
                            ? '✓ Locked'
                            : 'Listening…'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-display font-bold text-[#1DB954] shrink-0 ${
                      isDense ? 'text-sm' : 'text-lg'
                    }`}
                  >
                    {p.score.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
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
      <div className="arcade-panel rounded-2xl p-3 flex items-center justify-between text-xs font-extrabold gap-2">
        <span className="text-[#1DB954]">
          🎧 TRACK {game.roundNumber}/{game.totalRounds} • {round?.clipSeconds ?? 0.5}s
        </span>
        <div className="flex items-center gap-2">
          <PhoneTimerPill phaseEndsAt={game.phaseEndsAt} serverNow={game.serverNow} />
          <span className="text-[#FFC947]">{myState.score.toLocaleString()} pts</span>
        </div>
      </div>

      {game.phase === 'countdown' && (
        <div className="arcade-panel rounded-3xl p-8 text-center">
          <div className="text-4xl mb-2">🎧</div>
          <div className="font-display text-2xl font-bold text-[#1DB954]">
            Listen to the TV!
          </div>
          <p className="text-xs text-[#C7C2E6] mt-1 mb-0">
            Track starting in a moment…
          </p>
        </div>
      )}

      {game.phase === 'listening' && round && !myState.guessedCurrentRound && (
        <div className="flex flex-col gap-2">
          {round.hintArtworkUrl && (
            <div className="arcade-panel rounded-2xl p-2.5 flex items-center gap-3">
              <div className="w-14 h-14 rounded-xl overflow-hidden border border-[#1DB954]/50 shrink-0 bg-black">
                <img
                  src={round.hintArtworkUrl}
                  alt="Blurred album clue"
                  className={`w-full h-full object-cover select-none pointer-events-none ${
                    round.clipStep >= 5 ? 'blur-[5px] scale-105' : 'blur-[10px] scale-115'
                  }`}
                />
              </div>
              <div className="text-left">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#2CEAA3]">
                  🎨 Blurred Cover Clue Unlocked!
                </div>
                <div className="text-xs text-[#A59FCE]">
                  {round.clipStep >= 5 ? '8s clip — clearer cover art!' : '4s clip — fuzzy cover hint'}
                </div>
              </div>
            </div>
          )}
          {round.choices.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => emitMinigameAction('guess', { songId: c.id })}
              className="btn-tactile w-full flex-col items-start gap-0.5 text-left rounded-2xl bg-[#1A1638] hover:bg-[#262052] border-2 border-white/15 hover:border-[#1DB954] px-4 py-3 cursor-pointer"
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
        <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-2">
          {game.phase === 'round_result' ? (
            <>
              <div
                className={`font-display text-2xl font-bold ${
                  myState.correctCurrentRound ? 'text-[#2CEAA3]' : 'text-[#FF5C8A]'
                }`}
              >
                {myState.correctCurrentRound
                  ? `🎵 NAILED IT! (+${myState.lastRoundPoints})`
                  : myState.guessedCurrentRound
                    ? '✗ Missed!'
                    : '⏱ Time up!'}
              </div>
              {round?.revealedTrack?.artworkUrl && (
                <img
                  src={round.revealedTrack.artworkUrl}
                  alt={round.revealedTrack.title}
                  className="w-24 h-24 rounded-2xl border-2 border-[#1DB954] shadow-lg"
                />
              )}
              {round?.revealedTrack && (
                <div className="text-sm font-bold text-white">
                  {round.revealedTrack.title} — {round.revealedTrack.artist}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="font-display text-2xl font-bold text-[#FFC947]">
                🔒 Guess Locked In!
              </div>
              <p className="text-xs text-[#C7C2E6] m-0">
                Waiting for the rest of the room to reveal the track…
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
