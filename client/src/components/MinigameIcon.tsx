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
    case 'trivia-blitz':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Comic speed sparks */}
          <path d="M12 19L19 23M10 34L17 34M49 17L55 12M47 45L54 49" stroke="#FFE066" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M51 28L53 31L56 32L53 33L51 36L49 33L46 32L49 31Z" fill="#FFF4B8" />
          <circle cx="15" cy="46" r="2.6" fill="#FFC947" />
          {/* 3D shadow bolt */}
          <path
            d="M38 9L18 35H32L27 57L50 28H36L38 9Z"
            fill="#E07B00"
            stroke="#1A1533"
            strokeWidth="3.4"
            strokeLinejoin="round"
          />
          {/* Bright main bolt */}
          <path
            d="M36 7L16 33H30L25 55L47 26H34L36 7Z"
            fill="#FFD447"
            stroke="#1A1533"
            strokeWidth="3.4"
            strokeLinejoin="round"
          />
          {/* Glossy highlight */}
          <path d="M32 14L22 29H29" stroke="#FFF8D1" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'sketch-mash':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Playful paint splatters behind brush */}
          <circle cx="17" cy="20" r="4.5" fill="#FF8CA8" opacity="0.85" />
          <circle cx="11" cy="28" r="2.5" fill="#FFE066" />
          <circle cx="48" cy="48" r="5" fill="#4EA8FF" opacity="0.85" />
          <circle cx="54" cy="40" r="2.4" fill="#2CEAA3" />
          <path d="M11 49C16 42 22 44 25 49C28 54 19 58 13 55C10 53 9 51 11 49Z" fill="#FFC947" stroke="#1A1533" strokeWidth="2.8" />
          {/* Paintbrush handle */}
          <path
            d="M52 10C55 13 55 17 51 21L33 39L25 31L43 13C47 9 50 8 52 10Z"
            fill="#FF7A45"
            stroke="#1A1533"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path d="M47 14L33 28" stroke="#FFB68F" strokeWidth="2.5" strokeLinecap="round" />
          {/* Metal ferrule */}
          <path
            d="M25 31L33 39L28 44L20 36L25 31Z"
            fill="#DCE7F5"
            stroke="#1A1533"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Paint-dipped bristles */}
          <path
            d="M20 36L28 44C26 49 20 53 12 52C14 45 15 39 20 36Z"
            fill="#4B2F2A"
            stroke="#1A1533"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M17 44C19 46 21 48 20 50C17 52 14 52 12 52C13 48 14 45 17 44Z"
            fill="#FF5C8A"
          />
        </svg>
      );

    case 'hot-takes':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Speech bubble body */}
          <path
            d="M32 10C18 10 8 20 8 32C8 38.5 11.2 44.3 16.5 48.2L13 57L24.5 52.8C26.9 53.6 29.4 54 32 54C46 54 56 44 56 32C56 20 46 10 32 10Z"
            fill="#C77DFF"
            stroke="#1A1533"
            strokeWidth="3.4"
            strokeLinejoin="round"
          />
          {/* Inner dark contrast glow */}
          <ellipse cx="32" cy="33" rx="17" ry="15" fill="#9D4EDD" opacity="0.55" />
          {/* Outer spicy flame */}
          <path
            d="M34 15C34 22 25 24 23 32C21.5 38 26 45 33 45C40 45 45 39 44 31C43.2 25 39 21 37.5 18.5C37 22 35 24 33 24C34.8 20.5 35.5 17.5 34 15Z"
            fill="#FF5733"
            stroke="#1A1533"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Inner golden flame */}
          <path
            d="M33 26C31 30 28 32 28 36.5C28 40 30.5 42.5 33.5 42.5C36.8 42.5 39 39.8 39 36.2C39 33 36.5 30 35 28.5C34.6 30.5 33.6 31.4 32.8 31.4C33.4 29.5 33.5 27.6 33 26Z"
            fill="#FFD447"
          />
          {/* Flying ember dots */}
          <circle cx="21" cy="21" r="2.2" fill="#FFE066" />
          <circle cx="46" cy="20" r="2" fill="#FF8A3D" />
        </svg>
      );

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
  }
}
