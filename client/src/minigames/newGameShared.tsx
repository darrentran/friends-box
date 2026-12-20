import { useEffect, useRef, useState } from 'react';
import type {
  AvatarId,
  GamblingSubMode,
  MinigamePrivateState,
  PlayingCard,
} from '@friends-box/shared';
import {
  getLatestPrivateMinigameState,
  getSocket,
  subscribePrivateMinigameState,
} from '../lib/socket';
import { AvatarArt } from '../components/AvatarArt';
import { playSfx } from '../lib/audio';
import { triggerHaptic } from '../lib/haptics';

export function usePrivateMinigameState<T extends MinigamePrivateState>(
  minigameId: T['minigameId']
): T | null {
  const [priv, setPriv] = useState<MinigamePrivateState | null>(() =>
    getLatestPrivateMinigameState()
  );

  useEffect(() => {
    setPriv(getLatestPrivateMinigameState());
    return subscribePrivateMinigameState((next) => setPriv(next));
  }, []);

  if (priv && priv.minigameId === minigameId) {
    return priv as T;
  }
  return null;
}

export function emitMinigameAction(
  action: string,
  data?: Record<string, unknown>,
  onDone?: (res: { ok: true; data: Record<string, unknown> } | { ok: false; error: string }) => void
): void {
  const silentActions = new Set(['progress', 'stroke', 'clear', 'undo']);
  getSocket().emit('minigame:action', { action, data }, (res) => {
    if (res && !silentActions.has(action)) {
      if (!res.ok) {
        playSfx('wrong');
        triggerHaptic('error');
      } else {
        const d = res.data ?? {};
        if (action === 'reveal') {
          playSfx(d.hitMine ? 'bomb' : 'gem');
          triggerHaptic(d.hitMine ? 'heavy' : 'success');
        } else if (action === 'cashout' || action === 'bail') {
          playSfx('cashout');
          triggerHaptic('success');
        } else if (action === 'crash') {
          playSfx('bomb');
          triggerHaptic('heavy');
        } else if (action === 'start') {
          playSfx('launch');
          triggerHaptic('medium');
        } else if (action === 'hit' || action === 'double') {
          playSfx('card');
          triggerHaptic('light');
        } else if (
          action === 'bet' ||
          action === 'start_board' ||
          action === 'call' ||
          action === 'raise' ||
          action === 'all_in'
        ) {
          playSfx('chip');
          triggerHaptic(action === 'all_in' ? 'heavy' : 'light');
        } else if (typeof d.correct === 'boolean') {
          playSfx(d.correct ? 'correct' : 'wrong');
          triggerHaptic(d.correct ? 'success' : 'error');
        } else if (d.solved === true) {
          playSfx('correct');
          triggerHaptic('success');
        } else if (action === 'set_mode' || action === 'extend_clip' || action === 'next_book' || action === 'set_deck' || action === 'set_pack' || action === 'random_prompt') {
          playSfx('click');
          triggerHaptic('light');
        } else if (action === 'wager') {
          playSfx('chip');
          triggerHaptic('medium');
        } else if (action === 'aim') {
          playSfx('lock');
          triggerHaptic('medium');
        } else {
          playSfx('lock');
          triggerHaptic('light');
        }
      }
    }
    if (res && onDone) onDone(res);
  });
}

export function emitMinigamePlayAgain(): void {
  playSfx('launch');
  getSocket().emit('minigame:play_again');
}

export function useCountdownMs(phaseEndsAt: number, serverNow: number): number {
  const offsetRef = useRef<number>(serverNow - Date.now());
  const lastServerNowRef = useRef<number>(serverNow);
  if (lastServerNowRef.current !== serverNow) {
    lastServerNowRef.current = serverNow;
    offsetRef.current = serverNow - Date.now();
  }
  const [, setTick] = useState(0);

  useEffect(() => {
    if (phaseEndsAt <= 0) return;
    const id = setInterval(() => {
      setTick((t) => (t + 1) % 1_000_000);
    }, 100);
    return () => clearInterval(id);
  }, [phaseEndsAt]);

  if (phaseEndsAt <= 0) return 0;
  return Math.max(0, phaseEndsAt - (Date.now() + offsetRef.current));
}

