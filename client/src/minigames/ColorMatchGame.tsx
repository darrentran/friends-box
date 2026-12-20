import { useEffect, useRef, useState } from 'react';
import type { RgbColor } from '@friends-box/shared';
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

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
        break;
      case gn:
        h = ((bn - rn) / d + 2) / 6;
        break;
      default:
        h = ((rn - gn) / d + 4) / 6;
        break;
    }
  }
  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.max(5, Math.min(95, Math.round(l * 100))),
  };
}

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

function accuracyRankBadge(pct: number): { label: string; color: string } | null {
  if (pct >= 95) return { label: '🎯 Laser Eyes!', color: '#2CEAA3' };
  if (pct >= 88) return { label: '✨ Color Wizard', color: '#FFC947' };
  if (pct >= 75) return { label: '🔥 Sharp Eye', color: '#38BDF8' };
  return null;
}

function ColorWipeReveal({
  targetCss,
  mixCss,
  mixLabel,
}: {
  targetCss: string;
  mixCss: string;
  mixLabel: string;
}) {
  const [split, setSplit] = useState(50);
  return (
    <div className="w-full flex flex-col gap-2">
      <div className="relative w-full h-56 rounded-2xl overflow-hidden border-4 border-white/25 shadow-2xl select-none">
        <div className="absolute inset-0" style={{ backgroundColor: mixCss }} />
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: targetCss,
            clipPath: `inset(0 ${100 - split}% 0 0)`,
          }}
        />
        <div
          className="absolute top-0 bottom-0 w-1 bg-white shadow-[0_0_12px_rgba(0,0,0,0.65)] pointer-events-none"
          style={{ left: `${split}%` }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-7 h-7 rounded-full bg-white text-[#17122B] text-xs font-black flex items-center justify-center shadow-lg">
            ↔
          </div>
        </div>
        <span className="absolute top-2.5 left-3 rounded-lg bg-black/60 backdrop-blur px-2.5 py-1 text-[11px] font-extrabold text-white">
          TARGET
        </span>
        <span className="absolute top-2.5 right-3 rounded-lg bg-black/60 backdrop-blur px-2.5 py-1 text-[11px] font-extrabold text-[#FFC947]">
          {mixLabel}
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          aria-label="Compare target color and mixed color"
          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
        />
      </div>
      <div className="text-[11px] text-[#9A93C2] text-center">
        Drag across swatch to wipe-compare Target vs. {mixLabel}
      </div>
    </div>
  );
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
  const isDense = game.players.length > 8;
  const targetCss = game.targetColor
    ? `rgb(${game.targetColor.r}, ${game.targetColor.g}, ${game.targetColor.b})`
    : null;

  return (
    <section
      className={`w-full ${isDense ? 'max-w-6xl' : 'max-w-5xl'} mx-auto flex flex-col gap-4 animate-pop-in`}
    >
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

      <div
        className={
          isDense
            ? 'flex flex-col gap-4'
            : 'grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-4'
        }
      >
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
            (game.phase === 'round_result' &&
              (() => {
                const best = [...game.players]
                  .filter((p) => p.lastGuess && p.lastMatchPct !== null)
                  .sort((a, b) => (b.lastMatchPct ?? 0) - (a.lastMatchPct ?? 0))[0];
                if (!best || !best.lastGuess) return null;
                const bestCss = `rgb(${best.lastGuess.r}, ${best.lastGuess.g}, ${best.lastGuess.b})`;
                return (
                  <div className="flex flex-col gap-2">
                    <ColorWipeReveal
                      targetCss={targetCss}
                      mixCss={bestCss}
                      mixLabel={`${best.name} (${best.lastMatchPct}%)`}
                    />
                    {game.targetName && game.targetColor && (
                      <div className="text-center font-display text-base font-bold text-white">
                        {game.targetName} · {rgbToHex(game.targetColor)}
                      </div>
                    )}
                  </div>
                );
              })()) || (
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
            )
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

        <div className={`arcade-panel rounded-3xl flex flex-col gap-2.5 ${isDense ? 'p-4' : 'p-5'}`}>
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A93C2]">
            Player Mixes ({game.players.filter((p) => p.lockedInCurrentRound).length}/{game.players.length} locked)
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
                className={`rounded-2xl bg-[#16132E] border border-white/10 flex items-center justify-between gap-1.5 ${
                  isDense ? 'px-2.5 py-2' : 'px-3.5 py-2.5'
                }`}
              >
                <div className={`flex items-center min-w-0 ${isDense ? 'gap-1.5' : 'gap-2.5'}`}>
                  <AvatarArt
                    avatarId={p.avatarId}
                    size={isDense ? 24 : 32}
                    className="rounded-xl shrink-0"
                  />
                  <div className="min-w-0">
                    <div className={`font-bold text-white truncate ${isDense ? 'text-xs' : 'text-sm'}`}>
                      {p.name}
                    </div>
                    <div
                      className={`text-[#A59FCE] flex items-center gap-1 flex-wrap ${
                        isDense ? 'text-[10px]' : 'text-[11px]'
                      }`}
                    >
                      {game.phase === 'round_result' && p.lastMatchPct !== null ? (
                        <>
                          <span>
                            {p.lastMatchPct}% (+{p.lastPoints})
                          </span>
                          {!isDense &&
                            (() => {
                              const badge = accuracyRankBadge(p.lastMatchPct);
                              return badge ? (
                                <span
                                  className="rounded-full px-1.5 py-0.5 text-[9px] font-extrabold"
                                  style={{
                                    backgroundColor: `${badge.color}25`,
                                    color: badge.color,
                                  }}
                                >
                                  {badge.label}
                                </span>
                              ) : null;
                            })()}
                        </>
                      ) : p.lockedInCurrentRound ? (
                        '✓ Locked'
                      ) : (
                        'Mixing…'
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {game.phase === 'round_result' && p.lastGuess && (
                    <div
                      className={`border-2 border-white/40 shrink-0 ${
                        isDense ? 'w-7 h-7 rounded-lg' : 'w-9 h-9 rounded-xl'
                      }`}
                      style={{
                        backgroundColor: `rgb(${p.lastGuess.r}, ${p.lastGuess.g}, ${p.lastGuess.b})`,
                      }}
                    />
                  )}
                  <span
                    className={`font-display font-bold text-[#2CEAA3] ${
                      isDense ? 'text-sm' : 'text-lg'
                    }`}
                  >
                    {p.score}
                  </span>
                </div>
              </div>
            ))}
          </div>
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

  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  const autoSubmittedRoundRef = useRef<number>(0);

  const [sliderMode, setSliderMode] = useState<'hsl' | 'rgb'>('hsl');
  const [h, setH] = useState(180);
  const [s, setS] = useState(70);
  const [l, setL] = useState(50);
  const [r, setR] = useState(38);
  const [g, setG] = useState(217);
  const [b, setB] = useState(217);

  useEffect(() => {
    setH(180);
    setS(70);
    setL(50);
    const init = hslToRgb(180, 70, 50);
    setR(init.r);
    setG(init.g);
    setB(init.b);
    if (game?.phase === 'countdown' || game?.roundNumber === 1) {
      autoSubmittedRoundRef.current = 0;
    }
  }, [game?.roundNumber, game?.phase === 'countdown']);

  const currentRgb = sliderMode === 'hsl' ? hslToRgb(h, s, l) : { r, g, b };

  // Auto-submit current mix right before timer expires so players don't lose a round at 0s!
  useEffect(() => {
    if (
      game?.phase === 'mixing' &&
      myState &&
      !myState.lockedInCurrentRound &&
      game.phaseEndsAt > game.phaseStartedAt &&
      remainingMs > 0 &&
      remainingMs <= 350 &&
      autoSubmittedRoundRef.current !== game.roundNumber
    ) {
      autoSubmittedRoundRef.current = game.roundNumber;
      emitMinigameAction('submit', { ...currentRgb });
    }
  }, [
    game?.phase,
    game?.roundNumber,
    game?.phaseStartedAt,
    game?.phaseEndsAt,
    myState?.lockedInCurrentRound,
    remainingMs,
    currentRgb,
  ]);

  function handleSwitchMode(nextMode: 'hsl' | 'rgb') {
    if (nextMode === sliderMode) return;
    if (nextMode === 'rgb') {
      const converted = hslToRgb(h, s, l);
      setR(converted.r);
      setG(converted.g);
      setB(converted.b);
    } else {
      const converted = rgbToHsl(r, g, b);
      setH(converted.h);
      setS(converted.s);
      setL(converted.l);
    }
    setSliderMode(nextMode);
  }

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

  const shownGuessRgb =
    game.phase === 'round_result' && myState.lastGuess ? myState.lastGuess : currentRgb;
  const myCss = `rgb(${shownGuessRgb.r}, ${shownGuessRgb.g}, ${shownGuessRgb.b})`;
  const targetCss = game.targetColor
    ? `rgb(${game.targetColor.r}, ${game.targetColor.g}, ${game.targetColor.b})`
    : null;

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      <div className="arcade-panel rounded-2xl p-3 flex items-center justify-between text-xs font-extrabold gap-2">
        <span className="text-[#EC4899]">🎨 ROUND {game.roundNumber}/{game.totalRounds}</span>
        <div className="flex items-center gap-2">
          <PhoneTimerPill phaseEndsAt={game.phaseEndsAt} serverNow={game.serverNow} />
          <span className="text-[#FFC947]">{myState.score.toLocaleString()} pts</span>
        </div>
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
                    onClick={() => handleSwitchMode(m)}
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
                  <label className="flex flex-col gap-1.5">
                    <span>Hue ({h}°)</span>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      value={h}
                      onChange={(e) => setH(Number(e.target.value))}
                      className="color-range-slider w-full cursor-pointer"
                      style={{
                        background:
                          'linear-gradient(90deg, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
                      }}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span>Saturation ({s}%)</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={s}
                      onChange={(e) => setS(Number(e.target.value))}
                      className="color-range-slider w-full cursor-pointer"
                      style={{
                        background: `linear-gradient(90deg, hsl(${h}, 0%, ${l}%), hsl(${h}, 100%, ${l}%))`,
                      }}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span>Lightness ({l}%)</span>
                    <input
                      type="range"
                      min={5}
                      max={95}
                      value={l}
                      onChange={(e) => setL(Number(e.target.value))}
                      className="color-range-slider w-full cursor-pointer"
                      style={{
                        background: `linear-gradient(90deg, hsl(${h}, ${s}%, 5%), hsl(${h}, ${s}%, 50%), hsl(${h}, ${s}%, 95%))`,
                      }}
                    />
                  </label>
                </div>
              ) : (
                <div className="flex flex-col gap-3 text-xs font-bold">
                  <label className="flex flex-col gap-1.5 text-[#FCA5A5]">
                    <span>Red ({r})</span>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={r}
                      onChange={(e) => setR(Number(e.target.value))}
                      className="color-range-slider w-full cursor-pointer"
                      style={{
                        background: `linear-gradient(90deg, rgb(0, ${g}, ${b}), rgb(255, ${g}, ${b}))`,
                      }}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-[#86EFAC]">
                    <span>Green ({g})</span>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={g}
                      onChange={(e) => setG(Number(e.target.value))}
                      className="color-range-slider w-full cursor-pointer"
                      style={{
                        background: `linear-gradient(90deg, rgb(${r}, 0, ${b}), rgb(${r}, 255, ${b}))`,
                      }}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-[#93C5FD]">
                    <span>Blue ({b})</span>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={b}
                      onChange={(e) => setB(Number(e.target.value))}
                      className="color-range-slider w-full cursor-pointer"
                      style={{
                        background: `linear-gradient(90deg, rgb(${r}, ${g}, 0), rgb(${r}, ${g}, 255))`,
                      }}
                    />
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
              {myState.lastMatchPct !== null &&
                (() => {
                  const badge = accuracyRankBadge(myState.lastMatchPct);
                  return badge ? (
                    <div
                      className="inline-block mt-1.5 rounded-full px-3 py-0.5 text-xs font-extrabold"
                      style={{
                        backgroundColor: `${badge.color}26`,
                        color: badge.color,
                      }}
                    >
                      {badge.label}
                    </div>
                  ) : null;
                })()}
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
