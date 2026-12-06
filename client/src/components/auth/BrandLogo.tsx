interface BrandLogoProps {
  /** Tailwind sizing classes for the container, e.g. "h-20 w-20". */
  className?: string;
  shape?: 'square' | 'circle';
}

/** White mortarboard + sparkles glyph used inside the teal brand tile. */
export function GraduationCapGlyph({ className = 'h-1/2 w-1/2' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <path d="M32 13 58 25 32 37 6 25 32 13Z" fill="#fff" />
      <path d="M17 32.5V42c0 4.2 6.7 8 15 8s15-3.800 15-8v-9.500L32 40 17 32.500Z" fill="#fff" fillOpacity=".92" />
      <path d="M54 27v14" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" />
      <circle cx="54" cy="44" r="2.800" fill="#fff" />
      <path d="M11 9.500v6M8 12.500h6" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".85" />
      <path d="M9 47v5M6.500 49.500h5" stroke="#fff" strokeWidth="1.800" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}

export function BrandLogo({ className = 'h-20 w-20', shape = 'square' }: BrandLogoProps) {
  return (
    <div
      className={`relative flex shrink-0 items-center justify-center bg-gradient-to-br from-[#2bd0b8] via-brand-600 to-[#0a7f74] shadow-teal ${
        shape === 'circle' ? 'rounded-full' : 'rounded-[26%]'
      } ${className}`}
      role="img"
      aria-label="EduMind AI logo"
    >
      <span
        className={`pointer-events-none absolute inset-0 bg-gradient-to-b from-white/25 to-transparent ${
          shape === 'circle' ? 'rounded-full' : 'rounded-[26%]'
        }`}
      />
      <GraduationCapGlyph className="relative h-[54%] w-[54%]" />
    </div>
  );
}