export function PhoneTimerPill({
  phaseEndsAt,
  serverNow,
  urgentSec = 5,
}: {
  phaseEndsAt: number;
  serverNow: number;
  urgentSec?: number;
}) {
  const remainingMs = useCountdownMs(phaseEndsAt, serverNow);
  if (phaseEndsAt <= serverNow && remainingMs <= 0) return null;
  const secs = Math.max(0, Math.ceil(remainingMs / 1000));
  const urgent = secs > 0 && secs <= urgentSec;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums border ${
        urgent
          ? 'bg-[#FF5C8A]/25 border-[#FF5C8A]/60 text-[#FF9CB8] animate-pulse'
          : 'bg-white/10 border-white/15 text-[#FFC947]'
      }`}
    >
      ⏱ {secs}s
    </span>
  );
}

/** Deduplicates preset bet amounts so low-bankroll or high-min-bet rounds never show duplicate chips. */
export function dedupeWagerPresets(
  candidates: Array<{ label: string; amount: number }>
): Array<{ label: string; amount: number }> {
  const seen = new Set<number>();
  const out: Array<{ label: string; amount: number }> = [];
  for (const item of candidates) {
    const amt = Math.max(1, Math.round(item.amount));
    if (seen.has(amt)) continue;
    seen.add(amt);
    out.push({ label: item.label, amount: amt });
  }
  return out;
}

export function PlayingCardView({
  card,
  faceDown = false,
  size = 'md',
}: {
  card?: PlayingCard;
  faceDown?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims =
    size === 'sm'
      ? 'w-11 h-16 text-sm rounded-lg'
      : size === 'lg'
        ? 'w-20 h-28 text-2xl rounded-2xl'
        : 'w-14 h-20 text-lg rounded-xl';

  if (faceDown || !card) {
    return (
      <div
        className={`${dims} animate-card-deal bg-gradient-to-br from-[#3B2F7F] to-[#1D1742] border-2 border-[#7C6EE6]/60 shadow-md flex items-center justify-center font-display font-bold text-[#FFC947] select-none`}
      >
        ★
      </div>
    );
  }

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
    <div
      className={`${dims} animate-card-deal bg-white border-2 border-[#1A1533] shadow-lg flex flex-col items-center justify-center font-display font-extrabold select-none ${
        isRed ? 'text-[#E11D48]' : 'text-[#18181B]'
      }`}
    >
      <span className="leading-none">{card.rank}</span>
      <span className="leading-none mt-0.5">{symbol}</span>
    </div>
  );
}

export function HostGameTopBar({
  title,
  accent,
  subtitle,
  onBackToVoting,
  onBackToLobby,
}: {
  title: string;
  accent: string;
  subtitle: string;
  onBackToVoting: () => void;
  onBackToLobby: () => void;
}) {
  return (
    <div className="w-full max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white m-0">
          <span style={{ color: accent }}>{title}</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#B9B4D9] m-0 mt-0.5">{subtitle}</p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBackToVoting}
          className="btn-tactile btn-secondary rounded-xl px-3.5 py-2 text-xs"
        >
          Pick Another Game
        </button>
        <button
          type="button"
          onClick={onBackToLobby}
          className="btn-tactile btn-secondary rounded-xl px-3.5 py-2 text-xs"
        >
          Lobby
        </button>
      </div>
    </div>
  );
}

