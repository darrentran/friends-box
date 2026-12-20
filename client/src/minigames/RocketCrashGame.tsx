import { useState } from 'react';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import {
  GamblingModeSelectPanel,
  HostGameOverPodium,
  HostGameTopBar,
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

  return (
    <section className="w-full max-w-5xl mx-auto flex flex-col gap-4 animate-pop-in">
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

      <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-4">
        {/* Rocket Trajectory Stage */}
        <div
          className={`arcade-panel rounded-3xl p-6 relative overflow-hidden min-h-[290px] flex flex-col items-center justify-center border-2 ${
            game.phase === 'crashed'
              ? 'border-[#FF5C8A] bg-[#311325]/90'
              : game.phase === 'flying'
                ? 'border-[#F59E0B]'
                : 'border-white/15'
          }`}
        >
          {/* Curve SVG */}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-35 pointer-events-none">
            <path
              d={`M 5 92 Q ${5 + climbPct * 0.55} 92 ${5 + climbPct} ${92 - climbPct * 0.85}`}
              fill="none"
              stroke={game.phase === 'crashed' ? '#FF5C8A' : '#F59E0B'}
              strokeWidth="2.5"
            />
          </svg>

          <div className="relative z-10 text-center">
            <div className="text-5xl mb-2">
              {game.phase === 'crashed' ? '💥' : '🚀'}
            </div>
            <div
              className={`font-display text-6xl sm:text-7xl font-black tracking-tight ${
                game.phase === 'crashed'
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
                  ? 'ASCENDING — HIT BAIL BEFORE BOOM!'
                  : `EXPLODED AT ${(game.crashMultiplier ?? mult).toFixed(2)}×`}
            </div>
          </div>

          {game.roundBails.length > 0 && (
            <div className="relative z-10 mt-4 flex flex-wrap justify-center gap-1.5">
              {game.roundBails.slice(0, 6).map((b, i) => (
                <span
                  key={i}
                  className="rounded-full bg-[#2CEAA3]/20 border border-[#2CEAA3]/50 px-2.5 py-0.5 text-xs font-extrabold text-[#2CEAA3]"
                >
                  🪂 {b.playerName} @ {b.multiplier.toFixed(2)}× (+${b.profit})
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Live Profit Leaderboard */}
        <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-2.5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A93C2]">
            Standings (Profit)
          </div>
          {game.players.map((p) => (
            <div
              key={p.playerId}
              className="rounded-2xl bg-[#16132E] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AvatarArt avatarId={p.avatarId} size={34} className="rounded-xl shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-sm text-white truncate">{p.name}</div>
                  <div className="text-[11px] text-[#A59FCE]">
                    {p.status === 'bailed'
                      ? `🪂 Bailed ${p.bailedMultiplier?.toFixed(2)}× (+$${p.lastDelta})`
                      : p.status === 'crashed'
                        ? `💥 Crashed (-$${p.bet})`
                        : p.status === 'riding'
                          ? `🚀 Riding $${p.bet}`
                          : 'Waiting to bet'}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div
                  className={`font-display text-lg font-bold ${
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
      ? Math.max(10, Math.ceil(myState.bankroll * 0.5))
      : Math.min(myState.bankroll, game.minBet);
  const clampedBet = Math.max(effectiveMinBet, Math.min(myState.bankroll, bet));
  const livePayout =
    game.mode === 'pot_showdown' ? game.pot : Math.round(myState.bet * game.currentMultiplier);

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      <div className="arcade-panel rounded-2xl p-3 flex items-center justify-between text-xs font-extrabold">
        <span className="text-[#F59E0B]">🚀 LAUNCH {game.roundNumber}/{game.totalRounds}</span>
        <span className="text-[#FFC947]">${myState.bankroll.toLocaleString()}</span>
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
              Launch Wager (Min ${effectiveMinBet})
            </div>
            <div className="font-display text-4xl font-bold text-[#FFC947]">${clampedBet}</div>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[effectiveMinBet, Math.min(myState.bankroll, Math.max(effectiveMinBet, 250)), Math.min(myState.bankroll, Math.max(effectiveMinBet, 500)), myState.bankroll].map((amt, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setBet(amt)}
                className="rounded-xl bg-white/10 border border-white/10 py-2 text-xs font-extrabold text-white cursor-pointer"
              >
                {i === 0 ? `MIN $${amt}` : i === 3 ? 'ALL' : `$${amt}`}
              </button>
            ))}
          </div>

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
                className="flex-1 rounded-xl bg-[#14112B] border border-white/15 px-3 py-2 text-sm font-bold text-white"
              />
              {['1.5', '2.0', '3.0'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAutoBail(preset)}
                  className="rounded-xl bg-white/10 px-2.5 py-2 text-xs font-bold text-white border-0 cursor-pointer"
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
        <div className="arcade-panel rounded-3xl p-5 text-center flex flex-col gap-4">
          <div className="font-display text-6xl font-black text-[#2CEAA3]">
            {game.currentMultiplier.toFixed(2)}×
          </div>

          {myState.status === 'riding' ? (
            <button
              type="button"
              onPointerDown={() =>
                emitMinigameAction('bail', {}, (res) => {
                  if (!res.ok) setErr(res.error);
                  else setErr(null);
                })
              }
              className="btn-tactile btn-primary-coral w-full rounded-2xl py-7 text-2xl font-black"
            >
              🪂 BAIL OUT (${livePayout.toLocaleString()})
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
