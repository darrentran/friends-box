import { useEffect, useRef, useState } from 'react';
import type { CaptchaChallenge, CaptchaDuelMode } from '@friends-box/shared';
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

function CaptchaDisplayBox({ challenge }: { challenge: CaptchaChallenge }) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [spot, setSpot] = useState({ x: 50, y: 50 });

  const hasMoving = challenge.modifiers.includes('moving');
  const hasDark = challenge.modifiers.includes('dark');
  const hasTiny = challenge.modifiers.includes('tiny');
  const hasLowContrast = challenge.modifiers.includes('low_contrast');
  const hasNoise = challenge.modifiers.includes('noise');
  const hasRotated = challenge.modifiers.includes('rotated');

  useEffect(() => {
    if (!hasMoving && !hasDark) {
      setPos({ x: 0, y: 0 });
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const speed = 1 + challenge.difficulty * 0.25;
    const loop = (now: number) => {
      const s = ((now - t0) / 1000) * speed;
      if (hasMoving) {
        setPos({
          x: Math.sin(s * 1.9) * 34,
          y: Math.cos(s * 2.5) * 18,
        });
      }
      if (hasDark) {
        setSpot({
          x: 50 + Math.sin(s * 1.4) * 32,
          y: 50 + Math.cos(s * 1.8) * 24,
        });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [challenge.id, challenge.difficulty, hasMoving, hasDark]);

  const bgColor = hasLowContrast ? '#2A3342' : '#FFFFFF';
  const fgColor = hasLowContrast ? '#4A5A70' : '#181430';

  return (
    <div className="relative w-full h-36 rounded-2xl bg-[#110D24] border-2 border-[#F472B6]/45 overflow-hidden flex items-center justify-center select-none">
      <div
        className="relative rounded-xl px-5 py-3 shadow-lg flex items-center justify-center overflow-hidden"
        style={{
          backgroundColor: bgColor,
          transform: `translate(${pos.x}px, ${pos.y}px)`,
        }}
      >
        {hasNoise && (
          <svg
            viewBox="0 0 180 50"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <line x1="0" y1="14" x2="180" y2="38" stroke={hasLowContrast ? '#3C4A5E' : '#F472B6'} strokeWidth="2.5" opacity="0.7" />
            <line x1="0" y1="36" x2="180" y2="10" stroke={hasLowContrast ? '#586A80' : '#4EA8FF'} strokeWidth="2" opacity="0.65" />
            <line x1="20" y1="0" x2="155" y2="50" stroke="#FFC947" strokeWidth="1.5" opacity="0.55" />
          </svg>
        )}

        <div className="relative z-10 flex items-center gap-1 font-mono font-black tracking-widest">
          {challenge.prompt.split('').map((ch, idx) => {
            const pseudo = ((challenge.seed + idx * 97) % 41) - 20;
            const rot = hasRotated ? pseudo * 1.4 : 0;
            const dy = hasRotated ? ((challenge.seed + idx * 53) % 10) - 5 : 0;
            return (
              <span
                key={idx}
                style={{
                  color: fgColor,
                  fontSize: hasTiny ? '13px' : '26px',
                  transform: `rotate(${rot}deg) translateY(${dy}px)`,
                  display: 'inline-block',
                }}
              >
                {ch}
              </span>
            );
          })}
        </div>
      </div>

      {hasDark && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle 54px at ${spot.x}% ${spot.y}%, rgba(0,0,0,0.08) 0%, rgba(5,4,14,0.93) 100%)`,
          }}
        />
      )}

      <div className="absolute top-1.5 left-2 flex flex-wrap gap-1">
        <span className="rounded-md bg-black/60 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-[#F472B6]">
          LVL {challenge.difficulty}
        </span>
        {challenge.modifiers.map((m) => (
          <span
            key={m}
            className="rounded-md bg-black/60 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#C7C2E6]"
          >
            {m.replace('_', ' ')}
          </span>
        ))}
      </div>
    </div>
  );
}

export function CaptchaDuelHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.captchaDuel;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  if (!game) return null;

  if (game.phase === 'game_over') {
    return (
      <HostGameOverPodium
        title="CAPTCHA DUEL"
        accent="#F472B6"
        winnerIds={game.winnerIds}
        rows={game.players.map((p) => ({
          playerId: p.playerId,
          name: p.name,
          avatarId: p.avatarId,
          headline: `${p.solvedCount} solved`,
          subtext: `${p.mistakes} mistakes`,
        }))}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />
    );
  }

  const playerMap = new Map(game.players.map((p) => [p.playerId, p]));
  const activeMatch = game.bracket.find((m) => m.matchId === game.activeMatchId) ?? null;
  const secs = Math.ceil(remainingMs / 1000);
  const isDense = game.players.length > 8;

  const bracketRounds = (() => {
    const grouped = new Map<number, typeof game.bracket>();
    for (const m of game.bracket) {
      const list = grouped.get(m.roundIndex) ?? [];
      list.push(m);
      grouped.set(m.roundIndex, list);
    }
    return [...grouped.entries()].sort((a, b) => a[0] - b[0]);
  })();
  const totalBracketRounds = bracketRounds.length;
  const getRoundTitle = (roundIndex: number) => {
    const fromEnd = totalBracketRounds - 1 - roundIndex;
    if (fromEnd === 0) return 'Finals';
    if (fromEnd === 1) return 'Semifinals';
    if (fromEnd === 2) return 'Quarterfinals';
    if (fromEnd === 3) return 'Round of 16';
    return `Round ${roundIndex + 1}`;
  };

  return (
    <section className="w-full max-w-5xl mx-auto flex flex-col gap-4 animate-pop-in">
      <HostGameTopBar
        title="CAPTCHA DUEL"
        accent="#F472B6"
        subtitle={
          game.phase === 'mode_select'
            ? 'Choose Tournament Bracket (1v1) or Everyone At Once (60s Rush)!'
            : game.mode === 'bracket'
              ? `1v1 Tournament Bracket • ${game.bracketRoundLabel ?? 'Duel'}`
              : `Free-for-All Captcha Rush • ${secs}s remaining`
        }
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      {game.phase === 'mode_select' && (
        <div className="arcade-panel rounded-3xl p-6 sm:p-8 flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                {
                  id: 'bracket' as CaptchaDuelMode,
                  title: '⚔️ 1v1 Tournament Bracket',
                  desc: 'Generates a bracket — head-to-head escalating captcha duels until 1 champion remains! (2+ players)',
                },
                {
                  id: 'ffa' as CaptchaDuelMode,
                  title: '⚡ Simultaneous Free-for-All',
                  desc: 'Everyone races at the exact same time for 60 seconds — captchas get tinier, darker & wilder every solve!',
                },
              ] as const
            ).map((opt) => {
              const disabled = opt.id === 'bracket' && game.players.length < 2;
              const selected = !disabled && game.mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => emitMinigameAction('select_mode', { mode: opt.id })}
                  className="text-left rounded-2xl p-5 cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                  style={{
                    background: selected ? 'rgba(244,114,182,0.18)' : 'rgba(20,16,42,0.85)',
                    border: selected ? '2.5px solid #F472B6' : '1.5px solid rgba(255,255,255,0.12)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-display text-xl font-bold text-white">{opt.title}</div>
                    {disabled && (
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#FF9CB8]">
                        2+ Players
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-[#C7C2E6] mt-1.5 mb-0">{opt.desc}</p>
                </button>
              );
            })}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                emitMinigameAction('start', {
                  mode: game.players.length < 2 ? 'ffa' : game.mode,
                })
              }
              className="btn-tactile btn-primary-gold rounded-2xl px-8 py-3.5 text-lg"
            >
              START CAPTCHA DUEL ▶
            </button>
          </div>
        </div>
      )}

      {game.phase !== 'mode_select' && game.mode === 'bracket' && (
        <div className="flex flex-col gap-3">
          {activeMatch && (
            <div
              className={`arcade-panel rounded-3xl text-center border-2 border-[#F472B6]/55 ${
                isDense ? 'p-4' : 'p-6'
              }`}
            >
              <div
                className={`flex items-center justify-between text-xs font-extrabold uppercase text-[#F472B6] ${
                  isDense ? 'mb-2' : 'mb-3'
                }`}
              >
                <span>⚔️ {game.bracketRoundLabel}</span>
                <span className="font-display text-2xl text-[#FFC947]">{secs}s</span>
              </div>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-4">
                {[activeMatch.player1Id, activeMatch.player2Id].map((pid, idx) => {
                  const pl = pid ? playerMap.get(pid) : null;
                  const score = idx === 0 ? activeMatch.player1Score : activeMatch.player2Score;
                  return (
                    <div
                      key={pid ?? idx}
                      className={`rounded-2xl bg-[#16132E] border border-white/10 flex flex-col items-center min-w-0 ${
                        isDense ? 'p-3 gap-1.5' : 'p-4 gap-2'
                      } ${idx === 1 ? 'order-3' : 'order-1'}`}
                    >
                      <div className="w-full flex items-center justify-between gap-2.5 min-w-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {pl && (
                            <AvatarArt
                              avatarId={pl.avatarId}
                              size={isDense ? 40 : 56}
                              className="rounded-2xl shrink-0"
                            />
                          )}
                          <div className="text-left min-w-0">
                            <div className={`font-display font-bold text-white truncate ${isDense ? 'text-lg' : 'text-xl'}`}>
                              {pl?.name ?? 'TBD'}
                            </div>
                            <span className="text-[11px] text-[#9A93C2] block truncate">First to 8 or most in 35s</span>
                          </div>
                        </div>
                        <div
                          className={`font-display font-bold text-[#2CEAA3] shrink-0 ${
                            isDense ? 'text-3xl' : 'text-4xl'
                          }`}
                        >
                          {score}
                        </div>
                      </div>
                      {game.phase === 'active' && pl?.currentChallenge && (
                        <div className="w-full mt-1">
                          <CaptchaDisplayBox challenge={pl.currentChallenge} />
                        </div>
                      )}
                    </div>
                  );
                })}
                <div className="order-2 font-display text-3xl font-extrabold text-[#FFC947]">
                  VS
                </div>
              </div>
            </div>
          )}

          {/* Horizontal Column-Per-Round Tournament Tree */}
          <div className={`arcade-panel rounded-3xl ${isDense ? 'p-4' : 'p-5'}`}>
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A93C2] mb-2.5">
              Tournament Bracket
            </div>
            <div
              className={`grid ${
                totalBracketRounds >= 4
                  ? 'grid-cols-2 lg:grid-cols-4 gap-2.5'
                  : totalBracketRounds === 3
                    ? 'grid-cols-1 sm:grid-cols-3 gap-2.5'
                    : totalBracketRounds === 2
                      ? 'grid-cols-1 sm:grid-cols-2 gap-3'
                      : 'grid-cols-1 max-w-md mx-auto'
              }`}
            >
              {bracketRounds.map(([roundIndex, matches]) => (
                <div key={roundIndex} className="flex flex-col gap-1.5 min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#F472B6] text-center pb-1 border-b border-white/10">
                    {getRoundTitle(roundIndex)}
                  </div>
                  <div className="flex-1 flex flex-col justify-around gap-1.5">
                    {matches.map((m) => {
                      const p1 = m.player1Id ? playerMap.get(m.player1Id) : null;
                      const p2 = m.player2Id ? playerMap.get(m.player2Id) : null;
                      const p1Won = Boolean(m.winnerId && m.winnerId === m.player1Id);
                      const p2Won = Boolean(m.winnerId && m.winnerId === m.player2Id);
                      const isActive = m.status === 'active';
                      return (
                        <div
                          key={m.matchId}
                          className={`rounded-xl px-2.5 py-1.5 text-[11px] border flex items-center justify-between gap-1.5 min-w-0 ${
                            isActive
                              ? 'bg-[#F472B6]/18 border-[#F472B6] shadow-[0_0_12px_rgba(244,114,182,0.28)]'
                              : m.status === 'done'
                                ? 'bg-[#16132E]/90 border-white/10'
                                : 'bg-[#131029]/70 border-white/8'
                          }`}
                        >
                          <span
                            className={`truncate flex-1 ${
                              p1Won
                                ? 'text-[#2CEAA3] font-extrabold'
                                : p2Won
                                  ? 'text-[#7E78A6] line-through'
                                  : 'text-white font-semibold'
                            }`}
                            title={p1?.name ?? 'BYE / TBD'}
                          >
                            {p1?.name ?? 'TBD'}
                          </span>
                          <span
                            className={`shrink-0 font-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-black/35 tabular-nums ${
                              isActive ? 'text-[#FFC947]' : 'text-[#9A93C2]'
                            }`}
                          >
                            {m.player1Score}-{m.player2Score}
                          </span>
                          <span
                            className={`truncate flex-1 text-right ${
                              p2Won
                                ? 'text-[#2CEAA3] font-extrabold'
                                : p1Won
                                  ? 'text-[#7E78A6] line-through'
                                  : 'text-white font-semibold'
                            }`}
                            title={p2?.name ?? 'BYE / TBD'}
                          >
                            {p2?.name ?? 'BYE'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {game.phase !== 'mode_select' && game.mode === 'ffa' && (
        <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#F472B6]">
              Live Captcha Rush Standings
            </span>
            <span className="font-display text-3xl font-bold text-[#FFC947]">{secs}s</span>
          </div>
          <div
            className={`grid ${
              isDense ? 'grid-cols-2 lg:grid-cols-4 gap-2' : 'grid-cols-1 sm:grid-cols-2 gap-3'
            }`}
          >
            {game.players.map((p, i) => (
              <div
                key={p.playerId}
                className={`rounded-2xl bg-[#16132E] border border-white/10 flex items-center justify-between gap-2 ${
                  isDense ? 'px-2.5 py-2' : 'px-4 py-3'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-display font-bold text-[#FFC947] text-xs w-5 shrink-0">
                    #{i + 1}
                  </span>
                  <AvatarArt
                    avatarId={p.avatarId}
                    size={isDense ? 28 : 36}
                    className="rounded-xl shrink-0"
                  />
                  <div className="min-w-0">
                    <div className={`font-bold text-white truncate ${isDense ? 'text-xs' : 'text-sm'}`}>
                      {p.name}
                    </div>
                    <div className="text-[10px] text-[#9A93C2] truncate">
                      Lv.{p.currentChallenge?.difficulty ?? 1} • {p.mistakes} miss
                    </div>
                  </div>
                </div>
                <div className={`font-display font-bold text-[#2CEAA3] shrink-0 ${isDense ? 'text-lg' : 'text-2xl'}`}>
                  {p.solvedCount}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function CaptchaDuelPlayerView({
  room,
  me,
  onVipBackToVoting,
}: PlayerMinigameProps) {
  const game = room.captchaDuel;
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;
  const [input, setInput] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setInput('');
    setErr(null);
    if (myState?.currentChallenge) {
      inputRef.current?.focus();
    }
  }, [myState?.currentChallenge?.id]);

  if (!game || !myState) return null;

  if (game.phase === 'game_over') {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-5 text-center flex flex-col gap-4">
        <div className="text-xs font-extrabold uppercase text-[#F472B6]">Captcha Duel Over</div>
        <div className="font-display text-4xl font-bold text-[#FFC947]">
          {myState.solvedCount} Solved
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

  if (game.phase === 'mode_select') {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-5 flex flex-col gap-3 text-center">
        <div className="font-display text-2xl font-bold text-[#F472B6]">CAPTCHA DUEL</div>
        <p className="text-xs text-[#C7C2E6] m-0">
          {me.isVip ? 'Pick a mode and start!' : 'Waiting for Host or VIP to pick mode…'}
        </p>
        {me.isVip && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={game.players.length < 2}
                onClick={() => emitMinigameAction('select_mode', { mode: 'bracket' })}
                className={`rounded-2xl p-3 text-xs font-extrabold border-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  game.mode === 'bracket' && game.players.length >= 2
                    ? 'bg-[#F472B6]/25 border-[#F472B6] text-white'
                    : 'bg-[#16132E] border-white/10 text-[#B9B4D9]'
                }`}
              >
                ⚔️ 1v1 Bracket{game.players.length < 2 ? ' (2+)' : ''}
              </button>
              <button
                type="button"
                onClick={() => emitMinigameAction('select_mode', { mode: 'ffa' })}
                className={`rounded-2xl p-3 text-xs font-extrabold border-2 cursor-pointer ${
                  game.mode === 'ffa' || game.players.length < 2
                    ? 'bg-[#F472B6]/25 border-[#F472B6] text-white'
                    : 'bg-[#16132E] border-white/10 text-[#B9B4D9]'
                }`}
              >
                ⚡ All At Once
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                emitMinigameAction('start', {
                  mode: game.players.length < 2 ? 'ffa' : game.mode,
                })
              }
              className="btn-tactile btn-primary-gold rounded-2xl py-3.5 text-base"
            >
              START ▶
            </button>
          </>
        )}
      </div>
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    emitMinigameAction('submit', { answer: input }, (res) => {
      if (res.ok) {
        setInput('');
        setErr(null);
      } else {
        setErr(res.error);
        setInput('');
      }
    });
  }

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      <div className="arcade-panel rounded-2xl p-3 flex items-center justify-between gap-2 text-xs font-extrabold">
        <span className="text-[#F472B6]">
          {game.mode === 'bracket' ? `⚔️ ${game.bracketRoundLabel ?? 'DUEL'}` : '⚡ FFA RUSH'}
        </span>
        <div className="flex items-center gap-2">
          <PhoneTimerPill phaseEndsAt={game.phaseEndsAt} serverNow={game.serverNow} />
          <span className="text-[#2CEAA3]">{myState.solvedCount} solved</span>
        </div>
      </div>

      {game.phase === 'active' && myState.currentChallenge ? (
        <form onSubmit={handleSubmit} className="arcade-panel rounded-3xl p-4 flex flex-col gap-3">
          <CaptchaDisplayBox challenge={myState.currentChallenge} />
          {err && (
            <div className="rounded-xl bg-[#FF5C8A]/20 border border-[#FF5C8A]/50 px-3 py-1.5 text-xs font-bold text-[#FFC2D3] text-center">
              {err}
            </div>
          )}
          <div className="flex gap-2">
            <input
              ref={inputRef}
              type="text"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={input}
              onChange={(e) => setInput(e.target.value.toUpperCase())}
              placeholder="Type exact code…"
              className="flex-1 min-w-0 rounded-2xl bg-[#14112B] border-2 border-white/15 focus:border-[#F472B6] focus:outline-none px-4 py-3 text-lg font-mono font-bold text-white uppercase tracking-widest"
            />
            <button type="submit" className="btn-tactile btn-primary-mint shrink-0 rounded-2xl px-5 py-3 text-base">
              GO
            </button>
          </div>
        </form>
      ) : (
        (() => {
          const activeMatch =
            game.mode === 'bracket'
              ? game.bracket.find((m) => m.matchId === game.activeMatchId) ??
                game.bracket.find((m) => m.status === 'active') ??
                null
              : null;
          const p1Name = activeMatch?.player1Id
            ? game.players.find((p) => p.playerId === activeMatch.player1Id)?.name ?? 'TBD'
            : 'TBD';
          const p2Name = activeMatch?.player2Id
            ? game.players.find((p) => p.playerId === activeMatch.player2Id)?.name ?? 'TBD'
            : 'TBD';
          const queue = game.bracket.filter((m) => m.status === 'active' || m.status === 'pending');
          const myPendingIdx =
            game.mode === 'bracket' && !myState.eliminated
              ? queue.findIndex(
                  (m) => m.status === 'pending' && (m.player1Id === me.id || m.player2Id === me.id)
                )
              : -1;
          const duelsAhead = myPendingIdx >= 0 ? Math.max(1, myPendingIdx) : null;

          return (
            <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-3">
              {game.mode === 'bracket' && activeMatch && (
                <div className="rounded-full bg-[#F472B6]/20 border border-[#F472B6]/55 px-3.5 py-1 text-xs font-extrabold text-[#F9A8D4]">
                  ⚔️ Now Dueling: {p1Name} vs {p2Name}
                </div>
              )}
              <div className="font-display text-2xl font-bold text-white">
                {myState.eliminated
                  ? 'Eliminated — watch the bracket on TV!'
                  : game.phase === 'countdown'
                    ? 'Duel starting…'
                    : 'Watch the current 1v1 duel on TV!'}
              </div>
              {duelsAhead !== null && (
                <div className="rounded-xl bg-[#FFC947]/15 border border-[#FFC947]/45 px-3.5 py-2 text-xs font-extrabold text-[#FFC947]">
                  You&apos;re up next in {duelsAhead} {duelsAhead === 1 ? 'duel' : 'duels'}!
                </div>
              )}
            </div>
          );
        })()
      )}
    </div>
  );
}
