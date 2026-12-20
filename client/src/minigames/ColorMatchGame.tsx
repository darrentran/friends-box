import { useEffect, useState } from 'react';
import type { RgbColor } from '@friends-box/shared';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import {
  HostGameOverPodium,
  HostGameTopBar,
  emitMinigameAction,
  emitMinigamePlayAgain,
  useCountdownMs,
} from './newGameShared';

function rgbToHex({ r, g, b }: RgbColor): string {
  const h = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}

function hslToRgb(h: number, s: number, l: number): RgbColor {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let r1 = 0,
    g1 = 0,
    b1 = 0;
  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

export function ColorMatchHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.colorMatch;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  if (!game) return null;

  if (game.phase === 'game_over') {
    return (
      <HostGameOverPodium
        title="COLOR MATCH"
        accent="#EC4899"
        winnerIds={game.winnerIds}
        rows={game.players.map((p) => ({
          playerId: p.playerId,
          name: p.name,
          avatarId: p.avatarId,
          headline: `${p.score.toLocaleString()} pts`,
        }))}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />
    );
  }

  const secs = Math.ceil(remainingMs / 1000);
  const targetCss = game.targetColor
    ? `rgb(${game.targetColor.r}, ${game.targetColor.g}, ${game.targetColor.b})`
    : null;

  return (
    <section className="w-full max-w-5xl mx-auto flex flex-col gap-4 animate-pop-in">
      <HostGameTopBar
        title="COLOR MATCH"
        accent="#EC4899"
        subtitle={
          game.phase === 'memorize'
            ? `Round ${game.roundNumber}/${game.totalRounds} • MEMORIZE THIS SHADE! It vanishes in ${secs}s!`
            : `Round ${game.roundNumber}/${game.totalRounds} • Target hidden — match the exact color from memory!`
        }
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-4">
        <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="text-[#EC4899]">
              {game.phase === 'memorize'
                ? '👀 MEMORIZE THIS COLOR!'
                : game.phase === 'mixing'
                  ? '🙈 TARGET HIDDEN — MIX FROM MEMORY'
                  : '🎨 TARGET REVEAL'}
            </span>
            <span className="font-display text-2xl text-[#FFC947]">{secs}s</span>
          </div>
          {targetCss ? (
            <div
              className="w-full h-64 rounded-2xl border-4 border-white/25 shadow-2xl flex items-end justify-between p-4 transition-colors"
              style={{ backgroundColor: targetCss }}
            >
              {game.targetName && game.targetColor && (
                <span className="rounded-xl bg-black/60 backdrop-blur px-3.5 py-1.5 font-display text-lg font-bold text-white">
                  {game.targetName} · {rgbToHex(game.targetColor)}
                </span>
              )}
            </div>
          ) : (
            <div className="w-full h-64 rounded-2xl border-2 border-dashed border-[#EC4899]/50 bg-[#14112B] flex flex-col items-center justify-center text-center p-6 gap-2">
              <div className="text-5xl">🎨</div>
              <div className="font-display text-2xl font-bold text-white">
                Target Color Hidden!
              </div>
              <p className="text-sm text-[#A59FCE] m-0">
                Dial in the shade from memory on your phone before time runs out!
              </p>
            </div>
          )}
        </div>

        <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-2.5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A93C2]">
            Player Mixes ({game.players.filter((p) => p.lockedInCurrentRound).length}/{game.players.length} locked)
          </div>
          {game.players.map((p) => (
            <div
              key={p.playerId}
              className="rounded-2xl bg-[#16132E] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AvatarArt avatarId={p.avatarId} size={32} className="rounded-xl shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-sm text-white truncate">{p.name}</div>
                  <div className="text-[11px] text-[#A59FCE]">
                    {game.phase === 'round_result' && p.lastMatchPct !== null
                      ? `${p.lastMatchPct}% match (+${p.lastPoints})`
                      : p.lockedInCurrentRound
                        ? '✓ Locked in!'
                        : 'Mixing…'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {game.phase === 'round_result' && p.lastGuess && (
                  <div
                    className="w-9 h-9 rounded-xl border-2 border-white/40"
                    style={{
                      backgroundColor: `rgb(${p.lastGuess.r}, ${p.lastGuess.g}, ${p.lastGuess.b})`,
                    }}
                  />
                )}
                <span className="font-display text-lg font-bold text-[#2CEAA3]">
                  {p.score}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ColorMatchPlayerView({
  room,
  me,
  onVipBackToVoting,
}: PlayerMinigameProps) {
  const game = room.colorMatch;
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;

  const [sliderMode, setSliderMode] = useState<'hsl' | 'rgb'>('hsl');
  const [h, setH] = useState(180);
  const [s, setS] = useState(70);
  const [l, setL] = useState(50);
  const [r, setR] = useState(128);
  const [g, setG] = useState(128);
  const [b, setB] = useState(128);

  useEffect(() => {
    setH(180);
    setS(70);
    setL(50);
    setR(128);
    setG(128);
    setB(128);
  }, [game?.roundNumber]);

  if (!game || !myState) return null;

  if (game.phase === 'game_over') {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-5 text-center flex flex-col gap-4">
        <div className="text-xs font-extrabold uppercase text-[#EC4899]">Color Match Complete</div>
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

  const currentRgb = sliderMode === 'hsl' ? hslToRgb(h, s, l) : { r, g, b };
  const myCss = `rgb(${currentRgb.r}, ${currentRgb.g}, ${currentRgb.b})`;
  const targetCss = game.targetColor
    ? `rgb(${game.targetColor.r}, ${game.targetColor.g}, ${game.targetColor.b})`
    : null;

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      <div className="arcade-panel rounded-2xl p-3 flex items-center justify-between text-xs font-extrabold">
        <span className="text-[#EC4899]">🎨 ROUND {game.roundNumber}/{game.totalRounds}</span>
        <span className="text-[#FFC947]">{myState.score.toLocaleString()} pts</span>
      </div>

      {game.phase === 'memorize' && targetCss ? (
        <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-3 text-center animate-pop-in">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#FFC947]">
            👀 MEMORIZE THIS SHADE!
          </div>
          <div
            className="w-full h-48 rounded-2xl border-4 border-white/25 shadow-xl"
            style={{ backgroundColor: targetCss }}
          />
          <p className="text-xs text-[#C7C2E6] m-0">
            It will vanish in a moment — get ready to recreate it!
          </p>
        </div>
      ) : (
        <>
          {/* Swatch Preview (Target hidden while mixing, revealed on round_result!) */}
          {targetCss ? (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="arcade-panel rounded-2xl p-2 text-center">
                <div className="h-24 rounded-xl border border-white/20" style={{ backgroundColor: targetCss }} />
                <div className="text-[10px] font-extrabold uppercase text-[#2CEAA3] mt-1">Target</div>
              </div>
              <div className="arcade-panel rounded-2xl p-2 text-center">
                <div className="h-24 rounded-xl border border-white/20" style={{ backgroundColor: myCss }} />
                <div className="text-[10px] font-extrabold uppercase text-[#FFC947] mt-1">Your Mix</div>
              </div>
            </div>
          ) : (
            <div className="arcade-panel rounded-2xl p-2.5 text-center">
              <div className="h-28 rounded-xl border-2 border-white/25 shadow-inner" style={{ backgroundColor: myCss }} />
              <div className="text-[10px] font-extrabold uppercase text-[#FFC947] mt-1.5">
                Your Mix (Target Hidden — Match from Memory!)
              </div>
            </div>
          )}

          {game.phase === 'mixing' && !myState.lockedInCurrentRound ? (
            <div className="arcade-panel rounded-3xl p-4 flex flex-col gap-3">
              <div className="flex justify-center gap-2">
                {(['hsl', 'rgb'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSliderMode(m)}
                    className={`rounded-xl px-4 py-1 text-xs font-extrabold uppercase border cursor-pointer ${
                      sliderMode === m
                        ? 'bg-[#EC4899] text-white border-[#EC4899]'
                        : 'bg-white/10 text-[#C7C2E6] border-white/15'
                    }`}
                  >
                    {m} Sliders
                  </button>
                ))}
              </div>

              {sliderMode === 'hsl' ? (
                <div className="flex flex-col gap-3 text-xs font-bold">
                  <label className="flex flex-col gap-1">
                    <span>Hue ({h}°)</span>
                    <input type="range" min={0} max={360} value={h} onChange={(e) => setH(Number(e.target.value))} className="w-full" />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span>Saturation ({s}%)</span>
                    <input type="range" min={0} max={100} value={s} onChange={(e) => setS(Number(e.target.value))} className="w-full" />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span>Lightness ({l}%)</span>
                    <input type="range" min={5} max={95} value={l} onChange={(e) => setL(Number(e.target.value))} className="w-full" />
                  </label>
                </div>
              ) : (
                <div className="flex flex-col gap-3 text-xs font-bold">
                  <label className="flex flex-col gap-1 text-[#FCA5A5]">
                    <span>Red ({r})</span>
                    <input type="range" min={0} max={255} value={r} onChange={(e) => setR(Number(e.target.value))} className="w-full accent-red-500" />
                  </label>
                  <label className="flex flex-col gap-1 text-[#86EFAC]">
                    <span>Green ({g})</span>
                    <input type="range" min={0} max={255} value={g} onChange={(e) => setG(Number(e.target.value))} className="w-full accent-green-500" />
                  </label>
                  <label className="flex flex-col gap-1 text-[#93C5FD]">
                    <span>Blue ({b})</span>
                    <input type="range" min={0} max={255} value={b} onChange={(e) => setB(Number(e.target.value))} className="w-full accent-blue-500" />
                  </label>
                </div>
              )}

              <button
                type="button"
                onClick={() => emitMinigameAction('submit', { ...currentRgb })}
                className="btn-tactile btn-primary-mint rounded-2xl py-3.5 text-base"
              >
                LOCK COLOR ✓
              </button>
            </div>
          ) : (
            <div className="arcade-panel rounded-3xl p-5 text-center">
              <div className="font-display text-2xl font-bold text-[#2CEAA3]">
                {myState.lastMatchPct !== null
                  ? `${myState.lastMatchPct}% MATCH (+${myState.lastPoints} pts)`
                  : 'Locked in!'}
              </div>
              {game.targetName && game.targetColor && (
                <div className="text-xs text-[#C7C2E6] mt-1">
                  Target was {game.targetName} ({rgbToHex(game.targetColor)})
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
