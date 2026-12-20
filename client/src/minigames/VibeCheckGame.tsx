import { useEffect, useId, useRef, useState } from 'react';
import type { VibeCheckPlayerState, VibeCheckPrivateState } from '@friends-box/shared';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import { playSfx } from '../lib/audio';
import {
  HostGameOverPodium,
  HostGameTopBar,
  emitMinigameAction,
  emitMinigamePlayAgain,
  useCountdownMs,
  usePrivateMinigameState,
} from './newGameShared';

const ACCENT = '#06B6D4';

const NEEDLE_COLORS = [
  '#2CEAA3',
  '#FFC947',
  '#FF5C8A',
  '#A970FF',
  '#4EA8FF',
  '#FF8A3D',
  '#38BDF8',
  '#F472B6',
  '#A3E635',
  '#FACC15',
  '#FB7185',
  '#818CF8',
  '#2DD4BF',
  '#F97316',
  '#E879F9',
  '#FFFFFF',
];

function buildNeedleColorMap(players: VibeCheckPlayerState[]): Map<string, string> {
  const sortedIds = [...players].map((p) => p.playerId).sort();
  const map = new Map<string, string>();
  sortedIds.forEach((id, idx) => {
    map.set(id, NEEDLE_COLORS[idx % NEEDLE_COLORS.length]);
  });
  return map;
}

interface DialNeedle {
  id: string;
  value: number;
  label?: string;
  color: string;
  highlight?: boolean;
}

const DIAL_CX = 200;
const DIAL_CY = 192;
const DIAL_OUTER_R = 148;
const DIAL_INNER_R = 76;

function polarOnDial(value: number, r: number): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(100, value));
  const rad = (clamped / 100) * Math.PI;
  return {
    x: DIAL_CX - r * Math.cos(rad),
    y: DIAL_CY - r * Math.sin(rad),
  };
}

