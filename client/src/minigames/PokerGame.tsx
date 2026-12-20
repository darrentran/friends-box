import { useState } from 'react';
import type { PokerPrivateState } from '@friends-box/shared';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import {
  GamblingModeSelectPanel,
  HostGameOverPodium,
  HostGameTopBar,
  PlayingCardView,
  emitMinigameAction,
  emitMinigamePlayAgain,
  useCountdownMs,
  usePrivateMinigameState,
  type GamblingModeOption,
} from './newGameShared';

const POKER_MODES: readonly GamblingModeOption[] = [
  {
    id: 'target_race',
    badge: 'Mode 1 • Race',
    title: '🏁 Target Race ($2,000)',
    description: '$25/$50 blinds (5 hands max). First player to stack $2,000 chips wins instantly!',
  },
  {
    id: 'turbo_knockout',
    badge: 'Mode 2 • Turbo Blinds',
    title: '🔥 Turbo Blinds Knockout',
    description: 'Blinds skyrocket every hand ($50/$100 → $100/$200 → $250/$500 → $500/$1K). Pure action!',
  },
  {
    id: 'pot_showdown',
    badge: 'Mode 3 • Big Ante Pot',
    title: '🏆 $250 Ante Pot Showdown',
    description: '3 fast hands — everyone posts a $250 flat ante into a huge pot every hand!',
  },
];

