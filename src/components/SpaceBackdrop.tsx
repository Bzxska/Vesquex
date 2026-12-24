import React from 'react';

interface SpaceBackdropProps {
  variant?: 'dark' | 'light' | 'dense';
  className?: string;
}

/**
 * Y2K Space Background Layer combining:
 * - Symmetrical sweeping orbital arcs inspired by dark Y2K cosmos compositions
 * - Varied celestial objects (ringed planet, crescent eclipse, orbital probe, binary moons)
 * - Multi-scale 4-point starburst flares & micro-stars in silver-white + coral/crimson
 */
export const SpaceBackdrop = React.memo(function SpaceBackdrop({ variant = 'dark', className = '' }: SpaceBackdropProps) {
  const isLight = variant === 'light';
  const strokePrimary = isLight ? 'rgba(5, 5, 7, 0.14)' : 'rgba(255, 255, 255, 0.17)';
  const strokeSubtle = isLight ? 'rgba(5, 5, 7, 0.08)' : 'rgba(255, 195, 204, 0.11)';
  const strokeCrimson = isLight ? 'rgba(225, 29, 72, 0.34)' : 'rgba(255, 77, 90, 0.44)';
  const fillStar = isLight ? 'rgba(5, 5, 7, 0.25)' : 'rgba(255, 255, 255, 0.78)';
  const fillStarSoft = isLight ? 'rgba(5, 5, 7, 0.15)' : 'rgba(255, 255, 255, 0.42)';
  const fillCrimson = isLight ? 'rgba(225, 29, 72, 0.5)' : 'rgba(255, 77, 90, 0.76)';
  const planetFill = isLight ? 'rgba(5, 5, 7, 0.05)' : 'rgba(255, 255, 255, 0.04)';

  const flareSpots: { x: number; y: number; s: number; crimson?: boolean }[] =
    variant === 'dense'
      ? [
          { x: 110, y: 120, s: 1.55 },
          { x: 280, y: 310, s: 0.9 },
          { x: 430, y: 95, s: 1.15, crimson: true },
          { x: 640, y: 385, s: 1.65 },
          { x: 890, y: 185, s: 1.0 },
          { x: 1090, y: 85, s: 1.5 },
          { x: 1290, y: 320, s: 0.95, crimson: true },
          { x: 170, y: 690, s: 1.1 },
          { x: 375, y: 785, s: 1.7 },
          { x: 755, y: 645, s: 1.2, crimson: true },
          { x: 1120, y: 590, s: 1.6 },
          { x: 1345, y: 760, s: 1.0 },
          { x: 520, y: 540, s: 0.8 },
          { x: 955, y: 825, s: 0.95 },
        ]
      : [
          { x: 195, y: 215, s: 1.25 },
          { x: 520, y: 277, s: 1.05 },
          { x: 1055, y: 505, s: 1.15, crimson: true },
          { x: 330, y: 438, s: 0.85 },
          { x: 790, y: 801, s: 1.1 },
          { x: 1220, y: 410, s: 0.9, crimson: true },
        ];

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      style={{ contain: 'layout style paint' }}
      className={`pointer-events-none select-none absolute inset-0 w-full h-full ${className}`}
    >
      <defs>
        <radialGradient id={`crimson-orb-${variant}`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor={isLight ? '#FF5A67' : '#FF7280'} stopOpacity={isLight ? '0.28' : '0.38'} />
          <stop offset="55%" stopColor="#E11D48" stopOpacity={isLight ? '0.1' : '0.16'} />
          <stop offset="100%" stopColor="transparent" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`flare-halo-${variant}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={isLight ? '#050507' : '#FFFFFF'} stopOpacity="0.45" />
          <stop offset="100%" stopColor="transparent" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`comet-trail-${variant}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="transparent" />
          <stop offset="65%" stopColor={isLight ? '#050507' : '#FFFFFF'} stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FF4D5A" stopOpacity="0.72" />
        </linearGradient>
      </defs>

      {/* Large sweeping intersecting orbital ellipses (symmetrical centered cosmology) */}
      <ellipse
        cx="720"
        cy="450"
        rx="740"
        ry="255"
        transform="rotate(-10 720 450)"
        stroke={strokeSubtle}
        strokeWidth="1"
      />
      <ellipse
        cx="720"
        cy="450"
        rx="680"
        ry="225"
        transform="rotate(11 720 450)"
        stroke={strokeSubtle}
        strokeDasharray="5 8"
        strokeWidth="1"
      />
      <circle cx="720" cy="450" r="340" stroke={strokeSubtle} strokeWidth="0.9" />

      {/* Object 1 (Top Right): Tilted Ringed Saturn Planet */}
      <g transform="translate(1245 135) rotate(-18)">
        <circle cx="0" cy="0" r="32" fill={planetFill} stroke={strokePrimary} strokeWidth="1.2" />
        <circle cx="0" cy="0" r="32" fill={`url(#crimson-orb-${variant})`} />
        <path
          d="M -20 -16 A 26 26 0 0 1 18 20"
          stroke={strokeCrimson}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <ellipse cx="0" cy="0" rx="64" ry="15" stroke={strokePrimary} strokeWidth="1.2" />
        <ellipse cx="0" cy="0" rx="50" ry="10" stroke={strokeCrimson} strokeWidth="0.9" />
        <circle cx="58" cy="5" r="3" fill={fillCrimson} />
      </g>

      {/* Object 2 (Upper Left): Y2K Diamond Orbital Satellite Probe */}
      <g transform="translate(148 165) rotate(14)">
        <rect x="-44" y="-8" width="22" height="16" stroke={strokePrimary} strokeWidth="1" />
        <path d="M-37 -8 V8 M-29 -8 V8 M-44 0 H-22" stroke={strokeSubtle} strokeWidth="0.8" />
        <rect x="22" y="-8" width="22" height="16" stroke={strokePrimary} strokeWidth="1" />
        <path d="M29 -8 V8 M37 -8 V8 M22 0 H44" stroke={strokeSubtle} strokeWidth="0.8" />
        <path d="M-22 0 H-11 M11 0 H22 M0 -18 V-11 M0 11 V18" stroke={strokeCrimson} strokeWidth="1.1" />
        <polygon points="0,-11 11,0 0,11 -11,0" fill={planetFill} stroke={strokePrimary} strokeWidth="1.2" />
        <circle cx="0" cy="0" r="2.5" fill={fillCrimson} />
      </g>

      {/* Object 3 (Lower Left): Crescent Eclipse Moon & Reticle Ring */}
      <g transform="translate(118 670)">
        <circle cx="0" cy="0" r="38" stroke={strokeSubtle} strokeWidth="1" strokeDasharray="3 5" />
        <path d="M-48 0 H-40 M40 0 H48 M0 -48 V-40 M0 40 V48" stroke={strokePrimary} strokeWidth="1" />
        <path
          d="M 8 -19 A 20 20 0 1 0 17 13 A 14 14 0 1 1 8 -19 Z"
          fill={planetFill}
          stroke={strokePrimary}
          strokeWidth="1.2"
        />
        <circle cx="13" cy="-5" r="2.2" fill={fillCrimson} />
      </g>

      {/* Object 4 (Lower Right): Binary Planetoids & Orbital Reticle */}
      <g transform="translate(1285 735)">
        <circle cx="0" cy="0" r="23" stroke={strokePrimary} strokeWidth="1.1" fill={planetFill} />
        <circle cx="0" cy="0" r="36" stroke={strokeSubtle} strokeWidth="1" />
        <ellipse cx="0" cy="0" rx="50" ry="17" transform="rotate(28)" stroke={strokeCrimson} strokeWidth="1" />
        <circle cx="-35" cy="-21" r="5" fill={planetFill} stroke={strokePrimary} strokeWidth="1" />
        <circle cx="42" cy="17" r="3" fill={fillCrimson} />
      </g>

      {/* Object 5: Diagonal Comet Trajectory Arc */}
      <path
        d="M 430 96 Q 690 54 930 132"
        stroke={`url(#comet-trail-${variant})`}
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <path
        d="M 930 125 L 932.2 130.2 L 937.5 132 L 932.2 133.8 L 930 139 L 927.8 133.8 L 922.5 132 L 927.8 130.2 Z"
        fill={fillCrimson}
      />

      {/* Varied 4-Point Y2K Starburst Flares */}
      {flareSpots.map((spot, idx) => (
        <g key={idx} transform={`translate(${spot.x} ${spot.y}) scale(${spot.s})`}>
          {spot.s >= 1.4 && (
            <circle cx="0" cy="0" r="14" fill={`url(#flare-halo-${variant})`} opacity="0.65" />
          )}
          <path
            d="M 0 -14 L 1.6 -1.6 L 14 0 L 1.6 1.6 L 0 14 L -1.6 1.6 L -14 0 L -1.6 -1.6 Z"
            fill={spot.crimson ? fillCrimson : fillStar}
          />
        </g>
      ))}

      {/* Coordinate Crosses & Scatter Star Dust */}
      <g stroke={strokePrimary} strokeWidth="1">
        <path d="M 650 105 V 113 M 646 109 H 654" />
        <path d="M 285 785 V 793 M 281 789 H 289" />
        <path d="M 1110 295 V 303 M 1106 299 H 1114" stroke={strokeCrimson} />
      </g>

      {variant === 'dense' && (
        <g>
          <circle cx="235" cy="240" r="1.7" fill={fillStarSoft} />
          <circle cx="470" cy="495" r="1.5" fill={fillStarSoft} />
          <circle cx="885" cy="340" r="1.9" fill={fillCrimson} />
          <circle cx="615" cy="705" r="1.5" fill={fillStarSoft} />
          <circle cx="1015" cy="215" r="1.6" fill={fillStarSoft} />
          <circle cx="310" cy="595" r="1.7" fill={fillCrimson} />
          <circle cx="1185" cy="445" r="1.5" fill={fillStarSoft} />
          <circle cx="845" cy="775" r="1.6" fill={fillStarSoft} />
          <circle cx="545" cy="185" r="1.4" fill={fillStarSoft} />
        </g>
      )}
    </svg>
  );
});
