import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KnockoutBumper, KnockoutPlayerState } from '@friends-box/shared';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import { playSfx } from '../lib/audio';
import { triggerHaptic } from '../lib/haptics';
import {
  HostGameOverPodium,
  HostGameTopBar,
  emitMinigameAction,
  emitMinigamePlayAgain,
  useCountdownMs,
} from './newGameShared';

const ACCENT = '#C026D3';
const PLAYER_PUCK_RADIUS = 0.095;

const PUCK_PALETTE = [
  '#2CEAA3',
  '#FFC947',
  '#FF5C8A',
  '#38BDF8',
  '#FB923C',
  '#A78BFA',
  '#4ADE80',
  '#F472B6',
  '#FACC15',
  '#22D3EE',
  '#FB7185',
  '#818CF8',
  '#34D399',
  '#F59E0B',
  '#E879F9',
  '#60A5FA',
] as const;

function buildPuckColorMap(players: KnockoutPlayerState[]): Map<string, string> {
  const sortedIds = [...players].map((p) => p.playerId).sort();
  const map = new Map<string, string>();
  sortedIds.forEach((id, idx) => {
    map.set(id, PUCK_PALETTE[idx % PUCK_PALETTE.length]);
  });
  return map;
}

function ArenaVectorArrow({
  x,
  y,
  dx,
  dy,
  color,
  dashed = false,
}: {
  x: number;
  y: number;
  dx: number;
  dy: number;
  color: string;
  dashed?: boolean;
}) {
  const mag = Math.hypot(dx, dy);
  if (mag < 0.04) return null;
  const length = 0.14 + Math.min(1, mag) * 0.42;
  const ux = dx / mag;
  const uy = dy / mag;
  const endX = x + ux * length;
  const endY = y + uy * length;
  const headLen = 0.085;
  const px = -uy;
  const py = ux;
  const leftX = endX - ux * headLen + px * (headLen * 0.55);
  const leftY = endY - uy * headLen + py * (headLen * 0.55);
  const rightX = endX - ux * headLen - px * (headLen * 0.55);
  const rightY = endY - uy * headLen - py * (headLen * 0.55);

  return (
    <g>
      <line
        x1={x}
        y1={y}
        x2={endX}
        y2={endY}
        stroke={color}
        strokeWidth="0.032"
        strokeLinecap="round"
        strokeDasharray={dashed ? '0.05 0.04' : undefined}
      />
      <polygon
        points={`${endX},${endY} ${leftX},${leftY} ${rightX},${rightY}`}
        fill={color}
      />
    </g>
  );
}

