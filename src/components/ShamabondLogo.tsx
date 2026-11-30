import React from 'react';

interface ShamabondLogoProps {
  compact?: boolean;
}

export const ShamabondLogo: React.FC<ShamabondLogoProps> = ({ compact = false }) => {
  return (
    <svg
      viewBox="0 0 640 164"
      className={compact ? 'w-56 h-auto drop-shadow-md' : 'w-full max-w-[520px] h-auto'}
      role="img"
      aria-label="SHAMABOND"
    >
      <defs>
        {/* Brushed dark steel plate gradient */}
        <linearGradient id="metalPlate" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#262d38" />
          <stop offset="50%" stopColor="#161b23" />
          <stop offset="100%" stopColor="#0f1319" />
        </linearGradient>

        {/* Neon lime-green to deep emerald graffiti gradient */}
        <linearGradient id="graffitiFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ccff33" />
          <stop offset="48%" stopColor="#32e85b" />
          <stop offset="100%" stopColor="#066839" />
        </linearGradient>

        {/* Crisp white specular shine */}
        <linearGradient id="graffitiHighlight" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,255,255,0.85)" />
          <stop offset="50%" stopColor="rgba(255,255,255,0.25)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.75)" />
        </linearGradient>
      </defs>

      {/* Dark Metallic Backing Plate with Rivets */}
      <g>
        <path
          d="M 28 18 L 614 12 L 626 138 L 16 148 Z"
          fill="#07090d"
          transform="translate(5, 6)"
        />
        <path
          d="M 28 18 L 614 12 L 626 138 L 16 148 Z"
          fill="url(#metalPlate)"
          stroke="#394456"
          strokeWidth="3"
        />
        {/* Brushed metal horizontal scratch lines */}
        <line x1="40" y1="44" x2="600" y2="40" stroke="rgba(255,255,255,0.06)" strokeWidth="1.5" />
        <line x1="34" y1="86" x2="612" y2="82" stroke="rgba(255,255,255,0.05)" strokeWidth="1.5" />
        <line x1="30" y1="122" x2="610" y2="118" stroke="rgba(0,0,0,0.4)" strokeWidth="2" />

        {/* Corner metal rivets */}
        {[
          [42, 32],
          [598, 28],
          [34, 132],
          [608, 124],
        ].map(([cx, cy], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy} r="6" fill="#0b0e13" />
            <circle cx={cx - 1} cy={cy - 1} r="4.5" fill="#475569" />
            <circle cx={cx - 2} cy={cy - 2} r="1.4" fill="#cbd5e1" />
          </g>
        ))}
      </g>

      {/* Green Spray Paint Splatters & Drips */}
      <g fill="#84ff24">
        <circle cx="58" cy="60" r="8" opacity="0.88" />
        <circle cx="44" cy="76" r="4" opacity="0.72" />
        <circle cx="78" cy="36" r="5" opacity="0.85" />
        <circle cx="578" cy="48" r="9" opacity="0.85" />
        <circle cx="595" cy="68" r="4.5" opacity="0.7" />
        <circle cx="556" cy="126" r="6" opacity="0.8" />
        <circle cx="132" cy="134" r="5" opacity="0.8" />
        <circle cx="315" cy="24" r="4.5" opacity="0.75" />
        <circle cx="442" cy="136" r="5.5" opacity="0.82" />
        {/* Paint drips */}
        <path d="M 118 118 Q 118 144 123 144 Q 127 144 126 118 Z" fill="#16a34a" />
        <path d="M 358 118 Q 358 152 364 152 Q 369 152 368 118 Z" fill="#22c55e" />
        <path d="M 505 116 Q 505 142 510 142 Q 515 142 514 116 Z" fill="#15803d" />
      </g>

      {/* Heavy 3D Black Extruded Street Shadow */}
      <g transform="translate(8, 10) skewX(-6)">
        <text
          x="328"
          y="107"
          textAnchor="middle"
          fontFamily="'Russo One', Impact, sans-serif"
          fontSize="74"
          fontWeight="900"
          letterSpacing="3"
          fill="#06080b"
          stroke="#06080b"
          strokeWidth="12"
          strokeLinejoin="round"
        >
          SHAMABOND
        </text>
      </g>

      {/* Main Neon-Green Graffiti Lettering */}
      <g transform="skewX(-6)">
        <text
          x="328"
          y="107"
          textAnchor="middle"
          fontFamily="'Russo One', Impact, sans-serif"
          fontSize="74"
          fontWeight="900"
          letterSpacing="3"
          fill="url(#graffitiFill)"
          stroke="#0a0e14"
          strokeWidth="9"
          strokeLinejoin="round"
          paintOrder="stroke fill"
        >
          SHAMABOND
        </text>

        {/* Crisp White Comic Specular Highlights on Letter Tops */}
        <path
          d="M 88 64 L 116 64 M 156 64 L 182 64 M 224 64 L 248 64 M 292 64 L 326 64 M 368 64 L 392 64 M 436 64 L 464 64 M 506 64 L 538 64"
          stroke="url(#graffitiHighlight)"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        {/* Dynamic spray slash under wordmark */}
        <path
          d="M 105 124 Q 320 114 550 120"
          fill="none"
          stroke="#b8ff2c"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
};
