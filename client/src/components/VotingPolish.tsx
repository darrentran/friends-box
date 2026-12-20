import { useEffect, useState } from 'react';
import { MINIGAMES, MINIGAME_MAP, type MinigameId } from '@friends-box/shared';
import { MinigameIcon } from './MinigameIcon';
import { playSfx } from '../lib/audio';

export type VoteCategoryFilter = 'all' | 'casino' | 'party' | 'trivia' | 'speed';

export const VOTE_CATEGORIES: Array<{
  id: VoteCategoryFilter;
  label: string;
  emoji: string;
}> = [
  { id: 'all', label: `All (${MINIGAMES.length})`, emoji: '✨' },
  { id: 'casino', label: 'Casino', emoji: '🎰' },
  { id: 'party', label: 'Party & Draw', emoji: '🎨' },
  { id: 'trivia', label: 'Trivia & Guess', emoji: '🧠' },
  { id: 'speed', label: 'Speed & Brain', emoji: '⚡' },
];

const GAME_CATEGORY_MAP: Record<MinigameId, Exclude<VoteCategoryFilter, 'all'>> = {
  blackjack: 'casino',
  poker: 'casino',
  mines: 'casino',
  'rocket-crash': 'casino',
  pictionary: 'party',
  'gartic-phone': 'party',
  'color-match': 'party',
  'song-blitz': 'party',
  'word-chain': 'trivia',
  'poke-price': 'trivia',
  'edmonton-tap': 'trivia',
  'higher-lower': 'trivia',
  perceptle: 'speed',
  'dino-run': 'speed',
  'captcha-duel': 'speed',
  'reaction-time': 'speed',
  'visual-memory': 'speed',
  'typing-test': 'speed',
  'chimp-test': 'speed',
  'number-memory': 'speed',
  'sequence-memory': 'speed',
  'bluff-box': 'party',
  'vibe-check': 'party',
  'trivia-showdown': 'trivia',
  'knockout-arena': 'speed',
};

export function filterGamesByCategory(filter: VoteCategoryFilter) {
  if (filter === 'all') return MINIGAMES;
  return MINIGAMES.filter((g) => GAME_CATEGORY_MAP[g.id] === filter);
}

export function CategoryFilterPills({
  value,
  onChange,
  compact = false,
}: {
  value: VoteCategoryFilter;
  onChange: (next: VoteCategoryFilter) => void;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      {VOTE_CATEGORIES.map((cat) => {
        const active = value === cat.id;
        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              playSfx('click');
              onChange(cat.id);
            }}
            className={`rounded-full font-bold border transition-all cursor-pointer ${
              compact ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-1.5 text-xs'
            } ${
              active
                ? 'bg-[#FFC947] text-[#1A132C] border-[#FFC947] shadow-md'
                : 'bg-white/8 text-[#D3CEF0] border-white/15 hover:bg-white/15'
            }`}
          >
            {cat.emoji} {cat.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Dramatic spinning roulette wheel / slot picker overlay that cycles through
 * candidate games with decelerating ticks and launches the chosen game!
 */
export function SpinWheelModal({
  candidates,
  onFinish,
  onCancel,
}: {
  candidates: MinigameId[];
  onFinish: (picked: MinigameId) => void;
  onCancel: () => void;
}) {
  const pool = candidates.length > 0 ? candidates : MINIGAMES.map((g) => g.id);
  const [targetId] = useState<MinigameId>(
    () => pool[Math.floor(Math.random() * pool.length)]
  );
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    const targetIdx = Math.max(0, pool.indexOf(targetId));
    const totalSteps = Math.max(18, pool.length * 2) + targetIdx;
    let step = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const advance = () => {
      if (cancelled) return;
      step++;
      const idx = step % pool.length;
      setHighlightIdx(idx);
      playSfx('tick');

      if (step >= totalSteps) {
        setHighlightIdx(targetIdx);
        setLanded(true);
        playSfx('launch');
        timer = setTimeout(() => {
          if (!cancelled) onFinish(targetId);
        }, 950);
        return;
      }

      const progress = step / totalSteps;
      const delay = Math.round(45 + Math.pow(progress, 2.7) * 280);
      timer = setTimeout(advance, delay);
    };

    timer = setTimeout(advance, 80);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [pool, targetId, onFinish]);

  const currentId = pool[highlightIdx % pool.length];
  const currentDef = MINIGAME_MAP[currentId];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={!landed ? onCancel : undefined}
    >
      <div
        className="arcade-panel rounded-3xl p-5 sm:p-7 max-w-md w-full text-center border-2 animate-pop-in"
        style={{
          borderColor: landed ? '#2CEAA3' : `${currentDef.accent}AA`,
          boxShadow: landed
            ? '0 0 42px rgba(44,234,163,0.45)'
            : `0 0 32px ${currentDef.accent}35`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#FFC947]">
          {landed ? '🎉 LOCKED IN!' : '🎡 SPINNING THE WHEEL…'}
        </div>

        <div
          className={`mt-5 mx-auto w-28 h-28 rounded-3xl flex items-center justify-center transition-transform duration-150 ${
            landed ? 'scale-110' : 'scale-100'
          }`}
          style={{
            backgroundColor: `${currentDef.accent}28`,
            border: `2.5px solid ${currentDef.accent}`,
          }}
        >
          <MinigameIcon id={currentId} size={68} />
        </div>

        <h2 className="font-display text-3xl font-black text-white mt-4 mb-1">
          {currentDef.title}
        </h2>
        <p className="text-xs text-[#C7C2E6] m-0">{currentDef.tagline}</p>

        {/* Mini scrolling strip (sliding 9-item window centered on highlightIdx) */}
        <div className="mt-5 flex items-center justify-center gap-1 sm:gap-1.5 flex-nowrap overflow-hidden">
          {(pool.length <= 9
            ? pool.map((id, idx) => ({
                id,
                active: idx === highlightIdx % pool.length,
                key: `${id}-${idx}`,
              }))
            : [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((offset) => {
                const idx = ((highlightIdx % pool.length) + pool.length + offset) % pool.length;
                return {
                  id: pool[idx],
                  active: offset === 0,
                  key: `${pool[idx]}-${idx}-${offset}`,
                };
              })
          ).map(({ id, active, key }) => (
            <span
              key={key}
              className={`w-7 h-7 sm:w-8 sm:h-8 shrink-0 rounded-xl flex items-center justify-center border transition-all ${
                active
                  ? 'scale-115 bg-white/20 border-[#FFC947]'
                  : 'bg-white/5 border-white/10 opacity-45'
              }`}
            >
              <MinigameIcon id={id} size={20} />
            </span>
          ))}
        </div>

        {!landed && (
          <button
            type="button"
            onClick={onCancel}
            className="mt-5 text-xs font-semibold text-[#9A93C2] hover:text-white bg-transparent border-0 cursor-pointer underline"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
