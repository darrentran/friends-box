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
  }
}
