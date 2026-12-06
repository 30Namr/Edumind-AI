/** Background waves and dot grid. Purely decorative, hidden from assistive tech, never intercepts clicks. */
export function AuthDecorations() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* top-right teal wave */}
      <svg
        viewBox="0 0 760 300"
        className="absolute -right-10 -top-6 w-[78vw] max-w-[820px] sm:right-0 sm:top-0 sm:w-[52vw]"
        preserveAspectRatio="xMaxYMin meet"
      >
        <defs>
          <linearGradient id="deco-wave-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8be3d3" />
            <stop offset="1" stopColor="#1fb7a3" />
          </linearGradient>
          <linearGradient id="deco-wave-b" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#bdeee5" stopOpacity=".15" />
            <stop offset="1" stopColor="#7fdccb" stopOpacity=".7" />
          </linearGradient>
        </defs>
        <path d="M330 0c60 52 150 54 240 22 74-26 128-18 190-38v250c-44-62-96-92-170-86-96 8-170-46-260-148z" fill="url(#deco-wave-b)" />
        <path d="M470 0c46 34 112 46 176 30 52-13 88-34 114-52v116c-34-26-80-42-132-34-70 10-132-14-158-60z" fill="url(#deco-wave-a)" />
      </svg>

      {/* bottom swooshes */}
      <svg
        viewBox="0 0 1440 320"
        className="absolute bottom-0 left-0 h-[34%] w-full min-h-[160px]"
        preserveAspectRatio="none"
      >
        <path d="M0 150c140-70 300-40 460 20s300 70 470-10 330-70 510-10v170H0z" fill="#cfeeee" opacity=".5" />
        <path d="M0 230c180-50 340 0 520 24s340-6 520-44 280-14 400 14v100H0z" fill="#bfe6e6" opacity=".42" />
      </svg>

      {/* dot grid */}
      <div className="absolute right-12 top-24 hidden grid-cols-5 gap-3 xl:grid">
        {Array.from({ length: 20 }).map((_, i) => (
          <span key={i} className="h-1.5 w-1.5 rounded-full bg-brand-400/70" />
        ))}
      </div>
    </div>
  );
}
