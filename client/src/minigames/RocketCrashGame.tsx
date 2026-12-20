import { useEffect, useRef, useState } from 'react';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import { audioEngine } from '../lib/audio';
import {
  GamblingModeSelectPanel,
  HostGameOverPodium,
  HostGameTopBar,
  PhoneTimerPill,
  dedupeWagerPresets,
  emitMinigameAction,
  emitMinigamePlayAgain,
  useCountdownMs,
  type GamblingModeOption,
} from './newGameShared';

const ROCKET_MODES: readonly GamblingModeOption[] = [
  {
    id: 'target_race',
    badge: 'Mode 1 • Race',
    title: '🏁 Target Race ($2,000)',
    description: 'Start at $1,000 (4 launches max, 10× cap). First player to hit $2,000 wins instantly!',
  },
  {
    id: 'turbo_knockout',
    badge: 'Mode 2 • Escalating',
    title: '🔥 Turbo Escalation (3 Launches)',
    description: 'Min wager jumps every launch: $200 → $400 → 50%+ stack. Go big or bust!',
  },
  {
    id: 'pot_showdown',
    badge: 'Mode 3 • PvP Pot',
    title: '🏆 Highest Bail Pot Showdown',
    description: '3 launches — $200 flat ante into a shared pot. Last survivor to bail out wins the ENTIRE pot!',
  },
];

