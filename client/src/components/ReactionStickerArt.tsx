export type ReactionStickerId =
  | 'fire'
  | 'laugh'
  | 'dead'
  | 'clap'
  | 'mindblown'
  | 'money'
  | 'crown'
  | 'sus';

export interface ReactionStickerMeta {
  id: ReactionStickerId;
  label: string;
  bg: string;
}

export const REACTION_STICKERS: readonly ReactionStickerMeta[] = [
  { id: 'fire', label: 'Hype', bg: '#FF6B35' },
  { id: 'laugh', label: 'LMFAO', bg: '#FFC947' },
  { id: 'dead', label: "I'm Dead", bg: '#A970FF' },
  { id: 'clap', label: 'GG', bg: '#2CEAA3' },
  { id: 'mindblown', label: 'Mind Blown', bg: '#FF5C8A' },
  { id: 'money', label: 'Big Money', bg: '#10B981' },
  { id: 'crown', label: 'GOAT', bg: '#38BDF8' },
  { id: 'sus', label: 'Sus', bg: '#6366F1' },
] as const;

export const REACTION_STICKER_MAP: Record<ReactionStickerId, ReactionStickerMeta> =
  Object.fromEntries(REACTION_STICKERS.map((s) => [s.id, s])) as Record<
    ReactionStickerId,
    ReactionStickerMeta
  >;

export function isReactionStickerId(value: string): value is ReactionStickerId {
  return value in REACTION_STICKER_MAP;
}

interface ReactionStickerArtProps {
  stickerId: ReactionStickerId;
  size?: number;
  className?: string;
}

/**
 * Custom cartoon arcade reaction stickers styled to match AvatarArt
 * (#1A1432 chunky comic ink, glossy radial badge highlights, expressive faces & props).
 */
export function ReactionStickerArt({
  stickerId,
  size = 36,
  className = '',
}: ReactionStickerArtProps) {
  const meta = REACTION_STICKER_MAP[stickerId] ?? REACTION_STICKER_MAP.fire;

  return (
    <div
      className={`relative inline-flex items-center justify-center overflow-hidden select-none shrink-0 ${className}`}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 30% 25%, #ffffff66, transparent 58%), ${meta.bg}`,
      }}
      aria-label={meta.label}
    >
      <svg viewBox="0 0 64 64" width={size} height={size} fill="none" aria-hidden="true">
        {renderStickerSvg(stickerId)}
      </svg>
    </div>
  );
}