function ArenaCanvasSvg({
  arenaRadius,
  bumpers,
  hitBumperIndices,
  players,
  colorMap,
  showAimVectors,
  isResolving = false,
  highlightPlayerId,
  localAim,
  pullLine,
  svgRef,
  interactive,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
}: {
  arenaRadius: number;
  bumpers: KnockoutBumper[];
  hitBumperIndices?: number[];
  players: KnockoutPlayerState[];
  colorMap: Map<string, string>;
  showAimVectors: boolean;
  isResolving?: boolean;
  highlightPlayerId?: string;
  localAim?: { dx: number; dy: number } | null;
  pullLine?: { x1: number; y1: number; x2: number; y2: number } | null;
  svgRef?: React.RefObject<SVGSVGElement | null>;
  interactive?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerMove?: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerUp?: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerCancel?: (e: React.PointerEvent<SVGSVGElement>) => void;
}) {
  const uid = useId().replace(/:/g, '');
  const mePuck = highlightPlayerId
    ? players.find((p) => p.playerId === highlightPlayerId) ?? null
    : null;
  const hitSet = new Set(hitBumperIndices ?? []);

  return (
    <svg
      ref={svgRef}
      viewBox="-1.25 -1.25 2.5 2.5"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      className={`w-full aspect-square rounded-3xl border-2 border-[#C026D3]/45 shadow-2xl select-none ${
        interactive ? 'touch-none cursor-grab active:cursor-grabbing' : ''
      }`}
      role="img"
      aria-label="Knockout Arena neon platform"
    >
      <defs>
        <radialGradient id={`abyss-${uid}`} cx="50%" cy="50%" r="65%">
          <stop offset="55%" stopColor="#2B0B24" />
          <stop offset="100%" stopColor="#4C0519" />
        </radialGradient>
        <radialGradient id={`platform-${uid}`} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#281D52" />
          <stop offset="78%" stopColor="#191338" />
          <stop offset="100%" stopColor="#140D2E" />
        </radialGradient>
        <filter id={`neon-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="0.03" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Danger red-tinted outer abyss */}
      <rect x="-1.25" y="-1.25" width="2.5" height="2.5" fill={`url(#abyss-${uid})`} />

      {/* Danger warning dashed ring */}
      <circle
        cx="0"
        cy="0"
        r={Math.min(1.16, arenaRadius + 0.09)}
        fill="none"
        stroke="#F43F5E"
        strokeWidth="0.014"
        strokeDasharray="0.06 0.05"
        opacity="0.6"
      />

      {/* Safe arena platform */}
      <circle cx="0" cy="0" r={arenaRadius} fill={`url(#platform-${uid})`} />

      {/* Subtle grid & concentric rings */}
      <circle
        cx="0"
        cy="0"
        r={arenaRadius * 0.66}
        fill="none"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="0.008"
      />
      <circle
        cx="0"
        cy="0"
        r={arenaRadius * 0.33}
        fill="none"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="0.008"
      />
      <line
        x1={-arenaRadius}
        y1="0"
        x2={arenaRadius}
        y2="0"
        stroke="rgba(255,255,255,0.06)"
        strokeWidth="0.008"
      />
      <line
        x1="0"
        y1={-arenaRadius}
        x2="0"
        y2={arenaRadius}
        stroke="rgba(255,255,255,0.06)"
        strokeWidth="0.008"
      />

      {/* Glowing neon boundary ring */}
      <circle
        cx="0"
        cy="0"
        r={arenaRadius}
        fill="none"
        stroke={ACCENT}
        strokeWidth="0.032"
        filter={`url(#neon-${uid})`}
      />

      {/* Bouncy neon bumpers with hit flash */}
      {bumpers.map((b, idx) => {
        const isHit = hitSet.has(idx);
        return (
          <g key={idx}>
            <circle
              cx={b.x}
              cy={b.y}
              r={isHit ? b.r + 0.052 : b.r + 0.022}
              fill="none"
              stroke={isHit ? '#FDE047' : '#06B6D4'}
              strokeWidth={isHit ? '0.028' : '0.015'}
              opacity={isHit ? '0.95' : '0.55'}
            />
            <circle
              cx={b.x}
              cy={b.y}
              r={isHit ? b.r * 1.12 : b.r}
              fill={isHit ? '#FEF08A' : '#0E7490'}
              stroke={isHit ? '#FFFFFF' : '#67E8F9'}
              strokeWidth={isHit ? '0.032' : '0.022'}
              filter={`url(#neon-${uid})`}
            />
            <circle
              cx={b.x}
              cy={b.y}
              r={b.r * (isHit ? 0.52 : 0.38)}
              fill={isHit ? '#FFFFFF' : '#FFC947'}
            />
          </g>
        );
      })}

      {/* Pullback elastic tether when dragging slingshot */}
      {pullLine && (
        <line
          x1={pullLine.x1}
          y1={pullLine.y1}
          x2={pullLine.x2}
          y2={pullLine.y2}
          stroke="#FFC947"
          strokeWidth="0.018"
          strokeDasharray="0.04 0.03"
          opacity="0.75"
        />
      )}

      {/* During resolution: hide initial aim vectors once moving and draw velocity motion trails instead */}
      {showAimVectors &&
        players.map((p) => {
          if (!p.alive) return null;
          const color = colorMap.get(p.playerId) ?? PUCK_PALETTE[0];
          const speed = Math.hypot(p.vx, p.vy);
          if (speed > 0.005) {
            const trailScale = Math.min(2.6, 0.9 + speed * 9);
            const tx = p.x - p.vx * trailScale;
            const ty = p.y - p.vy * trailScale;
            const midX = p.x - p.vx * (trailScale * 0.5);
            const midY = p.y - p.vy * (trailScale * 0.5);
            return (
              <g key={`trail-${p.playerId}`}>
                <line
                  x1={tx}
                  y1={ty}
                  x2={p.x}
                  y2={p.y}
                  stroke={color}
                  strokeWidth={PLAYER_PUCK_RADIUS * 1.15}
                  strokeLinecap="round"
                  opacity="0.22"
                />
                <line
                  x1={midX}
                  y1={midY}
                  x2={p.x}
                  y2={p.y}
                  stroke={color}
                  strokeWidth={PLAYER_PUCK_RADIUS * 0.65}
                  strokeLinecap="round"
                  opacity="0.45"
                />
              </g>
            );
          }
          return (
            <ArenaVectorArrow
              key={`vec-${p.playerId}`}
              x={p.x}
              y={p.y}
              dx={p.aimDx}
              dy={p.aimDy}
              color={color}
            />
          );
        })}

      {/* Local player's live slingshot preview arrow */}
      {mePuck && mePuck.alive && localAim && (
        <ArenaVectorArrow
          x={mePuck.x}
          y={mePuck.y}
          dx={localAim.dx}
          dy={localAim.dy}
          color="#FFC947"
        />
      )}

      {/* Player Pucks with smooth CSS interpolation during 12.5 Hz resolving ticks */}
      {players.map((p) => {
        const color = colorMap.get(p.playerId) ?? PUCK_PALETTE[0];
        const isMe = p.playerId === highlightPlayerId;
        const initial = p.isBot ? '🤖' : p.name.trim().slice(0, 2).toUpperCase() || '?';

        return (
          <g
            key={p.playerId}
            transform={`translate(${p.x}, ${p.y})`}
            style={{
              transform: `translate(${p.x}px, ${p.y}px)`,
              transition: isResolving ? 'transform 85ms linear' : 'none',
            }}
            opacity={p.alive ? 1 : 0.38}
          >
            {/* Highlight pulse ring for own puck */}
            {isMe && p.alive && (
              <circle
                cx="0"
                cy="0"
                r={PLAYER_PUCK_RADIUS + 0.048}
                fill="none"
                stroke="#FFC947"
                strokeWidth="0.022"
                strokeDasharray="0.05 0.03"
              />
            )}

            {/* Locked-in check halo during aiming */}
            {!showAimVectors && p.alive && p.lockedAim && !isMe && (
              <circle
                cx="0"
                cy="0"
                r={PLAYER_PUCK_RADIUS + 0.028}
                fill="none"
                stroke="#2CEAA3"
                strokeWidth="0.016"
              />
            )}

            {/* Main puck disc */}
            <circle
              cx="0"
              cy="0"
              r={PLAYER_PUCK_RADIUS}
              fill={color}
              stroke={isMe ? '#FFFFFF' : '#120E24'}
              strokeWidth={isMe ? '0.026' : '0.022'}
            />

            {/* Puck label or X */}
            <text
              x="0"
              y="0.032"
              textAnchor="middle"
              fill={p.alive ? '#120E24' : '#F43F5E'}
              fontSize="0.088"
              fontWeight="900"
            >
              {p.alive ? initial : '✕'}
            </text>

            {/* Name pill below puck (hidden for non-self pucks when >8 players to avoid overlap) */}
            {(players.length <= 8 || isMe) && (
              <g transform={`translate(0, ${PLAYER_PUCK_RADIUS + 0.085})`}>
                <rect
                  x="-0.22"
                  y="-0.055"
                  width="0.44"
                  height="0.1"
                  rx="0.05"
                  fill="rgba(16,12,34,0.86)"
                  stroke={isMe ? '#FFC947' : 'rgba(255,255,255,0.2)'}
                  strokeWidth="0.01"
                />
                <text
                  x="0"
                  y="0.018"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="0.068"
                  fontWeight="800"
                >
                  {p.name.slice(0, 8)}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function useKnockoutJuice(
  game: NonNullable<HostMinigameProps['room']['knockoutArena']> | null | undefined,
  enableHaptics = false
): boolean {
  const [shaking, setShaking] = useState(false);
  const prevCollisionsRef = useRef(0);
  const prevAliveRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!game) return;
    const aliveCount = game.players.filter((p) => p.alive).length;
    const collisions = game.collisionCount ?? 0;

    if (game.phase === 'countdown' || game.phase === 'aiming') {
      prevAliveRef.current = aliveCount;
      prevCollisionsRef.current = collisions;
      return;
    }

    if (game.phase === 'resolving' || game.phase === 'round_result') {
      const hadKo = prevAliveRef.current !== null && aliveCount < prevAliveRef.current;
      const hadCollision = collisions > prevCollisionsRef.current;

      if (hadKo) {
        playSfx('bomb');
        if (enableHaptics) triggerHaptic('heavy');
        setShaking(true);
        if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
        shakeTimerRef.current = setTimeout(() => setShaking(false), 350);
      } else if (hadCollision) {
        const hitBumper = (game.hitBumperIndices?.length ?? 0) > 0;
        playSfx(hitBumper ? 'chip' : 'card');
        if (enableHaptics) triggerHaptic('light');
      }

      prevAliveRef.current = aliveCount;
      prevCollisionsRef.current = collisions;
    }
  }, [game?.phase, game?.roundNumber, game?.collisionCount, game?.players, game?.hitBumperIndices, enableHaptics]);

  return shaking;
}

export function KnockoutArenaHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.knockoutArena;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  const shaking = useKnockoutJuice(game, false);
  const colorMap = useMemo(() => buildPuckColorMap(game?.players ?? []), [game?.players]);

  if (!game) return null;

  if (game.phase === 'game_over') {
    const podiumPlayers = game.players.filter((p) => !p.isBot);
    const displayRows = (podiumPlayers.length > 0 ? podiumPlayers : game.players).map((p) => ({
      playerId: p.playerId,
      name: p.isBot ? `${p.name} 🤖` : p.name,
      avatarId: p.avatarId,
      headline: `${p.score.toLocaleString()} pts`,
      subtext: `💥 ${p.knockouts} KO${p.knockouts === 1 ? '' : 's'}`,
    }));

    return (
      <HostGameOverPodium
        title="KNOCKOUT ARENA"
        accent={ACCENT}
        winnerIds={game.winnerIds}
        rows={displayRows}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />
    );
  }

  const secs = Math.max(0, Math.ceil(remainingMs / 1000));
  const urgent = secs > 0 && secs <= 3;
  const alivePlayers = game.players.filter((p) => p.alive);
  const lockedCount = alivePlayers.filter((p) => p.lockedAim).length;
  const denseStandings = game.players.length > 8;

  const standingsPanel = (
    <div className="arcade-panel rounded-3xl p-4 sm:p-5 flex flex-col gap-2">
      <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A93C2]">
        Standings
      </div>
      <div
        className={
          denseStandings
            ? 'grid grid-cols-2 lg:grid-cols-4 gap-2'
            : 'flex flex-col gap-2'
        }
      >
        {game.players.map((p, idx) => {
          const color = colorMap.get(p.playerId) ?? PUCK_PALETTE[0];
          return (
            <div
              key={p.playerId}
              className={`rounded-2xl border flex items-center justify-between ${
                denseStandings ? 'px-3 py-2 gap-2' : 'px-3.5 py-2.5 gap-2'
              } ${
                !p.alive
                  ? 'bg-[#16132E]/60 border-[#F43F5E]/35 opacity-80'
                  : 'bg-[#16132E] border-white/10'
              }`}
            >
              <div
                className={`flex items-center min-w-0 ${
                  denseStandings ? 'gap-2' : 'gap-2.5'
                }`}
              >
                <span
                  className={`font-display font-bold text-[#FFC947] w-5 text-center shrink-0 ${
                    denseStandings ? 'text-xs' : 'text-sm'
                  }`}
                >
                  {idx + 1}
                </span>
                <span
                  className={`${
                    denseStandings ? 'w-2.5 h-2.5' : 'w-3 h-3'
                  } rounded-full shrink-0 border border-white/40`}
                  style={{ backgroundColor: color }}
                />
                <AvatarArt
                  avatarId={p.avatarId}
                  size={denseStandings ? 28 : 30}
                  className="rounded-xl shrink-0"
                />
                <div className="min-w-0">
                  <div
                    className={`font-bold text-white truncate flex items-center gap-1 ${
                      denseStandings ? 'text-xs sm:text-sm' : 'text-sm gap-1.5'
                    }`}
                  >
                    <span className="truncate">{p.name}</span>
                    {p.isBot && (
                      <span className="rounded-full bg-[#38BDF8]/20 border border-[#38BDF8]/50 px-1.5 py-0.5 text-[9px] font-extrabold text-[#7DD3FC] shrink-0">
                        BOT
                      </span>
                    )}
                  </div>
                  <div
                    className={`font-bold text-[#A59FCE] flex flex-wrap items-center gap-1 ${
                      denseStandings ? 'text-[10px]' : 'text-[11px] gap-1.5'
                    }`}
                  >
                    <span className="truncate">
                      {!p.alive
                        ? p.lastEliminatedBy
                          ? `💀 ${denseStandings ? p.lastEliminatedBy : `KO’d by ${p.lastEliminatedBy}`}`
                          : '💀 Ring Out'
                        : game.phase === 'aiming'
                          ? p.lockedAim
                            ? '✓ Aim Locked'
                            : 'Aiming…'
                          : `💥 ${p.knockouts} KO${p.knockouts === 1 ? '' : 's'}`}
                    </span>
                    {p.lastRoundPoints > 0 && (
                      <span className="text-[#2CEAA3] font-extrabold">
                        +{p.lastRoundPoints.toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div
                  className={`font-display font-bold text-[#E879F9] ${
                    denseStandings ? 'text-base' : 'text-lg'
                  }`}
                >
                  {p.score.toLocaleString()}
                </div>
                {!denseStandings && (
                  <div className="text-[10px] font-extrabold text-[#A59FCE]">
                    💥 {p.knockouts}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <section
      className={`w-full ${
        denseStandings ? 'max-w-6xl' : 'max-w-5xl'
      } mx-auto flex flex-col gap-4 animate-pop-in`}
    >
      <HostGameTopBar
        title="KNOCKOUT ARENA"
        accent={ACCENT}
        subtitle={`Round ${game.roundNumber}/${game.totalRounds} • Ring shrinks each round! Knock rivals off (+400/KO) & survive (+200)`}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      {game.phase === 'countdown' && (
        <div className="arcade-panel rounded-3xl p-10 text-center flex flex-col items-center gap-3">
          <div className="text-6xl">🥊</div>
          <div className="font-display text-7xl font-bold" style={{ color: ACCENT }}>
            {Math.max(1, secs)}
          </div>
          <p className="text-base text-[#C7C2E6] m-0">
            Slingshot sumo mayhem — Knockout Arena is starting!
          </p>
        </div>
      )}

      {(game.phase === 'aiming' ||
        game.phase === 'resolving' ||
        game.phase === 'round_result') && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-4 items-start">
            <div
              className={`arcade-panel rounded-3xl p-4 sm:p-5 flex flex-col items-center gap-3 ${
                shaking ? 'animate-shake' : ''
              }`}
            >
              <div className="w-full flex items-center justify-between gap-2">
                <span
                  className="rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider border"
                  style={{
                    backgroundColor: `${ACCENT}24`,
                    borderColor: `${ACCENT}66`,
                    color: '#F0ABFC',
                  }}
                >
                  {game.phase === 'aiming'
                    ? `🎯 AIMING (${lockedCount}/${alivePlayers.length} locked)`
                    : game.phase === 'resolving'
                      ? '💥 LAUNCH & COLLIDE!'
                      : '🏆 ROUND COMPLETE'}
                </span>

                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-white/8 border border-white/15 px-2.5 py-0.5 text-[11px] font-bold text-[#B9B4D9]">
                    Ring {Math.round(game.arenaRadius * 100)}%
                  </span>
                  <span
                    className={`font-display text-2xl font-bold tabular-nums px-3 py-0.5 rounded-xl border ${
                      urgent && game.phase === 'aiming'
                        ? 'bg-[#F43F5E]/25 border-[#F43F5E] text-[#FDA4AF] animate-pulse'
                        : 'bg-black/30 border-white/15 text-[#FFC947]'
                    }`}
                  >
                    ⏱ {secs}s
                  </span>
                </div>
              </div>

              <div className="w-full max-w-[460px]">
                <ArenaCanvasSvg
                  arenaRadius={game.arenaRadius}
                  bumpers={game.bumpers}
                  hitBumperIndices={game.hitBumperIndices}
                  players={game.players}
                  colorMap={colorMap}
                  showAimVectors={game.phase === 'resolving'}
                  isResolving={game.phase === 'resolving'}
                />
              </div>
            </div>

            <div className="flex flex-col gap-4">
              {/* Live Knockout Feed */}
              <div className="arcade-panel rounded-3xl p-4 sm:p-5 flex flex-col gap-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#F0ABFC]">
                  ⚡ Knockout Feed
                </div>
                {game.lastEvents.length === 0 ? (
                  <div className="text-xs text-[#9A93C2] py-2">
                    {game.phase === 'aiming'
                      ? 'Players are aiming their slingshots on their phones…'
                      : 'Pucks colliding on the arena!'}
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {game.lastEvents.slice(-5).map((ev, i) => (
                      <div
                        key={i}
                        className="rounded-xl bg-[#16132E] border border-[#C026D3]/35 px-3 py-2 text-xs font-extrabold text-white animate-pop-in"
                      >
                        {ev}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Standings Sidebar (when <= 8 players) */}
              {!denseStandings && standingsPanel}
            </div>
          </div>

          {/* Full-width 4-column Standings Strip below stage (when > 8 players) */}
          {denseStandings && standingsPanel}
        </div>
      )}
    </section>
  );
}

export function KnockoutArenaPlayerView({
  room,
  me,
  onVipBackToVoting,
  onVipBackToLobby,
}: PlayerMinigameProps) {
  const game = room.knockoutArena;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;
  const shaking = useKnockoutJuice(game, true);
  const colorMap = useMemo(() => buildPuckColorMap(game?.players ?? []), [game?.players]);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const draggingRef = useRef(false);

  const [aim, setAim] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [pullLine, setPullLine] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  useEffect(() => {
    setAim({ dx: 0, dy: 0 });
    setPullLine(null);
    draggingRef.current = false;
    dragStartRef.current = null;
  }, [game?.roundNumber, game?.phase]);

  if (!game || !myState) return null;

  const secs = Math.max(0, Math.ceil(remainingMs / 1000));
  const urgent = secs > 0 && secs <= 3;

  if (game.phase === 'game_over') {
    const humanPlayers = game.players.filter((p) => !p.isBot);
    const rank = game.winnerIds.includes(me.id)
      ? 1
      : humanPlayers.findIndex((p) => p.playerId === me.id) + 1;
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-6 text-center flex flex-col gap-4 animate-pop-in">
        <div className="text-xs font-extrabold uppercase tracking-wider text-[#E879F9]">
          Knockout Arena Complete • #{rank} Place
        </div>
        <div className="font-display text-5xl font-bold text-[#FFC947]">
          {myState.score.toLocaleString()} pts
        </div>
        <div className="text-sm font-extrabold text-[#F0ABFC]">
          💥 {myState.knockouts} Total Knockout{myState.knockouts === 1 ? '' : 's'}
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

  function clientToSvg(clientX: number, clientY: number): { x: number; y: number } | null {
    const el = svgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * 2.5 - 1.25,
      y: ((clientY - rect.top) / rect.height) * 2.5 - 1.25,
    };
  }

  function computeAimFromDrag(
    start: { x: number; y: number },
    curr: { x: number; y: number }
  ): { dx: number; dy: number } {
    const MAX_DRAG = 0.85;
    let dx = (start.x - curr.x) / MAX_DRAG;
    let dy = (start.y - curr.y) / MAX_DRAG;
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }
    return {
      dx: Number(dx.toFixed(4)),
      dy: Number(dy.toFixed(4)),
    };
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (game?.phase !== 'aiming' || !myState?.alive) return;
    const pt = clientToSvg(e.clientX, e.clientY);
    if (!pt) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic/unsupported pointer capture errors
    }
    dragStartRef.current = pt;
    draggingRef.current = true;
    setPullLine({ x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!draggingRef.current || !dragStartRef.current) return;
    const pt = clientToSvg(e.clientX, e.clientY);
    if (!pt) return;
    const next = computeAimFromDrag(dragStartRef.current, pt);
    setAim(next);
    setPullLine({
      x1: dragStartRef.current.x,
      y1: dragStartRef.current.y,
      x2: pt.x,
      y2: pt.y,
    });
  }

  function handlePointerUp(e: React.PointerEvent<SVGSVGElement>) {
    if (!draggingRef.current || !dragStartRef.current) return;
    const pt = clientToSvg(e.clientX, e.clientY);
    const finalAim = pt ? computeAimFromDrag(dragStartRef.current, pt) : aim;
    dragStartRef.current = null;
    draggingRef.current = false;
    setPullLine(null);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    // Keep preview arrow aimed without immediately locking — tap LOCK LAUNCH to commit!
    const power = Math.hypot(finalAim.dx, finalAim.dy);
    if (power >= 0.04) {
      setAim(finalAim);
    }
  }

  function handlePointerCancel(e: React.PointerEvent<SVGSVGElement>) {
    dragStartRef.current = null;
    draggingRef.current = false;
    setPullLine(null);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
  }

  function handleLockLaunch() {
    if (!myState?.alive) return;
    const mag = Math.hypot(aim.dx, aim.dy);
    // If player tapped LOCK LAUNCH without dragging, launch cleanly toward arena center
    const payload =
      mag >= 0.05
        ? aim
        : (() => {
            const toCenterMag = Math.hypot(-myState.x, -myState.y) || 1;
            return {
              dx: Number(((-myState.x / toCenterMag) * 0.65).toFixed(4)),
              dy: Number(((-myState.y / toCenterMag) * 0.65).toFixed(4)),
            };
          })();
    setAim(payload);
    emitMinigameAction('aim', payload);
  }

  const powerPct = Math.min(100, Math.round(Math.hypot(aim.dx, aim.dy) * 100));

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      {/* Player HUD */}
      <div className="arcade-panel rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-extrabold">
        <span className="text-[#E879F9]">
          🥊 R{game.roundNumber}/{game.totalRounds}
        </span>
        <div className="flex items-center gap-2.5">
          <span className="text-[#F0ABFC]">💥 {myState.knockouts} KO</span>
          <span className="text-[#FFC947]">{myState.score.toLocaleString()} pts</span>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 tabular-nums border ${
            urgent && game.phase === 'aiming'
              ? 'bg-[#F43F5E]/25 border-[#F43F5E] text-[#FDA4AF] animate-pulse'
              : 'bg-white/10 border-white/15 text-[#FFC947]'
          }`}
        >
          ⏱ {secs}s
        </span>
      </div>

      {game.phase === 'countdown' && (
        <div className="arcade-panel rounded-3xl p-8 text-center flex flex-col gap-2">
          <div className="text-4xl">🥊</div>
          <div className="font-display text-4xl font-bold text-[#E879F9]">
            {Math.max(1, secs)}
          </div>
          <p className="text-xs text-[#B9B4D9] m-0">Get ready to slingshot!</p>
        </div>
      )}

      {game.phase === 'aiming' && (
        <div className="arcade-panel rounded-3xl p-4 flex flex-col gap-3">
          {myState.alive ? (
            <>
              <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                <span className="text-[#F0ABFC]">
                  {myState.lockedAim
                    ? '✓ Locked! Drag & re-lock to adjust'
                    : powerPct > 0
                      ? '🎯 Aim previewed — tap LOCK LAUNCH!'
                      : '🎯 Pull back anywhere to aim!'}
                </span>
                <span className="rounded-full bg-[#FFC947]/20 border border-[#FFC947]/50 px-2.5 py-0.5 text-[#FFC947] tabular-nums shrink-0">
                  Power {powerPct}%
                </span>
              </div>

              <ArenaCanvasSvg
                svgRef={svgRef}
                arenaRadius={game.arenaRadius}
                bumpers={game.bumpers}
                players={game.players}
                colorMap={colorMap}
                showAimVectors={false}
                highlightPlayerId={me.id}
                localAim={powerPct > 0 ? aim : null}
                pullLine={pullLine}
                interactive
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerCancel}
              />

              <div className="w-full h-2.5 rounded-full bg-[#14102B] overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full transition-all duration-75"
                  style={{
                    width: `${powerPct}%`,
                    background:
                      powerPct > 75
                        ? 'linear-gradient(90deg, #F59E0B, #F43F5E)'
                        : 'linear-gradient(90deg, #06B6D4, #C026D3)',
                  }}
                />
              </div>

              <button
                type="button"
                onClick={handleLockLaunch}
                className="btn-tactile btn-primary-coral w-full rounded-2xl py-3.5 text-base"
              >
                {myState.lockedAim ? 'RE-LOCK LAUNCH 🚀' : 'LOCK LAUNCH 🚀'}
              </button>
            </>
          ) : (
            <div className="py-6 text-center flex flex-col gap-2">
              <div className="text-4xl">💀</div>
              <div className="font-display text-xl font-bold text-[#FDA4AF]">
                Knocked Out This Round
              </div>
              <p className="text-xs text-[#B9B4D9] m-0">Watch the TV for the next round!</p>
            </div>
          )}
        </div>
      )}

      {(game.phase === 'resolving' || game.phase === 'round_result') && (
        <div
          className={`arcade-panel rounded-3xl p-4 sm:p-5 text-center flex flex-col gap-3 ${
            shaking ? 'animate-shake' : ''
          }`}
        >
          {game.phase === 'resolving' ? (
            <>
              <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                <span className="text-[#FFC947]">💥 LIVE SMASH-UP!</span>
                <span className={myState.alive ? 'text-[#2CEAA3]' : 'text-[#FDA4AF]'}>
                  {myState.alive ? '🛡️ Still On Arena' : '💀 Ring-Outed!'}
                </span>
              </div>
              <div className="w-full max-w-[300px] mx-auto">
                <ArenaCanvasSvg
                  arenaRadius={game.arenaRadius}
                  bumpers={game.bumpers}
                  hitBumperIndices={game.hitBumperIndices}
                  players={game.players}
                  colorMap={colorMap}
                  showAimVectors={true}
                  isResolving={true}
                  highlightPlayerId={me.id}
                />
              </div>
            </>
          ) : (
            <>
              <div
                className={`font-display text-2xl font-bold ${
                  myState.alive ? 'text-[#2CEAA3]' : 'text-[#FDA4AF]'
                }`}
              >
                {myState.alive
                  ? '🛡️ SURVIVED!'
                  : myState.lastEliminatedBy
                    ? `💀 Knocked out by ${myState.lastEliminatedBy}`
                    : '💀 Slipped off the edge!'}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="rounded-full bg-[#FFC947]/20 border border-[#FFC947]/50 px-3.5 py-1 text-sm font-extrabold text-[#FFC947]">
                  +{myState.lastRoundPoints.toLocaleString()} pts
                </span>
                <span className="rounded-full bg-[#C026D3]/20 border border-[#C026D3]/50 px-3.5 py-1 text-sm font-extrabold text-[#F0ABFC]">
                  💥 {myState.knockouts} Total KO{myState.knockouts === 1 ? '' : 's'}
                </span>
              </div>
            </>
          )}

          {game.lastEvents.length > 0 && (
            <div className="flex flex-col gap-1.5 text-left pt-1">
              {game.lastEvents.slice(-3).map((ev, i) => (
                <div
                  key={i}
                  className="rounded-xl bg-[#16132E] border border-white/10 px-3 py-2 text-xs font-bold text-[#D6D2F0]"
                >
                  {ev}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
