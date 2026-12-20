import { useEffect, useRef, useState } from 'react';
import type {
  PerceptlePlayerRoundResult,
  PerceptleRoundConfig,
  PerceptleTestKind,
} from '@friends-box/shared';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import {
  HostGameTopBar,
  PhoneTimerPill,
  emitMinigameAction,
  emitMinigamePlayAgain,
  useCountdownMs,
} from './newGameShared';

const EVENT_EMOJI: Record<PerceptleTestKind, string> = {
  count: '🔢',
  track: '🎯',
  angle: '📐',
  tempo: '🥁',
  split: '✂️',
};

function scoreToGrade(score0to100: number): 'S' | 'A' | 'B' | 'C' | 'D' | 'F' {
  if (score0to100 >= 90) return 'S';
  if (score0to100 >= 80) return 'A';
  if (score0to100 >= 65) return 'B';
  if (score0to100 >= 50) return 'C';
  if (score0to100 >= 35) return 'D';
  return 'F';
}

function playMetronomeClick(accent = false) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = accent ? 1100 : 880;
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
    setTimeout(() => ctx.close().catch(() => {}), 120);
  } catch {
    // Audio may be blocked until first gesture
  }
}

/** Builds an SVG Archimedean spiral path from 0° to `deg` counterclockwise around (cx, cy). */
function buildSpiralArcPath(
  cx: number,
  cy: number,
  deg: number,
  baseRadius: number,
  ringStep: number
): string {
  const clamped = Math.max(0, Math.min(1080, deg));
  if (clamped < 1) return '';
  const steps = Math.max(12, Math.ceil(clamped / 4));
  const parts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const d = (clamped * i) / steps;
    const rad = (d * Math.PI) / 180;
    const r = baseRadius + (d / 360) * ringStep;
    const x = cx + r * Math.cos(rad);
    const y = cy - r * Math.sin(rad);
    parts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return parts.join(' ');
}

