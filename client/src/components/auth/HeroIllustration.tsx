/**
 * Decorative learning scene: stacked books, a graduation cap, a laptop running an AI "brain" and a
 * plant. Pure inline SVG (no image requests); the cap, laptop, chip and leaves drift gently.
 */
function Book({
  x,
  y,
  w,
  h,
  cover,
  coverDark,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  cover: string;
  coverDark: string;
}) {
  const cap = Math.max(5, Math.round(h * 0.17));
  return (
    <g>
      {/* page block */}
      <rect x={x + 6} y={y + cap} width={w - 10} height={h - cap * 2} fill="url(#illo-pages)" />
      {[0.3, 0.5, 0.7].map((t) => (
        <line
          key={t}
          x1={x + 14}
          x2={x + w - 8}
          y1={y + cap + (h - cap * 2) * t}
          y2={y + cap + (h - cap * 2) * t}
          stroke="#d9d3c4"
          strokeWidth="0.8"
        />
      ))}
      {/* covers */}
      <rect x={x} y={y} width={w} height={cap + 1} rx="3" fill={cover} />
      <rect x={x} y={y + h - cap - 1} width={w} height={cap + 1} rx="3" fill={coverDark} />
      {/* spine */}
      <rect x={x} y={y} width="12" height={h} rx="4" fill={coverDark} />
      <rect x={x + 2} y={y + 2} width="3" height={h - 4} rx="1.500" fill="#fff" opacity=".28" />
    </g>
  );
}

