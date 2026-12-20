import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type {
  PokePriceGuessClue,
  PokePricePlayerState,
  PokePricePublicItem,
  PokePriceState,
} from '@friends-box/shared';
import { AvatarArt } from '../components/AvatarArt';
import { MinigameIcon } from '../components/MinigameIcon';
import { getSocket } from '../lib/socket';
import { playSfx } from '../lib/audio';
import type {
  HostMinigameProps,
  PlayerMinigameProps,
} from './EmptyMinigameShell';

function usePokePriceTimer(game: PokePriceState | null): {
  remainingMs: number;
  progress: number;
} {
  const offsetRef = useRef<number>(0);

  useEffect(() => {
    if (!game) return;
    offsetRef.current = game.serverNow - Date.now();
  }, [game?.serverNow, game?.phase, game?.roundNumber]);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!game || game.phase === 'game_over' || game.phaseDurationMs <= 0) return;
    let rafId = 0;
    const tick = () => {
      setNowMs(Date.now());
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [game?.phase, game?.phaseEndsAt, game?.phaseDurationMs]);

  if (!game || game.phaseDurationMs <= 0) {
    return { remainingMs: 0, progress: 0 };
  }
  const syncedNow = nowMs + offsetRef.current;
  const remainingMs = Math.max(0, game.phaseEndsAt - syncedNow);
  const progress = Math.max(0, Math.min(1, remainingMs / game.phaseDurationMs));
  return { remainingMs, progress };
}

function vibrate(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported browsers
  }
}