/** Pentagon 5-axis radar chart copied from Perceptle's final summary screen */
function PerceptleRadarChart({
  scores,
  size = 210,
}: {
  scores: Record<PerceptleTestKind, number>;
  size?: number;
}) {
  const axes: Array<{ key: PerceptleTestKind; label: string }> = [
    { key: 'count', label: 'Count' },
    { key: 'track', label: 'Track' },
    { key: 'angle', label: 'Angle' },
    { key: 'tempo', label: 'Tempo' },
    { key: 'split', label: 'Split' },
  ];
  const cx = 110;
  const cy = 108;
  const maxR = 70;

  const pt = (axisIdx: number, pct: number): [number, number] => {
    const ang = -Math.PI / 2 + (axisIdx * 2 * Math.PI) / 5;
    return [cx + Math.cos(ang) * maxR * pct, cy + Math.sin(ang) * maxR * pct];
  };

  const polyStr = (pcts: number[]) =>
    pcts
      .map((p, i) => {
        const [x, y] = pt(i, p);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const dataPcts = axes.map((a) => Math.max(0.06, Math.min(1, (scores[a.key] ?? 0) / 100)));

  return (
    <svg width={size} height={size} viewBox="0 0 220 216" className="mx-auto">
      {[0.25, 0.5, 0.75, 1].map((ring) => (
        <polygon
          key={ring}
          points={polyStr([ring, ring, ring, ring, ring])}
          fill="none"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1"
        />
      ))}
      {axes.map((a, i) => {
        const [x, y] = pt(i, 1);
        const [lx, ly] = pt(i, 1.24);
        return (
          <g key={a.key}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
            <text
              x={lx}
              y={ly + 3}
              textAnchor="middle"
              fill="#A1A1AA"
              fontSize="10.5"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              {a.label}
            </text>
          </g>
        );
      })}
      <polygon
        points={polyStr(dataPcts)}
        fill="rgba(56, 189, 248, 0.28)"
        stroke="#38BDF8"
        strokeWidth="2.2"
      />
      {dataPcts.map((p, i) => {
        const [x, y] = pt(i, p);
        return <circle key={i} cx={x} cy={y} r="3.2" fill="#38BDF8" />;
      })}
    </svg>
  );
}

const TRACK_PIN_PALETTE = [
  '#38BDF8',
  '#FFC947',
  '#F472B6',
  '#A78BFA',
  '#FB923C',
  '#2DD4BF',
  '#FACC15',
  '#FB7185',
];

// ============================================================
// EVENT 2: TRACK STAGE (Single launch, NO hint line, vanishes mid-flight!)
// ============================================================
function TrackStage({
  round,
  interactive,
  lockedGuessX,
  otherGuesses,
  showReveal,
  onLockGuess,
}: {
  round: PerceptleRoundConfig;
  interactive: boolean;
  lockedGuessX: number | null;
  otherGuesses?: Array<{ x: number; name: string }>;
  showReveal: boolean;
  onLockGuess?: (x: number) => void;
}) {
  const startX = round.trackStartX ?? 12;
  const startY = round.trackStartY ?? 78;
  const targetX = round.trackTargetX ?? 74;
  const arcH = round.trackArcHeight ?? 44;
  const vanishT = round.trackVanishT ?? 0.44;

  const [flightT, setFlightT] = useState(0);
  const [vanished, setVanished] = useState(false);

  // Ball launches ONCE per round and disappears cleanly at vanishT (never loops continuously!)
  useEffect(() => {
    setFlightT(0);
    setVanished(false);
    let raf = 0;
    const launchDelayMs = 650;
    const fullFlightDurationMs = 1550;
    const startAt = performance.now();

    const step = (now: number) => {
      const elapsed = now - startAt;
      if (elapsed < launchDelayMs) {
        setFlightT(0);
        raf = requestAnimationFrame(step);
        return;
      }
      const t = (elapsed - launchDelayMs) / fullFlightDurationMs;
      if (t >= vanishT) {
        setFlightT(vanishT);
        setVanished(true);
        return; // STOP — ball is gone!
      }
      setFlightT(t);
      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [round.roundNumber, vanishT]);

  // Exact parabolic curve matching 4*t*(1-t)*arcH
  const ballX = startX + (targetX - startX) * flightT;
  const ballY = startY - 4 * flightT * (1 - flightT) * arcH;
  const ctrlX = (startX + targetX) / 2;
  const ctrlY = startY - 2 * arcH;

  const canClick = interactive && vanished && lockedGuessX === null && !showReveal;

  return (
    <div className="w-full relative rounded-xl bg-[#0D0F14] border border-white/15 overflow-hidden select-none">
      <div className="absolute top-2.5 inset-x-0 text-center pointer-events-none z-10 font-mono text-xs text-[#A1A1AA]">
        {showReveal
          ? ''
          : lockedGuessX !== null
            ? 'locked in'
            : vanished
              ? 'Tap where it lands'
              : 'Watch the ball…'}
      </div>

      <svg
        viewBox="0 0 100 96"
        className={`w-full h-56 sm:h-64 touch-none ${canClick ? 'cursor-crosshair' : 'cursor-default'}`}
        onPointerDown={(e) => {
          if (!canClick || !onLockGuess) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
          onLockGuess(Math.round(x * 10) / 10);
        }}
      >
        {/* Horizontal gray baseline */}
        <line x1="5" y1={startY} x2="95" y2={startY} stroke="#52525B" strokeWidth="0.9" />
        {/* Small vertical launch tick on left */}
        <line x1={startX} y1={startY - 3} x2={startX} y2={startY + 3} stroke="#A1A1AA" strokeWidth="1" />

        {/* Reveal ONLY: dotted gray parabolic trajectory arc + emerald target dot */}
        {showReveal && (
          <g>
            <path
              d={`M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${targetX} ${startY}`}
              fill="none"
              stroke="#71717A"
              strokeWidth="0.95"
              strokeDasharray="1.8 2"
            />
            <line x1={targetX} y1={startY - 4} x2={targetX} y2={startY + 4} stroke="#34D399" strokeWidth="1.2" />
            <circle cx={targetX} cy={startY} r="2.2" fill="#34D399" />
          </g>
        )}

        {/* Solid white ball ONLY while in visible flight before vanishT */}
        {!showReveal && !vanished && flightT > 0 && (
          <circle cx={ballX} cy={ballY} r="2.4" fill="#FFFFFF" />
        )}
        {/* Ball resting briefly at launch tick before liftoff */}
        {!showReveal && !vanished && flightT === 0 && (
          <circle cx={startX} cy={startY} r="2.2" fill="#FFFFFF" opacity="0.85" />
        )}

        {/* Player's locked cyan marker */}
        {lockedGuessX !== null && (
          <g>
            <line
              x1={lockedGuessX}
              y1={startY - 4}
              x2={lockedGuessX}
              y2={startY + 4}
              stroke="#38BDF8"
              strokeWidth="1.2"
            />
            <circle cx={lockedGuessX} cy={startY} r="2.1" fill="#38BDF8" />
          </g>
        )}

        {/* Error bracket underneath during reveal */}
        {showReveal && lockedGuessX !== null && Math.abs(lockedGuessX - targetX) > 1 && (
          <g>
            <line
              x1={Math.min(lockedGuessX, targetX)}
              y1={startY + 7.5}
              x2={Math.max(lockedGuessX, targetX)}
              y2={startY + 7.5}
              stroke="#E4E4E7"
              strokeWidth="0.8"
            />
            <text
              x={(lockedGuessX + targetX) / 2}
              y={startY + 13}
              textAnchor="middle"
              fill="#E4E4E7"
              fontSize="4.2"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              {Math.round(Math.abs(lockedGuessX - targetX) * 5.6)} px
            </text>
          </g>
        )}

        {/* Host TV: all players' pins during reveal (color-coded + Top 3 labeled) */}
        {showReveal &&
          otherGuesses &&
          (() => {
            const ranked = otherGuesses
              .map((g, idx) => ({
                ...g,
                color: TRACK_PIN_PALETTE[idx % TRACK_PIN_PALETTE.length],
                err: Math.abs(g.x - targetX),
              }))
              .sort((a, b) => a.err - b.err)
              .map((g, rank) => ({ ...g, rank }));
            const rest = ranked.slice(3);
            const top3 = ranked.slice(0, 3);
            return (
              <>
                {rest.map((g, i) => (
                  <g key={`rest-${i}`} opacity="0.82">
                    <line
                      x1={g.x}
                      y1={startY - 2.8}
                      x2={g.x}
                      y2={startY + 2.8}
                      stroke={g.color}
                      strokeWidth="0.9"
                    />
                    <circle cx={g.x} cy={startY} r="1.5" fill={g.color} />
                  </g>
                ))}
                {top3.map((g) => {
                  const initials = g.name.trim().slice(0, 2).toUpperCase() || `#${g.rank + 1}`;
                  const labelY = startY - 6.5 - g.rank * 5.6;
                  return (
                    <g key={`top-${g.rank}`}>
                      <line
                        x1={g.x}
                        y1={labelY + 1.4}
                        x2={g.x}
                        y2={startY + 3.5}
                        stroke={g.color}
                        strokeWidth="1.1"
                      />
                      <circle
                        cx={g.x}
                        cy={startY}
                        r="2.1"
                        fill={g.color}
                        stroke="#0D0F14"
                        strokeWidth="0.6"
                      />
                      <text
                        x={g.x}
                        y={labelY}
                        textAnchor="middle"
                        fill={g.color}
                        fontSize="3.8"
                        fontWeight="bold"
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        {initials}
                      </text>
                    </g>
                  );
                })}
              </>
            );
          })()}
      </svg>
    </div>
  );
}

// ============================================================
// EVENT 3: ANGLE STAGE (>360° Counterclockwise Drag Handle + Spiral + Distractors)
// ============================================================
function AngleStage({
  round,
  interactive,
  lockedAngle,
  showReveal,
  onLockAngle,
}: {
  round: PerceptleRoundConfig;
  interactive: boolean;
  lockedAngle: number | null;
  showReveal: boolean;
  onLockAngle?: (deg: number) => void;
}) {
  const targetDeg = round.targetAngleDeg ?? 450;
  const seed = round.angleDistractorSeed ?? 17;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const lastRadRef = useRef(0);
  const unwrappedRef = useRef(0);

  const [dragDeg, setDragDeg] = useState(0);
  const [hasDragged, setHasDragged] = useState(false);

  useEffect(() => {
    draggingRef.current = false;
    unwrappedRef.current = 0;
    setDragDeg(0);
    setHasDragged(false);
  }, [round.roundNumber]);

  const cx = 150;
  const cy = 115;
  const armLen = 78;

  const displayDeg = lockedAngle !== null ? lockedAngle : dragDeg;
  const displayRad = (displayDeg * Math.PI) / 180;
  const handleX = cx + armLen * Math.cos(displayRad);
  const handleY = cy - armLen * Math.sin(displayRad);

  const targetRad = (targetDeg * Math.PI) / 180;
  const targetTipX = cx + armLen * Math.cos(targetRad);
  const targetTipY = cy - armLen * Math.sin(targetRad);

  const getPointerRad = (e: React.PointerEvent<SVGSVGElement>): number => {
    const rect = svgRef.current!.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 300;
    const py = ((e.clientY - rect.top) / rect.height) * 230;
    // Counterclockwise from +X axis
    return Math.atan2(-(py - cy), px - cx);
  };

  const canDrag = interactive && lockedAngle === null && !showReveal;
  const distractorRot = ((seed % 50) - 25) || 14;

  return (
    <div className="w-full relative rounded-xl bg-[#0D0F14] border border-white/15 overflow-hidden select-none">
      <div className="pt-3 text-center font-mono">
        <div className="text-sm font-bold text-white">
          match <span className="text-[#38BDF8]">{targetDeg}°</span> counterclockwise
        </div>
        <div className="text-[11px] text-[#71717A] mt-0.5">
          {showReveal
            ? `target ${targetDeg}° counterclockwise`
            : canDrag
              ? targetDeg > 360
                ? 'drag counterclockwise from 0° (wind past 360°!), release to lock'
                : 'drag counterclockwise from 0°, release to lock'
              : 'locked in'}
        </div>
      </div>

      <svg
        ref={svgRef}
        viewBox="0 0 300 230"
        className={`w-full h-56 sm:h-64 touch-none ${canDrag ? 'cursor-grab active:cursor-grabbing' : ''}`}
        onPointerDown={(e) => {
          if (!canDrag) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          draggingRef.current = true;
          const r = getPointerRad(e);
          // Always begin rotation cleanly at 0° (relative to grab point) so touching
          // slightly below the horizontal handle never jumps to ~359° -> >360°!
          lastRadRef.current = r;
          unwrappedRef.current = 0;
          setDragDeg(0);
          setHasDragged(true);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current || !canDrag) return;
          const r = getPointerRad(e);
          let delta = r - lastRadRef.current;
          // Unwrap across ±π boundary so winding counterclockwise keeps increasing past 360°, 720°, etc.
          if (delta > Math.PI) delta -= 2 * Math.PI;
          if (delta < -Math.PI) delta += 2 * Math.PI;
          lastRadRef.current = r;
          unwrappedRef.current = Math.max(0, Math.min(1080, unwrappedRef.current + (delta * 180) / Math.PI));
          setDragDeg(unwrappedRef.current);
        }}
        onPointerUp={() => {
          if (!draggingRef.current || !canDrag) return;
          draggingRef.current = false;
          const finalDeg = Math.round(unwrappedRef.current * 10) / 10;
          onLockAngle?.(finalDeg);
        }}
      >
        {/* Faint low-contrast tilted geometric distractors (just like perceptle.com) */}
        <g opacity="0.14" stroke="#A1A1AA" strokeWidth="1" fill="none" transform={`rotate(${distractorRot} ${cx} ${cy})`}>
          <rect x="65" y="45" width="170" height="140" />
          <line x1="20" y1="70" x2="280" y2="170" />
          <line x1="40" y1="30" x2="250" y2="210" />
        </g>

        {/* Dashed horizontal 0° reference line */}
        <line
          x1={cx}
          y1={cy}
          x2={cx + armLen + 14}
          y2={cy}
          stroke="#71717A"
          strokeWidth="1.4"
          strokeDasharray="4 4"
        />
        <text
          x={cx + armLen + 14}
          y={cy + 13}
          textAnchor="end"
          fill="#71717A"
          fontSize="9"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          horizontal
        </text>

        {/* Curved counterclockwise direction cue before dragging */}
        {!hasDragged && lockedAngle === null && !showReveal && (
          <g>
            <path
              d={`M ${cx + 34} ${cy - 4} A 34 34 0 0 0 ${cx + 12} ${cy - 32}`}
              fill="none"
              stroke="#71717A"
              strokeWidth="1.3"
            />
            <polygon points={`${cx + 10},${cy - 33} ${cx + 18},${cy - 33} ${cx + 14},${cy - 26}`} fill="#71717A" />
          </g>
        )}

        {/* Reveal: outer emerald green target spiral arc & target beam */}
        {showReveal && (
          <g>
            <path
              d={buildSpiralArcPath(cx, cy, targetDeg, 28, 12)}
              fill="none"
              stroke="#34D399"
              strokeWidth="2.2"
              opacity="0.9"
            />
            <line
              x1={cx}
              y1={cy}
              x2={targetTipX}
              y2={targetTipY}
              stroke="#34D399"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx={targetTipX} cy={targetTipY} r="4.5" fill="#34D399" />
            <text
              x={cx + (armLen + 16) * Math.cos(targetRad)}
              y={cy - (armLen + 16) * Math.sin(targetRad)}
              textAnchor="middle"
              fill="#34D399"
              fontSize="10"
              fontWeight="bold"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              {targetDeg}°
            </text>
          </g>
        )}

        {/* Player's cyan spiral arc & arm + circular cyan handle */}
        {(interactive || lockedAngle !== null) && (
          <g>
            {displayDeg > 1 && (
              <path
                d={buildSpiralArcPath(cx, cy, displayDeg, 18, 12)}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2"
                opacity="0.88"
              />
            )}
            <line
              x1={cx}
              y1={cy}
              x2={handleX}
              y2={handleY}
              stroke="#38BDF8"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle
              cx={handleX}
              cy={handleY}
              r={canDrag ? 9 : 5}
              fill="#38BDF8"
              stroke="#0D0F14"
              strokeWidth="2"
            />
          </g>
        )}

        {/* Center white pivot dot */}
        <circle cx={cx} cy={cy} r="4" fill="#FFFFFF" />
      </svg>
    </div>
  );
}

// ============================================================
// EVENT 5: SPLIT STAGE (Bidirectional + >1 Length Support + Fraction Ruler Reveal!)
// ============================================================
function SplitStage({
  round,
  interactive,
  lockedFraction,
  showReveal,
  onLockFraction,
}: {
  round: PerceptleRoundConfig;
  interactive: boolean;
  lockedFraction: number | null;
  showReveal: boolean;
  onLockFraction?: (frac: number) => void;
}) {
  const target = round.targetFraction ?? 0.5;
  const label = round.targetFractionLabel ?? '1/2';
  const num = round.targetFractionNum ?? 1;
  const den = round.targetFractionDen ?? 2;
  const dir = round.targetSplitDirection ?? 'left';
  const maxScale = round.splitMaxScale ?? (target > 1 ? 2.4 : 1);
  const isExtended = maxScale > 1;

  const barRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const currentRef = useRef(0.5);
  const [pressing, setPressing] = useState(false);
  const [liveFrac, setLiveFrac] = useState<number | null>(null);

  useEffect(() => {
    draggingRef.current = false;
    setPressing(false);
    setLiveFrac(null);
  }, [round.roundNumber]);

  // Convert pointer X -> fraction in [0.02, maxScale - 0.02] measured from `dir` end!
  const computeFrac = (clientX: number) => {
    const rect = barRef.current!.getBoundingClientRect();
    const rawPct = Math.max(0.005, Math.min(0.995, (clientX - rect.left) / rect.width));
    const fromOriginPct = dir === 'left' ? rawPct : 1 - rawPct;
    return Math.max(0.02, Math.min(maxScale - 0.02, fromOriginPct * maxScale));
  };

  // Convert fraction (0..maxScale) -> CSS left % (0..100)
  const fracToLeftPct = (val: number) => {
    const ratio = Math.max(0, Math.min(1, val / maxScale));
    return dir === 'left' ? ratio * 100 : (1 - ratio) * 100;
  };

  const canInteract = interactive && lockedFraction === null && !showReveal;
  const shownFrac = lockedFraction !== null ? lockedFraction : liveFrac;

  const unitWidthPct = (1 / maxScale) * 100;
  const shownWidthPct = shownFrac !== null ? (Math.min(maxScale, shownFrac) / maxScale) * 100 : 0;
  const shownLeftPct = shownFrac !== null ? fracToLeftPct(shownFrac) : 0;
  const targetLeftPct = fracToLeftPct(target);

  // Reveal ruler covers 1 whole bar when <=1, or 2 whole bars (aligned pixel-for-pixel!) when >1
  const rulerUnits = isExtended ? 2 : 1;
  const rulerWidthPct = (rulerUnits / maxScale) * 100;
  const totalRulerCells = den * rulerUnits;

  return (
    <div className="w-full rounded-xl bg-[#0D0F14] border border-white/15 px-5 py-7 select-none font-mono flex flex-col gap-5">
      <div className="text-center">
        <div className="text-sm sm:text-base font-bold text-white">
          <span className="text-[#38BDF8]">{label}</span>{' '}
          {isExtended ? 'bar lengths ' : ''}
          from the{' '}
          <span className="text-[#FFC947]">
            {dir === 'left' ? 'left end →' : '← right end'}
          </span>
        </div>
        <div className="text-[11px] text-[#71717A] mt-1">
          {showReveal
            ? ''
            : lockedFraction !== null
              ? 'locked in'
              : pressing
                ? 'release to lock'
                : isExtended
                  ? 'extend past the solid 1× bar into open space, release to lock'
                  : 'press, slide, release to lock'}
        </div>
      </div>

      {/* Main Split Bar (supports 1× or extended 2.4× open rail in either direction) */}
      <div
        ref={barRef}
        onPointerDown={(e) => {
          if (!canInteract) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          draggingRef.current = true;
          setPressing(true);
          const f = computeFrac(e.clientX);
          currentRef.current = f;
          setLiveFrac(f);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current || !canInteract) return;
          const f = computeFrac(e.clientX);
          currentRef.current = f;
          setLiveFrac(f);
        }}
        onPointerUp={() => {
          if (!draggingRef.current || !canInteract) return;
          draggingRef.current = false;
          setPressing(false);
          onLockFraction?.(Math.round(currentRef.current * 1000) / 1000);
        }}
        className={`relative w-full py-8 touch-none ${canInteract ? 'cursor-ew-resize' : ''}`}
      >
        <div className="relative w-full h-[6px]">
          {/* Solid 1× Reference Bar (clearly distinct physical rod of length 1) */}
          <div
            className="absolute top-1/2 -translate-y-1/2 h-[6px] rounded-full bg-[#D4D4D8]/85"
            style={
              dir === 'left'
                ? { left: '0%', width: `${unitWidthPct}%` }
                : { right: '0%', width: `${unitWidthPct}%` }
            }
          />

          {/* Subtle "1 length" bracket label directly underneath the solid 1× bar when extended */}
          {isExtended && (
            <div
              className="absolute top-5 text-center text-[10px] font-bold text-[#A1A1AA] pointer-events-none"
              style={
                dir === 'left'
                  ? { left: '0%', width: `${unitWidthPct}%` }
                  : { right: '0%', width: `${unitWidthPct}%` }
              }
            >
              ◄ 1 bar ►
            </div>
          )}

          {/* 0 Origin Anchor Cap (gold, vertically centered on bar!) */}
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[3px] h-6 bg-[#FFC947]"
            style={{ left: dir === 'left' ? '0%' : '100%' }}
          />
          <span
            className="absolute -top-6 -translate-x-1/2 text-[10px] font-extrabold text-[#FFC947] pointer-events-none"
            style={{ left: dir === 'left' ? '0%' : '100%' }}
          >
            {dir === 'left' ? '0→' : '←0'}
          </span>

          {/* 1× Reference Bar End Cap (white, vertically centered on bar!) */}
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[2.5px] h-6 bg-white"
            style={{ left: `${fracToLeftPct(1)}%` }}
          />
          <span
            className="absolute -top-6 -translate-x-1/2 text-[10px] font-bold text-white/80 pointer-events-none"
            style={{ left: `${fracToLeftPct(1)}%` }}
          >
            1
          </span>

          {/* Cyan active span + vertical cyan marker */}
          {shownFrac !== null && (
            <>
              <div
                className="absolute top-1/2 -translate-y-1/2 h-[6px] rounded-full bg-[#38BDF8]"
                style={
                  dir === 'left'
                    ? { left: '0%', width: `${shownWidthPct}%` }
                    : { right: '0%', width: `${shownWidthPct}%` }
                }
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 w-[3px] h-8 bg-[#38BDF8] -translate-x-1/2"
                style={{ left: `${shownLeftPct}%` }}
              />
            </>
          )}

          {/* Reveal: Emerald target vertical tick + error label */}
          {showReveal && (
            <>
              <div
                className="absolute top-1/2 -translate-y-1/2 w-[3px] h-9 bg-[#34D399] -translate-x-1/2"
                style={{ left: `${targetLeftPct}%` }}
              />
              {shownFrac !== null && (
                <div
                  className="absolute top-5 text-[10px] font-bold text-[#34D399] -translate-x-1/2 whitespace-nowrap"
                  style={{ left: `${targetLeftPct}%` }}
                >
                  {label}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Reveal: Pixel-aligned fraction ruler anchored directly to the 1× bar! */}
      {showReveal && (
        <div className="flex flex-col gap-1.5">
          <div className="relative w-full h-4">
            <div
              className="absolute top-0 bottom-0 grid border border-white/15 rounded overflow-hidden"
              style={{
                gridTemplateColumns: `repeat(${totalRulerCells}, 1fr)`,
                width: `${rulerWidthPct}%`,
                ...(dir === 'left' ? { left: '0%' } : { right: '0%' }),
              }}
            >
              {Array.from({ length: totalRulerCells }).map((_, idx) => {
                const distFromOrigin = dir === 'left' ? idx : totalRulerCells - 1 - idx;
                const filled = distFromOrigin < num;
                const isUnitBoundary = isExtended && idx === den - 1;
                return (
                  <div
                    key={idx}
                    className={`border-r last:border-r-0 ${
                      isUnitBoundary ? 'border-r-2 border-white/80' : 'border-white/15'
                    } ${filled ? 'bg-[#34D399]/40' : 'bg-white/[0.04]'}`}
                  />
                );
              })}
            </div>
          </div>
          <div className="text-center text-[11px] text-[#34D399] font-bold">
            Target: {label} ({Math.round(target * 1000) / 10}% of 1 bar from {dir})
            {shownFrac !== null
              ? ` • Your guess: ${(shownFrac * 100).toFixed(1)}%`
              : ''}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// EVENT 4: TEMPO REVEAL PLOT (8 beats, early above / late below)
// ============================================================
function TempoRevealPlot({
  offsetsMs,
  errorText,
}: {
  offsetsMs?: number[];
  errorText: string;
}) {
  const pts = offsetsMs && offsetsMs.length > 0 ? offsetsMs : [0, 0, 0, 0, 0, 0, 0, 0];
  const maxAbs = Math.max(120, ...pts.map((v) => Math.abs(v)));

  return (
    <div className="w-full rounded-xl bg-[#0D0F14] border border-white/15 p-4 font-mono">
      <div className="flex justify-between text-[10px] text-[#71717A] mb-1">
        <span>early ↑</span>
        <span>8 silent beats</span>
        <span>late ↓</span>
      </div>
      <svg viewBox="0 0 240 80" className="w-full h-24">
        <line x1="12" y1="40" x2="228" y2="40" stroke="#52525B" strokeWidth="1" />
        {pts.map((off, idx) => {
          const x = 22 + (idx * 196) / Math.max(1, pts.length - 1);
          const normY = Math.max(-1, Math.min(1, off / maxAbs));
          const y = 40 + normY * 28;
          return (
            <g key={idx}>
              <line x1={x} y1="34" x2={x} y2="46" stroke="#A1A1AA" strokeWidth="1.2" />
              <circle cx={x} cy={y} r="4" fill="#38BDF8" />
            </g>
          );
        })}
      </svg>
      <div className="text-center text-xs text-[#38BDF8] mt-1">{errorText}</div>
    </div>
  );
}

// ============================================================
// HOST TV VIEW
// ============================================================
export function PerceptleHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.perceptle;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  const [countPhase, setCountPhase] = useState<'3' | '2' | '1' | 'flash' | 'hidden'>('3');

  useEffect(() => {
    if (game?.phase !== 'playing' || game.currentRound?.kind !== 'count') {
      setCountPhase('hidden');
      return;
    }
    setCountPhase('3');
    const t1 = setTimeout(() => setCountPhase('2'), 450);
    const t2 = setTimeout(() => setCountPhase('1'), 900);
    const t3 = setTimeout(() => setCountPhase('flash'), 1350);
    const t4 = setTimeout(() => setCountPhase('hidden'), 3350);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [game?.phase, game?.roundNumber, game?.currentRound?.kind]);

  if (!game) return null;

  // Final Perceptle Score & Pentagon Radar Summary
  if (game.phase === 'game_over') {
    const isDenseOver = game.players.length > 8;
    const winner = game.players[0];
    const winnerScores: Record<PerceptleTestKind, number> = {
      count: 0,
      track: 0,
      angle: 0,
      tempo: 0,
      split: 0,
    };
    winner?.roundResults.forEach((r) => {
      winnerScores[r.kind] = r.score;
    });

    return (
      <section className="w-full max-w-5xl mx-auto flex flex-col gap-4 animate-pop-in">
        <div
          className={`rounded-3xl bg-[#0D0F14] border border-white/15 flex flex-col ${
            isDenseOver ? 'p-5 gap-4' : 'p-6 sm:p-8 gap-6'
          }`}
        >
          <div className="text-center">
            <div className="font-mono text-xs tracking-[0.28em] uppercase text-[#71717A]">
              PERCEPTLE · FINAL RESULTS
            </div>
            {winner && (
              <div className="mt-1.5 flex items-baseline justify-center gap-3">
                <span
                  className={`font-mono font-black text-white ${
                    isDenseOver ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-6xl'
                  }`}
                >
                  {Math.round(winner.totalScore / 5)}
                </span>
                <span
                  className={`font-mono font-black text-[#38BDF8] ${
                    isDenseOver ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'
                  }`}
                >
                  {winner.grade}
                </span>
              </div>
            )}
            <div className="text-sm font-bold text-[#34D399] mt-1">
              {(() => {
                const winners = game.players.filter((p) => game.winnerIds.includes(p.playerId));
                const winnerText =
                  winners.length > 3
                    ? `${winners
                        .slice(0, 3)
                        .map((w) => w.name)
                        .join(', ')} +${winners.length - 3} more`
                    : winners.map((w) => w.name).join(' & ');
                return `🏆 ${winnerText} ${winners.length > 1 ? 'tie!' : 'wins!'}`;
              })()}
            </div>
          </div>

          <div
            className={
              isDenseOver
                ? 'flex flex-col gap-4 items-center'
                : 'grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6 items-center'
            }
          >
            <PerceptleRadarChart scores={winnerScores} size={isDenseOver ? 170 : 220} />

            <div
              className={
                isDenseOver
                  ? 'w-full grid grid-cols-2 lg:grid-cols-4 gap-2 max-h-[58vh] overflow-y-auto pr-0.5'
                  : 'flex flex-col gap-2'
              }
            >
              {game.players.map((p, i) => {
                const avg = Math.round(p.totalScore / 5);
                return (
                  <div
                    key={p.playerId}
                    className={`rounded-xl border font-mono flex items-center justify-between gap-2 ${
                      isDenseOver ? 'px-2.5 py-2' : 'px-4 py-3 gap-3'
                    } ${
                      game.winnerIds.includes(p.playerId)
                        ? 'bg-[#38BDF8]/10 border-[#38BDF8]/60'
                        : 'bg-white/[0.02] border-white/10'
                    }`}
                  >
                    <div className={`flex items-center min-w-0 ${isDenseOver ? 'gap-2' : 'gap-3'}`}>
                      <span className={`font-bold text-[#71717A] shrink-0 ${isDenseOver ? 'text-xs w-5' : 'text-sm w-5'}`}>
                        #{i + 1}
                      </span>
                      <AvatarArt
                        avatarId={p.avatarId}
                        size={isDenseOver ? 26 : 34}
                        className="rounded-lg shrink-0"
                      />
                      <div className="min-w-0">
                        <div className={`font-sans font-bold text-white truncate ${isDenseOver ? 'text-xs' : 'text-sm'}`}>
                          {p.name}
                        </div>
                        <div className="text-[10px] text-[#A1A1AA] truncate">
                          {p.roundResults
                            .map((r) => `${EVENT_EMOJI[r.kind]}${r.score}`)
                            .join(' ')}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 flex items-baseline gap-1">
                      <span className={`font-bold text-white ${isDenseOver ? 'text-base' : 'text-2xl'}`}>
                        {avg}
                      </span>
                      <span className={`font-extrabold text-[#38BDF8] ${isDenseOver ? 'text-xs' : 'text-lg'}`}>
                        {p.grade}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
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
      </section>
    );
  }

  const round = game.currentRound;
  const secs = Math.ceil(remainingMs / 1000);
  const isReveal = game.phase === 'round_result';
  const isDense = game.players.length > 8;

  return (
    <section className="w-full max-w-5xl mx-auto flex flex-col gap-4 animate-pop-in">
      <HostGameTopBar
        title="PERCEPTLE"
        accent="#38BDF8"
        subtitle={`EVENT ${game.roundNumber} OF ${game.totalRounds} · Five tiny tests of perceptual instinct`}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      {game.phase === 'countdown' && (
        <div className="rounded-3xl bg-[#0D0F14] border border-white/15 p-10 text-center font-mono">
          <div className="text-xs tracking-[0.25em] uppercase text-[#71717A]">
            PERCEPTLE · 5 EVENTS
          </div>
          <div className="text-3xl tracking-widest mt-3">🔢 🎯 📐 🥁 ✂️</div>
          <div className="text-6xl font-bold text-[#38BDF8] mt-3">
            {Math.max(1, secs)}
          </div>
        </div>
      )}

      {(game.phase === 'playing' || isReveal) && round && (
        <div
          className={
            isDense
              ? 'flex flex-col gap-3'
              : 'grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4'
          }
        >
          <div className="rounded-2xl bg-[#0D0F14] border border-white/15 p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="uppercase tracking-[0.2em] text-[#A1A1AA]">
                EVENT {round.roundNumber} OF 5 · {EVENT_EMOJI[round.kind]} {round.title}
              </span>
              <span className="text-[#38BDF8] font-bold text-base">{secs}s</span>
            </div>

            <p className="text-sm text-[#D4D4D8] m-0">{round.instruction}</p>

            {/* Event 1: Count */}
            {round.kind === 'count' && (
              <div className="w-full h-60 rounded-xl bg-[#090B10] border border-white/10 relative flex items-center justify-center overflow-hidden">
                {countPhase === 'flash' || isReveal ? (
                  <svg viewBox="0 0 100 100" className="w-full h-full">
                    {(round.dots ?? []).map((d, i) => (
                      <circle
                        key={i}
                        cx={d.x}
                        cy={d.y}
                        r={d.r}
                        fill={isReveal ? '#52525B' : '#FFFFFF'}
                      />
                    ))}
                  </svg>
                ) : countPhase !== 'hidden' ? (
                  <span className="font-mono text-6xl font-bold text-[#71717A]">{countPhase}</span>
                ) : (
                  <span className="font-mono text-lg text-[#A1A1AA]">How many dots?</span>
                )}
                {isReveal && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="font-mono text-6xl font-black text-[#34D399] drop-shadow">
                      {round.targetCount}
                    </span>
                    <span className="font-mono text-xs text-[#A1A1AA] mt-1">actual dots</span>
                  </div>
                )}
              </div>
            )}

            {/* Event 2: Track */}
            {round.kind === 'track' && (
              <TrackStage
                round={round}
                interactive={false}
                lockedGuessX={null}
                otherGuesses={
                  isReveal
                    ? game.players
                        .map((p) => {
                          const r = p.roundResults.find((x) => x.roundNumber === round.roundNumber);
                          return r && r.guessValue > 0 ? { x: r.guessValue, name: p.name } : null;
                        })
                        .filter((v): v is { x: number; name: string } => v !== null)
                    : undefined
                }
                showReveal={isReveal}
              />
            )}

            {/* Event 3: Angle */}
            {round.kind === 'angle' && (
              <AngleStage
                round={round}
                interactive={false}
                lockedAngle={null}
                showReveal={isReveal}
              />
            )}

            {/* Event 4: Tempo */}
            {round.kind === 'tempo' && (
              <div className="w-full h-56 rounded-xl bg-[#090B10] border border-white/10 flex flex-col items-center justify-center gap-2 font-mono">
                <div className="text-4xl">🥁</div>
                <div className="text-3xl font-bold text-[#38BDF8]">
                  {Math.round(60000 / (round.targetIntervalMs ?? 550))} BPM
                </div>
                <div className="text-xs text-[#71717A]">
                  4 on-beat taps → 8 silent continuation beats
                </div>
              </div>
            )}

            {/* Event 5: Split */}
            {round.kind === 'split' && (
              <SplitStage
                round={round}
                interactive={false}
                lockedFraction={null}
                showReveal={isReveal}
              />
            )}
          </div>

          {/* Standings Column */}
          <div className="rounded-2xl bg-[#0D0F14] border border-white/15 p-4 flex flex-col gap-2.5 font-mono">
            <div className="text-[11px] uppercase tracking-[0.18em] text-[#71717A]">
              Players ({game.players.filter((p) => p.submittedCurrentRound).length}/{game.players.length} locked)
            </div>
            <div
              className={
                isDense
                  ? 'grid grid-cols-2 lg:grid-cols-4 gap-2 max-h-[58vh] overflow-y-auto pr-0.5'
                  : 'flex flex-col gap-2.5'
              }
            >
              {game.players.map((p) => {
                const latest = p.roundResults.find((r) => r.roundNumber === round.roundNumber);
                return (
                  <div
                    key={p.playerId}
                    className={`rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2 ${
                      isDense ? 'px-2.5 py-2' : 'px-3 py-2.5'
                    }`}
                  >
                    <div className={`flex items-center min-w-0 ${isDense ? 'gap-2' : 'gap-2.5'}`}>
                      <AvatarArt
                        avatarId={p.avatarId}
                        size={isDense ? 26 : 32}
                        className="rounded-lg shrink-0"
                      />
                      <div className="min-w-0">
                        <div
                          className={`font-sans font-bold text-white truncate ${
                            isDense ? 'text-xs' : 'text-sm'
                          }`}
                        >
                          {p.name}
                        </div>
                        <div
                          className={`text-[#A1A1AA] truncate ${
                            isDense ? 'text-[10px]' : 'text-[11px]'
                          }`}
                        >
                          {isReveal && latest
                            ? `${latest.score} pts · ${latest.errorText}`
                            : p.submittedCurrentRound
                              ? '✓ locked in'
                              : 'testing…'}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`font-bold text-white ${isDense ? 'text-sm' : 'text-base'}`}>
                        {Math.round(p.totalScore / Math.max(1, p.roundResults.length))}
                      </span>
                      <span className="ml-1 text-xs font-extrabold text-[#38BDF8]">
                        {p.grade}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

// ============================================================
// MOBILE PHONE PLAYER VIEW
// ============================================================
export function PerceptlePlayerView({
  room,
  me,
  onVipBackToVoting,
}: PlayerMinigameProps) {
  const game = room.perceptle;
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;
  const round = game?.currentRound ?? null;

  // Count state
  const [countPhase, setCountPhase] = useState<'3' | '2' | '1' | 'flash' | 'input'>('3');
  const [countGuess, setCountGuess] = useState('');

  // Track / Angle / Split local locked values
  const [lockedVal, setLockedVal] = useState<number | null>(null);

  // Tempo state: 4 on-beat sync taps -> 8 silent beats
  const [tempoMode, setTempoMode] = useState<'sync' | 'silent' | 'done'>('sync');
  const [syncHits, setSyncHits] = useState(0);
  const [silentLeft, setSilentLeft] = useState(8);
  const [ringPulse, setRingPulse] = useState(false);
  const [tapDotFlash, setTapDotFlash] = useState(false);
  const beatOriginRef = useRef(0);
  const silentOriginRef = useRef(0);
  const silentTapsRef = useRef<number[]>([]);
  const metronomeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setCountGuess('');
    setLockedVal(null);
    setTempoMode('sync');
    setSyncHits(0);
    setSilentLeft(round?.silentBeats ?? 8);
    setRingPulse(false);
    silentTapsRef.current = [];
    if (metronomeTimerRef.current) {
      clearInterval(metronomeTimerRef.current);
      metronomeTimerRef.current = null;
    }

    if (!game || game.phase !== 'playing' || !round) return;

    const timers: Array<ReturnType<typeof setTimeout>> = [];

    if (round.kind === 'count') {
      setCountPhase('3');
      timers.push(setTimeout(() => setCountPhase('2'), 450));
      timers.push(setTimeout(() => setCountPhase('1'), 900));
      timers.push(setTimeout(() => setCountPhase('flash'), 1350));
      timers.push(setTimeout(() => setCountPhase('input'), 3350));
    } else if (round.kind === 'tempo') {
      const interval = round.targetIntervalMs ?? 550;
      beatOriginRef.current = performance.now();
      const pulse = () => {
        setRingPulse(true);
        playMetronomeClick(false);
        setTimeout(() => setRingPulse(false), 110);
      };
      pulse();
      metronomeTimerRef.current = setInterval(pulse, interval);
    }

    return () => {
      timers.forEach(clearTimeout);
      if (metronomeTimerRef.current) {
        clearInterval(metronomeTimerRef.current);
        metronomeTimerRef.current = null;
      }
    };
  }, [game?.phase, game?.roundNumber, round?.kind]);

  if (!game || !myState) return null;

  const currentResult: PerceptlePlayerRoundResult | null = round
    ? myState.roundResults.find((r) => r.roundNumber === round.roundNumber) ?? null
    : null;

  function submitEstimate(value: number, extra?: Record<string, unknown>) {
    setLockedVal(value);
    emitMinigameAction('submit', { value, ...extra });
  }

  function handleTempoTap() {
    if (!round || round.kind !== 'tempo' || myState?.submittedCurrentRound) return;
    const interval = round.targetIntervalMs ?? 550;
    const syncNeeded = round.referenceBeats ?? 4;
    const silentTotal = round.silentBeats ?? 8;
    const now = performance.now();

    setTapDotFlash(true);
    setTimeout(() => setTapDotFlash(false), 90);

    if (tempoMode === 'sync') {
      // Check if tap is reasonably close to the metronome beat
      const phaseErr = Math.abs(((now - beatOriginRef.current + interval / 2) % interval) - interval / 2);
      if (phaseErr <= interval * 0.44) {
        const nextHits = syncHits + 1;
        setSyncHits(nextHits);
        if (nextHits >= syncNeeded) {
          // Stop reference clicks immediately & enter silent continuation!
          if (metronomeTimerRef.current) {
            clearInterval(metronomeTimerRef.current);
            metronomeTimerRef.current = null;
          }
          silentOriginRef.current = now;
          silentTapsRef.current = [];
          setSilentLeft(silentTotal);
          setTempoMode('silent');
        }
      }
      return;
    }

    if (tempoMode === 'silent') {
      silentTapsRef.current.push(now);
      const count = silentTapsRef.current.length;
      setSilentLeft(Math.max(0, silentTotal - count));

      if (count >= silentTotal) {
        setTempoMode('done');
        const taps = silentTapsRef.current;
        const intervals: number[] = [];
        let prev = silentOriginRef.current;
        for (const t of taps) {
          intervals.push(t - prev);
          prev = t;
        }
        const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
        const meanDiffSq =
          intervals.reduce((sum, iv) => sum + Math.pow(iv - avgInterval, 2), 0) / intervals.length;
        const jitterMs = Math.sqrt(meanDiffSq);
        const offsetsMs = taps.map((t, i) => Math.round(t - (silentOriginRef.current + (i + 1) * interval)));

        submitEstimate(avgInterval, { jitterMs: Math.round(jitterMs), offsetsMs });
      }
    }
  }

  // Final Phone Summary (with Pentagon Radar + 5-row breakdown just like perceptle.com)
  if (game.phase === 'game_over') {
    const myScores: Record<PerceptleTestKind, number> = {
      count: 0,
      track: 0,
      angle: 0,
      tempo: 0,
      split: 0,
    };
    myState.roundResults.forEach((r) => {
      myScores[r.kind] = r.score;
    });

    return (
      <div className="w-full max-w-md mx-auto rounded-2xl bg-[#0D0F14] border border-white/15 p-5 flex flex-col gap-4 font-mono">
        <div className="text-center">
          <div className="text-[11px] uppercase tracking-[0.24em] text-[#71717A]">PERCEPTLE</div>
          <div className="mt-1 flex items-baseline justify-center gap-3">
            <span className="text-5xl font-black text-white">
              {Math.round(myState.totalScore / 5)}
            </span>
            <span className="text-4xl font-black text-[#38BDF8]">{myState.grade}</span>
          </div>
        </div>

        <PerceptleRadarChart scores={myScores} size={190} />

        <div className="flex flex-col gap-1.5">
          {myState.roundResults.map((r) => (
            <div
              key={r.roundNumber}
              className="rounded-lg bg-white/[0.03] border border-white/10 px-3 py-2 flex items-center justify-between text-xs"
            >
              <div className="min-w-0">
                <span className="mr-1.5">{EVENT_EMOJI[r.kind]}</span>
                <span className="font-bold text-white capitalize">{r.kind}</span>
                <span className="text-[#71717A] ml-2">{r.errorText}</span>
              </div>
              <div className="shrink-0 flex items-baseline gap-1.5">
                <span className="font-bold text-white">{r.score}</span>
                <span className="font-extrabold text-[#38BDF8]">{scoreToGrade(r.score)}</span>
              </div>
            </div>
          ))}
        </div>

        {me.isVip && (
          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={emitMinigamePlayAgain}
              className="btn-tactile btn-primary-gold rounded-2xl py-3.5 text-base font-sans"
            >
              Play Again ↻
            </button>
            <button
              type="button"
              onClick={onVipBackToVoting}
              className="btn-tactile btn-secondary rounded-2xl py-3 text-sm font-sans"
            >
              Pick Another Game
            </button>
          </div>
        )}
      </div>
    );
  }

  const showPlayerReveal = Boolean(currentResult) || game.phase === 'round_result';

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      {/* Slim Perceptle Top Bar */}
      <div className="rounded-xl bg-[#0D0F14] border border-white/15 px-3.5 py-2.5 flex items-center justify-between gap-2 font-mono text-xs">
        <span className="text-[#A1A1AA] uppercase tracking-wider min-w-0 truncate">
          EVENT {game.roundNumber}/5 · {round ? `${EVENT_EMOJI[round.kind]} ${round.title}` : ''}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <PhoneTimerPill phaseEndsAt={game.phaseEndsAt} serverNow={game.serverNow} />
          <span className="text-[#38BDF8] font-bold">
            {Math.round(myState.totalScore / Math.max(1, myState.roundResults.length))} {myState.grade}
          </span>
        </div>
      </div>

      {/* In-canvas Reveal Banner */}
      {showPlayerReveal && currentResult && (
        <div className="rounded-xl bg-[#0D0F14] border border-[#38BDF8]/50 px-4 py-2 text-center font-mono text-xs text-white animate-pop-in">
          <span className="font-bold text-[#38BDF8]">{currentResult.score} pts</span>
          <span className="text-[#71717A] mx-2">·</span>
          <span>{currentResult.errorText}</span>
        </div>
      )}

      {game.phase === 'countdown' && (
        <div className="rounded-2xl bg-[#0D0F14] border border-white/15 p-10 text-center font-mono text-2xl font-bold text-[#38BDF8]">
          Get Ready…
        </div>
      )}

      {(game.phase === 'playing' || game.phase === 'round_result') && round && (
        <>
          {/* EVENT 1: COUNT */}
          {round.kind === 'count' && (
            <div className="rounded-xl bg-[#0D0F14] border border-white/15 p-4 flex flex-col gap-3">
              <div className="w-full min-h-[212px] rounded-lg bg-[#090B10] border border-white/10 relative flex items-center justify-center overflow-hidden">
                {countPhase === 'flash' || showPlayerReveal ? (
                  <svg viewBox="0 0 100 100" className="w-full h-full">
                    {(round.dots ?? []).map((d, i) => (
                      <circle
                        key={i}
                        cx={d.x}
                        cy={d.y}
                        r={d.r}
                        fill={showPlayerReveal ? '#52525B' : '#FFFFFF'}
                      />
                    ))}
                  </svg>
                ) : countPhase !== 'input' ? (
                  <span className="font-mono text-5xl font-bold text-[#71717A]">{countPhase}</span>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (countGuess.trim()) submitEstimate(Number(countGuess));
                    }}
                    className="rounded-xl bg-[#11131A] border border-white/15 p-5 flex flex-col items-center gap-3 w-56 font-mono"
                  >
                    <label className="text-xs text-[#D4D4D8]">How many dots?</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      maxLength={3}
                      min={1}
                      max={999}
                      autoFocus
                      value={countGuess}
                      onChange={(e) => setCountGuess(e.target.value)}
                      className="w-24 bg-transparent border-0 border-b-2 border-[#38BDF8] text-center text-3xl font-bold text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-[#38BDF8] text-[#0D0F14] py-2 text-xs font-extrabold uppercase tracking-wider border-0 cursor-pointer"
                    >
                      Submit
                    </button>
                  </form>
                )}

                {showPlayerReveal && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none font-mono">
                    <span className="text-5xl font-black text-[#34D399]">{round.targetCount}</span>
                    {currentResult && (
                      <span className="text-xs text-[#38BDF8] mt-1">
                        you said {Math.round(currentResult.guessValue)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* EVENT 2: TRACK */}
          {round.kind === 'track' && (
            <TrackStage
              round={round}
              interactive={!myState.submittedCurrentRound && game.phase === 'playing'}
              lockedGuessX={currentResult ? currentResult.guessValue : lockedVal}
              showReveal={showPlayerReveal}
              onLockGuess={(x) => submitEstimate(x)}
            />
          )}

          {/* EVENT 3: ANGLE (>360°) */}
          {round.kind === 'angle' && (
            <AngleStage
              round={round}
              interactive={!myState.submittedCurrentRound && game.phase === 'playing'}
              lockedAngle={currentResult ? currentResult.guessValue : lockedVal}
              showReveal={showPlayerReveal}
              onLockAngle={(deg) => submitEstimate(deg)}
            />
          )}

          {/* EVENT 4: TEMPO */}
          {round.kind === 'tempo' &&
            (showPlayerReveal && currentResult ? (
              <TempoRevealPlot
                offsetsMs={currentResult.tempoOffsetsMs}
                errorText={currentResult.errorText}
              />
            ) : (
              <div
                onPointerDown={handleTempoTap}
                className="rounded-xl bg-[#0D0F14] border border-white/15 p-6 relative flex flex-col items-center justify-center gap-5 min-h-[250px] select-none touch-none cursor-pointer font-mono"
              >
                {tempoMode === 'silent' && (
                  <span className="absolute top-3 right-3 text-xs text-[#38BDF8] font-bold">
                    {silentLeft} left
                  </span>
                )}

                <div className="text-center">
                  <div className="text-sm font-bold text-white">
                    {tempoMode === 'sync'
                      ? 'tap along with the beat'
                      : tempoMode === 'silent'
                        ? 'keep the beat going'
                        : 'locked in'}
                  </div>
                  {tempoMode === 'sync' && (
                    <div className="text-[11px] text-[#71717A] mt-0.5">
                      when the clicks stop, keep tapping {round.silentBeats ?? 8} more beats
                    </div>
                  )}
                </div>

                {/* Main outlined pulse circle */}
                <div
                  className={`w-32 h-32 rounded-full border-2 flex items-center justify-center transition-all duration-75 ${
                    ringPulse
                      ? 'border-white scale-105 shadow-[0_0_24px_rgba(255,255,255,0.45)]'
                      : 'border-white/25'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full transition-opacity duration-75 ${
                      tapDotFlash ? 'bg-[#38BDF8] opacity-100' : 'bg-[#38BDF8] opacity-0'
                    }`}
                  />
                </div>

                {/* 4 on-beat sync indicator dots */}
                {tempoMode === 'sync' && (
                  <div className="flex items-center gap-3">
                    {Array.from({ length: round.referenceBeats ?? 4 }).map((_, i) => (
                      <span
                        key={i}
                        className={`w-3.5 h-3.5 rounded-full border transition-colors ${
                          i < syncHits
                            ? 'bg-[#38BDF8] border-[#38BDF8]'
                            : 'bg-transparent border-white/30'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}

          {/* EVENT 5: SPLIT */}
          {round.kind === 'split' && (
            <SplitStage
              round={round}
              interactive={!myState.submittedCurrentRound && game.phase === 'playing'}
              lockedFraction={currentResult ? currentResult.guessValue : lockedVal}
              showReveal={showPlayerReveal}
              onLockFraction={(f) => submitEstimate(f)}
            />
          )}
        </>
      )}
    </div>
  );
}