export function PokerHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.poker;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  if (!game) return null;

  if (game.phase === 'game_over') {
    const humans = game.players
      .filter((p) => !p.isBot)
      .sort((a, b) => b.chips - a.chips);
    return (
      <HostGameOverPodium
        title="TEXAS HOLD'EM"
        accent="#10B981"
        winnerIds={game.winnerIds}
        rows={humans.map((p) => ({
          playerId: p.playerId,
          name: p.name,
          avatarId: p.avatarId,
          headline: `$${p.chips.toLocaleString()}`,
          subtext: `${p.profit >= 0 ? '+' : ''}$${p.profit.toLocaleString()} profit`,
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
          title="TEXAS HOLD'EM"
          accent="#10B981"
          subtitle="Pick a fast tournament format to deal!"
          onBackToVoting={onBackToVoting}
          onBackToLobby={onBackToLobby}
        />
        <GamblingModeSelectPanel
          title="Texas Hold'em"
          accent="#10B981"
          selectedMode={game.mode}
          options={POKER_MODES}
          canControl
        />
      </section>
    );
  }

  return (
    <section className="w-full max-w-5xl mx-auto flex flex-col gap-4 animate-pop-in">
      <HostGameTopBar
        title="TEXAS HOLD'EM"
        accent="#10B981"
        subtitle={`Hand ${game.handNumber}/${game.totalHands} • Blinds $${game.smallBlind}/$${game.bigBlind}${game.ante > 0 ? ` • Ante $${game.ante}` : ''}${game.targetChips ? ` • First to $${game.targetChips}` : ''}`}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      {/* Community Board */}
      <div className="rounded-3xl p-6 bg-gradient-to-b from-[#0E3F2F] to-[#08261D] border-2 border-[#10B981]/45 shadow-xl text-center flex flex-col items-center gap-4">
        <div className="w-full flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[#A7F3D0]">
          <span>♠ {game.street.toUpperCase()}</span>
          <span className="rounded-full bg-[#FFC947] text-[#17122B] px-4 py-1 font-display text-lg">
            POT: ${game.pot.toLocaleString()}
          </span>
          <span className="font-display text-xl text-white">{secs}s</span>
        </div>

        <div className="flex items-center justify-center gap-2.5 sm:gap-3 min-h-[112px] flex-wrap">
          {Array.from({ length: 5 }).map((_, idx) => {
            const card = game.communityCards[idx];
            return card ? (
              <PlayingCardView key={idx} card={card} size="lg" />
            ) : (
              <div
                key={idx}
                className="w-20 h-28 rounded-2xl border-2 border-dashed border-white/20 bg-black/20 flex items-center justify-center text-white/20 font-display text-xl"
              >
                ?
              </div>
            );
          })}
        </div>

        {game.lastSummary && (
          <div className="rounded-2xl bg-[#FFC947]/20 border border-[#FFC947]/55 px-4 py-2 text-sm font-extrabold text-[#FFC947]">
            🏆 {game.lastSummary}
          </div>
        )}
      </div>

      {/* Table Seats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {game.players.map((p, idx) => {
          const isTurn = game.activePlayerId === p.playerId;
          const isDealer = game.dealerIndex === idx;
          return (
            <div
              key={p.playerId}
              className={`arcade-panel rounded-2xl p-4 border-2 transition-all ${
                isTurn
                  ? 'border-[#FFC947] shadow-[0_0_22px_rgba(255,201,71,0.3)]'
                  : p.wonLastPot > 0
                    ? 'border-[#2CEAA3]'
                    : 'border-white/10'
              } ${p.folded || p.busted ? 'opacity-55' : ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarArt avatarId={p.avatarId} size={36} className="rounded-xl shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm text-white truncate">{p.name}</span>
                      {isDealer && (
                        <span className="rounded-full bg-[#FFC947] text-[#17122B] px-1.5 py-0.5 text-[9px] font-black">
                          D
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#A59FCE]">
                      {isTurn ? '⏳ Acting now…' : p.lastAction ?? (p.busted ? 'Busted' : 'Waiting')}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-display text-lg font-bold text-[#2CEAA3]">
                    ${p.chips.toLocaleString()}
                  </div>
                  {p.currentBet > 0 && (
                    <div className="text-[10px] font-bold text-[#FFC947]">
                      In: ${p.currentBet}
                    </div>
                  )}
                </div>
              </div>

              {p.revealedCards && (
                <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                  <div className="flex gap-1.5">
                    {p.revealedCards.map((c, i) => (
                      <PlayingCardView key={i} card={c} size="sm" />
                    ))}
                  </div>
                  <span className="text-xs font-extrabold text-[#FFC947]">{p.bestHandName}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function PokerPlayerView({
  room,
  me,
  onVipBackToVoting,
}: PlayerMinigameProps) {
  const game = room.poker;
  const priv = usePrivateMinigameState<PokerPrivateState>('poker');
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;
  const [raiseAdd, setRaiseAdd] = useState(40);
  const [hideCards, setHideCards] = useState(false);

  if (!game || !myState) return null;

  if (game.phase === 'game_over') {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-5 text-center flex flex-col gap-4">
        <div className="text-xs font-extrabold uppercase text-[#10B981]">Texas Hold&apos;em Over</div>
        <div className="font-display text-5xl font-bold text-[#FFC947]">
          ${myState.chips.toLocaleString()}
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
      <div className="w-full max-w-md mx-auto">
        <GamblingModeSelectPanel
          title="Texas Hold'em"
          accent="#10B981"
          selectedMode={game.mode}
          options={POKER_MODES}
          canControl={me.isVip}
          compact
        />
      </div>
    );
  }

  const isMyTurn = game.phase === 'playing' && game.activePlayerId === me.id;
  const toCall = Math.max(0, game.currentBet - myState.currentBet);
  const minRaiseAmt = toCall + game.minRaise;
  const actualRaise = Math.min(myState.chips, Math.max(minRaiseAmt, raiseAdd));

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      <div className="arcade-panel rounded-2xl p-3 flex items-center justify-between text-xs font-extrabold">
        <span className="text-[#10B981]">♠ HAND {game.handNumber}/{game.totalHands} • POT ${game.pot}</span>
        <span className="text-[#FFC947]">${myState.chips.toLocaleString()}</span>
      </div>

      {/* Private Hole Cards */}
      <div className="arcade-panel rounded-3xl p-5 flex flex-col items-center gap-3">
        <div className="w-full flex items-center justify-between text-xs">
          <span className="font-extrabold uppercase tracking-wider text-[#9A93C2]">
            Your Secret Cards
          </span>
          <button
            type="button"
            onClick={() => setHideCards((v) => !v)}
            className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white border-0 cursor-pointer"
          >
            {hideCards ? '👁 Show' : '🙈 Peek Hide'}
          </button>
        </div>

        <div className="flex items-center justify-center gap-3">
          {priv && priv.holeCards.length > 0 ? (
            priv.holeCards.map((c, idx) => (
              <PlayingCardView key={idx} card={c} faceDown={hideCards} size="lg" />
            ))
          ) : (
            <span className="text-xs text-[#9A93C2]">Dealing cards…</span>
          )}
        </div>

        {priv?.currentBestHand && !hideCards && (
          <span className="rounded-full bg-[#10B981]/20 border border-[#10B981]/50 px-3 py-1 text-xs font-extrabold text-[#2CEAA3]">
            Best Hand: {priv.currentBestHand}
          </span>
        )}
      </div>

      {/* Actions */}
      {isMyTurn ? (
        <div className="arcade-panel rounded-3xl p-4 border-2 border-[#FFC947] flex flex-col gap-3">
          <div className="text-center font-display text-lg font-bold text-[#FFC947]">
            YOUR TURN! {toCall > 0 ? `$${toCall} to call` : 'Check or Raise'}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => emitMinigameAction('fold')}
              className="btn-tactile btn-primary-coral rounded-2xl py-3.5 text-base"
            >
              FOLD
            </button>
            <button
              type="button"
              onClick={() => emitMinigameAction(toCall === 0 ? 'check' : 'call')}
              className="btn-tactile btn-primary-mint rounded-2xl py-3.5 text-base"
            >
              {toCall === 0 ? 'CHECK' : `CALL $${Math.min(toCall, myState.chips)}`}
            </button>
          </div>
          {myState.chips > toCall && (
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={Math.min(myState.chips, minRaiseAmt)}
                  max={myState.chips}
                  step={10}
                  value={actualRaise}
                  onChange={(e) => setRaiseAdd(Number(e.target.value))}
                  className="flex-1 accent-[#FFC947]"
                />
                <span className="font-display font-bold text-[#FFC947] text-sm w-16 text-right">
                  +${actualRaise}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => emitMinigameAction('raise', { amount: actualRaise })}
                  className="btn-tactile btn-primary-gold rounded-2xl py-3 text-sm"
                >
                  RAISE +${actualRaise}
                </button>
                <button
                  type="button"
                  onClick={() => emitMinigameAction('all_in')}
                  className="btn-tactile btn-secondary rounded-2xl py-3 text-sm text-[#FFC947]"
                >
                  ALL-IN (${myState.chips})
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="arcade-panel rounded-2xl p-4 text-center text-xs font-bold text-[#B9B4D9]">
          {myState.folded
            ? 'You folded this hand — watching the showdown on TV.'
            : game.lastSummary ?? 'Waiting for other players to act…'}
        </div>
      )}
    </div>
  );
}