function buildWedgePath(startVal: number, endVal: number, innerR: number, outerR: number): string {
  const a = Math.max(0, Math.min(100, startVal));
  const b = Math.max(0, Math.min(100, endVal));
  if (b <= a) return '';
  const p1 = polarOnDial(a, outerR);
  const p2 = polarOnDial(b, outerR);
  const p3 = polarOnDial(b, innerR);
  const p4 = polarOnDial(a, innerR);
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function zoneBadge(zone: VibeCheckPlayerState['lastZone'], pts: number) {
  switch (zone) {
    case 'bullseye':
      return {
        text: `🎯 BULLSEYE +${pts}`,
        cls: 'bg-[#FFC947]/20 border-[#FFC947]/65 text-[#FFD978]',
      };
    case 'close':
      return {
        text: `🔥 CLOSE +${pts}`,
        cls: 'bg-[#F59E0B]/20 border-[#F59E0B]/60 text-[#FCD34D]',
      };
    case 'edge':
      return {
        text: `✨ EDGE +${pts}`,
        cls: 'bg-[#06B6D4]/20 border-[#06B6D4]/60 text-[#67E8F9]',
      };
    case 'psychic':
      return {
        text: `🔮 PSYCHIC +${pts}`,
        cls: 'bg-[#A970FF]/20 border-[#A970FF]/60 text-[#DDD6FE]',
      };
    default:
      return {
        text: '💨 MISS +0',
        cls: 'bg-white/8 border-white/15 text-[#9A93C2]',
      };
  }
}

export function SpectrumDial({
  leftLabel,
  rightLabel,
  target,
  needles = [],
  interactive = false,
  interactiveValue,
  onChange,
  compact = false,
  revealAnimate = false,
}: {
  leftLabel: string;
  rightLabel: string;
  target: number | null;
  needles?: DialNeedle[];
  interactive?: boolean;
  interactiveValue?: number;
  onChange?: (value: number) => void;
  compact?: boolean;
  revealAnimate?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const lastValRef = useRef<number>(interactiveValue ?? 50);
  const prevTargetRef = useRef<number | null>(target);
  const [shutterOpen, setShutterOpen] = useState<boolean>(() => !revealAnimate && target !== null);

  useEffect(() => {
    if (typeof interactiveValue === 'number') {
      lastValRef.current = interactiveValue;
    }
  }, [interactiveValue]);

  useEffect(() => {
    const prev = prevTargetRef.current;
    prevTargetRef.current = target;
    if (target === null) {
      setShutterOpen(false);
      return;
    }
    if (revealAnimate || prev === null) {
      setShutterOpen(false);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setShutterOpen(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    }
    setShutterOpen(true);
  }, [target, revealAnimate]);

  function updateFromClientPoint(clientX: number, clientY: number) {
    if (!interactive || !onChange || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const svgX = ((clientX - rect.left) / rect.width) * 400;
    const svgY = ((clientY - rect.top) / rect.height) * 224;
    const dx = svgX - DIAL_CX;
    const dy = svgY - DIAL_CY;
    let val: number;
    if (dy >= 0) {
      if (Math.abs(dx) < 10) {
        val = lastValRef.current < 50 ? 0 : 100;
      } else if (dy < 28) {
        const theta = Math.atan2(-Math.min(-1, dy), -dx);
        val = Math.round((theta / Math.PI) * 100);
      } else {
        val = dx < 0 ? 0 : 100;
      }
    } else {
      const theta = Math.atan2(-dy, -dx); // 0 on left, PI on right
      val = Math.round((theta / Math.PI) * 100);
    }
    const clamped = Math.max(0, Math.min(100, val));
    lastValRef.current = clamped;
    onChange(clamped);
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (!interactive) return;
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic/unsupported pointer capture errors
    }
    updateFromClientPoint(e.clientX, e.clientY);
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!interactive || !draggingRef.current) return;
    updateFromClientPoint(e.clientX, e.clientY);
  }

  function handlePointerEnd(e: React.PointerEvent<SVGSVGElement>) {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
  }

  const allNeedles: DialNeedle[] =
    interactive && typeof interactiveValue === 'number'
      ? [
          ...needles,
          {
            id: '__interactive__',
            value: interactiveValue,
            color: '#2CEAA3',
            highlight: true,
          },
        ]
      : needles;

  // When more than 8 needles are present, only show full name pills for the Top 3 closest (or bullseye/highlighted) needles
  const crowdedDial = needles.length > 8;
  const labeledIds = new Set<string>();
  if (!crowdedDial) {
    for (const n of allNeedles) {
      if (n.label) labeledIds.add(n.id);
    }
  } else {
    const withLabels = allNeedles.filter((n) => Boolean(n.label));
    const sortedByCloseness =
      target !== null
        ? [...withLabels].sort((a, b) => Math.abs(a.value - target) - Math.abs(b.value - target))
        : withLabels;
    for (const n of sortedByCloseness.slice(0, 3)) {
      labeledIds.add(n.id);
    }
    for (const n of withLabels) {
      if (n.highlight) labeledIds.add(n.id);
    }
  }

  // Sort needles by value and stagger label radii across 3 tiers when adjacent needles are within 14 units
  const sortedNeedles = [...allNeedles].sort((a, b) => a.value - b.value);
  const tierRadii = [DIAL_OUTER_R + 18, DIAL_OUTER_R - 8, DIAL_OUTER_R - 34];
  const labelPositions = new Map<string, { x: number; y: number }>();
  const tierLastVal = [-999, -999, -999];
  let prevLabeledVal = -999;
  let currentTier = 0;

  for (const n of sortedNeedles) {
    if (!n.label || !labeledIds.has(n.id)) continue;
    if (n.value - prevLabeledVal <= 14) {
      let chosen = (currentTier + 1) % 3;
      for (let t = 0; t < 3; t++) {
        const cand = (currentTier + 1 + t) % 3;
        if (n.value - tierLastVal[cand] > 14) {
          chosen = cand;
          break;
        }
      }
      currentTier = chosen;
    } else {
      currentTier = 0;
    }
    tierLastVal[currentTier] = n.value;
    prevLabeledVal = n.value;
    const rawPos = polarOnDial(n.value, tierRadii[currentTier]);
    labelPositions.set(n.id, {
      x: Math.max(36, Math.min(364, rawPos.x)),
      y: Math.max(18, Math.min(206, rawPos.y)),
    });
  }

  const fullArcPath = buildWedgePath(0, 100, DIAL_INNER_R, DIAL_OUTER_R);
  const leftShutterPath = buildWedgePath(0, 50.5, DIAL_INNER_R - 1, DIAL_OUTER_R + 1);
  const rightShutterPath = buildWedgePath(49.5, 100, DIAL_INNER_R - 1, DIAL_OUTER_R + 1);
  const rimStart = polarOnDial(0, DIAL_OUTER_R + 5);
  const rimEnd = polarOnDial(100, DIAL_OUTER_R + 5);
  const showTarget = target !== null;

  return (
    <div className="w-full flex flex-col items-center gap-2">
      <svg
        ref={svgRef}
        viewBox="0 0 400 224"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className={`w-full ${compact ? 'max-w-[330px]' : 'max-w-[480px]'} h-auto select-none ${
          interactive ? 'touch-none cursor-grab active:cursor-grabbing' : ''
        }`}
        role="img"
        aria-label={`Spectrum dial from ${leftLabel} to ${rightLabel}`}
      >
        <defs>
          <linearGradient id={`rainbow-${uid}`} x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#F43F5E" />
            <stop offset="25%" stopColor="#F59E0B" />
            <stop offset="50%" stopColor="#2CEAA3" />
            <stop offset="75%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#A970FF" />
          </linearGradient>
          <linearGradient id={`bullseye-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFC947" />
            <stop offset="100%" stopColor="#FF5C8A" />
          </linearGradient>
          <clipPath id={`dial-clip-${uid}`}>
            <path d={fullArcPath} />
          </clipPath>
          <filter id={`glow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Outer rainbow halo rim */}
        <path
          d={`M ${rimStart.x} ${rimStart.y} A ${DIAL_OUTER_R + 5} ${DIAL_OUTER_R + 5} 0 0 1 ${rimEnd.x} ${rimEnd.y}`}
          fill="none"
          stroke={`url(#rainbow-${uid})`}
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.9"
        />

        {/* Dial body */}
        <path
          d={fullArcPath}
          fill="#15112E"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="2"
        />

        {/* Subtle rainbow tint overlay on dial track */}
        <path d={fullArcPath} fill={`url(#rainbow-${uid})`} opacity="0.12" />

        {/* Tick marks */}
        {[0, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 100].map((tick) => {
          const major = tick % 25 === 0;
          const pIn = polarOnDial(tick, major ? DIAL_INNER_R : DIAL_OUTER_R - 14);
          const pOut = polarOnDial(tick, DIAL_OUTER_R);
          return (
            <line
              key={tick}
              x1={pIn.x}
              y1={pIn.y}
              x2={pOut.x}
              y2={pOut.y}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth={major ? 1.8 : 1}
              strokeDasharray={major ? '3 3' : undefined}
            />
          );
        })}

        {/* Glowing target wedges when target is visible (with smooth shutter-open reveal) */}
        {showTarget && (
          <g
            filter={`url(#glow-${uid})`}
            style={{
              transformOrigin: `${DIAL_CX}px ${DIAL_CY}px`,
              transform: shutterOpen ? 'scale(1)' : 'scale(0.86)',
              opacity: shutterOpen ? 1 : 0,
              transition:
                'transform 480ms cubic-bezier(0.22, 1, 0.36, 1), opacity 360ms ease-out',
            }}
          >
            {/* Edge zone ±17 (cyan) */}
            <path
              d={buildWedgePath(target - 17, target + 17, DIAL_INNER_R + 2, DIAL_OUTER_R - 2)}
              fill="#06B6D4"
              opacity="0.52"
            />
            {/* Close zone ±10 (amber) */}
            <path
              d={buildWedgePath(target - 10, target + 10, DIAL_INNER_R + 2, DIAL_OUTER_R - 2)}
              fill="#F59E0B"
              opacity="0.72"
            />
            {/* Bullseye zone ±4 (gold/pink) */}
            <path
              d={buildWedgePath(target - 4, target + 4, DIAL_INNER_R + 2, DIAL_OUTER_R - 2)}
              fill={`url(#bullseye-${uid})`}
              opacity="0.96"
            />
            {/* Bullseye center pin */}
            {(() => {
              const tip = polarOnDial(target, DIAL_OUTER_R + 12);
              const base = polarOnDial(target, DIAL_INNER_R - 2);
              return (
                <>
                  <line
                    x1={base.x}
                    y1={base.y}
                    x2={tip.x}
                    y2={tip.y}
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                    strokeDasharray="4 3"
                  />
                  <circle cx={tip.x} cy={tip.y} r="5" fill="#FFC947" stroke="#15112E" strokeWidth="2" />
                </>
              );
            })()}
          </g>
        )}

        {/* Animated shutter doors sweeping open during reveal */}
        {showTarget && revealAnimate && (
          <g clipPath={`url(#dial-clip-${uid})`} style={{ pointerEvents: 'none' }}>
            <path
              d={leftShutterPath}
              fill="#1E1940"
              stroke="rgba(6,182,212,0.45)"
              strokeWidth="1.5"
              style={{
                transformOrigin: `${DIAL_CX}px ${DIAL_CY}px`,
                transform: shutterOpen ? 'rotate(-95deg)' : 'rotate(0deg)',
                opacity: shutterOpen ? 0 : 0.96,
                transition:
                  'transform 620ms cubic-bezier(0.22, 1, 0.36, 1), opacity 520ms ease-out',
              }}
            />
            <path
              d={rightShutterPath}
              fill="#1E1940"
              stroke="rgba(6,182,212,0.45)"
              strokeWidth="1.5"
              style={{
                transformOrigin: `${DIAL_CX}px ${DIAL_CY}px`,
                transform: shutterOpen ? 'rotate(95deg)' : 'rotate(0deg)',
                opacity: shutterOpen ? 0 : 0.96,
                transition:
                  'transform 620ms cubic-bezier(0.22, 1, 0.36, 1), opacity 520ms ease-out',
              }}
            />
          </g>
        )}

        {/* Mystery center badge when hidden */}
        {!showTarget && (
          <text
            x={DIAL_CX}
            y={DIAL_CY - 32}
            textAnchor="middle"
            fill="rgba(255,255,255,0.35)"
            fontSize="13"
            fontWeight="800"
          >
            TARGET HIDDEN
          </text>
        )}

        {/* Needle stems & tips */}
        {sortedNeedles.map((n) => {
          const tip = polarOnDial(n.value, DIAL_OUTER_R - 4);
          const isLabeled = !crowdedDial || labeledIds.has(n.id) || n.highlight;
          return (
            <g key={`stem-${n.id}`}>
              <line
                x1={DIAL_CX}
                y1={DIAL_CY}
                x2={tip.x}
                y2={tip.y}
                stroke={n.color}
                strokeWidth={n.highlight ? 5 : isLabeled ? 3.5 : 2.5}
                strokeLinecap="round"
                opacity={isLabeled ? 1 : 0.85}
              />
              <circle
                cx={tip.x}
                cy={tip.y}
                r={n.highlight ? 8 : isLabeled ? 5.5 : 4.5}
                fill={n.color}
                stroke="#15112E"
                strokeWidth={isLabeled ? 2.5 : 1.8}
              />
            </g>
          );
        })}

        {/* Compact colored rim dots for non-pill needles when >8 needles */}
        {crowdedDial &&
          sortedNeedles.map((n) => {
            if (!n.label || labeledIds.has(n.id)) return null;
            const dotPos = polarOnDial(n.value, DIAL_OUTER_R + 5);
            return (
              <g key={`rim-dot-${n.id}`}>
                <title>{n.label}</title>
                <circle
                  cx={dotPos.x}
                  cy={dotPos.y}
                  r="5"
                  fill={n.color}
                  stroke="#15112E"
                  strokeWidth="1.8"
                />
                <circle
                  cx={dotPos.x}
                  cy={dotPos.y}
                  r="5.6"
                  fill="none"
                  stroke="rgba(255,255,255,0.6)"
                  strokeWidth="0.9"
                />
              </g>
            );
          })}

        {/* Clamped & staggered needle name pills rendered above stems */}
        {sortedNeedles.map((n) => {
          if (!n.label || !labeledIds.has(n.id)) return null;
          const pos = labelPositions.get(n.id);
          if (!pos) return null;
          return (
            <g key={`label-${n.id}`} transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`}>
              <rect
                x="-32"
                y="-10"
                width="64"
                height="18"
                rx="9"
                fill="#14102B"
                stroke={n.color}
                strokeWidth="1.5"
              />
              <text
                x="0"
                y="3"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="9.5"
                fontWeight="800"
              >
                {n.label.slice(0, 8)}
              </text>
            </g>
          );
        })}

        {/* Pivot hub */}
        <circle
          cx={DIAL_CX}
          cy={DIAL_CY}
          r="14"
          fill="#242044"
          stroke={ACCENT}
          strokeWidth="3.5"
        />
        <circle cx={DIAL_CX} cy={DIAL_CY} r="5" fill="#FFFFFF" />
      </svg>

      {/* Left <-> Right Spectrum Endpoints */}
      <div className="w-full grid grid-cols-2 gap-3 items-stretch">
        <div className="rounded-2xl bg-[#F43F5E]/14 border border-[#F43F5E]/45 px-3.5 py-2 text-left min-w-0 break-words">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#FDA4AF]">
            ← 0
          </div>
          <div
            className={`font-display font-bold text-white leading-tight min-w-0 break-words ${
              compact ? 'text-sm' : 'text-base sm:text-lg'
            }`}
          >
            {leftLabel}
          </div>
        </div>
        <div className="rounded-2xl bg-[#A970FF]/14 border border-[#A970FF]/45 px-3.5 py-2 text-right min-w-0 break-words">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#DDD6FE]">
            100 →
          </div>
          <div
            className={`font-display font-bold text-white leading-tight min-w-0 break-words ${
              compact ? 'text-sm' : 'text-base sm:text-lg'
            }`}
          >
            {rightLabel}
          </div>
        </div>
      </div>
    </div>
  );
}

export function VibeCheckHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.vibeCheck;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());

  if (!game) return null;

  if (game.phase === 'game_over') {
    return (
      <HostGameOverPodium
        title="VIBE CHECK"
        accent={ACCENT}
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

  const secs = Math.max(0, Math.ceil(remainingMs / 1000));
  const urgent = secs > 0 && secs <= 5;
  const psychicPlayer = game.players.find((p) => p.playerId === game.psychicId) ?? null;
  const guessers = game.players.filter((p) => p.playerId !== game.psychicId);
  const connectedGuessers = guessers.filter((p) => p.connected);
  const guesserPool = connectedGuessers.length > 0 ? connectedGuessers : guessers;
  const lockedGuessers = guesserPool.filter((p) => p.lockedGuess !== null).length;
  const isVibeBotFinale = game.psychicId === null && game.players.length >= 2;
  const needleColorMap = buildNeedleColorMap(game.players);
  const denseSidebar = game.players.length > 8;

  const revealNeedles: DialNeedle[] =
    game.phase === 'round_result'
      ? guessers
          .filter((p) => p.lockedGuess !== null)
          .map((p, idx) => ({
            id: p.playerId,
            value: p.lockedGuess ?? 50,
            label: p.name,
            color: needleColorMap.get(p.playerId) ?? NEEDLE_COLORS[idx % NEEDLE_COLORS.length],
            highlight: p.lastZone === 'bullseye',
          }))
      : [];

  return (
    <section
      className={`w-full ${
        denseSidebar ? 'max-w-6xl' : 'max-w-5xl'
      } mx-auto flex flex-col gap-4 animate-pop-in`}
    >
      <HostGameTopBar
        title="VIBE CHECK"
        accent={ACCENT}
        subtitle={`Round ${game.roundNumber}/${game.totalRounds} • Tune your dial to the Psychic’s vibe!`}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      {game.phase === 'countdown' && (
        <div className="arcade-panel rounded-3xl p-10 text-center flex flex-col items-center gap-3">
          <div className="text-6xl">🔮</div>
          <div className="font-display text-7xl font-bold" style={{ color: ACCENT }}>
            {Math.max(1, secs)}
          </div>
          <p className="text-base text-[#C7C2E6] m-0">
            Align your minds — Vibe Check is starting!
          </p>
        </div>
      )}

      {game.phase === 'clue' && (
        <div className="arcade-panel rounded-3xl p-6 sm:p-8 flex flex-col items-center gap-6 text-center">
          <div className="w-full flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2.5 rounded-full bg-[#06B6D4]/20 border border-[#06B6D4]/55 pl-2 pr-4 py-1.5">
              {psychicPlayer && (
                <AvatarArt avatarId={psychicPlayer.avatarId} size={28} className="rounded-full" />
              )}
              <span className="text-sm font-extrabold text-[#67E8F9]">
                🔮 Psychic: {game.psychicName ?? 'Psychic'}
              </span>
            </div>
            <span
              className={`font-display text-2xl sm:text-3xl font-bold tabular-nums px-3.5 py-1 rounded-2xl border ${
                urgent
                  ? 'bg-[#FF5C8A]/25 border-[#FF5C8A] text-[#FF9CB8] animate-pulse'
                  : 'bg-black/30 border-white/15 text-[#FFC947]'
              }`}
            >
              ⏱ {secs}s
            </span>
          </div>

          <div>
            <div className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#9A93C2]">
              Secret Target Revealed ONLY on {game.psychicName}’s Phone
            </div>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-white mt-2 mb-0">
              {game.psychicName} is writing a vibe clue…
            </h2>
          </div>

          <div className="w-full max-w-xl">
            <SpectrumDial
              leftLabel={game.leftLabel}
              rightLabel={game.rightLabel}
              target={null}
            />
          </div>
        </div>
      )}

      {game.phase === 'guessing' && (
        <div
          className={
            denseSidebar
              ? 'flex flex-col gap-4'
              : 'grid grid-cols-1 lg:grid-cols-[1.45fr_0.9fr] gap-4'
          }
        >
          <div className="arcade-panel rounded-3xl p-6 flex flex-col items-center gap-4 text-center">
            <div className="w-full flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#06B6D4]/20 border border-[#06B6D4]/50 px-3.5 py-1 text-xs font-extrabold text-[#67E8F9]">
                  🔮 {game.psychicName ?? 'Vibe Bot'}’s Clue
                </span>
                {isVibeBotFinale && (
                  <span className="rounded-full bg-[#FFC947]/20 border border-[#FFC947]/60 px-3 py-1 text-xs font-extrabold text-[#FFD978]">
                    🤖 VIBE BOT FINALE — EVERYONE GUESSES!
                  </span>
                )}
              </div>
              <span
                className={`font-display text-2xl font-bold tabular-nums px-3 py-0.5 rounded-xl border ${
                  urgent
                    ? 'bg-[#FF5C8A]/25 border-[#FF5C8A] text-[#FF9CB8] animate-pulse'
                    : 'bg-black/30 border-white/15 text-[#FFC947]'
                }`}
              >
                ⏱ {secs}s
              </span>
            </div>

            <div className="w-full rounded-2xl bg-[#06B6D4]/15 border-2 border-[#06B6D4]/65 px-5 py-4 shadow-[0_0_32px_rgba(6,182,212,0.22)]">
              <div className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight break-words">
                “{game.clueText}”
              </div>
            </div>

            <SpectrumDial
              leftLabel={game.leftLabel}
              rightLabel={game.rightLabel}
              target={null}
            />
          </div>

          <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-2.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A93C2]">
              Guessers ({lockedGuessers}/{guesserPool.length} Locked In)
            </div>
            <div
              className={
                denseSidebar
                  ? 'grid grid-cols-2 lg:grid-cols-4 gap-2'
                  : 'flex flex-col gap-2.5'
              }
            >
              {game.players.map((p) => {
                const isPsychic = p.playerId === game.psychicId;
                const locked = p.lockedGuess !== null;
                const dotColor = needleColorMap.get(p.playerId) ?? NEEDLE_COLORS[0];
                return (
                  <div
                    key={p.playerId}
                    className={`rounded-2xl border flex items-center justify-between ${
                      denseSidebar ? 'px-3 py-2 gap-2' : 'px-3.5 py-2.5 gap-2'
                    } ${
                      isPsychic
                        ? 'bg-[#A970FF]/15 border-[#A970FF]/50'
                        : locked
                          ? 'bg-[#2CEAA3]/15 border-[#2CEAA3]/50'
                          : 'bg-[#16132E] border-white/10'
                    }`}
                  >
                    <div className={`flex items-center min-w-0 ${denseSidebar ? 'gap-2' : 'gap-2.5'}`}>
                      {!isPsychic && (
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                          style={{ backgroundColor: dotColor }}
                        />
                      )}
                      <AvatarArt
                        avatarId={p.avatarId}
                        size={denseSidebar ? 28 : 32}
                        className="rounded-xl shrink-0"
                      />
                      <div className="min-w-0">
                        <div
                          className={`font-bold text-white truncate ${
                            denseSidebar ? 'text-xs sm:text-sm' : 'text-sm'
                          }`}
                        >
                          {p.name}
                        </div>
                        <div
                          className={`font-extrabold truncate ${
                            denseSidebar ? 'text-[10px]' : 'text-[11px]'
                          } ${
                            isPsychic
                              ? 'text-[#DDD6FE]'
                              : locked
                                ? 'text-[#2CEAA3]'
                                : 'text-[#A59FCE]'
                          }`}
                        >
                          {isPsychic
                            ? '🔮 Psychic'
                            : locked
                              ? '✓ Vibe Locked!'
                              : 'Tuning dial…'}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`font-display font-bold text-[#06B6D4] shrink-0 ${
                        denseSidebar ? 'text-base' : 'text-lg'
                      }`}
                    >
                      {p.score.toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {game.phase === 'round_result' && (
        <div
          className={
            denseSidebar
              ? 'flex flex-col gap-4'
              : 'grid grid-cols-1 lg:grid-cols-[1.45fr_0.95fr] gap-4'
          }
        >
          <div className="arcade-panel rounded-3xl p-5 sm:p-6 flex flex-col items-center gap-4 text-center">
            <div className="w-full flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#2CEAA3]/20 border border-[#2CEAA3]/50 px-3 py-1 text-xs font-extrabold text-[#2CEAA3]">
                🎯 Target Reveal: {game.revealedTarget}
              </span>
              <span className="text-xs font-extrabold text-[#FFC947]">Next in {secs}s</span>
            </div>

            <div className="font-display text-2xl sm:text-3xl font-bold text-white">
              “{game.clueText}”
            </div>

            <SpectrumDial
              leftLabel={game.leftLabel}
              rightLabel={game.rightLabel}
              target={game.revealedTarget}
              needles={revealNeedles}
              revealAnimate
            />

            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-extrabold">
              <span className="rounded-full bg-[#FFC947]/20 border border-[#FFC947]/55 px-2.5 py-0.5 text-[#FFD978]">
                🎯 BULLSEYE ±4 (+400)
              </span>
              <span className="rounded-full bg-[#F59E0B]/20 border border-[#F59E0B]/55 px-2.5 py-0.5 text-[#FCD34D]">
                🔥 CLOSE ±10 (+300)
              </span>
              <span className="rounded-full bg-[#06B6D4]/20 border border-[#06B6D4]/55 px-2.5 py-0.5 text-[#67E8F9]">
                ✨ EDGE ±17 (+200)
              </span>
            </div>
          </div>

          <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-2.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A93C2]">
              Round Results & Standings
            </div>
            <div
              className={
                denseSidebar
                  ? 'grid grid-cols-2 lg:grid-cols-4 gap-2'
                  : 'flex flex-col gap-2.5'
              }
            >
              {game.players.map((p, idx) => {
                const badge = zoneBadge(p.lastZone, p.lastRoundPoints);
                const isPsychic = p.playerId === game.psychicId;
                const dotColor = needleColorMap.get(p.playerId) ?? NEEDLE_COLORS[0];
                return (
                  <div
                    key={p.playerId}
                    className={`rounded-2xl bg-[#16132E] border border-white/10 flex items-center justify-between ${
                      denseSidebar ? 'px-3 py-2 gap-2' : 'px-3.5 py-2.5 gap-2'
                    }`}
                  >
                    <div className={`flex items-center min-w-0 ${denseSidebar ? 'gap-2' : 'gap-2.5'}`}>
                      <span
                        className={`font-display font-bold text-[#FFC947] text-center shrink-0 ${
                          denseSidebar ? 'text-xs w-5' : 'text-sm w-5'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      {!isPsychic && (
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                          style={{ backgroundColor: dotColor }}
                        />
                      )}
                      <AvatarArt
                        avatarId={p.avatarId}
                        size={denseSidebar ? 28 : 32}
                        className="rounded-xl shrink-0"
                      />
                      <div className="min-w-0">
                        <div
                          className={`font-bold text-white truncate ${
                            denseSidebar ? 'text-xs sm:text-sm' : 'text-sm'
                          }`}
                        >
                          {p.name}
                        </div>
                        <span
                          className={`inline-block mt-0.5 rounded-full border font-extrabold max-w-full truncate ${
                            denseSidebar ? 'px-1.5 py-0 text-[10px]' : 'px-2 py-0.5 text-[10px]'
                          } ${badge.cls}`}
                        >
                          {badge.text}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`font-display font-bold text-[#06B6D4] shrink-0 ${
                        denseSidebar ? 'text-base' : 'text-lg'
                      }`}
                    >
                      {p.score.toLocaleString()}
                    </span>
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

export function VibeCheckPlayerView({
  room,
  me,
  onVipBackToVoting,
  onVipBackToLobby,
}: PlayerMinigameProps) {
  const game = room.vibeCheck;
  const priv = usePrivateMinigameState<VibeCheckPrivateState>('vibe-check');
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;

  const [clueInput, setClueInput] = useState('');
  const [dialValue, setDialValue] = useState(50);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lastRevealSfxRoundRef = useRef<number | null>(null);

  useEffect(() => {
    setClueInput('');
    setDialValue(50);
    setErrorMsg(null);
    setBusy(false);
  }, [game?.roundNumber]);

  useEffect(() => {
    setErrorMsg(null);
    setBusy(false);
    if (game?.phase === 'countdown') {
      lastRevealSfxRoundRef.current = null;
    }
  }, [game?.phase]);

  useEffect(() => {
    if (!game || !myState) return;
    if (game.phase !== 'round_result') return;
    if (lastRevealSfxRoundRef.current === game.roundNumber) return;
    lastRevealSfxRoundRef.current = game.roundNumber;
    if (myState.lastZone === 'bullseye' || myState.lastZone === 'close') {
      playSfx('correct');
    }
  }, [game?.phase, game?.roundNumber, myState?.lastZone]);

  if (!game || !myState) return null;

  const secs = Math.max(0, Math.ceil(remainingMs / 1000));
  const urgent = secs > 0 && secs <= 5;
  const isPsychic = game.psychicId === me.id;
  const mySecretTarget =
    isPsychic && priv && priv.roundNumber === game.roundNumber && priv.isPsychic
      ? priv.secretTarget
      : null;

  if (game.phase === 'game_over') {
    const isWinner = game.winnerIds.includes(me.id);
    const rank = isWinner ? 1 : game.players.findIndex((p) => p.playerId === me.id) + 1;
    const rankLabel = isWinner
      ? game.winnerIds.length > 1
        ? '🏆 TIED #1'
        : '🏆 #1 Place'
      : `#${rank} Place`;
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-6 text-center flex flex-col gap-4 animate-pop-in">
        <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: ACCENT }}>
          Vibe Check Complete • {rankLabel}
        </div>
        <div className="font-display text-5xl font-bold text-[#FFC947]">
          {myState.score.toLocaleString()} pts
        </div>
        {me.isVip && (
          <div className="flex flex-col gap-2.5 pt-1 safe-bottom">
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
            <button
              type="button"
              onClick={onVipBackToLobby}
              className="btn-tactile btn-secondary rounded-2xl py-3 text-sm"
            >
              Lobby
            </button>
          </div>
        )}
      </div>
    );
  }

  function handleSendClue(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const trimmed = clueInput.trim();
    if (!trimmed) {
      setErrorMsg('Enter a clue first!');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    emitMinigameAction('submit_clue', { clue: trimmed }, (res) => {
      setBusy(false);
      if (!res.ok) setErrorMsg(res.error);
    });
  }

  function handleLockGuess() {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    emitMinigameAction('submit_guess', { value: dialValue }, (res) => {
      setBusy(false);
      if (!res.ok) setErrorMsg(res.error);
    });
  }

  const guessers = game.players.filter((p) => p.playerId !== game.psychicId);
  const connectedGuessers = guessers.filter((p) => p.connected);
  const guesserPool = connectedGuessers.length > 0 ? connectedGuessers : guessers;
  const lockedCount = guesserPool.filter((p) => p.lockedGuess !== null).length;

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      {/* Player HUD */}
      <div className="arcade-panel rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-extrabold">
        <span style={{ color: ACCENT }}>
          🔮 R{game.roundNumber}/{game.totalRounds}
        </span>
        <span className="text-[#FFC947]">{myState.score.toLocaleString()} pts</span>
        <span
          className={`rounded-full px-2.5 py-0.5 tabular-nums border ${
            urgent
              ? 'bg-[#FF5C8A]/25 border-[#FF5C8A] text-[#FF9CB8] animate-pulse'
              : 'bg-white/10 border-white/15 text-[#FFC947]'
          }`}
        >
          ⏱ {secs}s
        </span>
      </div>

      {game.phase === 'countdown' && (
        <div className="arcade-panel rounded-3xl p-8 text-center flex flex-col gap-2">
          <div className="text-4xl">🔮</div>
          <div className="font-display text-4xl font-bold" style={{ color: ACCENT }}>
            {Math.max(1, secs)}
          </div>
          <p className="text-xs text-[#B9B4D9] m-0">Syncing wavelengths…</p>
        </div>
      )}

      {game.phase === 'clue' && isPsychic && (
        <div className="arcade-panel rounded-3xl p-4 sm:p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-[#A970FF]/25 border border-[#A970FF]/60 px-3 py-0.5 text-[11px] font-extrabold text-[#DDD6FE]">
              🔮 YOU ARE THE PSYCHIC
            </span>
            <span className="text-xs font-extrabold text-[#FFC947]">
              Target: {mySecretTarget !== null ? mySecretTarget : '…'}
            </span>
          </div>

          <SpectrumDial
            leftLabel={game.leftLabel}
            rightLabel={game.rightLabel}
            target={mySecretTarget}
            compact
          />

          <form onSubmit={handleSendClue} className="flex flex-col gap-2.5">
            <input
              type="text"
              value={clueInput}
              onChange={(e) => {
                setClueInput(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              maxLength={40}
              placeholder="Give a short vibe clue (max 40 chars)…"
              autoComplete="off"
              className="w-full rounded-2xl bg-[#14102B] border-2 border-white/15 focus:border-[#06B6D4] focus:outline-none px-4 py-3 text-base font-bold text-white placeholder:text-[#7E78A3]"
            />
            {errorMsg && (
              <div className="animate-shake rounded-xl bg-[#FF5C8A]/20 border border-[#FF5C8A]/60 px-3 py-1.5 text-xs font-extrabold text-[#FF9CB8]">
                ⚠️ {errorMsg}
              </div>
            )}
            <button
              type="submit"
              disabled={busy || !clueInput.trim()}
              className="btn-tactile btn-primary-mint w-full rounded-2xl py-3.5 text-base"
            >
              SEND CLUE
            </button>
          </form>
        </div>
      )}

      {game.phase === 'clue' && !isPsychic && (
        <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col gap-3">
          <div className="text-4xl">🧠</div>
          <div className="font-display text-xl font-bold text-white">
            {game.psychicName ?? 'The Psychic'} is thinking of a clue…
          </div>
          <div className="rounded-2xl bg-[#14102B] border border-white/10 p-3 text-xs font-extrabold text-[#67E8F9]">
            {game.leftLabel} ↔ {game.rightLabel}
          </div>
        </div>
      )}

      {game.phase === 'guessing' && isPsychic && (
        <div className="arcade-panel rounded-3xl p-5 text-center flex flex-col gap-3.5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#DDD6FE]">
            🔮 Your Clue Is Live!
          </div>
          <div className="font-display text-2xl font-bold text-white">“{game.clueText}”</div>
          <SpectrumDial
            leftLabel={game.leftLabel}
            rightLabel={game.rightLabel}
            target={mySecretTarget}
            compact
          />
          <div className="text-xs font-extrabold text-[#2CEAA3]">
            {lockedCount}/{guesserPool.length} friends have locked their dials…
          </div>
        </div>
      )}

      {game.phase === 'guessing' && !isPsychic && (
        <div className="arcade-panel rounded-3xl p-4 sm:p-5 flex flex-col gap-3.5">
          <div className="text-center">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#67E8F9]">
              🔮 {game.psychicName ?? 'Vibe Bot'}’s Clue
            </div>
            <div className="font-display text-2xl font-bold text-white mt-0.5 break-words">
              “{game.clueText}”
            </div>
          </div>

          {myState.lockedGuess === null ? (
            <>
              <SpectrumDial
                leftLabel={game.leftLabel}
                rightLabel={game.rightLabel}
                target={null}
                interactive
                interactiveValue={dialValue}
                onChange={setDialValue}
                compact
              />

              <div className="flex flex-col gap-1.5 pt-1">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className="text-[#A59FCE]">Drag dial or slide</span>
                  <span className="text-[#2CEAA3] tabular-nums">{dialValue} / 100</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={dialValue}
                  onChange={(e) => setDialValue(Number(e.target.value))}
                  aria-label="Vibe spectrum dial position"
                  className="w-full h-3 rounded-full accent-[#06B6D4] cursor-pointer"
                />
              </div>

              {errorMsg && (
                <div className="animate-shake rounded-xl bg-[#FF5C8A]/20 border border-[#FF5C8A]/60 px-3 py-1.5 text-xs font-extrabold text-[#FF9CB8]">
                  ⚠️ {errorMsg}
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handleLockGuess}
                className="btn-tactile btn-primary-mint w-full rounded-2xl py-3.5 text-base"
              >
                LOCK VIBE ✓
              </button>
            </>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <SpectrumDial
                leftLabel={game.leftLabel}
                rightLabel={game.rightLabel}
                target={null}
                needles={[
                  {
                    id: me.id,
                    value: myState.lockedGuess,
                    color: '#2CEAA3',
                    highlight: true,
                  },
                ]}
                compact
              />
              <div className="rounded-2xl bg-[#2CEAA3]/15 border border-[#2CEAA3]/50 px-4 py-2.5 text-sm font-extrabold text-[#2CEAA3] w-full text-center">
                ✓ Vibe Locked at {myState.lockedGuess}! Waiting for reveal…
              </div>
            </div>
          )}
        </div>
      )}

      {game.phase === 'round_result' && (
        <div className="arcade-panel rounded-3xl p-4 sm:p-5 flex flex-col items-center gap-3 text-center">
          {(() => {
            const badge = zoneBadge(myState.lastZone, myState.lastRoundPoints);
            return (
              <span
                className={`rounded-full border px-4 py-1 text-sm font-extrabold ${badge.cls}`}
              >
                {badge.text}
              </span>
            );
          })()}

          {game.clueText && (
            <div className="w-full rounded-2xl bg-[#14102B] border border-[#06B6D4]/35 px-3.5 py-2.5 text-center">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#67E8F9]">
                🔮 {game.psychicName ?? 'Vibe Bot'}’s Clue
              </div>
              <div className="font-display text-lg font-bold text-white mt-0.5 break-words">
                “{game.clueText}”
              </div>
            </div>
          )}

          <SpectrumDial
            leftLabel={game.leftLabel}
            rightLabel={game.rightLabel}
            target={game.revealedTarget}
            needles={
              myState.lockedGuess !== null
                ? [
                    {
                      id: me.id,
                      value: myState.lockedGuess,
                      label: 'You',
                      color: '#2CEAA3',
                      highlight: true,
                    },
                  ]
                : []
            }
            compact
            revealAnimate
          />

          <div className="text-xs font-bold text-[#B9B4D9]">
            Target was <strong className="text-white">{game.revealedTarget}</strong>
            {myState.lockedGuess !== null ? ` • Your dial: ${myState.lockedGuess}` : ''}
          </div>
        </div>
      )}
    </div>
  );
}
