import { useState } from 'react';
import type { PlayingCard } from '@friends-box/shared';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import {
  GamblingModeSelectPanel,
  HostGameOverPodium,
  HostGameTopBar,
  PhoneTimerPill,
  PlayingCardView,
  dedupeWagerPresets,
  emitMinigameAction,
  emitMinigamePlayAgain,
  useCountdownMs,
  type GamblingModeOption,
} from './newGameShared';

const BLACKJACK_MODES: readonly GamblingModeOption[] = [
  {
    id: 'target_race',
    badge: 'Mode 1 • Race',
    title: '🏁 Target Race ($2,000)',
    description: 'Start at $1,000 (4 hands max). First player to hit $2,000 wins immediately!',
  },
  {
    id: 'turbo_knockout',
    badge: 'Mode 2 • Escalating',
    title: '🔥 Turbo Knockout (3 Hands)',
    description: 'Min bet escalates every hand: $200 → $400 → 50%+ stack. No coasting!',
  },
  {
    id: 'pot_showdown',
    badge: 'Mode 3 • PvP Pot',
    title: '🏆 Closest-to-21 Showdown',
    description: '3 hands, no dealer! $200 flat ante into a shared pot — highest non-bust hand takes all!',
  },
];

function MiniCardChip({ card }: { card: PlayingCard }) {
  const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
  const symbol =
    card.suit === 'spades'
      ? '♠'
      : card.suit === 'hearts'
        ? '♥'
        : card.suit === 'diamonds'
          ? '♦'
          : '♣';
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded bg-white text-xs font-extrabold leading-none shadow-sm border border-[#1A1533]/40 select-none ${
        isRed ? 'text-[#E11D48]' : 'text-[#18181B]'
      }`}
    >
      {card.rank}
      {symbol}
    </span>
  );
}

export function BlackjackHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.blackjack;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  if (!game) return null;

  if (game.phase === 'game_over') {
    return (
      <HostGameOverPodium
        title="BLACKJACK"
        accent="#EF4444"
        winnerIds={game.winnerIds}
        rows={game.players.map((p) => ({
          playerId: p.playerId,
          name: p.name,
          avatarId: p.avatarId,
          headline: `$${p.bankroll.toLocaleString()}`,
          subtext: `${p.profit >= 0 ? '+' : ''}$${p.profit.toLocaleString()} profit • ${p.handsWon} hands won`,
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
          title="BLACKJACK"
          accent="#EF4444"
          subtitle="Pick a fast win-condition mode to deal!"
          onBackToVoting={onBackToVoting}
          onBackToLobby={onBackToLobby}
        />
        <GamblingModeSelectPanel
          title="Blackjack"
          accent="#EF4444"
          selectedMode={game.mode}
          options={BLACKJACK_MODES}
          canControl
        />
      </section>
    );
  }

  const isDense = game.players.length > 8;

  return (
    <section className="w-full max-w-5xl mx-auto flex flex-col gap-3 sm:gap-4 animate-pop-in">
      <HostGameTopBar
        title="BLACKJACK"
        accent="#EF4444"
        subtitle={
          game.mode === 'pot_showdown'
            ? `Closest-to-21 Pot Showdown • Hand ${game.roundNumber}/${game.totalRounds} • Pot $${game.pot}`
            : game.mode === 'turbo_knockout'
              ? `Turbo Knockout • Hand ${game.roundNumber}/${game.totalRounds} • Min Bet $${game.minBet}`
              : `Target Race • Hand ${game.roundNumber}/${game.totalRounds} • First to $${game.targetBankroll}`
        }
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      {/* Dealer / Shared Pot Felt */}
      <div
        className={`rounded-3xl bg-gradient-to-b from-[#0E3A2C] to-[#0A251D] border-2 border-[#2CEAA3]/35 shadow-xl text-center ${
          isDense ? 'p-4' : 'p-6'
        }`}
      >
        <div
          className={`flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[#A7F3D0] ${
            isDense ? 'mb-2' : 'mb-3'
          }`}
        >
          <span>
            {game.mode === 'pot_showdown'
              ? `🏆 SHARED POT: $${game.pot.toLocaleString()}`
              : `🃏 DEALER ${game.dealerHand.length > 0 ? `(${game.dealerValue})` : ''}`}
          </span>
          <span className={`font-display text-[#FFC947] ${isDense ? 'text-xl' : 'text-2xl'}`}>
            {game.phase === 'betting'
              ? `Place Bets (Min $${game.minBet}) • ${secs}s`
              : game.phase === 'playing'
                ? `Hit or Stand • ${secs}s`
                : 'Hand Result'}
          </span>
        </div>

        <div className={`flex items-center justify-center gap-3 ${isDense ? 'min-h-[68px]' : 'min-h-[84px]'}`}>
          {game.mode === 'pot_showdown' ? (
            <div className={`font-display font-bold text-[#FFC947] ${isDense ? 'text-xl' : 'text-2xl'}`}>
              {game.roundSummary ?? 'Closest to 21 without busting takes the whole pot!'}
            </div>
          ) : game.dealerHand.length === 0 ? (
            <span className="text-sm font-semibold text-[#A7F3D0]/70">
              Lock in your wager on your phone to deal!
            </span>
          ) : (
            <>
              {game.dealerHand.map((c, idx) => (
                <PlayingCardView key={idx} card={c} size={isDense ? 'sm' : 'md'} />
              ))}
              {Array.from({ length: game.dealerHiddenCount }).map((_, i) => (
                <PlayingCardView key={`h-${i}`} faceDown size={isDense ? 'sm' : 'md'} />
              ))}
            </>
          )}
        </div>
      </div>

      {/* Player Seats */}
      <div
        className={`grid ${
          isDense ? 'grid-cols-2 lg:grid-cols-4 gap-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'
        }`}
      >
        {game.players.map((p) => (
          <div
            key={p.playerId}
            className={`arcade-panel rounded-2xl flex flex-col border ${
              isDense ? 'p-2.5 gap-1.5' : 'p-4 gap-2.5'
            } ${
              p.lastOutcome === 'win' || p.lastOutcome === 'blackjack'
                ? 'border-[#2CEAA3]/70'
                : p.lastOutcome === 'bust' || p.lastOutcome === 'lose'
                  ? 'border-[#FF5C8A]/60'
                  : 'border-white/10'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <AvatarArt
                  avatarId={p.avatarId}
                  size={isDense ? 26 : 32}
                  className="rounded-xl shrink-0"
                />
                <div className="min-w-0">
                  <div
                    className={`font-bold text-white truncate ${
                      isDense ? 'text-xs' : 'text-sm'
                    }`}
                  >
                    {p.name}
                  </div>
                  <div className={`text-[#9A93C2] ${isDense ? 'text-[10px]' : 'text-[11px]'}`}>
                    Bet ${p.bet} {p.doubled ? '(2×)' : ''}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div
                  className={`font-display font-bold text-[#FFC947] ${
                    isDense ? 'text-base' : 'text-lg'
                  }`}
                >
                  ${p.bankroll.toLocaleString()}
                </div>
                <div className={`text-[10px] font-extrabold ${p.profit >= 0 ? 'text-[#2CEAA3]' : 'text-[#FF5C8A]'}`}>
                  {p.profit >= 0 ? '+' : ''}${p.profit}
                </div>
              </div>
            </div>

            {p.hand.length > 0 && (
              <div className={`flex items-center flex-wrap ${isDense ? 'gap-1' : 'gap-1.5'}`}>
                {isDense
                  ? p.hand.map((c, idx) => <MiniCardChip key={idx} card={c} />)
                  : p.hand.map((c, idx) => (
                      <PlayingCardView key={idx} card={c} size="sm" />
                    ))}
                <span
                  className={`ml-auto font-display font-bold text-white ${
                    isDense ? 'text-base' : 'text-xl'
                  }`}
                >
                  {p.handValue}
                </span>
              </div>
            )}

            <div className={`font-extrabold uppercase tracking-wider ${isDense ? 'text-[10px]' : 'text-xs'}`}>
              {p.lastOutcome ? (
                <span
                  className={
                    p.lastOutcome === 'win' || p.lastOutcome === 'blackjack'
                      ? 'text-[#2CEAA3]'
                      : p.lastOutcome === 'push'
                        ? 'text-[#FFC947]'
                        : 'text-[#FF5C8A]'
                  }
                >
                  {p.lastOutcome.toUpperCase()} ({p.lastDelta >= 0 ? '+' : ''}${p.lastDelta})
                </span>
              ) : (
                <span className="text-[#B9B4D9]">{p.status.replace('_', ' ')}</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function BlackjackPlayerView({
  room,
  me,
  onVipBackToVoting,
}: PlayerMinigameProps) {
  const game = room.blackjack;
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;
  const [betAmount, setBetAmount] = useState(100);
  const [err, setErr] = useState<string | null>(null);

  if (!game || !myState) return null;

  if (game.phase === 'game_over') {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-5 text-center flex flex-col gap-4">
        <div className="text-xs font-extrabold uppercase text-[#EF4444]">Blackjack Complete</div>
        <div className="font-display text-5xl font-bold text-[#FFC947]">
          ${myState.bankroll.toLocaleString()}
        </div>
        <div className={`text-sm font-bold ${myState.profit >= 0 ? 'text-[#2CEAA3]' : 'text-[#FF5C8A]'}`}>
          Profit: {myState.profit >= 0 ? '+' : ''}${myState.profit.toLocaleString()}
        </div>
        {me.isVip && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={emitMinigamePlayAgain}
              className="btn-tactile btn-primary-gold rounded-2xl py-3.5 text-base"
            >
              Deal Again ↻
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
          title="Blackjack"
          accent="#EF4444"
          selectedMode={game.mode}
          options={BLACKJACK_MODES}
          canControl={me.isVip}
          compact
        />
      </div>
    );
  }

  const effectiveMin =
    game.mode === 'turbo_knockout' && game.roundNumber >= 3
      ? Math.min(myState.bankroll, Math.max(10, Math.ceil(myState.bankroll * 0.5)))
      : Math.min(myState.bankroll, game.minBet);
  const clampBet = Math.max(effectiveMin, Math.min(myState.bankroll, betAmount));
  const wagerPresets = dedupeWagerPresets([
    { label: `MIN $${effectiveMin}`, amount: effectiveMin },
    { label: `$${Math.min(myState.bankroll, Math.max(effectiveMin, 250))}`, amount: Math.min(myState.bankroll, Math.max(effectiveMin, 250)) },
    { label: `$${Math.min(myState.bankroll, Math.max(effectiveMin, 500))}`, amount: Math.min(myState.bankroll, Math.max(effectiveMin, 500)) },
    { label: 'ALL-IN', amount: myState.bankroll },
  ]);

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      <div className="arcade-panel rounded-2xl p-3 flex items-center justify-between gap-2 text-xs font-extrabold">
        <span className="text-[#EF4444]">
          🃏 HAND {game.roundNumber}/{game.totalRounds}
          {game.targetBankroll ? ` • Goal $${game.targetBankroll}` : ''}
        </span>
        <div className="flex items-center gap-2">
          <PhoneTimerPill phaseEndsAt={game.phaseEndsAt} serverNow={game.serverNow} />
          <span className="text-[#FFC947]">${myState.bankroll.toLocaleString()}</span>
        </div>
      </div>

      {err && (
        <div className="rounded-xl bg-[#FF5C8A]/20 border border-[#FF5C8A]/50 px-3 py-2 text-xs font-bold text-[#FFC2D3]">
          {err}
        </div>
      )}

      {game.phase === 'betting' && myState.status === 'betting' && (
        <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-4">
          <div className="text-center">
            <div className="text-xs font-extrabold uppercase text-[#9A93C2]">
              Your Wager (Min ${effectiveMin})
            </div>
            <div className="font-display text-4xl font-bold text-[#FFC947]">${clampBet}</div>
          </div>
          <div
            className="grid gap-2"
            style={{ gridTemplateColumns: `repeat(${wagerPresets.length}, minmax(0, 1fr))` }}
          >
            {wagerPresets.map((preset) => (
              <button
                key={preset.amount}
                type="button"
                onClick={() => setBetAmount(preset.amount)}
                className={`rounded-xl border px-1 py-2 text-[11px] sm:text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                  clampBet === preset.amount
                    ? 'bg-[#FFC947]/25 border-[#FFC947] text-[#FFC947]'
                    : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              emitMinigameAction('bet', { amount: clampBet }, (res) => {
                if (!res.ok) setErr(res.error);
                else setErr(null);
              })
            }
            className="btn-tactile btn-primary-gold rounded-2xl py-4 text-lg"
          >
            LOCK BET (${clampBet})
          </button>
        </div>
      )}

      {game.mode !== 'pot_showdown' && game.dealerHand.length > 0 && (
        <div className="rounded-2xl bg-[#0E3A2C]/90 border border-[#2CEAA3]/35 px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#A7F3D0]">
            🃏 Dealer {game.dealerValue > 0 ? `(${game.dealerValue})` : ''}
          </div>
          <div className="flex items-center gap-1.5">
            {game.dealerHand.map((c, idx) => (
              <PlayingCardView key={idx} card={c} size="sm" />
            ))}
            {Array.from({ length: game.dealerHiddenCount }).map((_, i) => (
              <PlayingCardView key={`h-${i}`} faceDown size="sm" />
            ))}
          </div>
        </div>
      )}

      {myState.hand.length > 0 && (
        <div className="arcade-panel rounded-3xl p-5 flex flex-col items-center gap-4">
          <div className="text-xs font-extrabold uppercase text-[#9A93C2]">
            Your Hand ({myState.handValue}{myState.isSoft ? ' soft' : ''}) • Bet ${myState.bet}
          </div>
          <div className="flex items-center justify-center gap-2 flex-wrap">
            {myState.hand.map((c, idx) => (
              <PlayingCardView key={idx} card={c} size="md" />
            ))}
          </div>

          {game.phase === 'playing' && myState.status === 'playing' ? (
            <div
              className={`grid gap-2 w-full ${
                game.mode === 'pot_showdown' ? 'grid-cols-2' : 'grid-cols-3'
              }`}
            >
              <button
                type="button"
                onClick={() => emitMinigameAction('hit')}
                className="btn-tactile btn-primary-mint rounded-2xl py-4 text-base"
              >
                HIT
              </button>
              <button
                type="button"
                onClick={() => emitMinigameAction('stand')}
                className="btn-tactile btn-primary-coral rounded-2xl py-4 text-base"
              >
                STAND
              </button>
              {game.mode !== 'pot_showdown' && (
                <button
                  type="button"
                  disabled={myState.hand.length !== 2 || myState.bankroll < myState.bet}
                  onClick={() => emitMinigameAction('double')}
                  className="btn-tactile btn-primary-gold rounded-2xl py-4 text-sm disabled:opacity-40"
                >
                  2× DOUBLE
                </button>
              )}
            </div>
          ) : (
            <div className="font-display text-xl font-bold text-[#FFC947] uppercase">
              {myState.lastOutcome
                ? `${myState.lastOutcome} (${myState.lastDelta >= 0 ? '+' : ''}$${myState.lastDelta})`
                : myState.status}
            </div>
          )}
        </div>
      )}

      {game.phase === 'betting' && myState.status !== 'betting' && (
        <div className="arcade-panel rounded-3xl p-6 text-center font-bold text-[#2CEAA3]">
          {myState.status === 'sitting_out'
            ? 'Out of chips — spectating remaining hands!'
            : `Bet $${myState.bet} locked! Waiting for other players…`}
        </div>
      )}
    </div>
  );
}
