import React, { useId } from 'react';

interface AtelierWhiteBackdropProps {
  className?: string;
}

/**
 * Architectural Alabaster & Rose-Pink Y2K Studio Backdrop for white clothing sections:
 * - Luminous rose-pink atmospheric blooms & diagonal blush-chrome prism sweep
 * - Responsive corner & gutter Y2K design objects (eclipse medals, faceted prisms, starbursts, capsules)
 *   pinned independently so none are cropped off on mobile viewports
 * - Central slow-rotating rose & obsidian celestial astrolabe ring + sweeping orbital ribbons
 * - Precision couture pattern-cutting margin ruler ticks & corner crop marks
 */
export const AtelierWhiteBackdrop = React.memo(function AtelierWhiteBackdrop({ className = '' }: AtelierWhiteBackdropProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const orbGradId = `vsq-wb-orb-${uid}`;
  const prismGradId = `vsq-wb-prism-${uid}`;
  const ribbonAGradId = `vsq-wb-rib-a-${uid}`;
  const ribbonBGradId = `vsq-wb-rib-b-${uid}`;

  return (
    <div
      aria-hidden="true"
      style={{ contain: 'layout style paint' }}
      className={`pointer-events-none select-none absolute inset-0 overflow-hidden ${className}`}
    >
      {/* Luminous Rose-Pink Silk Atmospheric Prism & Wide Feathered Blush Blooms */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(128deg, transparent 14%, rgba(255, 224, 234, 0.34) 36%, rgba(255, 184, 208, 0.24) 50%, rgba(255, 212, 226, 0.28) 64%, transparent 86%)',
        }}
      />
      <div
        className="absolute -top-32 -right-32 w-[460px] h-[460px] sm:w-[760px] sm:h-[760px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 178, 204, 0.32) 0%, rgba(255, 214, 228, 0.16) 42%, rgba(255, 238, 244, 0.05) 64%, transparent 82%)',
        }}
      />
      <div
        className="absolute top-[24%] -left-40 w-[440px] h-[440px] sm:w-[720px] sm:h-[720px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 170, 198, 0.28) 0%, rgba(255, 214, 228, 0.14) 44%, rgba(255, 240, 245, 0.04) 66%, transparent 84%)',
        }}
      />
      <div
        className="absolute -bottom-36 right-[6%] w-[420px] h-[420px] sm:w-[680px] sm:h-[680px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(244, 144, 176, 0.22) 0%, rgba(255, 204, 220, 0.14) 46%, transparent 80%)',
        }}
      />
      {/* Top & bottom porcelain white feathering so pink clouds dissolve seamlessly into section transitions */}
      <div
        className="absolute inset-x-0 top-0 h-24 sm:h-32"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.45) 45%, transparent 100%)',
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-24 sm:h-32"
        style={{
          background:
            'linear-gradient(0deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.45) 45%, transparent 100%)',
        }}
      />

      {/* Left & Right Couture Drafting Margin Rulers */}
      <div
        className="hidden md:block absolute inset-y-8 left-3 w-3 opacity-80"
        style={{
          backgroundImage:
            'repeating-linear-gradient(180deg, rgba(5,5,7,0.2) 0 1px, transparent 1px 16px), repeating-linear-gradient(180deg, rgba(225,29,72,0.52) 0 1.5px, transparent 1.5px 80px)',
          backgroundSize: '6px 100%, 12px 100%',
          backgroundPosition: 'left top',
          backgroundRepeat: 'no-repeat',
        }}
      />
      <div
        className="hidden md:block absolute inset-y-8 right-3 w-3 opacity-80"
        style={{
          backgroundImage:
            'repeating-linear-gradient(180deg, rgba(5,5,7,0.2) 0 1px, transparent 1px 16px), repeating-linear-gradient(180deg, rgba(225,29,72,0.52) 0 1.5px, transparent 1.5px 80px)',
          backgroundSize: '6px 100%, 12px 100%',
          backgroundPosition: 'right top',
          backgroundRepeat: 'no-repeat',
        }}
      />

      {/* Top-Left Horizon Probe & Rose Starburst */}
      <svg
        viewBox="0 0 160 120"
        fill="none"
        className="absolute top-3 sm:top-12 left-1 sm:left-8 w-24 sm:w-40 h-auto opacity-85"
      >
        <g transform="translate(64 52) rotate(12)">
          <rect x="-42" y="-7" width="18" height="14" stroke="rgba(5,5,7,0.2)" strokeWidth="1.1" />
          <rect
            x="24"
            y="-7"
            width="18"
            height="14"
            fill="rgba(255,182,204,0.28)"
            stroke="rgba(225,29,72,0.35)"
            strokeWidth="1.1"
          />
          <path d="M-24 0 H-11 M11 0 H24 M0 -18 V-11 M0 11 V18" stroke="rgba(225,29,72,0.55)" strokeWidth="1.1" />
          <polygon
            points="0,-10 10,0 0,10 -10,0"
            fill="rgba(255,224,234,0.85)"
            stroke="rgba(5,5,7,0.28)"
            strokeWidth="1.1"
          />
        </g>
        <path
          d="M 134 22 L 136.5 31.5 L 146 34 L 136.5 36.5 L 134 46 L 131.5 36.5 L 122 34 L 131.5 31.5 Z"
          fill="rgba(225,29,72,0.52)"
        />
      </svg>

      {/* Top-Right Sculpted Rose Eclipse Medal */}
      <svg
        viewBox="0 0 180 150"
        fill="none"
        className="absolute top-2 sm:top-10 right-0 sm:right-10 w-28 sm:w-44 h-auto opacity-90"
      >
        <defs>
          <radialGradient id={orbGradId} cx="36%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="48%" stopColor="#FFD2E0" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#E11D48" stopOpacity="0.28" />
          </radialGradient>
        </defs>
        <g transform="translate(96 74) rotate(-18)">
          <circle
            cx="0"
            cy="0"
            r="38"
            fill={`url(#${orbGradId})`}
            stroke="rgba(225,29,72,0.34)"
            strokeWidth="1.2"
          />
          <ellipse cx="0" cy="0" rx="68" ry="15" stroke="rgba(5,5,7,0.22)" strokeWidth="1.1" />
          <ellipse cx="0" cy="0" rx="54" ry="10.5" stroke="rgba(225,29,72,0.5)" strokeWidth="1.1" />
          <circle cx="62" cy="5.5" r="3.5" fill="rgba(225,29,72,0.72)" />
          <circle cx="-54" cy="-7" r="2.2" fill="rgba(5,5,7,0.36)" />
        </g>
        <path
          d="M 24 114 L 26 121 L 33 123 L 26 125 L 24 132 L 22 125 L 15 123 L 22 121 Z"
          fill="rgba(5,5,7,0.28)"
        />
      </svg>

      {/* Mid-Left Chamfered Rose Prism & Target Reticle */}
      <svg
        viewBox="0 0 150 150"
        fill="none"
        className="absolute top-[34%] -left-3 sm:left-8 w-28 sm:w-36 h-auto opacity-85"
      >
        <defs>
          <linearGradient id={prismGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
            <stop offset="52%" stopColor="#FFC7D8" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#E11D48" stopOpacity="0.32" />
          </linearGradient>
        </defs>
        <g transform="translate(75 75)">
          <circle
            cx="0"
            cy="0"
            r="46"
            stroke="rgba(225,29,72,0.28)"
            strokeWidth="1.1"
            strokeDasharray="4 6"
          />
          <circle cx="0" cy="0" r="34" stroke="rgba(5,5,7,0.14)" strokeWidth="0.9" />
          <polygon
            points="0,-24 24,0 0,24 -24,0"
            fill={`url(#${prismGradId})`}
            stroke="rgba(225,29,72,0.42)"
            strokeWidth="1.2"
          />
          <path
            d="M -58 0 H -30 M 30 0 H 58 M 0 -58 V -30 M 0 30 V 58"
            stroke="rgba(225,29,72,0.42)"
            strokeWidth="1"
          />
        </g>
      </svg>

      {/* Mid-Right Y2K Orbital Capsule & Twin Starbursts */}
      <svg
        viewBox="0 0 160 150"
        fill="none"
        className="absolute top-[52%] -right-2 sm:right-10 w-28 sm:w-36 h-auto opacity-85"
      >
        <g transform="translate(86 72) rotate(24)">
          <rect
            x="-42"
            y="-14"
            width="84"
            height="28"
            rx="14"
            fill="rgba(255,214,228,0.28)"
            stroke="rgba(225,29,72,0.38)"
            strokeWidth="1.1"
          />
          <ellipse cx="0" cy="0" rx="56" ry="12" stroke="rgba(5,5,7,0.18)" strokeWidth="1" strokeDasharray="3 5" />
          <circle cx="0" cy="0" r="5" fill="rgba(225,29,72,0.55)" />
        </g>
        <path
          d="M 28 32 L 30.2 40.8 L 39 43 L 30.2 45.2 L 28 54 L 25.8 45.2 L 17 43 L 25.8 40.8 Z"
          fill="rgba(225,29,72,0.54)"
        />
        <path
          d="M 122 108 L 123.6 113.4 L 129 115 L 123.6 116.6 L 122 122 L 120.4 116.6 L 115 115 L 120.4 113.4 Z"
          fill="rgba(5,5,7,0.32)"
        />
      </svg>

      {/* Bottom-Left Frosted Rose Sphere & Orbit Arc */}
      <svg
        viewBox="0 0 160 140"
        fill="none"
        className="absolute bottom-14 left-2 sm:left-12 w-28 sm:w-36 h-auto opacity-85"
      >
        <g transform="translate(76 74) rotate(-14)">
          <circle
            cx="0"
            cy="0"
            r="28"
            fill={`url(#${orbGradId})`}
            stroke="rgba(225,29,72,0.32)"
            strokeWidth="1.1"
          />
          <ellipse cx="0" cy="0" rx="56" ry="14" stroke="rgba(225,29,72,0.42)" strokeWidth="1.1" />
          <circle cx="-48" cy="4" r="2.8" fill="rgba(5,5,7,0.4)" />
        </g>
        <path
          d="M 134 26 L 136 33 L 143 35 L 136 37 L 134 44 L 132 37 L 125 35 L 132 33 Z"
          fill="rgba(225,29,72,0.5)"
        />
      </svg>

      {/* Bottom-Right Architectural Reticle & Rose Star */}
      <svg
        viewBox="0 0 140 120"
        fill="none"
        className="absolute bottom-10 right-2 sm:right-12 w-24 sm:w-32 h-auto opacity-85"
      >
        <g transform="translate(80 62)">
          <polygon
            points="0,-18 18,0 0,18 -18,0"
            fill="rgba(255,212,226,0.42)"
            stroke="rgba(225,29,72,0.38)"
            strokeWidth="1.1"
          />
          <circle cx="0" cy="0" r="30" stroke="rgba(5,5,7,0.16)" strokeWidth="1" strokeDasharray="3 6" />
          <path d="M -38 0 H -22 M 22 0 H 38 M 0 -38 V -22 M 0 22 V 38" stroke="rgba(5,5,7,0.24)" strokeWidth="1" />
        </g>
        <path
          d="M 24 72 L 26 79 L 33 81 L 26 83 L 24 90 L 22 83 L 15 81 L 22 79 Z"
          fill="rgba(225,29,72,0.48)"
        />
      </svg>

      {/* Center Stage Slow-Rotating Astrolabe & Sweeping Rose Ribbons (Always Centered, Never Cropped) */}
      <svg
        viewBox="0 0 900 900"
        preserveAspectRatio="xMidYMid meet"
        fill="none"
        className="absolute inset-0 w-full h-full"
      >
        <defs>
          <linearGradient id={ribbonAGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#E11D48" stopOpacity="0" />
            <stop offset="32%" stopColor="#E11D48" stopOpacity="0.34" />
            <stop offset="68%" stopColor="#050507" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#E11D48" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={ribbonBGradId} x1="100%" y1="0%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#050507" stopOpacity="0" />
            <stop offset="48%" stopColor="#E11D48" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#050507" stopOpacity="0" />
          </linearGradient>
        </defs>

        <g transform="translate(450 450)">
          <g className="vsq-astrolabe-slow">
            <circle
              cx="0"
              cy="0"
              r="305"
              stroke="rgba(225, 29, 72, 0.2)"
              strokeWidth="1.2"
              strokeDasharray="4 10"
            />
            <circle
              cx="0"
              cy="0"
              r="292"
              stroke="rgba(5, 5, 7, 0.13)"
              strokeWidth="1"
              strokeDasharray="28 110"
            />
            <circle
              cx="0"
              cy="0"
              r="195"
              stroke="rgba(225, 29, 72, 0.16)"
              strokeWidth="1"
              strokeDasharray="2 8"
            />
            {/* Cardinal Diamond Nodes */}
            <polygon points="0,-311 6,-305 0,-299 -6,-305" fill="rgba(225, 29, 72, 0.58)" />
            <polygon points="0,299 6,305 0,311 -6,305" fill="rgba(225, 29, 72, 0.58)" />
            <polygon points="-311,0 -305,-6 -299,0 -305,6" fill="rgba(5, 5, 7, 0.3)" />
            <polygon points="299,0 305,-6 311,0 305,6" fill="rgba(5, 5, 7, 0.3)" />
          </g>
        </g>

        {/* Sweeping Y2K Orbital Curves */}
        <ellipse
          cx="450"
          cy="450"
          rx="420"
          ry="145"
          transform="rotate(-14 450 450)"
          stroke={`url(#${ribbonAGradId})`}
          strokeWidth="1.4"
        />
        <ellipse
          cx="450"
          cy="450"
          rx="390"
          ry="130"
          transform="rotate(16 450 450)"
          stroke={`url(#${ribbonBGradId})`}
          strokeWidth="1.15"
          strokeDasharray="6 9"
        />

        {/* Subtle Center Star Accents */}
        <path
          d="M 270 210 L 272 217 L 279 219 L 272 221 L 270 228 L 268 221 L 261 219 L 268 217 Z"
          fill="rgba(225, 29, 72, 0.45)"
        />
        <path
          d="M 635 670 L 637 677 L 644 679 L 637 681 L 635 688 L 633 681 L 626 679 L 633 677 Z"
          fill="rgba(225, 29, 72, 0.45)"
        />
      </svg>

      {/* Crisp Editorial Corner Crop Marks */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        fill="none"
        className="absolute inset-0 w-full h-full opacity-75"
      >
        <path d="M 1.8 4.5 V 1.8 H 4.5" stroke="rgba(225,29,72,0.45)" strokeWidth="0.28" vectorEffect="non-scaling-stroke" />
        <path d="M 98.2 4.5 V 1.8 H 95.5" stroke="rgba(5,5,7,0.28)" strokeWidth="0.28" vectorEffect="non-scaling-stroke" />
        <path d="M 1.8 95.5 V 98.2 H 4.5" stroke="rgba(5,5,7,0.28)" strokeWidth="0.28" vectorEffect="non-scaling-stroke" />
        <path d="M 98.2 95.5 V 98.2 H 95.5" stroke="rgba(225,29,72,0.45)" strokeWidth="0.28" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
});
