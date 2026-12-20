import { useEffect, useRef, useState } from 'react';
import {
  MINIGAME_MAP,
  type MinigameId,
  type RoomReaction,
  type RoomState,
} from '@friends-box/shared';
import { getSocket } from '../lib/socket';
import { playSfx } from '../lib/audio';
import { AvatarArt } from './AvatarArt';
import {
  REACTION_STICKERS,
  ReactionStickerArt,
  isReactionStickerId,
  type ReactionStickerId,
} from './ReactionStickerArt';

// ---------------------------------------------------------------------------
// 1. Full-Screen Canvas Confetti Overlay (Fires on Podiums & Grand Finale!)
// ---------------------------------------------------------------------------

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rot: number;
  vrot: number;
  life: number;
}

const CONFETTI_COLORS = [
  '#FFC947',
  '#FF5C8A',
  '#2CEAA3',
  '#4EA8FF',
  '#A970FF',
  '#FF8A3D',
  '#FFFFFF',
];

export function ConfettiOverlay({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevActiveRef = useRef(false);

  useEffect(() => {
    const justTriggered = active && !prevActiveRef.current;
    prevActiveRef.current = active;
    if (!justTriggered) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth;
    const H = window.innerHeight;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const particles: Particle[] = [];
    for (let i = 0; i < 120; i++) {
      const fromLeft = i % 2 === 0;
      particles.push({
        x: fromLeft ? W * 0.15 + Math.random() * W * 0.25 : W * 0.6 + Math.random() * W * 0.25,
        y: H * 0.25 + Math.random() * H * 0.15,
        vx: (Math.random() - 0.5) * 14,
        vy: -10 - Math.random() * 12,
        w: 6 + Math.random() * 7,
        h: 4 + Math.random() * 5,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.28,
        life: 1,
      });
    }

    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, W, H);

      let alive = 0;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.36; // gravity
        p.vx *= 0.985;
        p.rot += p.vrot;
        if (elapsed > 2200) {
          p.life = Math.max(0, p.life - 0.025);
        }
        if (p.life > 0 && p.y < H + 40) {
          alive++;
          ctx.save();
          ctx.globalAlpha = p.life;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
      }

      if (alive > 0 && elapsed < 4200) {
        raf = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, W, H);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, W, H);
    };
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-50"
      aria-hidden="true"
    />
  );
}

// ---------------------------------------------------------------------------
// 2. Live Floating Sticker Reactions (Host TV Overlay + Phone Reaction Bar)
// ---------------------------------------------------------------------------

interface FloatingItem extends RoomReaction {
  leftPct: number;
}

export function FloatingReactionsOverlay() {
  const [items, setItems] = useState<FloatingItem[]>([]);
  const laneCounterRef = useRef(0);

  useEffect(() => {
    const socket = getSocket();
    const onReaction = (r: RoomReaction) => {
      const counter = laneCounterRef.current++;
      const leftPct = 14 + (counter % 7) * 12;
      setItems((prev) => [...prev.slice(-8), { ...r, leftPct }]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== r.id));
      }, 3000);
    };
    socket.on('room:reaction', onReaction);
    return () => {
      socket.off('room:reaction', onReaction);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 h-80 pointer-events-none z-40 overflow-hidden"
      aria-hidden="true"
    >
      {items.map((item) => {
        const stickerId: ReactionStickerId = isReactionStickerId(item.emoji)
          ? item.emoji
          : 'fire';
        return (
          <div
            key={item.id}
            style={{ left: `${item.leftPct}%` }}
            className="absolute bottom-4 -translate-x-1/2 animate-float-reaction flex items-center gap-2 rounded-full bg-[#1C1838]/92 border-2 border-white/20 pl-1.5 pr-2 py-1 shadow-xl backdrop-blur-sm"
          >
            <AvatarArt avatarId={item.avatarId} size={26} className="rounded-full ring-1 ring-white/25" />
            <span className="text-xs font-extrabold text-[#E5E1FF] max-w-[84px] truncate">
              {item.playerName}
            </span>
            <ReactionStickerArt
              stickerId={stickerId}
              size={34}
              className="rounded-xl ring-1 ring-[#1A1432]/60 shadow-md"
            />
          </div>
        );
      })}
    </div>
  );
}