function formatCurrency(amount: number, currency: 'CAD' | 'USD' = 'CAD'): string {
  const prefix = currency === 'CAD' ? 'CA$' : '$';
  return `${prefix}${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function ProductArtwork({
  item,
  size = 'lg',
}: {
  item: PokePricePublicItem;
  size?: 'sm' | 'lg';
}) {
  const highRes = item.imageUrl.replace('_200w.jpg', '_400w.jpg');
  const [src, setSrc] = useState<string>(highRes);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSrc(item.imageUrl.replace('_200w.jpg', '_400w.jpg'));
    setFailed(false);
  }, [item.imageUrl, item.productId]);

  const dims =
    size === 'sm'
      ? 'w-16 h-20 rounded-xl p-1'
      : 'w-44 h-56 sm:w-56 sm:h-72 rounded-2xl p-2';

  const borderStyle =
    item.kind === 'sealed'
      ? 'border-[#FFCB05]/65 bg-gradient-to-b from-[#3A2B18] to-[#1A1530] shadow-[0_14px_34px_rgba(255,203,5,0.22)]'
      : 'border-[#58C4FF]/65 bg-gradient-to-b from-[#1D2D4E] to-[#1A1530] shadow-[0_14px_34px_rgba(88,196,255,0.22)]';

  return (
    <div
      className={`border-2 flex items-center justify-center overflow-hidden shrink-0 ${dims} ${borderStyle}`}
    >
      {failed ? (
        <div className="flex flex-col items-center justify-center text-center p-2 gap-1.5">
          <MinigameIcon id="poke-price" size={size === 'sm' ? 28 : 56} />
          {size === 'lg' && (
            <span className="text-[11px] font-bold text-[#C7C2E6] line-clamp-2">
              {item.name}
            </span>
          )}
        </div>
      ) : (
        <img
          src={src}
          alt={item.name}
          onError={() => {
            if (src !== item.imageUrl) {
              setSrc(item.imageUrl);
            } else {
              setFailed(true);
            }
          }}
          className="w-full h-full object-contain rounded-lg"
        />
      )}
    </div>
  );
}

function clueTileVisual(clue: PokePriceGuessClue): {
  bg: string;
  symbol: string;
  label: string;
} {
  if (clue.temp === 'hit') {
    return {
      bg: 'bg-[#2CEAA3] text-[#0D211B] border-[#8EFFD0]',
      symbol: '✓',
      label: 'BULLSEYE!',
    };
  }
  const arrow = clue.dir === 'higher' ? '↑' : '↓';
  if (clue.temp === 'close') {
    return {
      bg: 'bg-[#FFC947] text-[#1D132B] border-[#FFE38E]',
      symbol: arrow,
      label: clue.dir === 'higher' ? 'CLOSE • GO HIGHER ↑' : 'CLOSE • GO LOWER ↓',
    };
  }
  return {
    bg: 'bg-[#FF5C8A] text-white border-[#FFA3BE]',
    symbol: arrow,
    label: clue.dir === 'higher' ? 'WAY HIGHER ↑' : 'WAY LOWER ↓',
  };
}

function ClueSlotsBar({
  guesses,
  maxGuesses,
}: {
  guesses: PokePriceGuessClue[];
  maxGuesses: number;
}) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: maxGuesses }).map((_, i) => {
        const clue = guesses[i];
        if (!clue) {
          return (
            <span
              key={i}
              className="w-6 h-6 rounded-md bg-white/[0.06] border border-white/12 inline-flex items-center justify-center text-[10px] text-white/25"
            >
              ·
            </span>
          );
        }
        const vis = clueTileVisual(clue);
        return (
          <span
            key={i}
            className={`w-6 h-6 rounded-md border font-display text-xs inline-flex items-center justify-center animate-pop-in ${vis.bg}`}
          >
            {vis.symbol}
          </span>
        );
      })}
    </div>
  );
}

// ============================================================================
// HOST TV VIEW
// ============================================================================

export function PokePriceHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.pokePrice;
  const { remainingMs, progress } = usePokePriceTimer(game);

  const winners = useMemo(() => {
    if (!game) return [];
    const winSet = new Set(game.winnerIds);
    return game.players.filter((p) => winSet.has(p.playerId));
  }, [game]);

  function handlePlayAgain() {
    getSocket().emit('poke_price:play_again');
  }

  if (!game) {
    return (
      <div className="w-full max-w-4xl mx-auto arcade-panel rounded-3xl p-8 text-center">
        <p className="text-[#C7C2E6] font-semibold">Loading PokéPrice…</p>
      </div>
    );
  }

  const countdownSec = Math.max(1, Math.ceil(remainingMs / 1000));
  const timerSec = Math.ceil(remainingMs / 1000);
  const reveal = game.lastReveal;
  const isDense = game.players.length > 8;

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col gap-4 sm:gap-5 animate-pop-in">
      {/* Top Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#FFCB05]/18 border border-[#FFCB05]/50 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.14em] text-[#FFE066]">
            <MinigameIcon id="poke-price" size={18} />
            PokéPrice
          </span>
          {game.roundNumber > 0 && (
            <span className="rounded-full bg-[#242044] border border-white/12 px-3.5 py-1 text-xs font-bold text-white">
              ITEM {game.roundNumber} / {game.totalRounds}
            </span>
          )}
          <span className="rounded-full bg-[#242044] border border-white/12 px-3 py-1 text-[11px] font-semibold text-[#B9B4D9]">
            {game.dataSource === 'tcgcsv' ? 'Live TCGCSV' : 'Offline Pool'} • {game.currency} (1 USD = {game.fxRate.toFixed(2)} CAD)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToVoting}
            className="btn-tactile btn-secondary rounded-full px-3.5 py-1.5 text-xs"
          >
            Switch Game
          </button>
          <button
            type="button"
            onClick={onBackToLobby}
            className="btn-tactile btn-secondary rounded-full px-3.5 py-1.5 text-xs"
          >
            Lobby
          </button>
        </div>
      </div>

      {/* Main Stage */}
      {game.players.length === 0 ? (
        <div className="arcade-panel rounded-3xl p-8 text-center flex flex-col items-center gap-4">
          <h1 className="font-display text-3xl text-white m-0">
            Waiting for Players to Join!
          </h1>
          <p className="text-[#B9B4D9] max-w-md m-0">
            Join room <strong className="text-[#FFC947]">{room.code}</strong> on a phone, then hit Restart or head back to Lobby.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={handlePlayAgain}
              className="btn-tactile btn-primary-mint rounded-2xl px-6 py-3 text-base"
            >
              Restart
            </button>
            <button
              type="button"
              onClick={onBackToLobby}
              className="btn-tactile btn-primary-gold rounded-2xl px-6 py-3 text-base"
            >
              Back to Lobby
            </button>
          </div>
        </div>
      ) : game.phase === 'countdown' ? (
        <div className="arcade-panel rounded-3xl p-8 sm:p-10 text-center flex flex-col items-center gap-5 border-[#FFCB05]/50">
          <div className="w-20 h-20 rounded-3xl bg-[#FFCB05]/20 flex items-center justify-center">
            <MinigameIcon id="poke-price" size={56} />
          </div>
          <div>
            <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#FFE066]">
              Costcodle • Pokémon Edition
            </span>
            <h1 className="font-display text-3xl sm:text-5xl text-white m-0 mt-1">
              PokéPrice
            </h1>
          </div>
          <div className="font-display text-7xl sm:text-8xl text-white animate-pop-in">
            {countdownSec}
          </div>
          <p className="text-sm sm:text-base text-[#C7C2E6] max-w-xl m-0">
            5 Pokémon cards &amp; sealed products in <strong>Canadian Dollars ({game.currency})</strong>! You get <strong>6 guesses</strong> per item with ⬆️ Higher / ⬇️ Lower &amp; Hot/Cold hints — land within <strong>±5%</strong> of market price to score big!
          </p>
        </div>
      ) : game.phase === 'guessing' && game.currentItem ? (
        <div className="flex flex-col gap-4">
          <div className="arcade-panel rounded-3xl p-5 sm:p-7 border-[#FFCB05]/45 flex flex-col gap-5">
            {/* Timer Bar */}
            <div className="flex items-center gap-3">
              <div className="flex-1 h-3.5 rounded-full bg-[#120F24] overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${progress * 100}%`,
                    background:
                      remainingMs <= 10_000
                        ? 'linear-gradient(90deg, #ff3b6b, #ff8a3d)'
                        : 'linear-gradient(90deg, #ffcb05, #2ceaa3)',
                  }}
                />
              </div>
              <span
                className={`font-display text-xl sm:text-2xl tabular-nums min-w-[3.2rem] text-right ${
                  remainingMs <= 10_000 ? 'text-[#FF5C8A] animate-pulse' : 'text-white'
                }`}
              >
                {timerSec}s
              </span>
            </div>

            {/* Product Showcase */}
            <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
              <ProductArtwork item={game.currentItem} size="lg" />

              <div className="flex-1 text-center sm:text-left flex flex-col items-center sm:items-start gap-2.5">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span
                    className={`rounded-full px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider border ${
                      game.currentItem.kind === 'sealed'
                        ? 'bg-[#FFCB05]/18 border-[#FFCB05]/55 text-[#FFE066]'
                        : 'bg-[#58C4FF]/18 border-[#58C4FF]/55 text-[#9CD1FF]'
                    }`}
                  >
                    {game.currentItem.kind === 'sealed' ? 'Sealed Product' : 'Raw Card'}
                  </span>
                  <span className="rounded-full bg-[#A970FF]/20 border border-[#A970FF]/50 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#D8BFFF]">
                    {game.currentItem.era}
                  </span>
                  <span className="rounded-full bg-white/8 px-3 py-0.5 text-xs font-bold text-[#C7C2E6]">
                    {game.currentItem.setName}
                  </span>
                </div>

                <h1 className="font-display text-3xl sm:text-5xl text-white m-0 leading-tight">
                  {game.currentItem.name}
                </h1>
                <p className="text-sm sm:text-base font-semibold text-[#B9B4D9] m-0">
                  {game.currentItem.subtitle}
                </p>

                <div className="mt-2 rounded-2xl bg-[#131026] border-2 border-dashed border-[#FFCB05]/50 px-6 py-3 inline-flex items-center gap-3">
                  <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#9A93C2]">
                    Market Price ({game.currency})
                  </span>
                  <span className="font-display text-3xl sm:text-4xl text-[#FFCB05] tracking-wider">
                    {game.currency === 'CAD' ? 'CA$' : '$'}???.??
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[#9A93C2] pt-1">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-3 rounded-sm bg-[#2CEAA3]" /> Within 5%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-3 rounded-sm bg-[#FFC947]" /> Within 25%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-3 rounded-sm bg-[#FF5C8A]" /> Over 25% off
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Live Player Clue Matrix */}
          <div
            className={`grid ${
              isDense
                ? 'grid-cols-2 lg:grid-cols-4 gap-2'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5'
            }`}
          >
            {game.players.map((p: PokePricePlayerState) => (
              <div
                key={p.playerId}
                className={`rounded-2xl border transition-all ${
                  isDense
                    ? 'p-2.5 flex flex-col gap-1.5'
                    : 'p-3 flex items-center justify-between gap-3'
                } ${
                  p.solvedCurrentRound
                    ? 'bg-[#2CEAA3]/14 border-[#2CEAA3]/60'
                    : p.finishedCurrentRound
                      ? 'bg-[#FF5C8A]/10 border-[#FF5C8A]/40 opacity-75'
                      : 'arcade-card'
                }`}
              >
                <div className={`flex items-center justify-between gap-2 min-w-0 ${isDense ? 'w-full' : ''}`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <AvatarArt
                      avatarId={p.avatarId}
                      size={isDense ? 26 : 36}
                      className="rounded-xl shrink-0"
                    />
                    <div className="min-w-0">
                      <div className={`font-bold text-white truncate ${isDense ? 'text-xs' : 'text-sm'}`}>
                        {p.name}
                      </div>
                      <div className={`font-bold text-[#FFC947] tabular-nums ${isDense ? 'text-[10px]' : 'text-[11px]'}`}>
                        {p.score.toLocaleString()} pts
                      </div>
                    </div>
                  </div>
                  {isDense && (
                    <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#9A93C2] shrink-0">
                      {p.solvedCurrentRound
                        ? `✓ ${p.currentGuesses.length}/${game.maxGuesses}`
                        : p.finishedCurrentRound
                          ? 'OUT'
                          : `${p.currentGuesses.length}/${game.maxGuesses}`}
                    </span>
                  )}
                </div>

                <div className={`flex flex-col gap-1 shrink-0 ${isDense ? 'items-start' : 'items-end'}`}>
                  <ClueSlotsBar guesses={p.currentGuesses} maxGuesses={game.maxGuesses} />
                  {!isDense && (
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A93C2]">
                      {p.solvedCurrentRound
                        ? `SOLVED (${p.currentGuesses.length}/${game.maxGuesses})`
                        : p.finishedCurrentRound
                          ? 'OUT OF TRIES'
                          : `${p.currentGuesses.length}/${game.maxGuesses} guesses`}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : game.phase === 'round_result' && reveal ? (
        <div className="arcade-panel rounded-3xl p-6 sm:p-7 flex flex-col gap-5 border-[#2CEAA3]/55">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
            <div className="flex items-center gap-5">
              <ProductArtwork item={reveal.item} size="sm" />
              <div>
                <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#2CEAA3]">
                  Item {reveal.roundNumber} Price Reveal
                </span>
                <h2 className="font-display text-2xl sm:text-3xl text-white m-0 mt-0.5">
                  {reveal.item.name}
                </h2>
                <p className="text-xs text-[#B9B4D9] m-0 mt-0.5">
                  {reveal.item.era} • {reveal.item.setName} • {reveal.item.subtitle}
                </p>
              </div>
            </div>

            <div className="text-center sm:text-right">
              <div className="text-xs font-bold uppercase tracking-wider text-[#9A93C2]">
                TCGplayer Market Price ({game.currency})
              </div>
              <div className="font-display text-4xl sm:text-5xl text-[#2CEAA3] drop-shadow-[0_4px_0_rgba(10,8,24,0.7)]">
                {formatCurrency(reveal.marketPrice, game.currency)}
              </div>
              {(reveal.lowPrice !== null || reveal.highPrice !== null) && (
                <div className="text-xs font-semibold text-[#9A93C2] mt-0.5">
                  {reveal.lowPrice !== null ? `Low ${formatCurrency(reveal.lowPrice, game.currency)}` : ''}
                  {reveal.lowPrice !== null && reveal.highPrice !== null ? ' • ' : ''}
                  {reveal.highPrice !== null ? `High ${formatCurrency(reveal.highPrice, game.currency)}` : ''}
                </div>
              )}
            </div>
          </div>

          <div
            className={`grid ${
              isDense
                ? 'grid-cols-2 lg:grid-cols-4 gap-2'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5'
            }`}
          >
            {[...game.players]
              .sort((a, b) => b.lastRoundPoints - a.lastRoundPoints)
              .map((p) => (
                <div
                  key={p.playerId}
                  className={`rounded-2xl border flex items-center justify-between gap-2 animate-pop-in ${
                    isDense ? 'p-2' : 'p-3 gap-2.5'
                  } ${
                    p.solvedCurrentRound
                      ? 'bg-[#2CEAA3]/14 border-[#2CEAA3]/55'
                      : 'bg-[#171430]/90 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AvatarArt
                      avatarId={p.avatarId}
                      size={isDense ? 26 : 34}
                      className="rounded-xl shrink-0"
                    />
                    <div className="min-w-0">
                      <div className={`font-bold text-white truncate ${isDense ? 'text-xs' : 'text-sm'}`}>
                        {p.name}
                      </div>
                      <div className={`font-semibold text-[#B9B4D9] truncate ${isDense ? 'text-[10px]' : 'text-[11px]'}`}>
                        {p.solvedCurrentRound
                          ? `Bullseye (${p.currentGuesses.length}/${game.maxGuesses})`
                          : p.lastRoundClosestGuess !== null
                            ? `${formatCurrency(p.lastRoundClosestGuess, game.currency)}`
                            : 'No guess'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`font-display text-[#2CEAA3] ${isDense ? 'text-sm' : 'text-base'}`}>
                      +{p.lastRoundPoints}
                    </div>
                    <div className={`font-bold text-[#FFC947] ${isDense ? 'text-[10px]' : 'text-[11px]'}`}>
                      {p.score.toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
          </div>

          <div className="text-center text-xs font-bold text-[#9A93C2]">
            {reveal.roundNumber < game.totalRounds
              ? `Next item in ${Math.max(1, Math.ceil(remainingMs / 1000))}s…`
              : `Final podium in ${Math.max(1, Math.ceil(remainingMs / 1000))}s…`}
          </div>
        </div>
      ) : (
        /* Game Over Podium */
        <div className="arcade-panel rounded-3xl p-6 sm:p-8 text-center flex flex-col items-center gap-5 border-[#FFCB05]/60">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFCB05]/20 border border-[#FFCB05]/55 px-4 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-[#FFE066]">
            PokéPrice Complete
          </span>

          <h1 className="font-display text-3xl sm:text-5xl text-white m-0">
            {winners.length === 1
              ? `${winners[0].name} Knows the Market!`
              : winners.length > 1
                ? `Tie Champions: ${
                    winners.length > 3
                      ? `${winners
                          .slice(0, 3)
                          .map((w) => w.name)
                          .join(', ')} +${winners.length - 3} more`
                      : winners.map((w) => w.name).join(' & ')
                  }!`
                : 'Match Complete!'}
          </h1>

          {winners.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-4">
              {winners.slice(0, 6).map((w) => (
                <div
                  key={w.playerId}
                  className="flex flex-col items-center gap-1.5 animate-pop-in"
                >
                  <div className="p-1 rounded-3xl bg-gradient-to-b from-[#FFE066] to-[#FF8A3D] shadow-[0_0_28px_rgba(255,203,5,0.45)]">
                    <AvatarArt avatarId={w.avatarId} size={76} className="rounded-2xl" />
                  </div>
                  <span className="font-display text-xl text-[#FFC947]">
                    {w.score.toLocaleString()} pts
                  </span>
                  <span className="text-xs font-bold text-[#2CEAA3]">
                    {w.itemsSolved} / {game.totalRounds} Bullseyes
                  </span>
                </div>
              ))}
            </div>
          )}

          <div
            className={
              isDense
                ? 'w-full grid grid-cols-2 lg:grid-cols-4 gap-2 text-left mt-1'
                : 'w-full max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left mt-1'
            }
          >
            {game.players.map((p, idx) => (
              <div
                key={p.playerId}
                className={`rounded-2xl bg-[#16132E]/90 border border-white/10 flex items-center justify-between gap-2 ${
                  isDense ? 'px-2.5 py-2' : 'px-3.5 py-2.5'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`font-display text-[#9A93C2] shrink-0 ${isDense ? 'text-xs w-5' : 'text-sm w-6'}`}>
                    #{idx + 1}
                  </span>
                  <AvatarArt
                    avatarId={p.avatarId}
                    size={isDense ? 26 : 32}
                    className="rounded-lg shrink-0"
                  />
                  <div className="min-w-0">
                    <div className={`font-bold text-white truncate ${isDense ? 'text-xs' : 'text-sm'}`}>
                      {p.name}
                    </div>
                    <div className="text-[10px] text-[#9A93C2] truncate">
                      {p.itemsSolved}/{game.totalRounds} solved
                    </div>
                  </div>
                </div>
                <span className={`font-display text-[#FFC947] shrink-0 ${isDense ? 'text-sm' : 'text-base'}`}>
                  {p.score.toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              id="poke-host-play-again-btn"
              type="button"
              onClick={handlePlayAgain}
              className="btn-tactile btn-primary-mint rounded-2xl px-7 py-3.5 text-base sm:text-lg"
            >
              PLAY AGAIN
            </button>
            <button
              type="button"
              onClick={onBackToVoting}
              className="btn-tactile btn-primary-gold rounded-2xl px-6 py-3.5 text-base"
            >
              Vote Next Minigame
            </button>
            <button
              type="button"
              onClick={onBackToLobby}
              className="btn-tactile btn-secondary rounded-2xl px-6 py-3.5 text-base"
            >
              Back to Lobby
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// MOBILE PHONE CONTROLLER VIEW
// ============================================================================

export function PokePricePlayerView({
  room,
  me,
  onVipBackToVoting,
  onVipBackToLobby,
}: PlayerMinigameProps) {
  const game = room.pokePrice;
  const { remainingMs, progress } = usePokePriceTimer(game);

  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [myClues, setMyClues] = useState<PokePriceGuessClue[]>([]);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!game) return;
    if (game.phase === 'guessing') {
      setInput('');
      setError(null);
      setSubmitting(false);
      setMyClues([]);
      const id = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(id);
    }
    if (game.phase === 'countdown' || game.phase === 'game_over') {
      setInput('');
      setError(null);
      setMyClues([]);
    }
  }, [game?.phase, game?.roundNumber]);

  // Compute helpful narrowed price range from player's own Higher / Lower clues
  const rangeHint = useMemo(() => {
    let floor: number | null = null;
    let ceil: number | null = null;
    for (const c of myClues) {
      if (c.dir === 'higher') {
        floor = floor === null ? c.amount : Math.max(floor, c.amount);
      } else if (c.dir === 'lower') {
        ceil = ceil === null ? c.amount : Math.min(ceil, c.amount);
      }
    }
    if (floor !== null && ceil !== null && floor < ceil) {
      return `Between ${formatCurrency(floor, game?.currency)} and ${formatCurrency(ceil, game?.currency)}`;
    }
    if (floor !== null) return `Higher than ${formatCurrency(floor, game?.currency)}`;
    if (ceil !== null) return `Lower than ${formatCurrency(ceil, game?.currency)}`;
    return null;
  }, [myClues, game?.currency]);

  if (!game) {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-6 text-center">
        <p className="text-sm text-[#C7C2E6]">Syncing PokéPrice…</p>
      </div>
    );
  }

  const myState = game.players.find((p) => p.playerId === me.id) ?? null;
  const isFinishedRound = !myState || myState.finishedCurrentRound;
  const isSolved = Boolean(myState?.solvedCurrentRound);
  const isWinner = game.winnerIds.includes(me.id);
  const timerSec = Math.ceil(remainingMs / 1000);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!game || game.phase !== 'guessing' || isFinishedRound || submitting) return;

    const cleaned = input.replace(/[$,\s]/g, '');
    const parsed = Number.parseFloat(cleaned);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Enter a valid dollar price (e.g. 45 or 19.50)');
      setShakeKey((k) => k + 1);
      vibrate(40);
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setError(null);

    getSocket().emit('poke_price:guess', { amount: parsed }, (res) => {
      setSubmitting(false);
      if (!res || !res.ok) {
        setError(res?.error ?? 'Could not submit guess.');
        setShakeKey((k) => k + 1);
        playSfx('wrong');
        vibrate(40);
        return;
      }

      const { clue, solved } = res.data;
      setMyClues((prev) => [...prev, clue]);
      setInput('');

      if (solved) {
        playSfx('correct');
        vibrate([25, 30, 50]);
      } else if (clue.temp === 'close') {
        playSfx('lock');
        vibrate(25);
        inputRef.current?.focus();
      } else {
        playSfx('tick');
        vibrate([40, 25, 40]);
        inputRef.current?.focus();
      }
    });
  }

  function handleVipPlayAgain() {
    getSocket().emit('poke_price:play_again');
  }

  const reveal = game.lastReveal;

  return (
    <div className="w-full max-w-md mx-auto flex-1 flex flex-col justify-between gap-3 pb-2 safe-bottom animate-pop-in">
      {/* Compact HUD */}
      <div className="flex flex-col gap-1.5">
        <div className="rounded-2xl bg-[#1D1938]/95 border border-white/12 px-3.5 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MinigameIcon id="poke-price" size={22} />
            <span className="font-display text-sm text-white">
              {game.roundNumber > 0
                ? `Item ${game.roundNumber}/${game.totalRounds}`
                : 'PokéPrice'}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-xs font-bold">
            {myState && (
              <span className="font-display text-sm text-[#FFC947] tabular-nums">
                {myState.score} pts
              </span>
            )}
            {game.phase === 'guessing' && (
              <span
                className={`tabular-nums font-extrabold ${
                  remainingMs <= 10_000 ? 'text-[#FF5C8A] animate-pulse' : 'text-[#9A93C2]'
                }`}
              >
                {timerSec}s
              </span>
            )}
          </div>
        </div>

        {game.phase === 'guessing' && (
          <div className="h-2 w-full rounded-full bg-[#120F24] overflow-hidden border border-white/10">
            <div
              className="h-full rounded-full"
              style={{
                width: `${progress * 100}%`,
                background:
                  remainingMs <= 10_000
                    ? 'linear-gradient(90deg, #ff3b6b, #ff8a3d)'
                    : 'linear-gradient(90deg, #ffcb05, #2ceaa3)',
              }}
            />
          </div>
        )}
      </div>

      {/* Main Body */}
      <div className="flex-1 flex flex-col justify-center">
        {game.phase === 'countdown' && (
          <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-4 border-[#FFCB05]/45">
            <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#FFE066]">
              Get Ready!
            </span>
            <div className="font-display text-7xl text-white">
              {Math.max(1, Math.ceil(remainingMs / 1000))}
            </div>
            <p className="text-xs text-[#C7C2E6] m-0">
              Guess the market price in <strong>{game.currency}</strong> within ±5% in 6 tries!
            </p>
          </div>
        )}

        {game.phase === 'guessing' && game.currentItem && (
          <div className="arcade-panel rounded-3xl p-4 flex flex-col gap-3 border-[#FFCB05]/45">
            {/* Compact Item Preview */}
            <div className="flex items-center gap-3">
              <ProductArtwork item={game.currentItem} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase shrink-0 ${
                      game.currentItem.kind === 'sealed'
                        ? 'bg-[#FFCB05]/20 text-[#FFE066]'
                        : 'bg-[#58C4FF]/20 text-[#9CD1FF]'
                    }`}
                  >
                    {game.currentItem.kind === 'sealed' ? 'Sealed' : 'Raw'}
                  </span>
                  <span className="rounded-full bg-[#A970FF]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#D8BFFF] shrink-0">
                    {game.currentItem.era}
                  </span>
                  <span className="text-[11px] text-[#9A93C2] truncate">
                    {game.currentItem.setName}
                  </span>
                </div>
                <div className="font-display text-lg text-white leading-tight mt-0.5 line-clamp-2">
                  {game.currentItem.name}
                </div>
                <div className="text-[11px] text-[#B9B4D9] truncate">
                  {game.currentItem.subtitle}
                </div>
              </div>
            </div>

            {/* 6-Row Costcodle Guess Stack */}
            <div className="flex flex-col gap-1.5">
              {Array.from({ length: game.maxGuesses }).map((_, idx) => {
                const clue = myClues[idx];
                if (!clue) {
                  return (
                    <div
                      key={idx}
                      className="h-9 rounded-xl bg-white/[0.04] border border-white/10 px-3 flex items-center justify-between text-[11px] font-bold text-white/25"
                    >
                      <span>Guess {idx + 1}</span>
                      <span>—</span>
                    </div>
                  );
                }
                const vis = clueTileVisual(clue);
                return (
                  <div
                    key={idx}
                    className={`h-9 rounded-xl border px-3 flex items-center justify-between text-xs font-extrabold animate-pop-in ${vis.bg}`}
                  >
                    <span className="font-display text-sm">
                      {formatCurrency(clue.amount, game.currency)}
                    </span>
                    <span>{vis.label}</span>
                  </div>
                );
              })}
            </div>

            {isSolved ? (
              <div className="rounded-2xl bg-[#2CEAA3]/18 border border-[#2CEAA3]/55 p-3 text-center">
                <div className="font-display text-xl text-[#2CEAA3]">
                  BULLSEYE! +{myState?.lastRoundPoints ?? 0} pts
                </div>
                <p className="text-xs text-[#C7C2E6] m-0 mt-0.5">
                  Waiting for the other players…
                </p>
              </div>
            ) : isFinishedRound ? (
              <div className="rounded-2xl bg-[#FF5C8A]/18 border border-[#FF5C8A]/50 p-3 text-center">
                <div className="font-display text-lg text-[#FFB5CA]">
                  Out of Guesses!
                </div>
                <p className="text-xs text-[#C7C2E6] m-0 mt-0.5">
                  Waiting for the price reveal…
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                {rangeHint && (
                  <div className="text-center text-[11px] font-bold text-[#FFE066]">
                    Hint: {rangeHint}
                  </div>
                )}

                {myClues.length >= 3 && game.currentItem && (
                  <div className="rounded-xl bg-[#FFCB05]/15 border border-[#FFCB05]/45 px-3 py-1.5 text-center text-[11px] font-bold text-[#FFE88A] animate-pop-in">
                    💡 Guess #{myClues.length + 1} Price Tier Clue:{' '}
                    <strong className="text-white">
                      {game.currentItem.priceBracketHint ?? game.currentItem.era}
                    </strong>
                  </div>
                )}

                <div key={shakeKey} className={`relative ${error ? 'animate-shake' : ''}`}>
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-display text-lg text-[#FFCB05]">
                    {game.currency === 'CAD' ? 'CA$' : '$'}
                  </span>
                  <input
                    ref={inputRef}
                    id="poke-price-guess-input"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    enterKeyHint="send"
                    value={input}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/[^0-9.]/g, '');
                      const parts = cleaned.split('.');
                      const singleDecimal =
                        parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
                      setInput(singleDecimal);
                      if (error) setError(null);
                    }}
                    placeholder="0.00"
                    className={`w-full rounded-2xl bg-[#120F26] border-2 pl-14 pr-4 py-3.5 text-center font-display text-2xl text-white focus:outline-none ${
                      error
                        ? 'border-[#FF5C8A]'
                        : 'border-white/20 focus:border-[#FFCB05]'
                    }`}
                  />
                </div>

                {error && (
                  <div className="text-center text-xs font-bold text-[#FFB5CA]">
                    {error}
                  </div>
                )}

                <button
                  id="poke-price-submit-btn"
                  type="submit"
                  disabled={submitting}
                  className="btn-tactile btn-primary-gold w-full rounded-2xl py-3.5 text-lg"
                >
                  {submitting
                    ? 'CHECKING…'
                    : `GUESS (${game.maxGuesses - myClues.length} LEFT)`}
                </button>
              </form>
            )}
          </div>
        )}

        {game.phase === 'round_result' && reveal && (
          <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-3 border-[#2CEAA3]/55">
            <span className="rounded-full bg-[#2CEAA3]/20 border border-[#2CEAA3]/50 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-[#2CEAA3]">
              Market Price ({game.currency})
            </span>
            <div className="font-display text-5xl text-[#2CEAA3]">
              {formatCurrency(reveal.marketPrice, game.currency)}
            </div>
            <div className="text-sm font-bold text-white">{reveal.item.name}</div>
            {myState && (
              <div className="rounded-2xl bg-[#14112B] border border-white/10 px-4 py-2.5 w-full">
                <div className="font-display text-lg text-[#FFC947]">
                  +{myState.lastRoundPoints} pts
                </div>
                <div className="text-xs text-[#B9B4D9]">
                  {myState.solvedCurrentRound
                    ? `Bullseye in ${myState.currentGuesses.length}/${game.maxGuesses} tries!`
                    : myState.lastRoundClosestGuess !== null
                      ? `Your closest guess: ${formatCurrency(myState.lastRoundClosestGuess, game.currency)}`
                      : 'No guess submitted'}
                </div>
              </div>
            )}
            <p className="text-xs text-[#9A93C2] m-0">
              {reveal.roundNumber < game.totalRounds
                ? `Next item in ${Math.max(1, Math.ceil(remainingMs / 1000))}s…`
                : 'Final standings next…'}
            </p>
          </div>
        )}

        {game.phase === 'game_over' && (
          <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-4 border-[#FFCB05]/55">
            <span className="rounded-full bg-[#FFCB05]/20 border border-[#FFCB05]/50 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-[#FFE066]">
              {isWinner ? 'Market Master!' : 'Match Over'}
            </span>
            <h2 className="font-display text-3xl text-white m-0">
              {isWinner ? 'YOU WON!' : 'Good Game!'}
            </h2>
            {myState && (
              <div className="w-full grid grid-cols-2 gap-2.5 text-center">
                <div className="rounded-2xl bg-[#15122C] border border-white/10 p-3">
                  <div className="text-[11px] uppercase tracking-wider text-[#9A93C2] font-bold">
                    Score
                  </div>
                  <div className="font-display text-2xl text-[#FFC947]">
                    {myState.score}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#15122C] border border-white/10 p-3">
                  <div className="text-[11px] uppercase tracking-wider text-[#9A93C2] font-bold">
                    Bullseyes
                  </div>
                  <div className="font-display text-2xl text-[#2CEAA3]">
                    {myState.itemsSolved}/{game.totalRounds}
                  </div>
                </div>
              </div>
            )}

            {me.isVip ? (
              <div className="w-full flex flex-col gap-2.5 mt-1">
                <button
                  type="button"
                  onClick={handleVipPlayAgain}
                  className="btn-tactile btn-primary-mint w-full rounded-2xl py-4 text-lg"
                >
                  VIP: PLAY AGAIN
                </button>
                <button
                  type="button"
                  onClick={onVipBackToVoting}
                  className="btn-tactile btn-primary-gold w-full rounded-2xl py-3 text-sm"
                >
                  VIP: Vote Another Game
                </button>
                <button
                  type="button"
                  onClick={onVipBackToLobby}
                  className="btn-tactile btn-secondary w-full rounded-2xl py-2.5 text-xs"
                >
                  VIP: Return to Lobby
                </button>
              </div>
            ) : (
              <p className="text-xs text-[#9A93C2] m-0">
                Waiting for the Host or VIP to start the next match…
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
