import type { MinigameId } from '@friends-box/shared';

interface MinigameIconProps {
  id: MinigameId;
  size?: number;
}

/**
 * Detailed cartoon-arcade icons inspired by the Friends Box minigame picker mockup.
 */
export function MinigameIcon({ id, size = 48 }: MinigameIconProps) {
  switch (id) {
    case 'word-chain':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Tile W */}
          <g transform="rotate(-11 18 22)">
            <rect x="7" y="13" width="22" height="22" rx="6" fill="#A9DCFF" stroke="#1A1533" strokeWidth="3" />
            <rect x="7" y="11" width="22" height="20" rx="6" fill="#EBF6FF" stroke="#1A1533" strokeWidth="3" />
            <text x="18" y="26" textAnchor="middle" fill="#1E355E" fontSize="13" fontWeight="900" fontFamily="Rubik, sans-serif">W</text>
          </g>
          {/* Tile O */}
          <g transform="rotate(9 43 19)">
            <rect x="33" y="9" width="22" height="22" rx="6" fill="#89C4FF" stroke="#1A1533" strokeWidth="3" />
            <rect x="33" y="7" width="22" height="20" rx="6" fill="#FFFFFF" stroke="#1A1533" strokeWidth="3" />
            <text x="44" y="22" textAnchor="middle" fill="#1E355E" fontSize="13" fontWeight="900" fontFamily="Rubik, sans-serif">O</text>
          </g>
          {/* Tile R */}
          <g transform="rotate(7 22 45)">
            <rect x="12" y="36" width="22" height="22" rx="6" fill="#74E8B6" stroke="#1A1533" strokeWidth="3" />
            <rect x="12" y="34" width="22" height="20" rx="6" fill="#E6FFF4" stroke="#1A1533" strokeWidth="3" />
            <text x="23" y="49" textAnchor="middle" fill="#114034" fontSize="13" fontWeight="900" fontFamily="Rubik, sans-serif">R</text>
          </g>
          {/* Tile D */}
          <g transform="rotate(-8 45 44)">
            <rect x="35" y="35" width="22" height="22" rx="6" fill="#FFD447" stroke="#1A1533" strokeWidth="3" />
            <rect x="35" y="33" width="22" height="20" rx="6" fill="#FFF7D6" stroke="#1A1533" strokeWidth="3" />
            <text x="46" y="48" textAnchor="middle" fill="#4A2F05" fontSize="13" fontWeight="900" fontFamily="Rubik, sans-serif">D</text>
          </g>
        </svg>
      );

    case 'reaction-time':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Stopwatch crown & button */}
          <rect x="26" y="6" width="12" height="6" rx="3" fill="#FFC947" stroke="#1A1533" strokeWidth="3" />
          <path d="M47 15L52 10" stroke="#2CEAA3" strokeWidth="4" strokeLinecap="round" />
          {/* Stopwatch body */}
          <circle cx="32" cy="36" r="21" fill="#2CEAA3" stroke="#1A1533" strokeWidth="3.4" />
          <circle cx="32" cy="36" r="15" fill="#132D2B" stroke="#1A1533" strokeWidth="2.5" />
          {/* Lightning / needle */}
          <path
            d="M34 24L25 37H33L30 48L40 34H32L34 24Z"
            fill="#FFD447"
            stroke="#1A1533"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="11" cy="24" r="2.4" fill="#7DFFCA" />
          <circle cx="54" cy="44" r="2.4" fill="#FFC947" />
        </svg>
      );

    case 'visual-memory':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* 3x3 grid of arcade tiles with lit memory targets */}
          {[
            [9, 9, true],
            [25, 9, false],
            [41, 9, true],
            [9, 25, false],
            [25, 25, true],
            [41, 25, false],
            [9, 41, false],
            [25, 41, true],
            [41, 41, false],
          ].map(([x, y, lit], i) => (
            <rect
              key={i}
              x={x as number}
              y={y as number}
              width="14"
              height="14"
              rx="4"
              fill={lit ? '#FFFFFF' : '#2A3F66'}
              stroke="#1A1533"
              strokeWidth="2.8"
            />
          ))}
          <rect x="25" y="25" width="14" height="14" rx="4" fill="#58C4FF" stroke="#1A1533" strokeWidth="2.8" />
        </svg>
      );

    case 'typing-test':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Keyboard base */}
          <rect x="6" y="18" width="52" height="32" rx="9" fill="#FFC947" stroke="#1A1533" strokeWidth="3.4" />
          <rect x="9" y="21" width="46" height="24" rx="6" fill="#2A2348" stroke="#1A1533" strokeWidth="2.4" />
          {/* Keys row 1 */}
          <rect x="13" y="25" width="7" height="6" rx="2" fill="#FFFFFF" />
          <rect x="23" y="25" width="7" height="6" rx="2" fill="#FFFFFF" />
          <rect x="33" y="25" width="7" height="6" rx="2" fill="#2CEAA3" />
          <rect x="43" y="25" width="8" height="6" rx="2" fill="#FFFFFF" />
          {/* Spacebar row */}
          <rect x="13" y="34" width="8" height="6" rx="2" fill="#FF8A3D" />
          <rect x="23" y="34" width="18" height="6" rx="2" fill="#FFFFFF" />
          <rect x="43" y="34" width="8" height="6" rx="2" fill="#FF5C8A" />
          {/* Speed lines */}
          <path d="M16 12H30M38 12H48" stroke="#FFE066" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'chimp-test':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Tile 1 */}
          <rect x="8" y="10" width="21" height="21" rx="6" fill="#FF8A3D" stroke="#1A1533" strokeWidth="3" />
          <text x="18.5" y="25.5" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="900" fontFamily="Rubik, sans-serif">1</text>
          {/* Tile 2 */}
          <rect x="35" y="14" width="21" height="21" rx="6" fill="#FFD447" stroke="#1A1533" strokeWidth="3" />
          <text x="45.5" y="29.5" textAnchor="middle" fill="#1A1533" fontSize="14" fontWeight="900" fontFamily="Rubik, sans-serif">2</text>
          {/* Hidden white tile 3 */}
          <rect x="16" y="36" width="21" height="21" rx="6" fill="#FFFFFF" stroke="#1A1533" strokeWidth="3" />
          <text x="26.5" y="51.5" textAnchor="middle" fill="#1A1533" fontSize="14" fontWeight="900" fontFamily="Rubik, sans-serif">?</text>
          <circle cx="48" cy="46" r="6" fill="#2CEAA3" stroke="#1A1533" strokeWidth="2.8" />
        </svg>
      );

    case 'number-memory':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Glowing digit display card */}
          <rect x="6" y="15" width="52" height="34" rx="10" fill="#A970FF" stroke="#1A1533" strokeWidth="3.4" />
          <rect x="10" y="19" width="44" height="26" rx="7" fill="#1A1436" stroke="#1A1533" strokeWidth="2.4" />
          <text x="32" y="38" textAnchor="middle" fill="#FFFFFF" fontSize="16" fontWeight="900" fontFamily="Rubik, sans-serif" letterSpacing="1.5">739</text>
          <circle cx="15" cy="10" r="2.5" fill="#FFD447" />
          <circle cx="49" cy="54" r="2.5" fill="#2CEAA3" />
        </svg>
      );

    case 'sequence-memory':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* 4 glowing sequence pads connected by path */}
          <rect x="9" y="9" width="20" height="20" rx="6" fill="#FF5C8A" stroke="#1A1533" strokeWidth="3" />
          <rect x="35" y="9" width="20" height="20" rx="6" fill="#FFFFFF" stroke="#1A1533" strokeWidth="3" />
          <rect x="9" y="35" width="20" height="20" rx="6" fill="#2D2654" stroke="#1A1533" strokeWidth="3" />
          <rect x="35" y="35" width="20" height="20" rx="6" fill="#FFC947" stroke="#1A1533" strokeWidth="3" />
          {/* Sequence link dots */}
          <path d="M19 19L45 19L45 45" stroke="#1A1533" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M19 19L45 19L45 45" stroke="#2CEAA3" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="19" cy="19" r="3.2" fill="#FFFFFF" stroke="#1A1533" strokeWidth="2" />
          <circle cx="45" cy="19" r="3.2" fill="#FF5C8A" stroke="#1A1533" strokeWidth="2" />
          <circle cx="45" cy="45" r="3.2" fill="#2CEAA3" stroke="#1A1533" strokeWidth="2" />
        </svg>
      );

    case 'poke-price':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Holographic trading card silhouette */}
          <g transform="rotate(-7 27 33)">
            <rect x="9" y="9" width="34" height="46" rx="6" fill="#FFCB05" stroke="#1A1533" strokeWidth="3.2" />
            <rect x="13" y="13" width="26" height="20" rx="3" fill="#3B82F6" stroke="#1A1533" strokeWidth="2.4" />
            {/* Pokeball motif inside artwork */}
            <circle cx="26" cy="23" r="6.5" fill="#FFFFFF" stroke="#1A1533" strokeWidth="2" />
            <path d="M19.5 23A6.5 6.5 0 0 1 32.5 23H19.5Z" fill="#FF5C8A" stroke="#1A1533" strokeWidth="1.8" />
            <circle cx="26" cy="23" r="2.2" fill="#FFFFFF" stroke="#1A1533" strokeWidth="1.8" />
            <rect x="14" y="37" width="24" height="4" rx="2" fill="#1A1533" opacity="0.7" />
            <rect x="14" y="44" width="16" height="4" rx="2" fill="#1A1533" opacity="0.45" />
          </g>
          {/* Price tag coin badge */}
          <circle cx="45" cy="44" r="13" fill="#2CEAA3" stroke="#1A1533" strokeWidth="3.2" />
          <text
            x="45"
            y="49.5"
            textAnchor="middle"
            fill="#0D211B"
            fontSize="16"
            fontWeight="900"
            fontFamily="Rubik, sans-serif"
          >
            $
          </text>
        </svg>
      );

    case 'edmonton-tap':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Folded city map background */}
          <path
            d="M8 18L23 13L41 19L56 14V48L41 53L23 47L8 52V18Z"
            fill="#38BDF8"
            stroke="#1A1533"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* River valley curve */}
          <path
            d="M11 39C20 33 27 42 36 35C44 29 48 33 53 28"
            stroke="#0284C7"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M23 13V47M41 19V53"
            stroke="#1A1533"
            strokeWidth="2.2"
            opacity="0.35"
          />
          {/* Location drop pin */}
          <path
            d="M32 7C24.8 7 19 12.6 19 19.6C19 29.2 32 42 32 42C32 42 45 29.2 45 19.6C45 12.6 39.2 7 32 7Z"
            fill="#FF5C8A"
            stroke="#1A1533"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="19.5" r="5" fill="#FFFFFF" stroke="#1A1533" strokeWidth="2.4" />
        </svg>
      );

    case 'perceptle':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path
            d="M6 32C12 18 22 13 32 13C42 13 52 18 58 32C52 46 42 51 32 51C22 51 12 46 6 32Z"
            fill="#34D399"
            stroke="#1A1533"
            strokeWidth="3.2"
          />
          <circle cx="32" cy="32" r="12" fill="#FFFFFF" stroke="#1A1533" strokeWidth="3" />
          <circle cx="32" cy="32" r="6" fill="#1A1533" />
          <circle cx="35" cy="29" r="2.2" fill="#FFC947" />
        </svg>
      );

    case 'dino-run':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="26" y="10" width="24" height="16" rx="4" fill="#A3E635" stroke="#1A1533" strokeWidth="3" />
          <rect x="40" y="14" width="4" height="4" rx="1" fill="#1A1533" />
          <path d="M22 26H38V44H22V36H12V28H22V26Z" fill="#A3E635" stroke="#1A1533" strokeWidth="3" strokeLinejoin="round" />
          <rect x="22" y="44" width="6" height="10" rx="2" fill="#84CC16" stroke="#1A1533" strokeWidth="2.8" />
          <rect x="32" y="44" width="6" height="10" rx="2" fill="#84CC16" stroke="#1A1533" strokeWidth="2.8" />
          <rect x="50" y="34" width="6" height="20" rx="2" fill="#22C55E" stroke="#1A1533" strokeWidth="2.6" />
        </svg>
      );

    case 'captcha-duel':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="7" y="14" width="50" height="36" rx="10" fill="#F472B6" stroke="#1A1533" strokeWidth="3.2" />
          <rect x="11" y="18" width="42" height="28" rx="6" fill="#1A1533" />
          <path d="M13 38L51 24" stroke="#FFC947" strokeWidth="2.4" strokeDasharray="4 3" />
          <text x="32" y="38" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="900" fontFamily="Rubik, sans-serif" transform="rotate(-7 32 32)">7K9X</text>
        </svg>
      );

    case 'pictionary':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="8" y="12" width="40" height="40" rx="8" fill="#FFF7ED" stroke="#1A1533" strokeWidth="3.2" />
          <path d="M15 39C20 26 26 24 30 33C33 40 39 24 42 22" stroke="#FB923C" strokeWidth="4" strokeLinecap="round" />
          <path d="M40 44L55 17L49 13L34 40L33 48L40 44Z" fill="#FFC947" stroke="#1A1533" strokeWidth="3" strokeLinejoin="round" />
        </svg>
      );

    case 'blackjack':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <g transform="rotate(-10 24 34)">
            <rect x="10" y="12" width="28" height="40" rx="6" fill="#FFFFFF" stroke="#1A1533" strokeWidth="3" />
            <text x="24" y="36" textAnchor="middle" fill="#1A1533" fontSize="16" fontWeight="900" fontFamily="Rubik, sans-serif">A♠</text>
          </g>
          <g transform="rotate(10 40 34)">
            <rect x="26" y="12" width="28" height="40" rx="6" fill="#FFF1F2" stroke="#1A1533" strokeWidth="3" />
            <text x="40" y="36" textAnchor="middle" fill="#EF4444" fontSize="15" fontWeight="900" fontFamily="Rubik, sans-serif">21</text>
          </g>
        </svg>
      );

    case 'poker':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="24" fill="#10B981" stroke="#1A1533" strokeWidth="3.4" />
          <circle cx="32" cy="32" r="17" fill="#064E3B" stroke="#FFFFFF" strokeWidth="2.8" strokeDasharray="6 5" />
          <text x="32" y="38" textAnchor="middle" fill="#FFC947" fontSize="20" fontWeight="900" fontFamily="Rubik, sans-serif">♠</text>
        </svg>
      );

    case 'mines':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="8" y="8" width="22" height="22" rx="6" fill="#22D3EE" stroke="#1A1533" strokeWidth="3" />
          <path d="M19 13L25 19L19 25L13 19L19 13Z" fill="#FFFFFF" />
          <rect x="34" y="8" width="22" height="22" rx="6" fill="#242044" stroke="#1A1533" strokeWidth="3" />
          <rect x="8" y="34" width="22" height="22" rx="6" fill="#242044" stroke="#1A1533" strokeWidth="3" />
          <rect x="34" y="34" width="22" height="22" rx="6" fill="#FF5C8A" stroke="#1A1533" strokeWidth="3" />
          <circle cx="45" cy="45" r="6" fill="#1A1533" />
          <circle cx="48" cy="41" r="2" fill="#FFC947" />
        </svg>
      );

    case 'rocket-crash':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M46 10C35 12 25 22 21 34L30 43C42 39 52 29 54 18L46 10Z" fill="#F59E0B" stroke="#1A1533" strokeWidth="3.2" strokeLinejoin="round" />
          <circle cx="39" cy="25" r="5" fill="#E0F2FE" stroke="#1A1533" strokeWidth="2.4" />
          <path d="M21 34L12 36L18 42M30 43L28 52L22 46" stroke="#1A1533" strokeWidth="3" strokeLinejoin="round" />
          <path d="M18 42L10 54L22 46Z" fill="#EF4444" stroke="#1A1533" strokeWidth="2.6" strokeLinejoin="round" />
        </svg>
      );

    case 'song-blitz':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="24" fill="#1DB954" stroke="#1A1533" strokeWidth="3.4" />
          <path d="M26 42V22L44 18V38" stroke="#1A1533" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="22" cy="43" r="5" fill="#FFFFFF" stroke="#1A1533" strokeWidth="2.8" />
          <circle cx="40" cy="39" r="5" fill="#FFFFFF" stroke="#1A1533" strokeWidth="2.8" />
        </svg>
      );

    case 'higher-lower':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M22 10L36 28H8L22 10Z" fill="#2CEAA3" stroke="#1A1533" strokeWidth="3.2" strokeLinejoin="round" />
          <rect x="17" y="26" width="10" height="14" rx="2" fill="#2CEAA3" stroke="#1A1533" strokeWidth="3" />
          <path d="M42 54L56 36H28L42 54Z" fill="#F97316" stroke="#1A1533" strokeWidth="3.2" strokeLinejoin="round" />
          <rect x="37" y="24" width="10" height="14" rx="2" fill="#F97316" stroke="#1A1533" strokeWidth="3" />
        </svg>
      );

    case 'color-match':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="14" fill="#EF4444" stroke="#1A1533" strokeWidth="3" opacity="0.9" />
          <circle cx="40" cy="24" r="14" fill="#3B82F6" stroke="#1A1533" strokeWidth="3" opacity="0.9" />
          <circle cx="32" cy="40" r="14" fill="#22C55E" stroke="#1A1533" strokeWidth="3" opacity="0.9" />
          <circle cx="32" cy="30" r="6" fill="#FFFFFF" stroke="#1A1533" strokeWidth="2.4" />
        </svg>
      );

    case 'gartic-phone':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="8" y="10" width="32" height="24" rx="8" fill="#8B5CF6" stroke="#1A1533" strokeWidth="3.2" />
          <path d="M16 19H32M16 25H26" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          <rect x="24" y="30" width="32" height="24" rx="8" fill="#FFC947" stroke="#1A1533" strokeWidth="3.2" />
          <path d="M31 46C35 37 40 37 43 43C45 47 49 38 51 37" stroke="#1A1533" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );

    case 'bluff-box':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="8" y="12" width="48" height="36" rx="10" fill="#F43F5E" stroke="#1A1533" strokeWidth="3.2" />
          <path d="M18 48L14 57L27 48" fill="#F43F5E" stroke="#1A1533" strokeWidth="3.2" strokeLinejoin="round" />
          <circle cx="24" cy="27" r="4" fill="#FFFFFF" stroke="#1A1533" strokeWidth="2.4" />
          <circle cx="40" cy="27" r="4" fill="#FFFFFF" stroke="#1A1533" strokeWidth="2.4" />
          <path d="M22 38C27 33 37 33 42 38" stroke="#FFC947" strokeWidth="3.6" strokeLinecap="round" />
        </svg>
      );

    case 'vibe-check':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M8 46A24 24 0 0 1 56 46Z" fill="#06B6D4" stroke="#1A1533" strokeWidth="3.2" strokeLinejoin="round" />
          <path d="M24 24L32 46L40 24A24 24 0 0 0 24 24Z" fill="#FFC947" stroke="#1A1533" strokeWidth="2.5" />
          <path d="M32 46L44 19" stroke="#FF5C8A" strokeWidth="4" strokeLinecap="round" />
          <circle cx="32" cy="46" r="5" fill="#FFFFFF" stroke="#1A1533" strokeWidth="3" />
        </svg>
      );

    case 'trivia-showdown':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="24" fill="#EAB308" stroke="#1A1533" strokeWidth="3.4" />
          <path d="M25 25C25 20.5 28 18 32.5 18C37 18 40 20.5 40 24.5C40 28 36 29.5 34 31.5C32.8 32.7 32.5 34 32.5 36" stroke="#1A1533" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="32.5" cy="44" r="3" fill="#1A1533" />
        </svg>
      );

    case 'knockout-arena':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="24" fill="#34163F" stroke="#C026D3" strokeWidth="3.4" />
          <circle cx="24" cy="34" r="9" fill="#4EA8FF" stroke="#1A1533" strokeWidth="3" />
          <circle cx="42" cy="26" r="9" fill="#FF5C8A" stroke="#1A1533" strokeWidth="3" />
          <path d="M31 28L35 32M35 28L31 32" stroke="#FFC947" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
  }
}
