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

const MINES_MODES: readonly GamblingModeOption[] = [
  {
    id: 'target_race',
    badge: 'Mode 1 • Race',
    title: '🏁 Target Race ($2,000)',
    description: 'Start at $1,000 (75s max). First player to reach $2,000 wins immediately!',
  },
  {
    id: 'turbo_knockout',
    badge: 'Mode 2 • High Roller',
    title: '🔥 Turbo Escalation (60s)',
    description: 'Min bet jumps $200 → $350 → $500 and 3+ mines mandatory. Big swings only!',
  },
  {
    id: 'pot_showdown',
    badge: 'Mode 3 • Equal Stakes',
    title: '🏆 3-Board Fixed Showdown',
    description: 'Every player gets 3 equal $200 boards (no snowballing) — highest total profit wins!',
  },
];

export function MinesHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.mines;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  if (!game) return null;

  if (game.phase === 'game_over') {
    return (
      <HostGameOverPodium
        title="MINES"
        accent="#22D3EE"
        winnerIds={game.winnerIds}
        rows={game.players.map((p) => ({
          playerId: p.playerId,
          name: p.name,
          avatarId: p.avatarId,
          headline: `${p.profit >= 0 ? '+' : ''}$${p.profit.toLocaleString()}`,
          subtext: `Bankroll $${p.bankroll.toLocaleString()} • Best ${p.bestMultiplier.toFixed(2)}× • ${p.roundsCashedOut}W/${p.roundsBusted}L`,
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
          title="MINES"
          accent="#22D3EE"
          subtitle="Pick a fast profit mode to launch the 5×5 gem hunt!"
          onBackToVoting={onBackToVoting}
          onBackToLobby={onBackToLobby}
        />
        <GamblingModeSelectPanel
          title="Mines"
          accent="#22D3EE"
          selectedMode={game.mode}
          options={MINES_MODES}
          canControl
        />
      </section>
    );
  }

  return (
    <section className="w-full max-w-5xl mx-auto flex flex-col gap-4 animate-pop-in">
      <HostGameTopBar
        title="MINES"
        accent="#22D3EE"
        subtitle={
          game.phase === 'countdown'
            ? 'Starting gem hunt…'
            : game.mode === 'target_race'
              ? `Target Race • First to $${game.targetBankroll} • ${secs}s left`
              : game.mode === 'turbo_knockout'
                ? `Turbo Escalation • Min Bet $${game.minBet} • ${game.minMines}+ Mines • ${secs}s left`
                : `3-Board Fixed Showdown ($${game.fixedBet}/board) • ${secs}s left`
        }
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#22D3EE]">
            💎 Live Profit Leaderboard
          </span>
          <span className="font-display text-3xl font-bold text-[#FFC947]">{secs}s</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {game.players.map((p, idx) => (
            <div
              key={p.playerId}
              className="rounded-2xl bg-[#14112B] border border-white/10 p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-display text-lg font-bold text-[#FFC947] w-6">
                  #{idx + 1}
                </span>
                <AvatarArt avatarId={p.avatarId} size={38} className="rounded-xl shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{p.name}</div>
                  <div className="text-xs text-[#A59FCE]">
                    {p.board.status === 'active' ? (
                      <span className="text-[#22D3EE] font-bold">
                        In board ({p.board.mineCount}💣) • {p.board.currentMultiplier.toFixed(2)}× (${p.board.potentialPayout})
                      </span>
                    ) : p.board.status === 'busted' ? (
                      <span className="text-[#FF5C8A]">💥 Hit mine (${p.board.lastDelta})</span>
                    ) : p.board.status === 'cashed_out' ? (
                      <span className="text-[#2CEAA3]">💰 Cashed +${p.board.lastDelta}</span>
                    ) : (
                      'Setting up board…'
                    )}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div
                  className={`font-display text-2xl font-bold ${
                    p.profit >= 0 ? 'text-[#2CEAA3]' : 'text-[#FF5C8A]'
                  }`}
                >
                  {p.profit >= 0 ? '+' : ''}${p.profit.toLocaleString()}
                </div>
                <div className="text-[11px] text-[#9A93C2]">
                  Bal ${p.bankroll.toLocaleString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function MinesPlayerView({
  room,
  me,
  onVipBackToVoting,
}: PlayerMinigameProps) {
  const game = room.mines;
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  const [mineCount, setMineCount] = useState(3);
  const [bet, setBet] = useState(100);
  const [err, setErr] = useState<string | null>(null);

  if (!game || !myState) return null;

  if (game.phase === 'game_over') {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-5 text-center flex flex-col gap-4">
        <div className="text-xs font-extrabold uppercase text-[#22D3EE]">Mines Complete</div>
        <div
          className={`font-display text-5xl font-bold ${
            myState.profit >= 0 ? 'text-[#2CEAA3]' : 'text-[#FF5C8A]'
          }`}
        >
          {myState.profit >= 0 ? '+' : ''}${myState.profit.toLocaleString()}
        </div>
        <div className="text-xs text-[#C7C2E6]">
          Final Bankroll: ${myState.bankroll.toLocaleString()} • Best {myState.bestMultiplier.toFixed(2)}×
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
          title="Mines"
          accent="#22D3EE"
          selectedMode={game.mode}
          options={MINES_MODES}
          canControl={me.isVip}
          compact
        />
      </div>
    );
  }

  const board = myState.board;
  const isActive = board.status === 'active';
  const effectiveMinBet = Math.min(myState.bankroll, game.minBet);
  const clampedBet =
    game.fixedBet !== null
      ? Math.min(myState.bankroll, game.fixedBet)
      : Math.max(effectiveMinBet, Math.min(myState.bankroll, bet));
  const clampedMines = Math.max(game.minMines, mineCount);
  const outOfBoards = game.maxBoards !== null && myState.boardsUsed >= game.maxBoards;
  const secs = Math.ceil(remainingMs / 1000);

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      <div className="arcade-panel rounded-2xl p-3 flex items-center justify-between text-xs font-extrabold">
        <span className="text-[#22D3EE]">💎 BAL ${myState.bankroll.toLocaleString()}</span>
        <span className={myState.profit >= 0 ? 'text-[#2CEAA3]' : 'text-[#FF5C8A]'}>
          {myState.profit >= 0 ? '+' : ''}${myState.profit}
        </span>
        <span className="text-[#FFC947]">{secs}s</span>
      </div>

      {err && (
        <div className="rounded-xl bg-[#FF5C8A]/20 border border-[#FF5C8A]/50 px-3 py-1.5 text-xs font-bold text-[#FFC2D3]">
          {err}
        </div>
      )}

      {/* 5x5 Stake-Style Grid */}
      <div className="arcade-panel rounded-3xl p-3.5">
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: 25 }).map((_, idx) => {
            const isSafe = board.revealedSafe.includes(idx);
            const isMine = board.revealedMines.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                disabled={!isActive || isSafe}
                onClick={() =>
                  emitMinigameAction('reveal', { index: idx }, (res) => {
                    if (!res.ok) setErr(res.error);
                    else setErr(null);
                  })
                }
                className={`aspect-square rounded-xl border-2 flex items-center justify-center text-xl font-bold transition-transform ${
                  isSafe
                    ? 'bg-[#123A32] border-[#2CEAA3] scale-95'
                    : isMine
                      ? 'bg-[#4A182B] border-[#FF5C8A]'
                      : isActive
                        ? 'bg-[#211C42] border-white/15 hover:border-[#22D3EE] active:scale-95 cursor-pointer'
                        : 'bg-[#171430] border-white/8 opacity-75'
                }`}
              >
                {isSafe ? '💎' : isMine ? '💣' : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Controls */}
      {isActive ? (
        <button
          type="button"
          disabled={board.revealedSafe.length === 0}
          onClick={() => emitMinigameAction('cashout')}
          className="btn-tactile btn-primary-mint w-full rounded-2xl py-4 text-lg disabled:opacity-45"
        >
          {board.revealedSafe.length === 0
            ? `TAP A TILE • NEXT ${board.nextMultiplier.toFixed(2)}×`
            : `CASH OUT $${board.potentialPayout.toLocaleString()} (${board.currentMultiplier.toFixed(2)}×)`}
        </button>
      ) : (
        <div className="arcade-panel rounded-3xl p-4 flex flex-col gap-3">
          {board.status === 'busted' && (
            <div className="text-center text-xs font-extrabold text-[#FF5C8A]">
              💥 BOOM! Lost ${board.bet} — start a fresh board!
            </div>
          )}
          {board.status === 'cashed_out' && (
            <div className="text-center text-xs font-extrabold text-[#2CEAA3]">
              💰 Cashed out +${board.lastDelta} profit!
            </div>
          )}

          <div>
            <div className="flex justify-between text-[11px] font-bold text-[#9A93C2] mb-1">
              <span>Mines (💣){game.minMines > 1 ? ` • Min ${game.minMines}` : ''}</span>
              <span className="text-white">{clampedMines} mines</span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {[1, 3, 5, 8, 12, 16].map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={m < game.minMines}
                  onClick={() => setMineCount(m)}
                  className={`rounded-xl py-1.5 text-xs font-extrabold border cursor-pointer disabled:opacity-30 ${
                    clampedMines === m
                      ? 'bg-[#22D3EE] text-[#121024] border-[#22D3EE]'
                      : 'bg-white/10 text-white border-white/10'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {game.fixedBet === null ? (
            <div>
              <div className="flex justify-between text-[11px] font-bold text-[#9A93C2] mb-1">
                <span>Wager (Min ${effectiveMinBet})</span>
                <span className="text-[#FFC947]">${clampedBet}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[effectiveMinBet, Math.min(myState.bankroll, Math.max(effectiveMinBet, 250)), Math.min(myState.bankroll, Math.max(effectiveMinBet, 500)), myState.bankroll].map((amt, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setBet(amt)}
                    className="rounded-xl bg-white/10 border border-white/10 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                  >
                    {i === 0 ? `MIN $${amt}` : i === 3 ? 'ALL' : `$${amt}`}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center text-xs font-bold text-[#FFC947]">
              Fixed Wager: ${clampedBet} • Boards Used: {myState.boardsUsed}/{game.maxBoards}
            </div>
          )}

          <button
            type="button"
            disabled={game.phase !== 'playing' || myState.bankroll < 10 || outOfBoards}
            onClick={() =>
              emitMinigameAction('start_board', { mineCount: clampedMines, bet: clampedBet }, (res) => {
                if (!res.ok) setErr(res.error);
                else setErr(null);
              })
            }
            className="btn-tactile btn-primary-gold w-full rounded-2xl py-3.5 text-base disabled:opacity-45"
          >
            {outOfBoards
              ? `ALL ${game.maxBoards} BOARDS FINISHED ✓`
              : myState.bankroll < 10
                ? 'OUT OF CHIPS'
                : `BET $${clampedBet} & START BOARD`}
          </button>
        </div>
      )}
    </div>
  );
}
