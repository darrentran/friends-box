interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  stacked?: boolean;
}

export function Logo({ size = 'md', stacked = false }: LogoProps) {
  const iconSize = size === 'sm' ? 34 : size === 'lg' ? 56 : 42;
  const textClass =
    size === 'sm'
      ? 'text-xl sm:text-2xl'
      : size === 'lg'
        ? 'text-4xl sm:text-5xl'
        : 'text-2xl sm:text-3xl';

  return (
    <div
      className={`inline-flex items-center gap-3 select-none ${
        stacked ? 'flex-col text-center gap-2' : ''
      }`}
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_6px_12px_rgba(255,92,138,0.28)]"
      >
        {/* Top face */}
        <path
          d="M32 6L56 18L32 30L8 18L32 6Z"
          fill="#FFC947"
          stroke="#1A1533"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {/* Left face */}
        <path
          d="M8 18L32 30V56L8 44V18Z"
          fill="#FF5C8A"
          stroke="#1A1533"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {/* Right face */}
        <path
          d="M56 18L32 30V56L56 44V18Z"
          fill="#4EA8FF"
          stroke="#1A1533"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {/* Cute smile on right face */}
        <circle cx="40" cy="37" r="2.2" fill="#1A1533" />
        <circle cx="49" cy="32.5" r="2.2" fill="#1A1533" />
        <path
          d="M41.5 41.5C43.8 42.5 46.5 41.2 48 38.6"
          stroke="#1A1533"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        {/* Sparkle dot on left face */}
        <circle cx="19" cy="34" r="3" fill="#FFF4C2" />
      </svg>

      <div className={`font-display font-black tracking-wide leading-none ${textClass}`}>
        <span className="text-[#FF6B8B]">FRI</span>
        <span className="text-[#FFC947]">ENDS</span>
        <span className="text-[#2CEAA3] ml-1.5">BOX</span>
      </div>
    </div>
  );
}