export function RocketCrashHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.rocketCrash;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  const humRef = useRef<{
    ctx: AudioContext;
    osc: OscillatorNode;
    gain: GainNode;
  } | null>(null);

  const isFlying = game?.phase === 'flying';
  const liveMult = game?.currentMultiplier ?? 1;

  // Continuous rising rocket engine hum while flying (respects SFX mute!)
  useEffect(() => {
    const stopHum = () => {
      if (humRef.current) {
        try {
          humRef.current.osc.stop();
          humRef.current.ctx.close().catch(() => {});
        } catch {
          // ignore
        }
        humRef.current = null;
      }
    };

    if (!isFlying || audioEngine.getSettings().sfxMuted) {
      stopHum();
      return;
    }

    if (!humRef.current) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 90;
        filter.type = 'lowpass';
        filter.frequency.value = 340;
        gain.gain.value = 0.045 * audioEngine.getSettings().sfxVolume;
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        humRef.current = { ctx, osc, gain };
      } catch {
        // ignore autoplay restrictions
      }
    }

    return () => {
      if (!isFlying) stopHum();
    };
  }, [isFlying]);

  useEffect(() => {
    if (humRef.current && isFlying) {
      const { ctx, osc, gain } = humRef.current;
      const targetHz = 90 + Math.min(340, Math.log(Math.max(1, liveMult)) * 145);
      osc.frequency.setTargetAtTime(targetHz, ctx.currentTime, 0.08);
      const muted = audioEngine.getSettings().sfxMuted;
      gain.gain.setTargetAtTime(
        muted ? 0 : 0.045 * audioEngine.getSettings().sfxVolume,
        ctx.currentTime,
        0.05
      );
    }
  }, [liveMult, isFlying]);

  useEffect(() => {
    return () => {
      if (humRef.current) {
        try {
          humRef.current.osc.stop();
          humRef.current.ctx.close().catch(() => {});
        } catch {
          // ignore
        }
        humRef.current = null;
      }
    };
  }, []);

  if (!game) return null;

  if (game.phase === 'game_over') {
    return (
      <HostGameOverPodium
        title="ROCKET CRASH"
        accent="#F59E0B"
        winnerIds={game.winnerIds}
        rows={game.players.map((p) => ({
          playerId: p.playerId,
          name: p.name,
          avatarId: p.avatarId,
          headline: `${p.profit >= 0 ? '+' : ''}$${p.profit.toLocaleString()}`,
          subtext: `Bankroll $${p.bankroll.toLocaleString()} • Best Bail ${p.bestMultiplier.toFixed(2)}×`,
        }))}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />
    );
  }

  const secs = Math.ceil(remainingMs / 1000);

  if (game.phase === 'mode_select') {
    return (
      <section className="w-full max-w-5xl mx-auto flex flex-col gap-4 animate-pop-in">
        <HostGameTopBar
          title="ROCKET CRASH"
          accent="#F59E0B"
          subtitle="Max 10× multiplier — pick a launch format!"
          onBackToVoting={onBackToVoting}
          onBackToLobby={onBackToLobby}
        />
        <GamblingModeSelectPanel
          title="Rocket Crash"
          accent="#F59E0B"
          selectedMode={game.mode}
          options={ROCKET_MODES}
          canControl
        />
      </section>
    );
  }

  const mult = game.currentMultiplier;
  const climbPct = Math.min(92, Math.log(Math.max(1, mult)) * 34);
  const isDense = game.players.length > 8;
  const recentBails = game.roundBails.slice(-6);
  const earlierBailCount = Math.max(0, game.roundBails.length - 6);

  return (
    <section
      className={`w-full ${isDense ? 'max-w-6xl' : 'max-w-5xl'} mx-auto flex flex-col gap-4 animate-pop-in`}
    >
      <HostGameTopBar
        title="ROCKET CRASH"
        accent="#F59E0B"
        subtitle={
          game.mode === 'pot_showdown'
            ? `Highest Bail Pot Showdown • Launch ${game.roundNumber}/${game.totalRounds} • Pot $${game.pot}`
            : game.mode === 'turbo_knockout'
              ? `Turbo Escalation • Launch ${game.roundNumber}/${game.totalRounds} • Min Bet $${game.minBet}`
              : `Target Race • Launch ${game.roundNumber}/${game.totalRounds} • First to $${game.targetBankroll} (Max 10×)`
        }
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      {/* Crash History Strip */}
      {game.crashHistory.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase text-[#9A93C2] mr-1">History:</span>
          {game.crashHistory.map((h, i) => (
            <span
              key={i}
              className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                h >= 3
                  ? 'bg-[#2CEAA3]/20 text-[#2CEAA3]'
                  : h >= 1.8
                    ? 'bg-[#FFC947]/20 text-[#FFC947]'
                    : 'bg-[#FF5C8A]/20 text-[#FF5C8A]'
              }`}
            >
              {h.toFixed(2)}×
            </span>
          ))}
        </div>
      )}

      <div
        className={
          isDense
            ? 'flex flex-col gap-4'
            : 'grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-4'
        }
      >
        {/* Rocket Trajectory Stage */}
        <div
          key={game.phase === 'crashed' ? `boom-${game.roundNumber}` : 'stage'}
          className={`arcade-panel rounded-3xl p-6 relative overflow-hidden min-h-[300px] flex flex-col items-center justify-center border-2 transition-all ${
            game.phase === 'crashed'
              ? 'border-[#FF5C8A] bg-[#311325]/90 animate-shake'
              : game.phase === 'flying' && mult >= 5
                ? 'border-[#FF3B6B] shadow-[0_0_40px_rgba(255,59,107,0.45)] animate-pulse'
                : game.phase === 'flying'
                  ? 'border-[#F59E0B]'
                  : 'border-white/15'
          }`}
        >
          {/* Floating Parachuting Player Avatars on Bailout */}
          {recentBails.map((b, i) => {
            const p = game.players.find((pl) => pl.playerId === b.playerId);
            const left = 12 + ((i * 15) % 74);
            return (
              <div
                key={b.playerId}
                style={{ left: `${left}%`, top: `${14 + (i % 3) * 14}%` }}
                className="absolute z-20 pointer-events-none animate-parachute flex flex-col items-center"
              >
                <span className="text-xl leading-none">🪂</span>
                {p && (
                  <AvatarArt
                    avatarId={p.avatarId}
                    size={26}
                    className="rounded-full ring-2 ring-[#2CEAA3] -mt-1"
                  />
                )}
                <span className="rounded-full bg-[#0E1F1A]/90 border border-[#2CEAA3]/60 px-1.5 py-0.5 text-[9px] font-extrabold text-[#2CEAA3] mt-0.5">
                  {b.multiplier.toFixed(2)}×
                </span>
              </div>
            );
          })}

          {/* Curve SVG */}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-35 pointer-events-none">
            <path
              d={`M 5 92 Q ${5 + climbPct * 0.55} 92 ${5 + climbPct} ${92 - climbPct * 0.85}`}
              fill="none"
              stroke={
                game.phase === 'crashed' || mult >= 5 ? '#FF5C8A' : '#F59E0B'
              }
              strokeWidth="2.5"
            />
          </svg>

          <div className="relative z-10 text-center">
            <div className="text-5xl mb-2">
              {game.phase === 'crashed' ? '💥' : mult >= 5 ? '🔥🚀🔥' : '🚀'}
            </div>
            <div
              className={`font-display text-6xl sm:text-7xl font-black tracking-tight ${
                game.phase === 'crashed'
                  ? 'text-[#FF5C8A]'
                  : game.phase === 'flying' && mult >= 5
                    ? 'text-[#FF5C8A]'
                    : game.phase === 'flying'
                      ? 'text-[#2CEAA3]'
                      : 'text-[#FFC947]'
              }`}
            >
              {game.phase === 'betting'
                ? `T-${secs}s`
                : `${mult.toFixed(2)}×`}
            </div>
            <div className="text-sm font-extrabold uppercase tracking-wider text-[#C7C2E6] mt-2">
              {game.phase === 'betting'
                ? 'Place your wager on your phone!'
                : game.phase === 'flying'
                  ? mult >= 5
                    ? '⚠️ DANGER ZONE — BAIL OUT NOW!!'
                    : 'ASCENDING — HIT BAIL BEFORE BOOM!'
                  : `EXPLODED AT ${(game.crashMultiplier ?? mult).toFixed(2)}×`}
            </div>
          </div>

          {game.roundBails.length > 0 && (
            <div className="relative z-10 mt-4 flex flex-wrap justify-center gap-1.5">
              {earlierBailCount > 0 && (
                <span className="rounded-full bg-white/10 border border-white/20 px-2.5 py-0.5 text-xs font-extrabold text-[#C7C2E6]">
                  +{earlierBailCount} earlier {earlierBailCount === 1 ? 'bail' : 'bails'}
                </span>
              )}
              {recentBails.map((b) => (
                <span
                  key={b.playerId}
                  className="rounded-full bg-[#2CEAA3]/20 border border-[#2CEAA3]/50 px-2.5 py-0.5 text-xs font-extrabold text-[#2CEAA3]"
                >
                  🪂 {b.playerName} @ {b.multiplier.toFixed(2)}× (+${b.profit})
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Live Profit Leaderboard */}
        <div className={`arcade-panel rounded-3xl flex flex-col gap-2.5 ${isDense ? 'p-4' : 'p-5'}`}>
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A93C2]">
            Standings (Profit)
          </div>
          <div
            className={
              isDense
                ? 'grid grid-cols-2 lg:grid-cols-4 gap-2 max-h-[42vh] overflow-y-auto pr-1'
                : 'flex flex-col gap-2.5'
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
                    size={isDense ? 26 : 34}
                    className="rounded-xl shrink-0"
                  />
                  <div className="min-w-0">
                    <div className={`font-bold text-white truncate ${isDense ? 'text-xs' : 'text-sm'}`}>
                      {p.name}
                    </div>
                    <div className={`text-[#A59FCE] truncate ${isDense ? 'text-[10px]' : 'text-[11px]'}`}>
                      {p.status === 'bailed'
                        ? `🪂 ${p.bailedMultiplier?.toFixed(2)}× (+$${p.lastDelta})`
                        : p.status === 'crashed'
                          ? `💥 -$${p.bet}`
                          : p.status === 'riding'
                            ? `🚀 $${p.bet}`
                            : 'Waiting'}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className={`font-display font-bold ${isDense ? 'text-sm' : 'text-lg'} ${
                      p.profit >= 0 ? 'text-[#2CEAA3]' : 'text-[#FF5C8A]'
                    }`}
                  >
                    {p.profit >= 0 ? '+' : ''}${p.profit.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-[#9A93C2]">${p.bankroll.toLocaleString()}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function RocketCrashPlayerView({
  room,
  me,
  onVipBackToVoting,
}: PlayerMinigameProps) {
  const game = room.rocketCrash;
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;
  const [bet, setBet] = useState(100);
  const [autoBail, setAutoBail] = useState<string>('');
  const [err, setErr] = useState<string | null>(null);

  if (!game || !myState) return null;

  if (game.phase === 'game_over') {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-5 text-center flex flex-col gap-4">
        <div className="text-xs font-extrabold uppercase text-[#F59E0B]">Rocket Crash Over</div>
        <div
          className={`font-display text-5xl font-bold ${
            myState.profit >= 0 ? 'text-[#2CEAA3]' : 'text-[#FF5C8A]'
          }`}
        >
          {myState.profit >= 0 ? '+' : ''}${myState.profit.toLocaleString()}
        </div>
        <div className="text-xs text-[#C7C2E6]">
          Bankroll ${myState.bankroll.toLocaleString()} • Best Bail {myState.bestMultiplier.toFixed(2)}×
        </div>
        {me.isVip && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={emitMinigamePlayAgain}
              className="btn-tactile btn-primary-gold rounded-2xl py-3.5 text-base"
            >
              Launch Again ↻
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
      <div className="w-full max-w-md mx-auto">
        <GamblingModeSelectPanel
          title="Rocket Crash"
          accent="#F59E0B"
          selectedMode={game.mode}
          options={ROCKET_MODES}
          canControl={me.isVip}
          compact
        />
      </div>
    );
  }

  const effectiveMinBet =
    game.mode === 'turbo_knockout' && game.roundNumber >= 3
      ? Math.min(myState.bankroll, Math.max(10, Math.ceil(myState.bankroll * 0.5)))
      : Math.min(myState.bankroll, game.minBet);
  const clampedBet =
    game.mode === 'pot_showdown'
      ? Math.min(myState.bankroll, game.minBet)
      : Math.max(effectiveMinBet, Math.min(myState.bankroll, bet));
  const livePayout =
    game.mode === 'pot_showdown' ? game.pot : Math.round(myState.bet * game.currentMultiplier);
  const wagerPresets = dedupeWagerPresets([
    { label: `MIN $${effectiveMinBet}`, amount: effectiveMinBet },
    { label: `$${Math.min(myState.bankroll, Math.max(effectiveMinBet, 250))}`, amount: Math.min(myState.bankroll, Math.max(effectiveMinBet, 250)) },
    { label: `$${Math.min(myState.bankroll, Math.max(effectiveMinBet, 500))}`, amount: Math.min(myState.bankroll, Math.max(effectiveMinBet, 500)) },
    { label: 'ALL', amount: myState.bankroll },
  ]);
  const dangerZone = game.phase === 'flying' && game.currentMultiplier >= 5;

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      <div className="arcade-panel rounded-2xl p-3 flex items-center justify-between gap-2 text-xs font-extrabold">
        <span className="text-[#F59E0B]">🚀 LAUNCH {game.roundNumber}/{game.totalRounds}</span>
        <div className="flex items-center gap-2">
          {game.phase === 'betting' && (
            <PhoneTimerPill phaseEndsAt={game.phaseEndsAt} serverNow={game.serverNow} />
          )}
          <span className="text-[#FFC947]">${myState.bankroll.toLocaleString()}</span>
        </div>
      </div>

      {err && (
        <div className="rounded-xl bg-[#FF5C8A]/20 border border-[#FF5C8A]/50 px-3 py-1.5 text-xs font-bold text-[#FFC2D3]">
          {err}
        </div>
      )}

      {game.phase === 'betting' && myState.status === 'waiting' && (
        <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-4">
          <div className="text-center">
            <div className="text-xs font-bold uppercase text-[#9A93C2]">
              {game.mode === 'pot_showdown'
                ? 'Flat Ante into Shared Pot'
                : `Launch Wager (Min $${effectiveMinBet})`}
            </div>
            <div className="font-display text-4xl font-bold text-[#FFC947]">${clampedBet}</div>
          </div>

          {game.mode !== 'pot_showdown' && (
            <div
              className="grid gap-1.5"
              style={{ gridTemplateColumns: `repeat(${wagerPresets.length}, minmax(0, 1fr))` }}
            >
              {wagerPresets.map((preset) => (
                <button
                  key={preset.amount}
                  type="button"
                  onClick={() => setBet(preset.amount)}
                  className={`rounded-xl border px-1 py-2 text-[11px] sm:text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                    clampedBet === preset.amount
                      ? 'bg-[#FFC947]/25 border-[#FFC947] text-[#FFC947]'
                      : 'bg-white/10 border-white/10 text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#9A93C2] mb-1">
              Optional Auto-Bail Multiplier (e.g. 2.0)
            </label>
            <div className="flex gap-1.5">
              <input
                type="number"
                step="0.1"
                min="1.1"
                max="10"
                value={autoBail}
                onChange={(e) => setAutoBail(e.target.value)}
                placeholder="Manual (max 10×)"
                className="flex-1 min-w-0 rounded-xl bg-[#14112B] border border-white/15 px-3 py-2 text-sm font-bold text-white"
              />
              {['1.5', '2.0', '3.0'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAutoBail(preset)}
                  className="shrink-0 rounded-xl bg-white/10 px-2.5 py-2 text-xs font-bold text-white border-0 cursor-pointer"
                >
                  {preset}×
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={myState.bankroll < 10}
            onClick={() =>
              emitMinigameAction(
                'bet',
                {
                  amount: clampedBet,
                  autoBailAt: autoBail.trim() ? Number(autoBail) : null,
                },
                (res) => {
                  if (!res.ok) setErr(res.error);
                  else setErr(null);
                }
              )
            }
            className="btn-tactile btn-primary-gold rounded-2xl py-4 text-lg disabled:opacity-45"
          >
            BOARD ROCKET (${clampedBet}) 🚀
          </button>
        </div>
      )}

      {game.phase === 'betting' && myState.status === 'riding' && (
        <div className="arcade-panel rounded-3xl p-6 text-center">
          <div className="font-display text-2xl font-bold text-[#2CEAA3]">
            🚀 Locked in ${myState.bet}!
          </div>
          <p className="text-xs text-[#C7C2E6] mt-1 mb-0">
            {myState.autoBailAt ? `Auto-Bail armed at ${myState.autoBailAt}×` : 'Get ready to tap BAIL!'}
          </p>
        </div>
      )}

      {game.phase === 'flying' && (
        <div
          className={`arcade-panel rounded-3xl p-5 text-center flex flex-col gap-4 border-2 transition-all ${
            dangerZone
              ? 'border-[#FF3B6B] shadow-[0_0_28px_rgba(255,59,107,0.4)]'
              : 'border-white/10'
          }`}
        >
          <div
            className={`font-display text-6xl font-black tabular-nums ${
              dangerZone ? 'text-[#FF5C8A] animate-pulse' : 'text-[#2CEAA3]'
            }`}
          >
            {game.currentMultiplier.toFixed(2)}×
          </div>
          {dangerZone && (
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#FF5C8A]">
              ⚠️ DANGER ZONE — BAIL NOW!
            </div>
          )}

          {myState.status === 'riding' ? (
            <button
              type="button"
              onPointerDown={() =>
                emitMinigameAction('bail', {}, (res) => {
                  if (!res.ok) setErr(res.error);
                  else setErr(null);
                })
              }
              className={`btn-tactile btn-primary-coral w-full rounded-2xl py-7 text-xl sm:text-2xl font-black ${
                dangerZone ? 'animate-pulse ring-4 ring-[#FF5C8A]/60' : ''
              }`}
            >
              {dangerZone ? '🔥 BAIL OUT NOW!' : '🪂 BAIL OUT'} (${livePayout.toLocaleString()})
            </button>
          ) : myState.status === 'bailed' ? (
            <div className="rounded-2xl bg-[#2CEAA3]/20 border border-[#2CEAA3]/50 p-4 font-display text-2xl font-bold text-[#2CEAA3]">
              🪂 BAILED @ {myState.bailedMultiplier?.toFixed(2)}× (+${myState.lastDelta})
            </div>
          ) : (
            <div className="text-xs text-[#9A93C2]">Watching this launch…</div>
          )}
        </div>
      )}

      {game.phase === 'crashed' && (
        <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col gap-2">
          <div className="font-display text-4xl font-black text-[#FF5C8A]">
            💥 CRASHED @ {(game.crashMultiplier ?? game.currentMultiplier).toFixed(2)}×
          </div>
          <div
            className={`text-base font-extrabold ${
              myState.status === 'bailed' ? 'text-[#2CEAA3]' : 'text-[#FF5C8A]'
            }`}
          >
            {myState.status === 'bailed'
              ? `You escaped at ${myState.bailedMultiplier?.toFixed(2)}× (+$${myState.lastDelta})`
              : myState.status === 'crashed'
                ? `Lost $${myState.bet} — next launch loading…`
                : 'Next launch loading…'}
          </div>
        </div>
      )}
    </div>
  );
}
