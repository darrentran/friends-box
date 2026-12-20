import { useEffect, useRef, useState } from 'react';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import {
  HostGameOverPodium,
  HostGameTopBar,
  emitMinigameAction,
  emitMinigamePlayAgain,
  useCountdownMs,
} from './newGameShared';
import { playSfx } from '../lib/audio';
import { triggerHaptic } from '../lib/haptics';
import { FullscreenToggleButton } from '../components/PartyEffects';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Obstacle {
  x: number;
  w: number;
  h: number;
  y: number; // distance above ground
  kind: 'cactus_s' | 'cactus_l' | 'ptero';
}

export function DinoRunHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.dinoRun;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  if (!game) return null;

  if (game.phase === 'game_over') {
    return (
      <HostGameOverPodium
        title="DINO RUN"
        accent="#A3E635"
        winnerIds={game.winnerIds}
        rows={game.players.map((p) => ({
          playerId: p.playerId,
          name: p.name,
          avatarId: p.avatarId,
          headline: `${p.distance.toLocaleString()}m`,
          subtext: `${(p.survivalMs / 1000).toFixed(1)}s survived`,
        }))}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />
    );
  }

  const aliveCount = game.players.filter((p) => p.alive).length;
  const leaderDist = Math.max(100, ...game.players.map((p) => p.distance));
  const isDense = game.players.length > 8;

  return (
    <section className="w-full max-w-5xl mx-auto flex flex-col gap-4 animate-pop-in">
      <HostGameTopBar
        title="DINO RUN"
        accent="#A3E635"
        subtitle={
          game.phase === 'countdown'
            ? `Starting in ${Math.max(1, Math.ceil(remainingMs / 1000))}s — tap to jump, hold Duck to dodge pteros!`
            : `${aliveCount} / ${game.players.length} Dinos still alive — last one running wins!`
        }
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      {game.phase === 'countdown' ? (
        <div className="arcade-panel rounded-3xl p-10 text-center">
          <div className="text-6xl mb-3">🦖</div>
          <div className="font-display text-6xl font-bold text-[#A3E635]">
            {Math.max(1, Math.ceil(remainingMs / 1000))}
          </div>
          <p className="text-sm text-[#C7C2E6] mt-2">
            Eyes on your phone — same obstacle course for everyone!
          </p>
        </div>
      ) : (
        <div
          className={`arcade-panel rounded-3xl ${
            isDense ? 'p-4 grid grid-cols-1 lg:grid-cols-2 gap-2' : 'p-5 flex flex-col gap-3'
          }`}
        >
          {game.players.map((p, idx) => {
            const pct = Math.min(100, Math.round((p.distance / leaderDist) * 100));
            return (
              <div
                key={p.playerId}
                className={`rounded-2xl border transition-all ${
                  isDense ? 'p-2.5' : 'p-3.5'
                } ${
                  p.alive
                    ? 'bg-[#17281C]/90 border-[#A3E635]/45'
                    : 'bg-[#1A162F]/70 border-white/10 opacity-70'
                }`}
              >
                <div className={`flex items-center justify-between gap-2 ${isDense ? 'mb-1.5' : 'mb-2'}`}>
                  <div className={`flex items-center min-w-0 ${isDense ? 'gap-2' : 'gap-2.5'}`}>
                    <span
                      className={`font-display font-bold text-[#FFC947] shrink-0 ${
                        isDense ? 'text-sm w-5' : 'text-lg w-6'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <AvatarArt
                      avatarId={p.avatarId}
                      size={isDense ? 28 : 34}
                      className="rounded-xl shrink-0"
                    />
                    <span className={`font-bold text-white truncate ${isDense ? 'text-xs' : 'text-sm'}`}>
                      {p.name}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase shrink-0 ${
                        p.alive
                          ? 'bg-[#A3E635]/20 text-[#A3E635]'
                          : 'bg-[#FF5C8A]/20 text-[#FF5C8A]'
                      }`}
                    >
                      {p.alive ? '🦖 Running' : '💥 Crashed'}
                    </span>
                  </div>
                  <div
                    className={`font-display font-bold text-white shrink-0 ${
                      isDense ? 'text-base' : 'text-xl'
                    }`}
                  >
                    {p.distance.toLocaleString()}m
                  </div>
                </div>
                <div className={`w-full rounded-full bg-black/40 overflow-hidden ${isDense ? 'h-2' : 'h-3'}`}>
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(4, pct)}%`,
                      backgroundColor: p.alive ? '#A3E635' : '#64748B',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function DinoRunPlayerView({
  room,
  me,
  onVipBackToVoting,
}: PlayerMinigameProps) {
  const game = room.dinoRun;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [localDist, setLocalDist] = useState(0);
  const [localAlive, setLocalAlive] = useState(true);
  const jumpRef = useRef<() => void>(() => {});
  const duckRef = useRef<(down: boolean) => void>(() => {});

  useEffect(() => {
    if (!game || game.phase !== 'running') {
      setLocalDist(0);
      setLocalAlive(true);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rand = mulberry32(game.seed);
    const W = 420;
    const H = 200;
    const GROUND_Y = 166;
    const DINO_X = 46;

    let dinoY = 0; // height above ground
    let vy = 0;
    let ducking = false;
    let alive = true;
    let speed = 240; // px/sec
    let distance = 0;
    let nextSpawnX = W + 120;
    let groundOffset = 0;
    let frame = 0;
    const obstacles: Obstacle[] = [];

    let nextMilestone = 250;
    let jumpBufferUntil = 0;
    jumpRef.current = () => {
      if (!alive) return;
      if (dinoY <= 1) {
        vy = 520;
        jumpBufferUntil = 0;
        playSfx('jump');
        triggerHaptic('light');
      } else {
        // 110ms jump input buffer so tapping right before landing triggers immediately
        jumpBufferUntil = performance.now() + 110;
      }
    };
    duckRef.current = (down: boolean) => {
      ducking = down;
      if (down && dinoY > 0) {
        vy = Math.min(vy, -460); // fast drop!
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === 'w') {
        e.preventDefault();
        jumpRef.current();
      } else if (e.code === 'ArrowDown' || e.key === 's') {
        e.preventDefault();
        duckRef.current(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.key === 's') {
        duckRef.current(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let lastTime = performance.now();
    let lastSync = 0;
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      frame++;

      if (alive) {
        speed = Math.min(540, speed + dt * 9.5);
        distance += speed * dt * 0.085;
        if (distance >= nextMilestone) {
          nextMilestone += 250;
          playSfx('correct');
          triggerHaptic('success');
        }
        groundOffset = (groundOffset + speed * dt) % 24;

        // Physics
        vy -= 1480 * dt;
        dinoY += vy * dt;
        if (dinoY <= 0) {
          dinoY = 0;
          vy = 0;
          if (jumpBufferUntil > now) {
            vy = 520;
            jumpBufferUntil = 0;
            playSfx('jump');
            triggerHaptic('light');
          }
        }

        // Spawn obstacles deterministically
        nextSpawnX -= speed * dt;
        if (nextSpawnX <= W) {
          const r = rand();
          let obs: Obstacle;
          if (distance > 180 && r > 0.72) {
            // Flying pterodactyl:
            // - mid-high (y: 22): hits standing dino (top=32 > 25), safely cleared by ducking (top=18 < 25)!
            // - ground-skimming (y: 4): jump over it!
            const duckable = rand() > 0.35;
            obs = { x: W + 20, w: 30, h: 16, y: duckable ? 22 : 4, kind: 'ptero' };
          } else if (r > 0.4) {
            obs = { x: W + 20, w: 26, h: 36, y: 0, kind: 'cactus_l' };
          } else {
            obs = { x: W + 20, w: 18, h: 26, y: 0, kind: 'cactus_s' };
          }
          obstacles.push(obs);
          const gap = Math.max(195, 320 - speed * 0.18) + rand() * 170;
          nextSpawnX = W + gap;
        }

        // Move obstacles & check collisions
        const dinoW = ducking && dinoY === 0 ? 34 : 24;
        const dinoH = ducking && dinoY === 0 ? 22 : 36;
        const dinoLeft = DINO_X + 4;
        const dinoRight = DINO_X + dinoW - 4;
        const dinoBottom = dinoY + 2;
        const dinoTop = dinoY + dinoH - 4;

        for (let i = obstacles.length - 1; i >= 0; i--) {
          const o = obstacles[i];
          o.x -= speed * dt;
          if (o.x + o.w < -20) {
            obstacles.splice(i, 1);
            continue;
          }
          const hitX = dinoRight > o.x + 3 && dinoLeft < o.x + o.w - 3;
          const hitY = dinoBottom < o.y + o.h - 3 && dinoTop > o.y + 3;
          if (hitX && hitY) {
            alive = false;
            setLocalAlive(false);
            const finalD = Math.floor(distance);
            setLocalDist(finalD);
            emitMinigameAction('crash', { distance: finalD });
            break;
          }
        }

        if (alive && now - lastSync > 350) {
          lastSync = now;
          const rounded = Math.floor(distance);
          setLocalDist(rounded);
          emitMinigameAction('progress', { distance: rounded });
        }
      }

      // Render crisp retro arcade canvas
      const isNight = Math.floor(distance / 500) % 2 === 1;
      ctx.fillStyle = isNight ? '#0B0A1A' : '#181434';
      ctx.fillRect(0, 0, W, H);

      // Stars/clouds
      ctx.fillStyle = isNight ? 'rgba(255,201,71,0.35)' : 'rgba(255,255,255,0.12)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 115 - distance * 0.6) % (W + 60) + W + 60) % (W + 60) - 30;
        ctx.fillRect(cx, 26 + (i % 3) * 18, 28, 8);
      }

      // Ground
      ctx.strokeStyle = '#A3E635';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.lineTo(W, GROUND_Y);
      ctx.stroke();

      ctx.fillStyle = 'rgba(163,230,53,0.45)';
      for (let x = -groundOffset; x < W; x += 24) {
        ctx.fillRect(x, GROUND_Y + 6, 8, 2);
      }

      // Obstacles
      for (const o of obstacles) {
        if (o.kind === 'ptero') {
          const wingY = Math.floor(frame / 7) % 2 === 0 ? -4 : 4;
          ctx.fillStyle = '#FF5C8A';
          ctx.fillRect(o.x, GROUND_Y - o.y - o.h, o.w, o.h);
          ctx.fillRect(o.x + 8, GROUND_Y - o.y - o.h + wingY, 12, 6);
        } else {
          ctx.fillStyle = '#22C55E';
          ctx.fillRect(o.x + 4, GROUND_Y - o.h, o.w - 8, o.h);
          ctx.fillRect(o.x, GROUND_Y - o.h + 8, 5, 10);
          ctx.fillRect(o.x + o.w - 5, GROUND_Y - o.h + 10, 5, 10);
        }
      }

      // Dino
      const isDuck = ducking && dinoY === 0;
      const dW = isDuck ? 34 : 24;
      const dH = isDuck ? 22 : 36;
      const dTopY = GROUND_Y - dinoY - dH;
      ctx.fillStyle = alive ? '#A3E635' : '#FF5C8A';
      ctx.fillRect(DINO_X, dTopY, dW, dH - 6);
      // Eye
      ctx.fillStyle = '#120F26';
      ctx.fillRect(DINO_X + dW - 8, dTopY + 5, 4, 4);
      // Animated legs
      const stride = Math.floor(frame / 5) % 2;
      ctx.fillStyle = alive ? '#84CC16' : '#EF4444';
      ctx.fillRect(DINO_X + 3, dTopY + dH - 6, 6, stride === 0 || dinoY > 0 ? 6 : 3);
      ctx.fillRect(DINO_X + dW - 10, dTopY + dH - 6, 6, stride === 1 || dinoY > 0 ? 6 : 3);

      // Score HUD
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${String(Math.floor(distance)).padStart(5, '0')}m`, W - 12, 24);

      if (alive) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [game?.phase, game?.seed]);

  if (!game || !myState) return null;

  if (game.phase === 'game_over') {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-5 text-center flex flex-col gap-4">
        <div className="text-xs font-extrabold uppercase text-[#A3E635]">Dino Run Over</div>
        <div className="font-display text-5xl font-bold text-[#FFC947]">
          {myState.distance.toLocaleString()}m
        </div>
        {me.isVip && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={emitMinigamePlayAgain}
              className="btn-tactile btn-primary-gold rounded-2xl py-3.5 text-base"
            >
              Run Again ↻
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

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3 select-none">
      <div className="arcade-panel rounded-2xl p-3 flex items-center justify-between text-xs font-extrabold gap-2">
        <span className="text-[#A3E635]">🦖 DINO RUN</span>
        <div className="flex items-center gap-2">
          <span className="text-white">{localDist.toLocaleString()}m</span>
          <FullscreenToggleButton preferLandscape />
        </div>
      </div>

      {game.phase === 'countdown' ? (
        <div className="arcade-panel rounded-3xl p-10 text-center">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#A3E635]">
            Get ready to jump!
          </div>
          <div className="font-display text-6xl font-bold text-white mt-2">
            {Math.max(1, Math.ceil(remainingMs / 1000))}
          </div>
        </div>
      ) : (
        <>
          <canvas
            ref={canvasRef}
            width={420}
            height={200}
            onPointerDown={() => jumpRef.current()}
            className="w-full rounded-2xl border-2 border-[#A3E635]/40 touch-none bg-[#181434]"
          />

          {localAlive ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onPointerDown={() => duckRef.current(true)}
                onPointerUp={() => duckRef.current(false)}
                onPointerLeave={() => duckRef.current(false)}
                onPointerCancel={() => duckRef.current(false)}
                className="btn-tactile btn-secondary rounded-2xl py-6 text-lg font-extrabold touch-none"
              >
                ⬇ DUCK
              </button>
              <button
                type="button"
                onPointerDown={() => jumpRef.current()}
                className="btn-tactile btn-primary-mint rounded-2xl py-6 text-lg font-extrabold touch-none"
              >
                ⬆ JUMP
              </button>
            </div>
          ) : (
            <div className="arcade-panel rounded-2xl p-5 text-center">
              <div className="font-display text-2xl font-bold text-[#FF5C8A]">
                💥 CRASHED AT {localDist.toLocaleString()}m!
              </div>
              <p className="text-xs text-[#B9B4D9] mt-1 mb-0">
                Watching remaining dinos finish on the big screen…
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