function Sparkle({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  return (
    <path
      className="illo-twinkle"
      style={{ animationDelay: `${delay}s` }}
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0-9C1.200-3 3 -1.200 9 0 3 1.200 1.200 3 0 9-1.200 3-3 1.200-9 0-3-1.200-1.200-3 0-9Z"
      fill="#7fe3d3"
    />
  );
}

export function HeroIllustration({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 580 380"
      className={className}
      role="img"
      aria-label="Illustration of books, a graduation cap, a laptop with an AI brain and a plant"
    >
      <defs>
        <linearGradient id="illo-screen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0f2a5e" />
          <stop offset="1" stopColor="#1f6ad0" />
        </linearGradient>
        <linearGradient id="illo-base" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dbe4f1" />
          <stop offset="1" stopColor="#a7b6cd" />
        </linearGradient>
        <linearGradient id="illo-pages" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffdf7" />
          <stop offset="1" stopColor="#ece6d6" />
        </linearGradient>
        <linearGradient id="illo-cap-top" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#37508a" />
          <stop offset="1" stopColor="#1b2b50" />
        </linearGradient>
        <linearGradient id="illo-pot" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b9b4f7" />
          <stop offset="1" stopColor="#8b85e2" />
        </linearGradient>
        <linearGradient id="illo-blob" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d4f2ec" />
          <stop offset="1" stopColor="#d8e9fa" />
        </linearGradient>
        <linearGradient id="illo-chip" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2bd0b8" />
          <stop offset="1" stopColor="#0b8f83" />
        </linearGradient>
        <filter id="illo-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.200" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* soft backdrop shapes */}
      <ellipse cx="300" cy="318" rx="262" ry="34" fill="#bfe6e0" opacity=".45" />
      <circle cx="418" cy="190" r="130" fill="url(#illo-blob)" opacity=".75" />
      <circle cx="120" cy="250" r="84" fill="#dcecfa" opacity=".8" />
      <path d="M40 330c60-22 120 14 190 0s120-20 200-4 100 4 120-6v24H40z" fill="#c4e8e1" opacity=".55" />

      {/* plant */}
      <g transform="translate(486 296)">
        <g className="illo-sway">
          <path d="M0 0C-30-34-32-78-8-104 14-80 18-34 0 0Z" fill="#26ac93" />
          <path d="M0 0C-34-18-62-50-58-86 -28-72-6-38 0 0Z" fill="#3ec5aa" />
          <path d="M0 0C30-26 60-44 78-40 70-8 38 8 0 0Z" fill="#1d9b85" />
          <path d="M0 0C-14-50-4-92 26-112 38-70 22-28 0 0Z" fill="#4fd3b6" opacity=".9" />
          <path d="M0 0C-44-4-76-22-92-48-52-60-14-34 0 0Z" fill="#1f9f89" opacity=".95" />
        </g>
        <path d="M-30 0h60l-8 40a8 8 0 0 1-8 6H-14a8 8 0 0 1-8-6z" fill="url(#illo-pot)" />
        <rect x="-34" y="-6" width="68" height="12" rx="6" fill="#a29cf0" />
      </g>

      {/* laptop */}
      <g className="illo-float-slow">
        <rect x="296" y="124" width="188" height="130" rx="12" fill="#17264a" />
        <rect x="305" y="133" width="170" height="112" rx="6" fill="url(#illo-screen)" />
        <circle cx="390" cy="128.500" r="1.800" fill="#5b6f99" />
        {/* AI brain */}
        <g transform="translate(390 190) scale(1.250)" filter="url(#illo-glow)" className="illo-glow">
          <path
            d="M-3-27C-16-35-36-27-34-11-45-6-44 12-32 16-32 29-15 35-3 27Z"
            fill="#5eeaf5"
            fillOpacity=".14"
            stroke="#6cf0ff"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M3-27C16-35 36-27 34-11 45-6 44 12 32 16 32 29 15 35 3 27Z"
            fill="#5eeaf5"
            fillOpacity=".14"
            stroke="#6cf0ff"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M-27-9C-19-16-11-12-9-3M-29 10C-21 5-13 9-11 18M27-9C19-16 11-12 9-3M29 10C21 5 13 9 11 18M0-24V25"
            fill="none"
            stroke="#6cf0ff"
            strokeWidth="1.600"
            strokeLinecap="round"
          />
          {[
            [-27, -9],
            [-29, 10],
            [27, -9],
            [29, 10],
            [-9, -3],
            [9, -3],
          ].map(([cx, cy]) => (
            <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="2.400" fill="#c9fbff" />
          ))}
        </g>
        {/* circuit traces */}
        <g stroke="#6cf0ff" strokeWidth="1.200" opacity=".55" fill="none">
          <path d="M312 160h26l8 10M312 220h22l8-8M468 158h-26l-8 10M468 222h-22l-8-8" />
        </g>
        <g fill="#6cf0ff" opacity=".8">
          <circle cx="312" cy="160" r="2" />
          <circle cx="312" cy="220" r="2" />
          <circle cx="468" cy="158" r="2" />
          <circle cx="468" cy="222" r="2" />
        </g>
        {/* base */}
        <path d="M276 254h228l16 18c3 4 0 9-5 9H265c-5 0-8-5-5-9z" fill="url(#illo-base)" />
        <rect x="372" y="254" width="36" height="5" rx="2.500" fill="#8393ae" />
      </g>

      {/* books */}
      <Book x={54} y={288} w={252} h={40} cover="#f8a850" coverDark="#e8862c" />
      <Book x={78} y={248} w={218} h={40} cover="#4b8fe0" coverDark="#2f6cc0" />
      <Book x={62} y={210} w={226} h={38} cover="#27b8a2" coverDark="#13917f" />

      {/* graduation cap */}
      <g className="illo-float-slow" style={{ animationDelay: '-2s' }}>
        <path d="M118 158v22c0 14 30 26 66 26s66-12 66-26v-22l-66 18z" fill="#13213f" />
        <path d="M184 118 286 150 184 182 82 150z" fill="url(#illo-cap-top)" />
        <path d="M184 118 286 150 184 150z" fill="#fff" opacity=".1" />
        <circle cx="184" cy="150" r="5" fill="#f3b63f" />
        <path d="M184 150 268 158v34" fill="none" stroke="#f3b63f" strokeWidth="3" strokeLinecap="round" />
        <path d="M262 190h12l-2 20h-8z" fill="#f3b63f" />
        <rect x="263" y="208" width="10" height="5" rx="2.500" fill="#d9981f" />
      </g>

      {/* floating AI chip */}
      <g className="illo-float" style={{ animationDelay: '-1s' }}>
        <rect x="452" y="70" width="52" height="52" rx="14" fill="url(#illo-chip)" />
        <rect x="452" y="70" width="52" height="26" rx="14" fill="#fff" opacity=".16" />
        <text
          x="478"
          y="104"
          textAnchor="middle"
          fontFamily="'Plus Jakarta Sans', Inter, sans-serif"
          fontWeight="800"
          fontSize="22"
          fill="#fff"
        >
          AI
        </text>
        <path d="M462 66v4M478 66v4M494 66v4M462 122v4M478 122v4M494 122v4" stroke="#17b09b" strokeWidth="2.500" strokeLinecap="round" />
      </g>
      <g className="illo-float" style={{ animationDelay: '-3.500s' }}>
        <circle cx="352" cy="92" r="7" fill="#fff" stroke="#7fe3d3" strokeWidth="2" />
        <circle cx="326" cy="70" r="4.500" fill="#7fe3d3" />
        <circle cx="378" cy="64" r="3.500" fill="#9fd0f5" />
        <path d="M352 92 326 70M352 92 378 64" stroke="#9edfd3" strokeWidth="1.600" />
      </g>

      <Sparkle x={40} y={196} s={1.100} />
      <Sparkle x={298} y={104} s={0.800} delay={1.200} />
      <Sparkle x={540} y={160} s={1} delay={0.600} />
      <Sparkle x={150} y={104} s={0.700} delay={2} />
    </svg>
  );
}
