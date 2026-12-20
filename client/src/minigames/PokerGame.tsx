import { useEffect, useState } from 'react';
import type { PlayingCard, PokerPrivateState } from '@friends-box/shared';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import { playSfx } from '../lib/audio';
import {
  GamblingModeSelectPanel,
  HostGameOverPodium,
  HostGameTopBar,
  PhoneTimerPill,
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

export function PokerHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.poker;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());

  // Dramatic heartbeat pulse when any player goes ALL-IN!
  const hasAllIn = Boolean(
    game?.phase === 'playing' && game.players.some((p) => p.allIn)
  );
  useEffect(() => {
    if (!hasAllIn) return;
    const beat = () => {
      playSfx('tick');
      window.setTimeout(() => playSfx('tick'), 180);
    };
    beat();
    const id = window.setInterval(beat, 1100);
    return () => window.clearInterval(id);
  }, [hasAllIn]);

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

  const isDense = game.players.length > 8;

  return (
    <section className="w-full max-w-5xl mx-auto flex flex-col gap-3 sm:gap-4 animate-pop-in">
      <HostGameTopBar
        title="TEXAS HOLD'EM"
        accent="#10B981"
        subtitle={`Hand ${game.handNumber}/${game.totalHands} • Blinds $${game.smallBlind}/$${game.bigBlind}${game.ante > 0 ? ` • Ante $${game.ante}` : ''}${game.targetChips ? ` • First to $${game.targetChips}` : ''}`}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      {/* Community Board */}
      <div
        className={`rounded-3xl bg-gradient-to-b from-[#0E3F2F] to-[#08261D] border-2 border-[#10B981]/45 shadow-xl text-center flex flex-col items-center ${
          isDense ? 'p-4 gap-2.5' : 'p-6 gap-4'
        }`}
      >
        <div className="w-full flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[#A7F3D0]">
          <span>♠ {game.street.toUpperCase()}</span>
          <span className="rounded-full bg-[#FFC947] text-[#17122B] px-4 py-1 font-display text-lg">
            POT: ${game.pot.toLocaleString()}
          </span>
          <span className="font-display text-xl text-white">{secs}s</span>
        </div>

        <div
          className={`flex items-center justify-center gap-2.5 sm:gap-3 flex-wrap ${
            isDense ? 'min-h-[84px]' : 'min-h-[112px]'
          }`}
        >
          {Array.from({ length: 5 }).map((_, idx) => {
            const card = game.communityCards[idx];
            return card ? (
              <PlayingCardView key={idx} card={card} size={isDense ? 'md' : 'lg'} />
            ) : (
              <div
                key={idx}
                className={`${
                  isDense ? 'w-14 h-20 rounded-xl text-lg' : 'w-20 h-28 rounded-2xl text-xl'
                } border-2 border-dashed border-white/20 bg-black/20 flex items-center justify-center text-white/20 font-display`}
              >
                ?
              </div>
            );
          })}
        </div>

        {game.lastSummary && (
          <div className="rounded-2xl bg-[#FFC947]/20 border border-[#FFC947]/55 px-4 py-1.5 text-sm font-extrabold text-[#FFC947]">
            🏆 {game.lastSummary}
          </div>
        )}
      </div>

      {/* Table Seats */}
      <div
        className={`grid ${
          isDense ? 'grid-cols-2 lg:grid-cols-4 gap-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'
        }`}
      >
        {game.players.map((p, idx) => {
          const isTurn = game.activePlayerId === p.playerId;
          const isDealer = game.dealerIndex === idx;
          return (
            <div
              key={p.playerId}
              className={`arcade-panel rounded-2xl border-2 transition-all ${
                isDense ? 'p-2.5' : 'p-4'
              } ${
                isTurn
                  ? 'border-[#FFC947] shadow-[0_0_22px_rgba(255,201,71,0.3)]'
                  : p.wonLastPot > 0
                    ? 'border-[#2CEAA3]'
                    : 'border-white/10'
              } ${p.folded || p.busted ? 'opacity-55' : ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className={`flex items-center min-w-0 ${isDense ? 'gap-2' : 'gap-2.5'}`}>
                  <AvatarArt
                    avatarId={p.avatarId}
                    size={isDense ? 28 : 36}
                    className="rounded-xl shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span
                        className={`font-bold text-white truncate ${
                          isDense ? 'text-xs' : 'text-sm'
                        }`}
                      >
                        {p.name}
                      </span>
                      {isDealer && (
                        <span className="rounded-full bg-[#FFC947] text-[#17122B] px-1.5 py-0.5 text-[9px] font-black shrink-0">
                          D
                        </span>
                      )}
                    </div>
                    <div className={`text-[#A59FCE] truncate ${isDense ? 'text-[10px]' : 'text-[11px]'}`}>
                      {isTurn ? '⏳ Acting now…' : p.lastAction ?? (p.busted ? 'Busted' : 'Waiting')}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`font-display font-bold text-[#2CEAA3] ${
                      isDense ? 'text-base' : 'text-lg'
                    }`}
                  >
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
                <div
                  className={`border-t border-white/10 flex items-center justify-between gap-1.5 ${
                    isDense ? 'mt-2 pt-1.5' : 'mt-3 pt-2'
                  }`}
                >
                  <div className="flex gap-1 flex-wrap">
                    {isDense
                      ? p.revealedCards.map((c, i) => <MiniCardChip key={i} card={c} />)
                      : p.revealedCards.map((c, i) => (
                          <PlayingCardView key={i} card={c} size="sm" />
                        ))}
                  </div>
                  <span
                    className={`font-extrabold text-[#FFC947] truncate ${
                      isDense ? 'text-[10px]' : 'text-xs'
                    }`}
                  >
                    {p.bestHandName}
                  </span>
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
  const [showHandHint, setShowHandHint] = useState(true);

  const isMyTurnNow = Boolean(game?.phase === 'playing' && game.activePlayerId === me.id);
  const toCallNow = game && myState ? Math.max(0, game.currentBet - myState.currentBet) : 0;
  const minRaiseNow = game ? toCallNow + game.minRaise : 40;

  useEffect(() => {
    setRaiseAdd(Math.max(10, minRaiseNow));
  }, [game?.handNumber, game?.street, isMyTurnNow, minRaiseNow]);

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
  const activePlayer = game.activePlayerId
    ? game.players.find((p) => p.playerId === game.activePlayerId) ?? null
    : null;
  const seatsAway = (() => {
    if (!activePlayer || myState.folded || myState.busted || myState.allIn) return null;
    const n = game.players.length;
    const activeIdx = game.players.findIndex((p) => p.playerId === activePlayer.playerId);
    const myIdx = game.players.findIndex((p) => p.playerId === me.id);
    if (activeIdx === -1 || myIdx === -1 || activeIdx === myIdx) return null;
    let count = 0;
    for (let step = 1; step <= n; step++) {
      const idx = (activeIdx + step) % n;
      const pl = game.players[idx];
      if (!pl.folded && !pl.busted && !pl.allIn) {
        count++;
      }
      if (idx === myIdx) break;
    }
    return count;
  })();
  const toCall = Math.max(0, game.currentBet - myState.currentBet);
  const minRaiseAmt = toCall + game.minRaise;
  const actualRaise = Math.min(myState.chips, Math.max(minRaiseAmt, raiseAdd));
  const raiseToTotal = myState.currentBet + actualRaise;
  const halfPotAdd = Math.min(myState.chips, Math.max(minRaiseAmt, toCall + Math.round(game.pot * 0.5)));
  const fullPotAdd = Math.min(myState.chips, Math.max(minRaiseAmt, toCall + game.pot));

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      <div className="arcade-panel rounded-2xl p-3 flex items-center justify-between gap-2 text-xs font-extrabold">
        <span className="text-[#10B981] min-w-0 truncate">♠ HAND {game.handNumber}/{game.totalHands}</span>
        <div className="flex items-center gap-2 shrink-0">
          {game.phase === 'playing' && (
            <PhoneTimerPill phaseEndsAt={game.phaseEndsAt} serverNow={game.serverNow} />
          )}
          <span className="text-[#FFC947]">${myState.chips.toLocaleString()}</span>
        </div>
      </div>

      {/* Compact Community Board */}
      <div className="rounded-2xl bg-[#0E3F2F]/90 border border-[#10B981]/40 px-3 py-2.5 flex flex-col items-center gap-1.5">
        <div className="w-full flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[#A7F3D0]">
          <span>Board • {game.street}</span>
          <span>Pot ${game.pot.toLocaleString()}</span>
        </div>
        <div className="flex items-center justify-center gap-1.5">
          {Array.from({ length: 5 }).map((_, idx) => {
            const card = game.communityCards[idx];
            return card ? (
              <PlayingCardView key={idx} card={card} size="sm" />
            ) : (
              <div
                key={idx}
                className="w-11 h-16 rounded-lg border border-dashed border-white/20 bg-black/20 flex items-center justify-center text-white/20 font-display text-xs"
              >
                ?
              </div>
            );
          })}
        </div>
      </div>

      {/* Private Hole Cards */}
      <div className="arcade-panel rounded-3xl p-5 flex flex-col items-center gap-3">
        <div className="w-full flex items-center justify-between text-xs gap-2">
          <span className="font-extrabold uppercase tracking-wider text-[#9A93C2] shrink-0">
            Hole Cards
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowHandHint((v) => !v)}
              className={`rounded-lg px-2 py-1 text-[11px] font-bold border cursor-pointer ${
                showHandHint
                  ? 'bg-[#10B981]/20 border-[#10B981]/50 text-[#2CEAA3]'
                  : 'bg-white/10 border-white/15 text-[#C7C2E6]'
              }`}
            >
              💡 Hint {showHandHint ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => setHideCards((v) => !v)}
              className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white border-0 cursor-pointer"
            >
              {hideCards ? '👁 Show' : '🙈 Peek Hide'}
            </button>
          </div>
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

        {showHandHint && !hideCards && (
          <div className="w-full flex flex-col items-center gap-1.5">
            {priv?.currentBestHand && (
              <span className="rounded-full bg-[#10B981]/20 border border-[#10B981]/50 px-3 py-1 text-xs font-extrabold text-[#2CEAA3]">
                You have: {priv.currentBestHand}
              </span>
            )}
            <div className="text-[10px] text-[#9A93C2] text-center leading-tight">
              Rank: Royal Flush &gt; Straight Flush &gt; 4-Kind &gt; Full House &gt; Flush &gt; Straight &gt; 3-Kind &gt; 2-Pair &gt; Pair
            </div>
          </div>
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
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: 'MIN', amt: Math.min(myState.chips, minRaiseAmt) },
                  { label: '½ POT', amt: halfPotAdd },
                  { label: 'POT', amt: fullPotAdd },
                  { label: 'ALL-IN', amt: myState.chips },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setRaiseAdd(chip.amt)}
                    className={`rounded-xl py-1.5 text-[11px] font-extrabold border cursor-pointer ${
                      actualRaise === chip.amt
                        ? 'bg-[#FFC947]/25 border-[#FFC947] text-[#FFC947]'
                        : 'bg-white/10 border-white/15 text-white'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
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
                <span className="font-display font-bold text-[#FFC947] text-xs w-20 text-right tabular-nums">
                  To ${raiseToTotal}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => emitMinigameAction('raise', { amount: actualRaise })}
                  className="btn-tactile btn-primary-gold rounded-2xl py-3 text-sm"
                >
                  RAISE TO ${raiseToTotal}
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
        <div className="arcade-panel rounded-2xl p-4 text-center flex flex-col gap-1">
          {game.activePlayerId && activePlayer ? (
            <>
              <div className="text-sm font-extrabold text-[#FFC947]">
                ⏳ Acting: {activePlayer.name}
              </div>
              <div className="text-xs font-bold text-[#B9B4D9]">
                {myState.folded
                  ? 'You folded this hand — watching the showdown on TV.'
                  : myState.busted
                    ? 'You are busted — spectating the table on TV.'
                    : myState.allIn
                      ? 'You are ALL-IN — waiting for the runout!'
                      : seatsAway === 1
                        ? "You're up next! (1 active seat away)"
                        : seatsAway && seatsAway > 1
                          ? `${seatsAway} active seats until your turn`
                          : 'Waiting for your turn…'}
              </div>
            </>
          ) : (
            <div className="text-xs font-bold text-[#B9B4D9]">
              {myState.folded
                ? 'You folded this hand — watching the showdown on TV.'
                : game.lastSummary ?? 'Waiting for other players to act…'}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
