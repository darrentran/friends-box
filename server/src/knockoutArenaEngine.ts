import type {
  KnockoutArenaState,
  KnockoutBumper,
  KnockoutPlayerState,
  Player,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

const TOTAL_ROUNDS = 5;
const ROUND_RADII = [0.92, 0.82, 0.74, 0.66, 0.58] as const;
const COUNTDOWN_MS = 2400;
const AIMING_BASE_MS = 9000;
const TICK_MS = 80;
const SUBSTEPS = 4;
const MAX_RESOLVE_TICKS = 45; // 45 * 80ms = 3.6s
const RESOLVE_DURATION_MS = TICK_MS * MAX_RESOLVE_TICKS;
const RESULT_MS = 4800;

const PLAYER_RADIUS = 0.095;
const LAUNCH_SPEED = 0.13; // per tick (divided by SUBSTEPS per substep)
const FRICTION = 0.952;
const SUBSTEP_FRICTION = Math.pow(FRICTION, 1 / SUBSTEPS);
const STOP_SPEED = 0.0025;
const PLAYER_RESTITUTION = 1.22;
const BUMPER_RESTITUTION = 1.38;
const MAX_SPEED = 0.22; // 0.055 per substep (< PLAYER_RADIUS, zero tunneling)
const KO_ATTRIBUTION_TTL_TICKS = 28; // ~2.24s at 80ms/tick
const BOT_SUMO_ID = 'bot-sumo';

const KO_POINTS = 400;
const SURVIVAL_POINTS = 200;
const LAST_STANDING_POINTS = 400;

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function rotatePoint(x: number, y: number, angle: number): { x: number; y: number } {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return {
    x: Number((x * c - y * s).toFixed(4)),
    y: Number((x * s + y * c).toFixed(4)),
  };
}

function buildBumpersForRound(roundIndex: number, rng: () => number): KnockoutBumper[] {
  let base: KnockoutBumper[];
  switch (roundIndex) {
    case 0:
      base = [
        { x: -0.25, y: 0, r: 0.085 },
        { x: 0.25, y: 0, r: 0.085 },
      ];
      break;
    case 1:
      base = [0, 1, 2].map((i) => {
        const angle = (i * 2 * Math.PI) / 3 - Math.PI / 2;
        return {
          x: Math.cos(angle) * 0.24,
          y: Math.sin(angle) * 0.24,
          r: 0.08,
        };
      });
      break;
    case 2:
      base = [
        { x: -0.2, y: -0.2, r: 0.08 },
        { x: 0.2, y: 0.2, r: 0.08 },
      ];
      break;
    case 3:
      base = [0, 1, 2].map((i) => {
        const angle = (i * 2 * Math.PI) / 3 + Math.PI / 6;
        return {
          x: Math.cos(angle) * 0.21,
          y: Math.sin(angle) * 0.21,
          r: 0.075,
        };
      });
      break;
    default:
      base = [
        { x: 0, y: -0.16, r: 0.072 },
        { x: 0, y: 0.16, r: 0.072 },
      ];
      break;
  }

  const rot = rng() * Math.PI * 2;
  return base.map((b) => {
    const p = rotatePoint(b.x, b.y, rot);
    return { x: p.x, y: p.y, r: b.r };
  });
}

export class KnockoutArenaGame implements ManagedMinigameEngine {
  readonly kind = 'knockout-arena' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly timerMultiplier: number;
  private readonly players = new Map<string, KnockoutPlayerState>();
  private readonly playerOrder: string[] = [];
  private readonly lastHitBy = new Map<string, { attackerId: string; tick: number }>();

  private phase: KnockoutArenaState['phase'] = 'countdown';
  private roundIndex = 0;
  private arenaRadius: number = ROUND_RADII[0];
  private bumpers: KnockoutBumper[] = [];
  private hitBumperIndices: number[] = [];
  private collisionCount = 0;
  private lastEvents: string[] = [];
  private resolveTicks = 0;

  private phaseStartedAt = 0;
  private phaseEndsAt = 0;
  private phaseDurationMs = 0;
  private winnerIds: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private resolveInterval: ReturnType<typeof setInterval> | null = null;
  private pendingNext: (() => void) | null = null;
  private disposed = false;

  constructor(players: Player[], options: EngineCallbacks = {}) {
    this.rng = options.rng ?? Math.random;
    this.now = options.now ?? Date.now;
    this.onStateChange = options.onStateChange;
    this.timerMultiplier = options.timerMultiplier ?? 1;

    for (const p of players) {
      this.players.set(p.id, {
        playerId: p.id,
        name: p.name,
        avatarId: p.avatarId,
        connected: p.connected,
        score: 0,
        knockouts: 0,
        alive: true,
        lockedAim: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        aimDx: 0,
        aimDy: 0,
        lastEliminatedBy: null,
        lastRoundPoints: 0,
      });
      this.playerOrder.push(p.id);
    }

    // Solo mode: spawn a Sumo Bot sparring opponent so 1-player rooms can play real KOs!
    if (players.length === 1) {
      this.players.set(BOT_SUMO_ID, {
        playerId: BOT_SUMO_ID,
        name: 'Sumo Bot',
        avatarId: 'robot',
        connected: true,
        isBot: true,
        score: 0,
        knockouts: 0,
        alive: true,
        lockedAim: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        aimDx: 0,
        aimDy: 0,
        lastEliminatedBy: null,
        lastRoundPoints: 0,
      });
      this.playerOrder.push(BOT_SUMO_ID);
    }

    this.bumpers = buildBumpersForRound(0, this.rng);
    this.spawnPlayersOnRing(ROUND_RADII[0]);
    this.phase = 'countdown';
    this.schedule(COUNTDOWN_MS, () => this.startRound(0));
    this.emit();
  }

  private clearTimers(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.resolveInterval) {
      clearInterval(this.resolveInterval);
      this.resolveInterval = null;
    }
    this.pendingNext = null;
  }

  private schedule(ms: number, fn: () => void): void {
    this.clearTimers();
    const now = this.now();
    this.phaseStartedAt = now;
    this.phaseDurationMs = ms;
    this.phaseEndsAt = now + ms;
    this.pendingNext = fn;
    this.timer = setTimeout(() => {
      if (this.disposed) return;
      const next = this.pendingNext;
      this.pendingNext = null;
      next?.();
    }, ms);
  }

  private emit(): void {
    if (!this.disposed) this.onStateChange?.();
  }

  private resolveSpawnOverlaps(radius: number): void {
    const all = Array.from(this.players.values());
    const minPlayerDist = PLAYER_RADIUS * 2 + 0.008;
    const maxR = Math.max(0.1, radius - PLAYER_RADIUS - 0.02);

    for (let iter = 0; iter < 6; iter++) {
      // Push apart any overlapping pucks
      for (let i = 0; i < all.length; i++) {
        for (let j = i + 1; j < all.length; j++) {
          const a = all[i];
          const b = all[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist < minPlayerDist) {
            const nx = dist > 1e-6 ? dx / dist : 1;
            const ny = dist > 1e-6 ? dy / dist : 0;
            const push = (minPlayerDist - dist) / 2;
            a.x -= nx * push;
            a.y -= ny * push;
            b.x += nx * push;
            b.y += ny * push;
          }
        }
      }

      // Push clear of bumpers & keep inside arena
      for (const p of all) {
        for (const bm of this.bumpers) {
          const dx = p.x - bm.x;
          const dy = p.y - bm.y;
          const dist = Math.hypot(dx, dy);
          const minDist = PLAYER_RADIUS + bm.r + 0.015;
          if (dist < minDist) {
            const nx = dist > 1e-6 ? dx / dist : 1;
            const ny = dist > 1e-6 ? dy / dist : 0;
            p.x = bm.x + nx * minDist;
            p.y = bm.y + ny * minDist;
          }
        }
        const r = Math.hypot(p.x, p.y);
        if (r > maxR) {
          const s = maxR / r;
          p.x *= s;
          p.y *= s;
        }
      }
    }

    for (const p of all) {
      p.x = Number(p.x.toFixed(4));
      p.y = Number(p.y.toFixed(4));
    }
  }

  private spawnPlayersOnRing(radius: number): void {
    const seatedOrder = shuffleWithRng(this.playerOrder, this.rng);
    const count = Math.max(1, seatedOrder.length);
    const rotOffset = this.rng() * Math.PI * 2;

    if (count > 8) {
      // Split 9-16 players into 2 concentric rings so neighboring pucks never overlap on spawn
      const innerCount = Math.floor(count / 3);
      const outerCount = count - innerCount;
      const outerR = Math.min(radius - PLAYER_RADIUS - 0.03, radius * 0.78);
      const innerR = Math.max(0.22, outerR - PLAYER_RADIUS * 2.35);

      for (let i = 0; i < seatedOrder.length; i++) {
        const p = this.players.get(seatedOrder[i]);
        if (!p) continue;
        let angle: number;
        let r: number;
        if (i < outerCount) {
          angle = rotOffset + (i * 2 * Math.PI) / outerCount;
          r = outerR;
        } else {
          const innerIdx = i - outerCount;
          angle = rotOffset + Math.PI / outerCount + (innerIdx * 2 * Math.PI) / innerCount;
          r = innerR;
        }
        p.x = Number((Math.cos(angle) * r).toFixed(4));
        p.y = Number((Math.sin(angle) * r).toFixed(4));
        p.vx = 0;
        p.vy = 0;
        p.aimDx = 0;
        p.aimDy = 0;
        p.alive = true;
        p.lockedAim = false;
        p.lastEliminatedBy = null;
        p.lastRoundPoints = 0;
      }
    } else {
      const ringR = Math.min(radius - PLAYER_RADIUS - 0.055, Math.max(radius * 0.58, 0.36));
      for (let i = 0; i < seatedOrder.length; i++) {
        const p = this.players.get(seatedOrder[i]);
        if (!p) continue;
        const angle = rotOffset + (i * 2 * Math.PI) / count;
        p.x = Number((Math.cos(angle) * ringR).toFixed(4));
        p.y = Number((Math.sin(angle) * ringR).toFixed(4));
        p.vx = 0;
        p.vy = 0;
        p.aimDx = 0;
        p.aimDy = 0;
        p.alive = true;
        p.lockedAim = false;
        p.lastEliminatedBy = null;
        p.lastRoundPoints = 0;
      }
    }

    this.resolveSpawnOverlaps(radius);
  }

  private aimBots(): void {
    const humans = Array.from(this.players.values()).filter((p) => !p.isBot && p.alive);
    for (const bot of this.players.values()) {
      if (!bot.isBot || !bot.alive) continue;
      const target = humans[Math.floor(this.rng() * Math.max(1, humans.length))];
      let dx: number;
      let dy: number;
      if (target) {
        const rawAngle = Math.atan2(target.y - bot.y, target.x - bot.x);
        const jitter = (this.rng() - 0.5) * 0.35;
        const power = 0.72 + this.rng() * 0.25;
        dx = Math.cos(rawAngle + jitter) * power;
        dy = Math.sin(rawAngle + jitter) * power;
      } else {
        const angle = Math.atan2(-bot.y, -bot.x);
        dx = Math.cos(angle) * 0.65;
        dy = Math.sin(angle) * 0.65;
      }
      bot.aimDx = Number(dx.toFixed(4));
      bot.aimDy = Number(dy.toFixed(4));
      bot.lockedAim = true;
    }
  }

  private startRound(idx: number): void {
    this.roundIndex = idx;
    this.arenaRadius = ROUND_RADII[idx] ?? ROUND_RADII[ROUND_RADII.length - 1];
    this.bumpers = buildBumpersForRound(idx, this.rng);
    this.hitBumperIndices = [];
    this.lastEvents = [];
    this.lastHitBy.clear();
    this.resolveTicks = 0;

    this.spawnPlayersOnRing(this.arenaRadius);
    this.aimBots();
    this.phase = 'aiming';

    const aimMs = Math.round(AIMING_BASE_MS * this.timerMultiplier);
    this.schedule(aimMs, () => this.startResolving());
    this.emit();
  }

  private startResolving(): void {
    this.clearTimers();
    this.phase = 'resolving';
    this.resolveTicks = 0;
    this.hitBumperIndices = [];

    for (const p of this.players.values()) {
      if (!p.alive) continue;
      if (!p.lockedAim) {
        // Gentle random nudge for players who did not lock an aim vector
        const theta = this.rng() * Math.PI * 2;
        const mag = 0.25 + this.rng() * 0.2;
        p.aimDx = Number((Math.cos(theta) * mag).toFixed(4));
        p.aimDy = Number((Math.sin(theta) * mag).toFixed(4));
      }
      p.vx = p.aimDx * LAUNCH_SPEED;
      p.vy = p.aimDy * LAUNCH_SPEED;
    }

    const now = this.now();
    this.phaseStartedAt = now;
    this.phaseDurationMs = RESOLVE_DURATION_MS;
    this.phaseEndsAt = now + RESOLVE_DURATION_MS;
    this.pendingNext = () => this.finishRound();

    this.resolveInterval = setInterval(() => {
      if (this.disposed || this.phase !== 'resolving') return;
      this.stepPhysics();
    }, TICK_MS);

    this.emit();
  }

  private clampSpeed(p: KnockoutPlayerState): void {
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > MAX_SPEED) {
      const scale = MAX_SPEED / speed;
      p.vx *= scale;
      p.vy *= scale;
    }
  }

  private attributeHit(
    a: KnockoutPlayerState,
    b: KnockoutPlayerState,
    nx: number,
    ny: number,
    vaN: number,
    vbN: number,
    impulse: number
  ): void {
    const isHeadOn = vaN > 0.015 && vbN < -0.015;
    if (isHeadOn) {
      this.lastHitBy.set(a.playerId, { attackerId: b.playerId, tick: this.resolveTicks });
      this.lastHitBy.set(b.playerId, { attackerId: a.playerId, tick: this.resolveTicks });
      return;
    }

    // Check which puck receives net outward radial impulse (away from arena center)
    const distA = Math.hypot(a.x, a.y);
    const distB = Math.hypot(b.x, b.y);
    const outwardA =
      distA > 1e-4 ? ((-impulse * nx) * a.x + (-impulse * ny) * a.y) / distA : 0;
    const outwardB =
      distB > 1e-4 ? ((impulse * nx) * b.x + (impulse * ny) * b.y) / distB : 0;

    let attributed = false;
    if (outwardA > 0.002) {
      this.lastHitBy.set(a.playerId, { attackerId: b.playerId, tick: this.resolveTicks });
      attributed = true;
    }
    if (outwardB > 0.002) {
      this.lastHitBy.set(b.playerId, { attackerId: a.playerId, tick: this.resolveTicks });
      attributed = true;
    }

    if (!attributed) {
      const speedA = Math.hypot(a.vx, a.vy);
      const speedB = Math.hypot(b.vx, b.vy);
      if (speedA > speedB * 1.15) {
        this.lastHitBy.set(b.playerId, { attackerId: a.playerId, tick: this.resolveTicks });
      } else if (speedB > speedA * 1.15) {
        this.lastHitBy.set(a.playerId, { attackerId: b.playerId, tick: this.resolveTicks });
      } else {
        this.lastHitBy.set(a.playerId, { attackerId: b.playerId, tick: this.resolveTicks });
        this.lastHitBy.set(b.playerId, { attackerId: a.playerId, tick: this.resolveTicks });
      }
    }
  }

  private stepPhysics(): void {
    this.resolveTicks += 1;
    const hitBumpersSet = new Set<number>();
    const minPlayerDist = PLAYER_RADIUS * 2;

    // Run 4 physics substeps per 80ms tick for crisp, tunnel-free collisions
    for (let sub = 0; sub < SUBSTEPS; sub++) {
      const aliveList = Array.from(this.players.values()).filter((p) => p.alive);

      // 1. Integrate positions and apply per-substep friction
      for (const p of aliveList) {
        p.x += p.vx / SUBSTEPS;
        p.y += p.vy / SUBSTEPS;
        p.vx *= SUBSTEP_FRICTION;
        p.vy *= SUBSTEP_FRICTION;
      }

      // 2. Player-player elastic circle collisions
      for (let i = 0; i < aliveList.length; i++) {
        for (let j = i + 1; j < aliveList.length; j++) {
          const a = aliveList[i];
          const b = aliveList[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist < minPlayerDist) {
            const nx = dist > 1e-6 ? dx / dist : 1;
            const ny = dist > 1e-6 ? dy / dist : 0;
            const overlap = (minPlayerDist - dist) / 2;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;

            const vaN = a.vx * nx + a.vy * ny;
            const vbN = b.vx * nx + b.vy * ny;
            const velAlongNormal = vbN - vaN;
            if (velAlongNormal < 0) {
              const impulse = (-(1 + PLAYER_RESTITUTION) * velAlongNormal) / 2;
              a.vx -= impulse * nx;
              a.vy -= impulse * ny;
              b.vx += impulse * nx;
              b.vy += impulse * ny;
              this.clampSpeed(a);
              this.clampSpeed(b);
              this.collisionCount += 1;
              this.attributeHit(a, b, nx, ny, vaN, vbN, impulse);
            }
          }
        }
      }

      // 3. Player-bumper bouncy pinball collisions
      for (const p of aliveList) {
        for (let bIdx = 0; bIdx < this.bumpers.length; bIdx++) {
          const bm = this.bumpers[bIdx];
          const dx = p.x - bm.x;
          const dy = p.y - bm.y;
          const dist = Math.hypot(dx, dy);
          const minDist = PLAYER_RADIUS + bm.r;
          if (dist < minDist) {
            const nx = dist > 1e-6 ? dx / dist : 1;
            const ny = dist > 1e-6 ? dy / dist : 0;
            p.x = bm.x + nx * minDist;
            p.y = bm.y + ny * minDist;

            const vn = p.vx * nx + p.vy * ny;
            if (vn < 0) {
              p.vx -= (1 + BUMPER_RESTITUTION) * vn * nx;
              p.vy -= (1 + BUMPER_RESTITUTION) * vn * ny;
              this.clampSpeed(p);
              this.collisionCount += 1;
              hitBumpersSet.add(bIdx);
            }
          }
        }
      }

      // 4. Ring-out check per substep so eliminated pucks cannot ghost-collide
      for (const p of aliveList) {
        if (Math.hypot(p.x, p.y) > this.arenaRadius + 0.02) {
          p.alive = false;
          p.vx = 0;
          p.vy = 0;
          const hit = this.lastHitBy.get(p.playerId);
          const validHit =
            hit &&
            hit.attackerId !== p.playerId &&
            this.resolveTicks - hit.tick <= KO_ATTRIBUTION_TTL_TICKS;
          const killer = validHit ? this.players.get(hit.attackerId) : null;
          if (killer) {
            p.lastEliminatedBy = killer.name;
            killer.knockouts += 1;
            killer.score += KO_POINTS;
            killer.lastRoundPoints += KO_POINTS;
            this.lastEvents.push(`💥 ${killer.name} knocked out ${p.name}! (+${KO_POINTS})`);
          } else {
            p.lastEliminatedBy = null;
            this.lastEvents.push(`💀 ${p.name} slipped off!`);
          }
        }
      }
    }

    this.hitBumperIndices = Array.from(hitBumpersSet);

    // 5. Stop early if settled or <= 1 survivor remains
    const remaining = Array.from(this.players.values()).filter((p) => p.alive);
    const allSlow = remaining.every((p) => Math.hypot(p.vx, p.vy) < STOP_SPEED);
    const singleSurvivorLeft = this.players.size >= 2 && remaining.length <= 1;

    if (
      allSlow ||
      singleSurvivorLeft ||
      remaining.length === 0 ||
      this.resolveTicks >= MAX_RESOLVE_TICKS
    ) {
      this.finishRound();
    } else {
      this.emit();
    }
  }

  private finishRound(): void {
    this.clearTimers();
    this.phase = 'round_result';
    this.hitBumperIndices = [];

    const survivors = Array.from(this.players.values()).filter((p) => p.alive);
    for (const s of survivors) {
      s.vx = 0;
      s.vy = 0;
      s.score += SURVIVAL_POINTS;
      s.lastRoundPoints += SURVIVAL_POINTS;
    }

    if (this.players.size >= 2 && survivors.length === 1) {
      const champ = survivors[0];
      champ.score += LAST_STANDING_POINTS;
      champ.lastRoundPoints += LAST_STANDING_POINTS;
      this.lastEvents.push(`👑 ${champ.name} is Last Avatar Standing! (+${LAST_STANDING_POINTS})`);
    } else if (this.lastEvents.length === 0) {
      this.lastEvents.push('🤝 Everyone stayed on the arena!');
    }

    this.schedule(RESULT_MS, () => {
      if (this.roundIndex + 1 < TOTAL_ROUNDS) {
        this.startRound(this.roundIndex + 1);
      } else {
        this.finishGame();
      }
    });
    this.emit();
  }

  private finishGame(): void {
    this.clearTimers();
    this.phase = 'game_over';
    this.hitBumperIndices = [];
    const sorted = this.getSortedPlayers();
    const humans = sorted.filter((p) => !p.isBot);
    const pool = humans.length > 0 ? humans : sorted;
    if (pool.length > 0) {
      const top = pool[0].score;
      this.winnerIds = pool.filter((p) => p.score === top).map((p) => p.playerId);
    }
    this.phaseStartedAt = this.now();
    this.phaseDurationMs = 0;
    this.phaseEndsAt = this.phaseStartedAt;
    this.emit();
  }

  private getSortedPlayers(): KnockoutPlayerState[] {
    const hideAim = this.phase === 'aiming' || this.phase === 'countdown';
    return Array.from(this.players.values())
      .map((p) => ({
        ...p,
        aimDx: hideAim ? 0 : p.aimDx,
        aimDy: hideAim ? 0 : p.aimDy,
      }))
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.knockouts - a.knockouts ||
          a.name.localeCompare(b.name)
      );
  }

  skipRound(): void {
    if (this.disposed || this.phase === 'game_over') return;
    const next = this.pendingNext;
    this.clearTimers();
    next?.();
  }

  handleAction(
    playerId: string | null,
    _isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string } {
    if (action !== 'aim') return { ok: false, error: 'Unknown action.' };
    if (!playerId) return { ok: false, error: 'Player required.' };
    if (this.phase !== 'aiming') return { ok: false, error: 'Aiming is locked.' };

    const player = this.players.get(playerId);
    if (!player) return { ok: false, error: 'Player not in match.' };
    if (!player.alive) return { ok: false, error: 'Eliminated players cannot aim.' };

    const rawDx = Number(data?.dx);
    const rawDy = Number(data?.dy);
    if (!Number.isFinite(rawDx) || !Number.isFinite(rawDy)) {
      return { ok: false, error: 'Invalid aim vector.' };
    }

    const mag = Math.hypot(rawDx, rawDy);
    let dx = rawDx;
    let dy = rawDy;
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }

    player.aimDx = Number(dx.toFixed(4));
    player.aimDy = Number(dy.toFixed(4));
    player.lockedAim = true;

    const activeAlive = Array.from(this.players.values()).filter(
      (p) => p.connected && p.alive
    );
    if (activeAlive.length > 0 && activeAlive.every((p) => p.lockedAim)) {
      this.startResolving();
    } else {
      this.emit();
    }
    return { ok: true, data: { dx: player.aimDx, dy: player.aimDy } };
  }

  syncPlayers(players: Player[]): void {
    const map = new Map(players.map((p) => [p.id, p]));
    for (const [id, existing] of this.players.entries()) {
      if (existing.isBot) continue;
      const live = map.get(id);
      if (live) {
        existing.name = live.name;
        existing.avatarId = live.avatarId;
        existing.connected = live.connected;
      } else {
        existing.connected = false;
      }
    }

    if (this.phase === 'aiming') {
      const activeAlive = Array.from(this.players.values()).filter(
        (p) => p.connected && p.alive
      );
      if (activeAlive.length > 0 && activeAlive.every((p) => p.lockedAim)) {
        this.startResolving();
        return;
      }
    }

    this.emit();
  }

  getState(): KnockoutArenaState {
    return {
      phase: this.phase,
      roundNumber: this.roundIndex + 1,
      totalRounds: TOTAL_ROUNDS,
      turnNumber: 1,
      maxTurns: 1,
      arenaRadius: this.arenaRadius,
      bumpers: this.bumpers.map((b) => ({ ...b })),
      hitBumperIndices: [...this.hitBumperIndices],
      collisionCount: this.collisionCount,
      lastEvents: [...this.lastEvents],
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      phaseDurationMs: this.phaseDurationMs,
      serverNow: this.now(),
      players: this.getSortedPlayers(),
      winnerIds: [...this.winnerIds],
    };
  }

  getCompletionOutcome(): MinigameCompletionOutcome | null {
    if (this.phase !== 'game_over') return null;
    const sorted = this.getSortedPlayers().filter((p) => !p.isBot);
    const top = sorted[0];
    return {
      winnerIds: [...this.winnerIds],
      orderedPlayers: sorted.map((p) => ({
        playerId: p.playerId,
        name: p.name,
        avatarId: p.avatarId,
        score: p.score,
      })),
      winningDetail: top ? `${top.score.toLocaleString()} pts` : null,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimers();
  }
}
