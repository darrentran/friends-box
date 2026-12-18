import { AVATAR_MAP, type AvatarId } from '@friends-box/shared';

interface AvatarArtProps {
  avatarId: AvatarId;
  size?: number;
  className?: string;
}

/**
 * 16 expressive, silly, detailed cartoon character avatars with accessories
 * inspired by the Friends Box Dark Party Arcade mockups.
 */
export function AvatarArt({ avatarId, size = 56, className = '' }: AvatarArtProps) {
  const meta = AVATAR_MAP[avatarId] ?? AVATAR_MAP.fox;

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
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        aria-hidden="true"
      >
        {renderCharacter(avatarId)}
      </svg>
    </div>
  );
}

function renderCharacter(id: AvatarId) {
  const ink = '#1A1432';
  switch (id) {
    case 'fox':
      // DJ Fox with chunky yellow/navy headphones + happy tongue-out grin
      return (
        <>
          {/* Headphone band */}
          <path d="M12 36C12 18 20 12 32 12C44 12 52 18 52 36" stroke="#36315E" strokeWidth="4.2" strokeLinecap="round" />
          {/* Ears */}
          <path d="M15 26L18 10L29 20Z" fill="#FF7E3B" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M18.5 22L20 14L26 20Z" fill="#FFE7CC" />
          <path d="M49 26L46 10L35 20Z" fill="#FF7E3B" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M45.5 22L44 14L38 20Z" fill="#FFE7CC" />
          {/* Head */}
          <ellipse cx="32" cy="39" rx="19" ry="16" fill="#FF7E3B" stroke={ink} strokeWidth="2.6" />
          {/* Cheek fur cream */}
          <path d="M13 40C18 33 25 36 32 44C39 36 46 33 51 40C48 50 40 55 32 55C24 55 16 50 13 40Z" fill="#FFF7EC" />
          {/* Chunky DJ earcups */}
          <rect x="7" y="30" width="7.5" height="14" rx="3.5" fill="#FFC947" stroke={ink} strokeWidth="2.4" />
          <rect x="49.5" y="30" width="7.5" height="14" rx="3.5" fill="#FFC947" stroke={ink} strokeWidth="2.4" />
          <rect x="12.5" y="32" width="3" height="10" rx="1.5" fill="#36315E" />
          <rect x="48.5" y="32" width="3" height="10" rx="1.5" fill="#36315E" />
          {/* Happy squinting eyes & cheeks */}
          <path d="M21 35Q24.5 30.5 28 35" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M36 35Q39.5 30.5 43 35" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
          <ellipse cx="20" cy="40" rx="3" ry="1.8" fill="#FF85A1" opacity="0.7" />
          <ellipse cx="44" cy="40" rx="3" ry="1.8" fill="#FF85A1" opacity="0.7" />
          {/* Nose & happy open mouth + tongue */}
          <ellipse cx="32" cy="39.5" rx="3.2" ry="2.2" fill={ink} />
          <path d="M26.5 43.5C28 49 36 49 37.5 43.5Z" fill="#591F38" stroke={ink} strokeWidth="2" strokeLinejoin="round" />
          <ellipse cx="32" cy="47.2" rx="3.2" ry="2" fill="#FF6B9D" />
        </>
      );

    case 'bear':
      // Cozy Bear with striped knit beanie + pom-pom + goofy toothy grin
      return (
        <>
          {/* Ears */}
          <circle cx="15" cy="28" r="6.5" fill="#4E9BF5" stroke={ink} strokeWidth="2.6" />
          <circle cx="49" cy="28" r="6.5" fill="#4E9BF5" stroke={ink} strokeWidth="2.6" />
          {/* Head */}
          <circle cx="32" cy="39" r="18" fill="#4E9BF5" stroke={ink} strokeWidth="2.6" />
          {/* Striped knit beanie */}
          <circle cx="32" cy="9.5" r="4.5" fill="#E3F2FF" stroke={ink} strokeWidth="2.4" />
          <path d="M15 26C16 14 23 11 32 11C41 11 48 14 49 26Z" fill="#2E5DA8" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M17.5 20.5H46.5" stroke="#89C4FF" strokeWidth="3.2" strokeLinecap="round" />
          <rect x="13" y="23.5" width="38" height="6.5" rx="3.2" fill="#6BB8FF" stroke={ink} strokeWidth="2.4" />
          <path d="M21 24V29.5M28 24V29.5M36 24V29.5M43 24V29.5" stroke={ink} strokeWidth="1.6" opacity="0.45" />
          {/* Snout */}
          <ellipse cx="32" cy="45" rx="9.5" ry="7.2" fill="#E6F4FF" stroke={ink} strokeWidth="2" />
          {/* Goofy sparkle eyes */}
          <circle cx="24" cy="36" r="3" fill={ink} />
          <circle cx="40" cy="36" r="3" fill={ink} />
          <circle cx="25" cy="34.8" r="1.1" fill="#FFFFFF" />
          <circle cx="41" cy="34.8" r="1.1" fill="#FFFFFF" />
          <ellipse cx="18.5" cy="41.5" rx="2.8" ry="1.7" fill="#FF85A1" opacity="0.65" />
          <ellipse cx="45.5" cy="41.5" rx="2.8" ry="1.7" fill="#FF85A1" opacity="0.65" />
          {/* Nose & happy mouth */}
          <ellipse cx="32" cy="41.8" rx="3.6" ry="2.4" fill={ink} />
          <path d="M27.5 46.2C29 50 35 50 36.5 46.2Z" fill="#591F38" stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
          <rect x="30.2" y="46.2" width="3.6" height="2" rx="0.6" fill="#FFFFFF" />
        </>
      );

    case 'frog':
      // Cool Frog wearing reflective sunglasses + giant cheeky grin
      return (
        <>
          {/* Eye bumps */}
          <circle cx="21" cy="21" r="8.5" fill="#52D674" stroke={ink} strokeWidth="2.6" />
          <circle cx="43" cy="21" r="8.5" fill="#52D674" stroke={ink} strokeWidth="2.6" />
          {/* Head */}
          <ellipse cx="32" cy="40" rx="21" ry="16" fill="#52D674" stroke={ink} strokeWidth="2.6" />
          <ellipse cx="32" cy="47" rx="14" ry="7.5" fill="#C4F9CE" />
          {/* Cool sunglasses */}
          <rect x="11" y="18" width="18" height="12.5" rx="4.5" fill="#1F243D" stroke={ink} strokeWidth="2.5" />
          <rect x="35" y="18" width="18" height="12.5" rx="4.5" fill="#1F243D" stroke={ink} strokeWidth="2.5" />
          <path d="M29 22.5H35" stroke={ink} strokeWidth="3.2" />
          {/* Glare streaks on shades */}
          <path d="M15 27L21 20.5M20 27.5L24.5 22.5" stroke="#8BE9FD" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
          <path d="M39 27L45 20.5M44 27.5L48.5 22.5" stroke="#8BE9FD" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
          {/* Blush & giant happy open grin */}
          <ellipse cx="16.5" cy="40" rx="3.4" ry="2" fill="#FF85A1" opacity="0.7" />
          <ellipse cx="47.5" cy="40" rx="3.4" ry="2" fill="#FF85A1" opacity="0.7" />
          <path d="M21 39.5C24 49 40 49 43 39.5Z" fill="#591F38" stroke={ink} strokeWidth="2.4" strokeLinejoin="round" />
          <ellipse cx="32" cy="45.2" rx="6" ry="2.6" fill="#FF6B8B" />
        </>
      );

    case 'cat':
      // Silly Cat with happy ^ ^ eyes, tiny poking fang, whiskers & coral bell collar
      return (
        <>
          <path d="M14 27L16 10L28 20Z" fill="#B57BFF" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M17.5 23L18.5 14L25 20Z" fill="#FFB3D1" />
          <path d="M50 27L48 10L36 20Z" fill="#B57BFF" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M46.5 23L45.5 14L39 20Z" fill="#FFB3D1" />
          {/* Head */}
          <ellipse cx="32" cy="37" rx="19" ry="16" fill="#B57BFF" stroke={ink} strokeWidth="2.6" />
          {/* Forehead stripes */}
          <path d="M32 21V26M27 22L28.5 26M37 22L35.5 26" stroke="#7A44C4" strokeWidth="2.4" strokeLinecap="round" />
          {/* Happy eyes */}
          <path d="M20 35Q24 30 28 35" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M36 35Q40 30 44 35" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
          <ellipse cx="18.5" cy="39.5" rx="3" ry="1.8" fill="#FF85A1" opacity="0.75" />
          <ellipse cx="45.5" cy="39.5" rx="3" ry="1.8" fill="#FF85A1" opacity="0.75" />
          {/* Nose, goofy mouth & tiny fang */}
          <polygon points="29.5,38 34.5,38 32,41" fill="#FF79A8" />
          <path d="M26 42.5Q29 45.5 32 42.5Q35 45.5 38 42.5" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
          <polygon points="35.2,43.5 37.8,43.5 36.8,47.2" fill="#FFFFFF" stroke={ink} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Whiskers */}
          <path d="M9 36H16M9 41H16M48 36H55M48 41H55" stroke={ink} strokeWidth="2" strokeLinecap="round" />
          {/* Collar + golden bell */}
          <path d="M20 51.5Q32 55.5 44 51.5" stroke="#FF5C8A" strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="32" cy="54.5" r="3.6" fill="#FFC947" stroke={ink} strokeWidth="2" />
        </>
      );

    case 'koala':
      // Chill Koala with giant fuzzy ears chomping an eucalyptus leaf
      return (
        <>
          <circle cx="13" cy="31" r="10.5" fill="#F2C85B" stroke={ink} strokeWidth="2.6" />
          <circle cx="51" cy="31" r="10.5" fill="#F2C85B" stroke={ink} strokeWidth="2.6" />
          <circle cx="13" cy="31" r="5.5" fill="#FFF7D6" />
          <circle cx="51" cy="31" r="5.5" fill="#FFF7D6" />
          <circle cx="32" cy="36" r="17.5" fill="#F9DB7A" stroke={ink} strokeWidth="2.6" />
          {/* Sleepy chill eyes */}
          <circle cx="23.5" cy="33.5" r="2.8" fill={ink} />
          <circle cx="40.5" cy="33.5" r="2.8" fill={ink} />
          <path d="M20 31.2H27M37 31.2H44" stroke="#F9DB7A" strokeWidth="2.5" />
          <path d="M20 31.5H27M37 31.5H44" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="19" cy="39.5" rx="2.8" ry="1.7" fill="#FF85A1" opacity="0.65" />
          <ellipse cx="45" cy="39.5" rx="2.8" ry="1.7" fill="#FF85A1" opacity="0.65" />
          {/* Big shiny nose */}
          <ellipse cx="32" cy="39" rx="4.8" ry="6.2" fill="#3B3152" stroke={ink} strokeWidth="2.2" />
          <ellipse cx="30.5" cy="36.5" rx="1.4" ry="2.2" fill="#FFFFFF" opacity="0.45" />
          {/* Eucalyptus leaf in mouth */}
          <path d="M28 47Q32 49.5 36 47" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M35 47.5L46 43.5" stroke="#2D7A4D" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="46.5" cy="42.8" rx="5.5" ry="3.2" transform="rotate(-22 46.5 42.8)" fill="#52D674" stroke={ink} strokeWidth="2" />
        </>
      );

    case 'panda':
      // Cheeky Panda munching a bamboo sprig with starry sparkle eyes
      return (
        <>
          <circle cx="16" cy="18" r="7.5" fill="#2A2442" stroke={ink} strokeWidth="2.4" />
          <circle cx="48" cy="18" r="7.5" fill="#2A2442" stroke={ink} strokeWidth="2.4" />
          <circle cx="32" cy="37" r="19" fill="#FFFFFF" stroke={ink} strokeWidth="2.6" />
          <ellipse cx="22.5" cy="35" rx="6.2" ry="7.4" transform="rotate(-16 22.5 35)" fill="#2A2442" />
          <ellipse cx="41.5" cy="35" rx="6.2" ry="7.4" transform="rotate(16 41.5 35)" fill="#2A2442" />
          <circle cx="23.5" cy="34" r="2.5" fill="#FFFFFF" />
          <circle cx="40.5" cy="34" r="2.5" fill="#FFFFFF" />
          <circle cx="24.2" cy="33.2" r="1" fill="#4EA8FF" />
          <circle cx="41.2" cy="33.2" r="1" fill="#4EA8FF" />
          <ellipse cx="17" cy="43" rx="3" ry="1.8" fill="#FF85A1" opacity="0.7" />
          <ellipse cx="47" cy="43" rx="3" ry="1.8" fill="#FF85A1" opacity="0.7" />
          <ellipse cx="32" cy="41.5" rx="3.4" ry="2.3" fill={ink} />
          <path d="M27.5 46Q32 49.5 37 45.5" stroke={ink} strokeWidth="2.3" strokeLinecap="round" />
          {/* Bamboo stem + leaf */}
          <path d="M13 48L28 45.5" stroke="#46C96B" strokeWidth="3.2" strokeLinecap="round" />
          <ellipse cx="13" cy="44" rx="5" ry="2.6" transform="rotate(24 13 44)" fill="#74E892" stroke={ink} strokeWidth="1.8" />
        </>
      );

    case 'bunny':
      // Goofy Bunny with one floppy bent ear, buck teeth & star sticker
      return (
        <>
          {/* Standing ear */}
          <ellipse cx="23" cy="17" rx="5.5" ry="12.5" transform="rotate(-8 23 17)" fill="#FFF7FB" stroke={ink} strokeWidth="2.6" />
          <ellipse cx="23" cy="18" rx="2.4" ry="7.5" transform="rotate(-8 23 18)" fill="#FF9AC0" />
          {/* Silly bent floppy ear */}
          <path d="M36 22C38 11 49 10 53 19C55 24 51 29 45 27C41 25.5 39 24 36 22Z" fill="#FFF7FB" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M41 21C43 16 48 16 50 20.5" stroke="#FF9AC0" strokeWidth="3" strokeLinecap="round" />
          {/* Head */}
          <ellipse cx="32" cy="41" rx="18" ry="15.5" fill="#FFF7FB" stroke={ink} strokeWidth="2.6" />
          {/* Big bright eyes */}
          <circle cx="24" cy="38" r="3.2" fill={ink} />
          <circle cx="40" cy="38" r="3.2" fill={ink} />
          <circle cx="25" cy="36.8" r="1.1" fill="#FFFFFF" />
          <circle cx="41" cy="36.8" r="1.1" fill="#FFFFFF" />
          {/* Cheek star sticker */}
          <path d="M44 43L45.2 45L47.5 45.4L45.8 47L46.2 49.2L44 48.1L41.8 49.2L42.2 47L40.5 45.4L42.8 45Z" fill="#FFC947" stroke={ink} strokeWidth="1.2" />
          <ellipse cx="19" cy="43.5" rx="3" ry="1.8" fill="#FF92BA" opacity="0.7" />
          {/* Nose + goofy buck teeth */}
          <polygon points="29.5,42 34.5,42 32,45" fill="#FF6B9D" />
          <rect x="28.5" y="45.8" width="3.5" height="4.8" rx="1" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
          <rect x="32" y="45.8" width="3.5" height="4.8" rx="1" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
        </>
      );

    case 'owl':
      // Nerdy Owl with oversized chunky glasses & slightly goofy eyes
      return (
        <>
          <path d="M14 23L21 13L25 22Z" fill="#D97A3E" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M50 23L43 13L39 22Z" fill="#D97A3E" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <ellipse cx="32" cy="38" rx="19" ry="17.5" fill="#D97A3E" stroke={ink} strokeWidth="2.6" />
          {/* Belly feather scallops */}
          <path d="M23 51Q26 48 29 51Q32 48 35 51Q38 48 41 51" stroke="#FFE2C2" strokeWidth="2.4" strokeLinecap="round" />
          {/* Oversized nerd glasses */}
          <circle cx="22.5" cy="35" r="9" fill="#FFF8EE" stroke="#2D2852" strokeWidth="3.4" />
          <circle cx="41.5" cy="35" r="9" fill="#FFF8EE" stroke="#2D2852" strokeWidth="3.4" />
          <path d="M31.5 34.5H32.5" stroke="#2D2852" strokeWidth="3.6" />
          {/* Slightly goofy wide pupils */}
          <circle cx="24" cy="35.5" r="3.4" fill={ink} />
          <circle cx="40" cy="34" r="3.4" fill={ink} />
          <circle cx="25" cy="34.2" r="1.2" fill="#FFFFFF" />
          <circle cx="41" cy="32.8" r="1.2" fill="#FFFFFF" />
          {/* Glass glare */}
          <path d="M17.5 31L20 29" stroke="#89C4FF" strokeWidth="2" strokeLinecap="round" />
          <path d="M36.5 31L39 29" stroke="#89C4FF" strokeWidth="2" strokeLinecap="round" />
          {/* Beak */}
          <polygon points="28.5,41.5 35.5,41.5 32,48" fill="#FFC947" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
        </>
      );

    case 'octopus':
      // Silly Octo wearing a tiny tilted gold crown + cheeky wink & tongue blep
      return (
        <>
          {/* Tilted crown */}
          <g transform="rotate(-10 32 14)">
            <path d="M23 19L24 10L29 14L32 8L35 14L40 10L41 19Z" fill="#FFC947" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
            <circle cx="32" cy="15.5" r="1.5" fill="#FF5C8A" />
          </g>
          {/* Head & curly tentacles */}
          <circle cx="32" cy="33" r="16.5" fill="#FF5D8F" stroke={ink} strokeWidth="2.6" />
          <path d="M15 44C12 53 20 55 22.5 47.5C24.5 55 31 56 32 48.5C33 56 39.5 55 41.5 47.5C44 55 52 53 49 44" fill="#FF5D8F" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          {/* Shine & suction dots */}
          <ellipse cx="24" cy="24" rx="4" ry="2.2" transform="rotate(-24 24 24)" fill="#FFA8C3" />
          <circle cx="18.5" cy="49" r="1.5" fill="#FFD1E0" />
          <circle cx="45.5" cy="49" r="1.5" fill="#FFD1E0" />
          {/* Wink + open eye */}
          <circle cx="25" cy="33" r="3.2" fill={ink} />
          <circle cx="26" cy="31.8" r="1.1" fill="#FFFFFF" />
          <path d="M36 33Q39.5 29.5 43 33" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
          {/* Goofy blep */}
          <path d="M27.5 39Q32 42 36.5 39" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M31 40.5C31 45 35.8 45 35.8 40.5" fill="#FF92BA" stroke={ink} strokeWidth="1.8" />
        </>
      );

    case 'shiba':
      // Meme Shiba wearing a red bandana, raised eyebrows & happy blep
      return (
        <>
          <path d="M15 26L18 10L29 20Z" fill="#E89B3C" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M49 26L46 10L35 20Z" fill="#E89B3C" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
          <ellipse cx="32" cy="37" rx="19.5" ry="16" fill="#E89B3C" stroke={ink} strokeWidth="2.6" />
          <ellipse cx="32" cy="43" rx="14.5" ry="10" fill="#FFF8EB" />
          {/* Iconic shiba eyebrow dots */}
          <ellipse cx="23.5" cy="28" rx="3" ry="1.8" transform="rotate(-12 23.5 28)" fill="#FFF8EB" />
          <ellipse cx="40.5" cy="28" rx="3" ry="1.8" transform="rotate(12 40.5 28)" fill="#FFF8EB" />
          {/* Side-eye meme pupils */}
          <circle cx="24" cy="34.5" r="3.4" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
          <circle cx="40" cy="34.5" r="3.4" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
          <circle cx="25.2" cy="34.5" r="1.9" fill={ink} />
          <circle cx="41.2" cy="34.5" r="1.9" fill={ink} />
          {/* Nose & happy blep */}
          <ellipse cx="32" cy="39.5" rx="3.3" ry="2.3" fill={ink} />
          <path d="M27.5 43.5Q32 47 36.5 43.5" stroke={ink} strokeWidth="2.3" strokeLinecap="round" />
          <path d="M30 45C30 49 34 49 34 45" fill="#FF6B8B" stroke={ink} strokeWidth="1.6" />
          {/* Red bandana */}
          <path d="M19 49.5L32 58.5L45 49.5Q32 53 19 49.5Z" fill="#FF4D6D" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
        </>
      );

    case 'penguin':
      // Dapper Penguin with a big coral bow tie + starry excited eyes
      return (
        <>
          <ellipse cx="32" cy="36" rx="18" ry="19" fill="#2A3558" stroke={ink} strokeWidth="2.6" />
          <path d="M18 37C18 26 24 22 28 27C30 29 34 29 36 27C40 22 46 26 46 37C46 48 40 54 32 54C24 54 18 48 18 37Z" fill="#FFFFFF" />
          {/* Excited sparkle eyes */}
          <circle cx="24.5" cy="33.5" r="3.2" fill={ink} />
          <circle cx="39.5" cy="33.5" r="3.2" fill={ink} />
          <circle cx="25.5" cy="32.2" r="1.2" fill="#FFFFFF" />
          <circle cx="40.5" cy="32.2" r="1.2" fill="#FFFFFF" />
          <ellipse cx="19.5" cy="39" rx="3" ry="1.8" fill="#FF85A1" opacity="0.75" />
          <ellipse cx="44.5" cy="39" rx="3" ry="1.8" fill="#FF85A1" opacity="0.75" />
          {/* Open happy beak */}
          <polygon points="26.5,38 37.5,38 32,45" fill="#FF9F2E" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Dapper coral bow tie */}
          <polygon points="21,48 32,52.5 21,57" fill="#FF5C8A" stroke={ink} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="43,48 32,52.5 43,57" fill="#FF5C8A" stroke={ink} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="32" cy="52.5" r="3" fill="#FFC947" stroke={ink} strokeWidth="2" />
        </>
      );

    case 'duck':
      // Silly Duck with hair curl, crooked goofy beak & floating bath bubbles
      return (
        <>
          {/* Curly feather tuft */}
          <path d="M29 17C28 9 35 8 36 14C39 10 43 13 39 18" fill="#FFE047" stroke={ink} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          {/* Floating soap bubbles */}
          <circle cx="12" cy="20" r="4.5" fill="#FFFFFF" fillOpacity="0.6" stroke="#4EA8FF" strokeWidth="1.8" />
          <circle cx="52" cy="17" r="3" fill="#FFFFFF" fillOpacity="0.65" stroke="#FF7EDB" strokeWidth="1.6" />
          {/* Head */}
          <circle cx="32" cy="38" r="18.5" fill="#FFE047" stroke={ink} strokeWidth="2.6" />
          {/* Silly mismatched eyes */}
          <circle cx="24" cy="33" r="3.4" fill={ink} />
          <circle cx="40" cy="32" r="2.6" fill={ink} />
          <circle cx="25" cy="31.8" r="1.2" fill="#FFFFFF" />
          <circle cx="40.8" cy="31" r="0.9" fill="#FFFFFF" />
          <ellipse cx="18.5" cy="39" rx="3" ry="1.8" fill="#FF85A1" opacity="0.65" />
          <ellipse cx="45.5" cy="39" rx="3" ry="1.8" fill="#FF85A1" opacity="0.65" />
          {/* Big chunky crooked beak */}
          <ellipse cx="32" cy="43.5" rx="10.5" ry="5.5" transform="rotate(-4 32 43.5)" fill="#FF8A3D" stroke={ink} strokeWidth="2.4" />
          <path d="M24 44Q32 47.5 40 43" stroke={ink} strokeWidth="2" strokeLinecap="round" />
        </>
      );

    case 'dino':
      // Party Dino wearing a polka-dot party hat + goofy overbite fangs
      return (
        <>
          {/* Party hat */}
          <polygon points="24,22 32,6 40,22" fill="#FF5C8A" stroke={ink} strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="32" cy="6" r="3.2" fill="#FFC947" stroke={ink} strokeWidth="2" />
          <circle cx="30" cy="16" r="1.6" fill="#FFE066" />
          <circle cx="35" cy="18.5" r="1.5" fill="#2CEAA3" />
          {/* Back spikes */}
          <path d="M13 31L8 34L13 38M14 41L9 44L14 47" fill="#25A856" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Head */}
          <rect x="14" y="21" width="37" height="33" rx="16" fill="#46D97C" stroke={ink} strokeWidth="2.6" />
          {/* Cute spots */}
          <circle cx="20" cy="28" r="2.2" fill="#25A856" opacity="0.55" />
          <circle cx="44" cy="27" r="2.5" fill="#25A856" opacity="0.55" />
          {/* Eyes */}
          <circle cx="24" cy="34" r="3.3" fill={ink} />
          <circle cx="40" cy="34" r="3.3" fill={ink} />
          <circle cx="25" cy="32.8" r="1.2" fill="#FFFFFF" />
          <circle cx="41" cy="32.8" r="1.2" fill="#FFFFFF" />
          {/* Goofy overbite grin */}
          <path d="M21 43.5Q32 46 44 43.5" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
          <polygon points="25,44.2 28.5,49.5 31.5,44.8" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="34.5,44.8 38,49.5 41,44.2" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
        </>
      );

    case 'ghost':
      // Silly Ghost with sparkly stars & huge goofy sideways tongue blep
      return (
        <>
          <path d="M11 17L12.5 20L15.5 21.5L12.5 23L11 26L9.5 23L6.5 21.5L9.5 20Z" fill="#FFC947" />
          <circle cx="53" cy="21" r="2.6" fill="#FF7EDB" />
          {/* Ghost body */}
          <path
            d="M15 34C15 21 22.5 14 32 14C41.5 14 49 21 49 34V52L43 47L37.5 52.5L32 47L26.5 52.5L21 47L15 52V34Z"
            fill="#FFFFFF"
            stroke={ink}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Subtle lilac belly shadow */}
          <path d="M18 46Q32 43 46 46" stroke="#DDD6FE" strokeWidth="3" strokeLinecap="round" />
          {/* Goofy mismatched eyes */}
          <circle cx="24.5" cy="31" r="4" fill={ink} />
          <circle cx="39.5" cy="31.5" r="3" fill={ink} />
          <circle cx="25.8" cy="29.5" r="1.4" fill="#FFFFFF" />
          <circle cx="40.3" cy="30.5" r="1" fill="#FFFFFF" />
          <ellipse cx="19.5" cy="37" rx="2.8" ry="1.6" fill="#FF85A1" opacity="0.7" />
          <ellipse cx="44.5" cy="37" rx="2.8" ry="1.6" fill="#FF85A1" opacity="0.7" />
          {/* Silly big tongue sticking out */}
          <path d="M26 38.5Q32 42 38 38.5" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M31.5 39.8C32 47.5 39 47 37.5 39.5" fill="#FF6B9D" stroke={ink} strokeWidth="2" />
          <path d="M34.5 40.5V43.8" stroke="#C93A6E" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );

    case 'robot':
      // Derpy Bot with spring antenna, sparks, heart+wink visor eyes & toothy screen grin
      return (
        <>
          {/* Coiled spring antenna + lightning spark */}
          <path d="M32 20L29 17L35 14L32 11" stroke={ink} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="32" cy="9.5" r="3.6" fill="#FF5C8A" stroke={ink} strokeWidth="2.2" />
          <path d="M40 9L44 7M24 9L20 7" stroke="#FFC947" strokeWidth="2.2" strokeLinecap="round" />
          {/* Side ear bolts */}
          <rect x="8.5" y="30" width="5" height="10" rx="2" fill="#FFC947" stroke={ink} strokeWidth="2.2" />
          <rect x="50.5" y="30" width="5" height="10" rx="2" fill="#FFC947" stroke={ink} strokeWidth="2.2" />
          {/* Head chassis */}
          <rect x="13" y="20" width="38" height="33" rx="10" fill="#6CC8F5" stroke={ink} strokeWidth="2.6" />
          {/* LED visor */}
          <rect x="18" y="26" width="28" height="13" rx="6.5" fill="#181F3D" stroke={ink} strokeWidth="2" />
          {/* Heart left eye + happy wink right eye */}
          <path d="M25.5 35.5C25.5 35.5 22 33.2 22 31.2C22 30 23 29.2 24.1 29.2C24.8 29.2 25.3 29.6 25.5 30.1C25.7 29.6 26.2 29.2 26.9 29.2C28 29.2 29 30 29 31.2C29 33.2 25.5 35.5 25.5 35.5Z" fill="#FF5C8A" />
          <path d="M35.5 33.2Q38.5 29.5 41.5 33.2" stroke="#2CEAA3" strokeWidth="2.6" strokeLinecap="round" />
          {/* Goofy grid smile */}
          <rect x="22" y="43" width="20" height="6" rx="3" fill="#FFF8D6" stroke={ink} strokeWidth="2" />
          <path d="M27 43V49M32 43V49M37 43V49" stroke={ink} strokeWidth="1.6" />
        </>
      );

    case 'alien':
      // Googly 3-Eyed Alien with eyes looking in different directions + silly smile
      return (
        <>
          <path d="M21 22L16 11" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M43 22L48 11" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="15.5" cy="10" r="3.6" fill="#FFE047" stroke={ink} strokeWidth="2.2" />
          <circle cx="48.5" cy="10" r="3.6" fill="#FFE047" stroke={ink} strokeWidth="2.2" />
          {/* Alien head */}
          <ellipse cx="32" cy="38" rx="19.5" ry="17" fill="#8FE330" stroke={ink} strokeWidth="2.6" />
          {/* Three goofy googly eyes looking different ways */}
          <circle cx="21.5" cy="35" r="5" fill="#FFFFFF" stroke={ink} strokeWidth="2.2" />
          <circle cx="32" cy="27.5" r="5.5" fill="#FFFFFF" stroke={ink} strokeWidth="2.2" />
          <circle cx="42.5" cy="35" r="5" fill="#FFFFFF" stroke={ink} strokeWidth="2.2" />
          <circle cx="23" cy="36" r="2.2" fill={ink} />
          <circle cx="31" cy="26" r="2.4" fill={ink} />
          <circle cx="40.5" cy="34" r="2.2" fill={ink} />
          {/* Huge cheesy smile with 1 tooth */}
          <path d="M22 44C25 51.5 39 51.5 42 44Z" fill="#2A4D14" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="29.5" y="44" width="4.2" height="3.2" rx="0.8" fill="#FFFFFF" stroke={ink} strokeWidth="1.2" />
        </>
      );
  }
}