export function PhoneReactionBar({ compact = false }: { compact?: boolean }) {
  const [cooldown, setCooldown] = useState(false);

  function send(stickerId: ReactionStickerId) {
    if (cooldown) return;
    setCooldown(true);
    playSfx('click');
    getSocket().emit('player:reaction', { emoji: stickerId });
    window.setTimeout(() => setCooldown(false), 380);
  }

  return (
    <div
      className={`w-full grid ${
        compact
          ? 'grid-cols-8 gap-1 py-1'
          : 'grid-cols-4 sm:grid-cols-8 gap-1.5 rounded-2xl bg-[#1A1636]/90 border border-white/10 px-2.5 py-2'
      }`}
    >
      {REACTION_STICKERS.map((sticker) => (
        <button
          key={sticker.id}
          type="button"
          onClick={() => send(sticker.id)}
          disabled={cooldown}
          title={`Send ${sticker.label} sticker to TV`}
          aria-label={`Send ${sticker.label} reaction`}
          className="w-full p-0.5 rounded-xl bg-white/8 hover:bg-white/20 active:scale-90 border border-white/15 flex items-center justify-center transition-transform cursor-pointer disabled:opacity-60"
        >
          <ReactionStickerArt
            stickerId={sticker.id}
            size={compact ? 26 : 36}
            className="rounded-lg"
          />
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Phone Screen Wake Lock Hook (keeps phone screens awake during games!)
// ---------------------------------------------------------------------------

export function useWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined') return;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock) return;

    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;

    async function acquire() {
      try {
        if (document.visibilityState !== 'visible' || cancelled) return;
        sentinel = await nav.wakeLock!.request('screen');
      } catch {
        // Ignore if battery saver or unsupported browser denies wake lock
      }
    }

    acquire();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') acquire();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      sentinel?.release().catch(() => {});
    };
  }, [enabled]);
}

// ---------------------------------------------------------------------------
// 4. Mid-Game Late-Joiner / Spectator Detection
// ---------------------------------------------------------------------------

export function isPlayerInActiveGame(room: RoomState | null, playerId: string | null): boolean {
  if (!room || !playerId || room.phase !== 'in_game' || !room.activeMinigameId) {
    return true;
  }
  const has = (list?: Array<{ playerId: string }>) =>
    !list ? true : list.some((p) => p.playerId === playerId);

  switch (room.activeMinigameId) {
    case 'word-chain':
      return has(room.wordChain?.players);
    case 'reaction-time':
    case 'visual-memory':
    case 'typing-test':
    case 'chimp-test':
    case 'number-memory':
    case 'sequence-memory':
      return has(room.benchmark?.players);
    case 'poke-price':
      return has(room.pokePrice?.players);
    case 'edmonton-tap':
      return has(room.edmontonTap?.players);
    case 'perceptle':
      return has(room.perceptle?.players);
    case 'dino-run':
      return has(room.dinoRun?.players);
    case 'captcha-duel':
      return has(room.captchaDuel?.players);
    case 'pictionary':
      return has(room.pictionary?.players);
    case 'blackjack':
      return has(room.blackjack?.players);
    case 'poker':
      return has(room.poker?.players);
    case 'mines':
      return has(room.mines?.players);
    case 'rocket-crash':
      return has(room.rocketCrash?.players);
    case 'song-blitz':
      return has(room.songBlitz?.players);
    case 'higher-lower':
      return has(room.higherLower?.players);
    case 'color-match':
      return has(room.colorMatch?.players);
    case 'gartic-phone':
      return has(room.garticPhone?.players);
    case 'bluff-box':
      return has(room.bluffBox?.players);
    case 'vibe-check':
      return has(room.vibeCheck?.players);
    case 'trivia-showdown':
      return has(room.triviaShowdown?.players);
    case 'knockout-arena':
      return has(room.knockoutArena?.players);
    default:
      return true;
  }
}

// ---------------------------------------------------------------------------
// 5. Quick "How to Play" 2-Line Rules Overlay for All 25 Minigames
// ---------------------------------------------------------------------------

export const MINIGAME_RULES: Record<
  MinigameId,
  { goal: string; controls: string; tip: string }
> = {
  'word-chain': {
    goal: 'Submit a valid word (or math answer) before the timer runs out — slowest player loses a heart!',
    controls: 'Type fast on your phone and hit Submit.',
    tip: 'Watch for sudden Chaos Rules & Math Blitz twists!',
  },
  'reaction-time': {
    goal: 'Tap the instant your screen flips from RED to GREEN across 5 synced drops.',
    controls: 'One tap when green — tapping early counts as a false start penalty!',
    tip: 'Lowest average reaction time (ms) takes the crown.',
  },
  'visual-memory': {
    goal: 'Memorize the glowing tiles on the grid and tap every one after they vanish.',
    controls: 'Tap remembered squares on your phone; 3 strikes ends your run.',
    tip: 'Grids grow larger each level — group patterns into shapes!',
  },
  'typing-test': {
    goal: 'Race to type the exact passage with the highest Net WPM and accuracy.',
    controls: 'Type straight into your phone keyboard — finish early to lock your speed.',
    tip: 'Mistakes hurt Net WPM, so balance accuracy with raw speed.',
  },
  'chimp-test': {
    goal: 'Tap the numbered tiles in order from 1 upward after they hide behind blank boxes.',
    controls: 'Take your time before tapping 1 — numbers disappear on your first tap!',
    tip: 'Scan the path 1 → 2 → 3 → 4 before touching anything.',
  },
  'number-memory': {
    goal: 'Memorize increasingly long numbers and type them back from memory.',
    controls: 'Watch the digits while the bar drains, then enter them cleanly.',
    tip: 'Chunk digits into 3-digit phone-number groups!',
  },
  'sequence-memory': {
    goal: 'Repeat the growing Simon-Says sequence of flashing squares without slipping.',
    controls: 'Wait for the flashes to finish, then tap tiles in the exact order.',
    tip: 'Each round adds one more step — 3 lives total.',
  },
  'poke-price': {
    goal: 'Guess the CAD market value of raw Pokémon cards & sealed boxes in up to 6 tries (Costcodle style!).',
    controls: 'Enter a CAD price and use the Hot / Cold / Higher / Lower clues.',
    tip: 'Every round features a different Pokémon TCG era!',
  },
  'edmonton-tap': {
    goal: 'Drop your pin as close as possible to each Edmonton landmark, food spot, or friend’s house!',
    controls: 'Zoom/pan the label-free map on your phone, tap to place, then Lock In.',
    tip: 'Use the North Saskatchewan River valley to orient yourself!',
  },
  perceptle: {
    goal: 'Nail 5 quick perception puzzles: Count dots, Track a disappearing ball, Match >360° angles, Tap the Tempo, and Split a bar.',
    controls: 'Follow the touch/drag controls on your phone each round.',
    tip: 'In Angle, wrap past a full circle; in Tempo, sync with the 4 beats then keep going!',
  },
  'dino-run': {
    goal: 'Survive longest on the shared infinite desert track — cacti & pterodactyls speed up fast!',
    controls: 'Tap JUMP or hold DUCK (or Space / Arrow keys).',
    tip: 'Hold Duck mid-air for a fast drop!',
  },
  'captcha-duel': {
    goal: 'Decode increasingly cursed CAPTCHAs (moving, tiny, low-contrast, dark spotlight!).',
    controls: 'Type the exact characters as fast as you can — 1v1 Bracket or 60s Free-for-All.',
    tip: 'In Dark Spotlight mode, drag your finger/cursor to illuminate the letters.',
  },
  pictionary: {
    goal: 'Drawer picks 1 of 3 secret words and sketches it live; everyone else races to guess it!',
    controls: 'Draw on your phone with 16 colors, eraser & fill bucket; guessers type in chat.',
    tip: 'Earlier guesses award bigger points to both drawer and guesser!',
  },
  blackjack: {
    goal: 'Beat the dealer (or win the shared pot in Pot Showdown) without busting over 21.',
    controls: 'Pick your gambling sub-mode, place bets, then Hit, Stand, or Double Down.',
    tip: 'Blackjack pays 3:2! Choose Target Race, Turbo Knockout, or Pot Showdown.',
  },
  poker: {
    goal: 'Make the strongest 5-card Texas Hold’em hand (or bluff everyone out!).',
    controls: 'Keep your hole cards secret on your phone; Check, Call, Raise, Fold, or All-In.',
    tip: 'Toggle the Hand Strength Hint on your phone if you want live hand-ranking help!',
  },
  mines: {
    goal: 'Uncover glowing gems on a 5×5 grid to multiply your bet — cash out before hitting a bomb!',
    controls: 'Pick your mine count & wager, tap tiles to reveal, and smash Cash Out anytime.',
    tip: 'More mines = huge multipliers per gem, but one bomb wipes the board.',
  },
  'rocket-crash': {
    goal: 'Ride the rocket as the multiplier climbs up to 10× — bail out before it explodes!',
    controls: 'Place your wager, then hit BAIL OUT on your phone at the exact moment you dare.',
    tip: 'Greed kills — watch the red danger pulse past 5×!',
  },
  'song-blitz': {
    goal: 'Identify the song from ultra-short audio clips (0.5s → 8s) faster than everyone else!',
    controls: 'Listen to the TV and tap the matching song on your phone. Host/VIP can unlock longer clips.',
    tip: 'Try switching between All Mix, Japanese/City Pop & Anime, or Pop packs!',
  },
  'higher-lower': {
    goal: 'Guess whether the mystery topic gets HIGHER or LOWER monthly Google searches.',
    controls: 'Tap HIGHER or LOWER on your phone before time runs out — build streaks for bonus points!',
    tip: 'Matchups are tuned to be close calls across wild categories — don’t assume!',
  },
  'color-match': {
    goal: 'Study the target color for 4.5 seconds before it vanishes, then mix it purely from memory!',
    controls: 'Adjust Hue, Saturation & Lightness sliders on your phone and Lock In.',
    tip: 'Scored using perceptual CIELAB Delta-E accuracy — 95%+ earns Laser Eyes!',
  },
  'gartic-phone': {
    goal: 'Write a bizarre prompt → Draw someone else’s prompt → Guess what someone drew → Vote for the funniest chain!',
    controls: 'Complete each step on your phone, then laugh through the live TV slideshow.',
    tip: 'Save the best chains as a PNG at the end to share in your group chat!',
  },
  'bluff-box': {
    goal: 'Write a convincing fake answer to fill in the blank of a bizarre real fact — fool friends & spot the real truth!',
    controls: 'Type your bluff on your phone (or tap Fake It For Me), then vote for the real truth.',
    tip: '+1000 for spotting the truth, +500 for every friend fooled by your lie!',
  },
  'vibe-check': {
    goal: 'Match the Psychic’s secret position on a spectrum using only their short clue!',
    controls: 'Psychic sees the secret target and types a clue; everyone else slides the spectrum dial on their phone.',
    tip: 'Hit the dead-center bullseye for +400 pts — the Psychic scores big when you land in the zone!',
  },
  'trivia-showdown': {
    goal: 'Answer 7 fast live-fetched trivia questions for speed bonuses, then bet it all on Round 8’s Final Wager!',
    controls: 'Tap A / B / C / D on your phone; on Round 8 choose your wager before seeing the final question.',
    tip: 'Streaks multiply your score — and a bold Final Wager can flip the entire leaderboard!',
  },
  'knockout-arena': {
    goal: 'Knock everyone else off the shrinking neon arena using simultaneous slingshot bumper physics!',
    controls: 'Drag on your phone’s slingshot pad to aim direction & power, then tap LOCK LAUNCH!',
    tip: '+400 per knockout, +200 for surviving a round, and +400 for Last Avatar Standing!',
  },
};

export function HowToPlayModal({
  gameId,
  onClose,
}: {
  gameId: MinigameId;
  onClose: () => void;
}) {
  const def = MINIGAME_MAP[gameId];
  const rules = MINIGAME_RULES[gameId];
  if (!def || !rules) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="arcade-panel rounded-3xl p-6 max-w-lg w-full max-h-[90dvh] overflow-y-auto border-2 animate-pop-in text-left"
        style={{ borderColor: `${def.accent}88` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className="inline-block rounded-full px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
              style={{ backgroundColor: `${def.accent}26`, color: def.accent }}
            >
              How to Play
            </span>
            <h3 className="font-display text-2xl font-bold text-white mt-1.5 m-0">
              {def.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile btn-secondary rounded-xl px-3 py-1.5 text-xs"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm">
          <div className="rounded-2xl bg-[#16132E] border border-white/10 p-3.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#FFC947] mb-1">
              🎯 Goal
            </div>
            <p className="text-[#E7E3FF] m-0 leading-relaxed">{rules.goal}</p>
          </div>
          <div className="rounded-2xl bg-[#16132E] border border-white/10 p-3.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#4EA8FF] mb-1">
              📱 Controls
            </div>
            <p className="text-[#E7E3FF] m-0 leading-relaxed">{rules.controls}</p>
          </div>
          <div className="rounded-2xl bg-[#2CEAA3]/10 border border-[#2CEAA3]/30 p-3 text-xs text-[#A7F7D8] font-semibold">
            💡 Tip: {rules.tip}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-tactile btn-primary-gold w-full rounded-2xl py-3 text-sm mt-5"
        >
          GOT IT!
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. Mobile Fullscreen / Landscape Toggle Button
// ---------------------------------------------------------------------------

export function FullscreenToggleButton({
  preferLandscape = false,
}: {
  preferLandscape?: boolean;
}) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const sync = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  async function toggle() {
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (type: string) => Promise<void>;
        unlock?: () => void;
      };
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
        if (preferLandscape && orientation?.lock) {
          await orientation.lock('landscape').catch(() => {});
        }
      } else {
        orientation?.unlock?.();
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore browsers that block fullscreen or orientation lock (e.g., iOS Safari)
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      title={
        isFullscreen
          ? 'Exit fullscreen'
          : preferLandscape
            ? 'Fullscreen / Landscape mode'
            : 'Toggle fullscreen'
      }
      className="rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 px-2 py-1 text-[11px] font-extrabold text-white cursor-pointer shrink-0"
    >
      {isFullscreen ? '⤢ Exit' : preferLandscape ? '⛶ Wide' : '⛶ Full'}
    </button>
  );
}