export function HostGameOverPodium({
  title,
  accent,
  winnerIds,
  rows,
  onBackToVoting,
  onBackToLobby,
}: {
  title: string;
  accent: string;
  winnerIds: string[];
  rows: Array<{
    playerId: string;
    name: string;
    avatarId: AvatarId;
    headline: string;
    subtext?: string;
  }>;
  onBackToVoting: () => void;
  onBackToLobby: () => void;
}) {
  const winners = rows.filter((r) => winnerIds.includes(r.playerId));
  const isDense = rows.length > 6;
  const winnerBannerText =
    winners.length > 3
      ? `${winners
          .slice(0, 3)
          .map((w) => w.name)
          .join(', ')} +${winners.length - 3} more`
      : winners.map((w) => w.name).join(' & ');

  return (
    <div
      className={`w-full ${
        isDense ? 'max-w-6xl' : 'max-w-4xl'
      } mx-auto arcade-panel rounded-3xl p-5 sm:p-7 text-center flex flex-col gap-4 sm:gap-5 animate-pop-in`}
    >
      <div>
        <span
          className="inline-block rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider"
          style={{ backgroundColor: `${accent}24`, color: accent }}
        >
          {title} — Final Results
        </span>
        <h2 className="font-display text-3xl sm:text-5xl font-bold text-white mt-2 mb-0">
          {winners.length > 0 ? (
            <>
              🏆 <span className="text-[#FFC947]">{winnerBannerText}</span>{' '}
              {winners.length > 1 ? 'TIE!' : 'WINS!'}
            </>
          ) : (
            'GAME OVER'
          )}
        </h2>
      </div>

      <div
        className={
          isDense
            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-left max-h-[46vh] overflow-y-auto pr-1'
            : 'flex flex-col gap-2 text-left'
        }
      >
        {rows.map((r, i) => {
          const isWinner = winnerIds.includes(r.playerId);
          return (
            <div
              key={r.playerId}
              className={`rounded-2xl flex items-center justify-between border ${
                isDense ? 'px-3 py-2 gap-2' : 'px-4 py-3 gap-3'
              } ${
                isWinner
                  ? 'bg-[#FFC947]/15 border-[#FFC947]/60'
                  : 'bg-[#16132E]/90 border-white/10'
              }`}
            >
              <div className={`flex items-center min-w-0 ${isDense ? 'gap-2' : 'gap-3'}`}>
                <span
                  className={`font-display font-bold text-center text-[#FFC947] shrink-0 ${
                    isDense ? 'text-sm w-6' : 'text-lg w-7'
                  }`}
                >
                  {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
                </span>
                <AvatarArt
                  avatarId={r.avatarId}
                  size={isDense ? 28 : 38}
                  className="rounded-xl shrink-0"
                />
                <div className="min-w-0">
                  <div className={`font-bold text-white truncate ${isDense ? 'text-xs sm:text-sm' : ''}`}>
                    {r.name}
                  </div>
                  {r.subtext && (
                    <div className={`text-[#A59FCE] truncate ${isDense ? 'text-[10px]' : 'text-xs'}`}>
                      {r.subtext}
                    </div>
                  )}
                </div>
              </div>
              <div
                className={`font-display font-bold text-[#2CEAA3] shrink-0 ${
                  isDense ? 'text-sm sm:text-base' : 'text-xl'
                }`}
              >
                {r.headline}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={emitMinigamePlayAgain}
          className="btn-tactile btn-primary-gold rounded-2xl px-6 py-3 text-base"
        >
          Play Again ↻
        </button>
        <button
          type="button"
          onClick={onBackToVoting}
          className="btn-tactile btn-secondary rounded-2xl px-5 py-3 text-sm"
        >
          Pick Another Game
        </button>
        <button
          type="button"
          onClick={onBackToLobby}
          className="btn-tactile btn-secondary rounded-2xl px-5 py-3 text-sm"
        >
          Lobby
        </button>
      </div>
    </div>
  );
}

export interface GamblingModeOption {
  id: GamblingSubMode;
  badge: string;
  title: string;
  description: string;
}

export function GamblingModeSelectPanel({
  title,
  accent,
  selectedMode,
  options,
  canControl,
  compact = false,
}: {
  title: string;
  accent: string;
  selectedMode: GamblingSubMode;
  options: readonly GamblingModeOption[];
  canControl: boolean;
  compact?: boolean;
}) {
  return (
    <div className={`arcade-panel rounded-3xl flex flex-col gap-4 animate-pop-in ${compact ? 'p-4' : 'p-6 sm:p-8'}`}>
      <div className="text-center">
        <span
          className="inline-block rounded-full px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider"
          style={{ backgroundColor: `${accent}24`, color: accent }}
        >
          {title} — Pick a Game Mode
        </span>
        <p className="text-xs sm:text-sm text-[#B9B4D9] mt-1.5 mb-0">
          {canControl
            ? 'Select a fast win-condition format and launch!'
            : 'Host or VIP is choosing the game mode…'}
        </p>
      </div>

      <div className={compact ? 'flex flex-col gap-2.5' : 'grid grid-cols-1 md:grid-cols-3 gap-3.5'}>
        {options.map((opt) => {
          const isSelected = opt.id === selectedMode;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={!canControl}
              onClick={() => emitMinigameAction('select_mode', { mode: opt.id })}
              className={`text-left rounded-2xl transition-all ${compact ? 'p-3.5' : 'p-5'} ${
                canControl ? 'cursor-pointer' : 'cursor-default'
              }`}
              style={{
                background: isSelected ? `${accent}22` : 'rgba(20, 16, 42, 0.85)',
                border: isSelected ? `2.5px solid ${accent}` : '1.5px solid rgba(255,255,255,0.12)',
              }}
            >
              <span
                className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                style={{
                  backgroundColor: isSelected ? accent : 'rgba(255,255,255,0.1)',
                  color: isSelected ? '#17122B' : '#C7C2E6',
                }}
              >
                {opt.badge}
              </span>
              <div className={`font-display font-bold text-white mt-2 ${compact ? 'text-base' : 'text-xl'}`}>
                {opt.title}
              </div>
              <p className="text-xs text-[#C7C2E6] mt-1 mb-0 leading-snug">
                {opt.description}
              </p>
            </button>
          );
        })}
      </div>

      {canControl && (
        <div className={compact ? 'w-full' : 'flex justify-end'}>
          <button
            type="button"
            onClick={() => emitMinigameAction('start', { mode: selectedMode })}
            className={`btn-tactile btn-primary-gold rounded-2xl ${
              compact ? 'w-full py-3.5 text-base' : 'px-8 py-3.5 text-lg'
            }`}
          >
            START {title.toUpperCase()} ▶
          </button>
        </div>
      )}
    </div>
  );
}