function renderStickerSvg(id: ReactionStickerId) {
  const ink = '#1A1432';

  switch (id) {
    case 'fire':
      return (
        <>
          <path
            d="M32 7C36 16 46 21 48 33C50 45 43 56 32 56C21 56 14 46 16 34C17.5 25 22 22 24 16C25 20 27 21 28 19C29 14 30 10 32 7Z"
            fill="#FF922B"
            stroke={ink}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d="M32 23C36 29 41 33 41 41C41 48 37 53 32 53C27 53 23 48 23 41C23 35 28 30 32 23Z"
            fill="#FFE066"
            stroke={ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <rect
            x="20"
            y="34"
            width="10.5"
            height="6.8"
            rx="2.6"
            fill="#1F243D"
            stroke={ink}
            strokeWidth="2.1"
          />
          <rect
            x="33.5"
            y="34"
            width="10.5"
            height="6.8"
            rx="2.6"
            fill="#1F243D"
            stroke={ink}
            strokeWidth="2.1"
          />
          <path d="M30.5 36.8H33.5" stroke={ink} strokeWidth="2.4" />
          <path
            d="M22.5 39L25.5 35.8M36 39L39 35.8"
            stroke="#74E8FF"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M27.5 45.5Q32 49.5 36.5 45.5"
            stroke={ink}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="13" cy="18" r="2.6" fill="#FFE066" stroke={ink} strokeWidth="1.8" />
          <circle cx="51" cy="21" r="2.2" fill="#FFE066" stroke={ink} strokeWidth="1.8" />
        </>
      );

    case 'laugh':
      return (
        <>
          <circle cx="32" cy="33" r="21" fill="#FFE066" stroke={ink} strokeWidth="2.8" />
          <ellipse cx="18" cy="36" rx="3.4" ry="2" fill="#FF85A1" opacity="0.75" />
          <ellipse cx="46" cy="36" rx="3.4" ry="2" fill="#FF85A1" opacity="0.75" />
          <path
            d="M19 25L26 28.5L19 32"
            stroke={ink}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M45 25L38 28.5L45 32"
            stroke={ink}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15 31C9 33 7 39 10.5 42C14 45 18 40 15 31Z"
            fill="#4EA8FF"
            stroke={ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M49 31C55 33 57 39 53.5 42C50 45 46 40 49 31Z"
            fill="#4EA8FF"
            stroke={ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M21 37.5C23 49 41 49 43 37.5Z"
            fill="#591F38"
            stroke={ink}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="24.5" y="38.2" width="15" height="3.2" rx="1.2" fill="#FFFFFF" />
          <ellipse cx="32" cy="45.2" rx="5.2" ry="2.6" fill="#FF6B9D" />
        </>
      );

    case 'dead':
      return (
        <>
          <path
            d="M15 30C15 18 22 12 32 12C42 12 49 18 49 30C49 37 45 41 42 43V49C42 52 39 54 36 54H28C25 54 22 52 22 49V43C19 41 15 37 15 30Z"
            fill="#F8FAFC"
            stroke={ink}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M20 27L27 34M27 27L20 34" stroke={ink} strokeWidth="3" strokeLinecap="round" />
          <path d="M37 27L44 34M44 27L37 34" stroke={ink} strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="32" cy="39" rx="2.6" ry="3.2" fill={ink} />
          <path d="M27 46V53M32 46V53M37 46V53" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
          <path
            d="M35 47C35 53 41 55 42 50C42.5 47.5 39 46 35 47Z"
            fill="#FF6B9D"
            stroke={ink}
            strokeWidth="2"
          />
          <circle cx="52" cy="14" r="3" fill="#E9D5FF" stroke={ink} strokeWidth="1.8" />
        </>
      );

    case 'clap':
      return (
        <>
          <path
            d="M24 14L27 8M32 12V6M40 14L37 8"
            stroke="#FFE066"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M13 36L24 20C26 17 30 19 29 22L24 31L33 21C35 19 38 21 36 24L29 34L36 27C38 25 41 28 38 31L26 46C22 50 15 48 13 42C12 39 12 37 13 36Z"
            fill="#FFD166"
            stroke={ink}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path
            d="M51 39L40 22C38 19 34 21 35 24L40 33L31 24C29 22 26 24 28 27L35 37L28 31C26 29 24 32 26 35L38 49C42 53 49 51 51 45C52 42 52 40 51 39Z"
            fill="#FFE8A3"
            stroke={ink}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path
            d="M48 16L53 12M51 22H56"
            stroke="#FFFFFF"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </>
      );

    case 'mindblown':
      return (
        <>
          <path
            d="M15 24C13 17 19 11 25 13C27 7 37 7 39 13C45 11 51 17 49 24C53 26 53 33 47 35H17C11 33 11 26 15 24Z"
            fill="#FF922B"
            stroke={ink}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M22 26C21 20 26 16 32 16C38 16 43 20 42 26Z" fill="#FFE066" />
          <path
            d="M18 35H46C46 47 40 54 32 54C24 54 18 47 18 35Z"
            fill="#FFD166"
            stroke={ink}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <circle cx="26" cy="42" r="2.8" fill={ink} />
          <circle cx="38" cy="42" r="2.8" fill={ink} />
          <circle cx="27" cy="41" r="1" fill="#FFFFFF" />
          <circle cx="39" cy="41" r="1" fill="#FFFFFF" />
          <ellipse cx="32" cy="48.5" rx="3.4" ry="3.8" fill="#591F38" stroke={ink} strokeWidth="2" />
          <circle cx="11" cy="14" r="2.4" fill="#4EA8FF" stroke={ink} strokeWidth="1.6" />
          <circle cx="53" cy="13" r="2.6" fill="#2CEAA3" stroke={ink} strokeWidth="1.6" />
        </>
      );

    case 'money':
      return (
        <>
          <path
            d="M16 30C8 24 6 16 12 15C16 14 20 19 22 24Z"
            fill="#FFFFFF"
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M48 30C56 24 58 16 52 15C48 14 44 19 42 24Z"
            fill="#FFFFFF"
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect
            x="14"
            y="25"
            width="36"
            height="24"
            rx="5"
            fill="#2CEAA3"
            stroke={ink}
            strokeWidth="2.8"
          />
          <rect
            x="18"
            y="29"
            width="28"
            height="16"
            rx="3"
            fill="#A7F7D8"
            stroke={ink}
            strokeWidth="1.8"
          />
          <rect x="27" y="25" width="10" height="24" fill="#FFC947" stroke={ink} strokeWidth="2.2" />
          <text
            x="32"
            y="42"
            textAnchor="middle"
            fill={ink}
            fontSize="14"
            fontWeight="900"
          >
            $
          </text>
          <path
            d="M32 10L34 15L39 17L34 19L32 24L30 19L25 17L30 15Z"
            fill="#FFE066"
            stroke={ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </>
      );

    case 'crown':
      return (
        <>
          <path
            d="M12 47L9 21L22 31L32 14L42 31L55 21L52 47Z"
            fill="#FFC947"
            stroke={ink}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <rect
            x="12"
            y="43"
            width="40"
            height="8"
            rx="3"
            fill="#FF9F1C"
            stroke={ink}
            strokeWidth="2.6"
          />
          <circle cx="9" cy="19" r="3.4" fill="#FFE066" stroke={ink} strokeWidth="2.2" />
          <circle cx="32" cy="12" r="4" fill="#FFE066" stroke={ink} strokeWidth="2.2" />
          <circle cx="55" cy="19" r="3.4" fill="#FFE066" stroke={ink} strokeWidth="2.2" />
          <circle cx="32" cy="34" r="4.2" fill="#FF5C8A" stroke={ink} strokeWidth="2" />
          <circle cx="20" cy="37" r="3" fill="#4EA8FF" stroke={ink} strokeWidth="1.8" />
          <circle cx="44" cy="37" r="3" fill="#2CEAA3" stroke={ink} strokeWidth="1.8" />
        </>
      );

    case 'sus':
      return (
        <>
          <ellipse cx="22" cy="33" rx="12" ry="15" fill="#FFFFFF" stroke={ink} strokeWidth="2.8" />
          <ellipse cx="44" cy="33" rx="12" ry="15" fill="#FFFFFF" stroke={ink} strokeWidth="2.8" />
          <circle cx="27.5" cy="34" r="5.6" fill={ink} />
          <circle cx="49.5" cy="34" r="5.6" fill={ink} />
          <circle cx="29" cy="31.5" r="1.8" fill="#FFFFFF" />
          <circle cx="51" cy="31.5" r="1.8" fill="#FFFFFF" />
          <path d="M12 20L32 24" stroke={ink} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M35 23L55 18" stroke={ink} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M26 52Q32 49 38 52" stroke="#FFE066" strokeWidth="2.6" strokeLinecap="round" />
        </>
      );
  }
}
