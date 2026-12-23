import React, { useEffect, useId, useState } from 'react';
import { useStore } from '../context/StoreContext';
import type { GarmentType, MotifType } from '../types/vesquex';
import { tx } from '../utils/i18n';

interface GarmentVisualProps {
  imageUrl?: string;
  secondaryImageUrl?: string;
  name: string;
  sku?: string;
  garmentType: GarmentType;
  motifType: MotifType;
  compact?: boolean;
  className?: string;
}

export function MotifGlyph({ motifType, className = 'w-4 h-4' }: { motifType: MotifType; className?: string }) {
  switch (motifType) {
    case 'spike':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
          <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" />
        </svg>
      );
    case 'chain':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
          <rect x="3" y="8" width="8" height="8" rx="2" />
          <rect x="13" y="8" width="8" height="8" rx="2" />
          <path d="M9 12H15" />
        </svg>
      );
    case 'fluid':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
          <path d="M3 14C6 7 10 17 14 10C17 5 19 11 21 12" />
          <path d="M3 18C7 12 11 20 15 14C18 10 19.5 15 21 16" />
        </svg>
      );
    case 'reticle':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="7" />
          <path d="M12 2V6M12 18V22M2 12H6M18 12H22" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" />
        </svg>
      );
    case 'orb':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8" />
          <ellipse cx="12" cy="12" rx="8" ry="3.2" />
          <path d="M12 4V20" />
        </svg>
      );
    case 'crest':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
          <path d="M12 3L19 6V12C19 16.5 16 19.8 12 21C8 19.8 5 16.5 5 12V6L12 3Z" />
          <path d="M12 7V16M8.5 10.5H15.5" />
        </svg>
      );
  }
}

function GarmentSchematicSvg({ garmentType, compact }: { garmentType: GarmentType; compact?: boolean }) {
  const sizeClass = compact ? 'w-11 h-9' : 'w-44 h-36';
  switch (garmentType) {
    case 'beanie':
      return (
        <svg viewBox="0 0 200 160" fill="none" className={sizeClass} aria-hidden="true">
          <path
            d="M44 106C44 62 66 36 100 36C134 36 156 62 156 106"
            fill="#1B1C24"
            stroke="#050507"
            strokeWidth="2.2"
          />
          <rect x="40" y="96" width="120" height="32" rx="6" fill="#12131A" stroke="#050507" strokeWidth="2.2" />
          {[56, 70, 84, 98, 112, 126, 140].map((x) => (
            <path key={x} d={`M${x} 42V126`} stroke="#3B3D4D" strokeWidth="1.4" strokeLinecap="round" />
          ))}
          <rect x="88" y="106" width="24" height="12" rx="1.5" fill="#FFFFFF" stroke="#050507" strokeWidth="1" />
          <circle cx="100" cy="112" r="2.6" stroke="#E11D48" strokeWidth="1.4" />
        </svg>
      );
    case 'cap':
      return (
        <svg viewBox="0 0 200 160" fill="none" className={sizeClass} aria-hidden="true">
          <path d="M46 104C46 66 72 44 104 44C136 44 154 68 154 104H46Z" fill="#1B1C24" stroke="#050507" strokeWidth="2.2" />
          <path d="M42 104C78 96 132 96 172 112C142 122 84 122 42 104Z" fill="#12131A" stroke="#050507" strokeWidth="2.2" />
        </svg>
      );
    case 'cargo':
      return (
        <svg viewBox="0 0 200 160" fill="none" className={sizeClass} aria-hidden="true">
          <path d="M62 24H138L148 138H112L100 72L88 138H52L62 24Z" fill="#1B1C24" stroke="#050507" strokeWidth="2.2" />
          <rect x="50" y="66" width="20" height="26" fill="#2A2C38" stroke="#050507" strokeWidth="1.6" />
          <rect x="130" y="66" width="20" height="26" fill="#2A2C38" stroke="#050507" strokeWidth="1.6" />
        </svg>
      );
    case 'tee':
      return (
        <svg viewBox="0 0 200 160" fill="none" className={sizeClass} aria-hidden="true">
          <path d="M72 28L34 48L48 76L66 68V134H134V68L152 76L166 48L128 28C118 38 82 38 72 28Z" fill="#F4F2EC" stroke="#050507" strokeWidth="2.2" />
          <circle cx="118" cy="64" r="5" stroke="#050507" strokeWidth="1.4" />
        </svg>
      );
    case 'jacket':
      return (
        <svg viewBox="0 0 200 160" fill="none" className={sizeClass} aria-hidden="true">
          <path d="M76 26H124L162 56L150 132H132L126 76V134H74V76L68 132H50L38 56L76 26Z" fill="#1B1C24" stroke="#050507" strokeWidth="2.2" />
          <path d="M100 28V134" stroke="#4D4E63" strokeWidth="1.8" />
          <rect x="108" y="54" width="3" height="14" fill="#E11D48" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 200 160" fill="none" className={sizeClass} aria-hidden="true">
          <path d="M74 32C74 20 126 20 126 32L164 56L152 132H134L128 76V134H72V76L66 132H48L36 56L74 32Z" fill="#1B1C24" stroke="#050507" strokeWidth="2.2" />
          <path d="M78 96H122L128 122H72L78 96Z" stroke="#4D4E63" strokeWidth="1.6" />
        </svg>
      );
  }
}

function SculptedWhiteBackdropSvg({ compact }: { compact?: boolean }) {
  const reactId = useId();
  const gradId = `vsq-portal-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg
      viewBox="0 0 400 300"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none select-none"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="100%" stopColor="#F4F5F8" stopOpacity="0.96" />
        </linearGradient>
      </defs>

      {/* Clean architectural white studio frame */}
      <path
        d="M36 22 L338 14 L382 54 L374 268 L334 286 L58 282 L18 244 L22 52 Z"
        fill={`url(#${gradId})`}
        stroke="#050507"
        strokeOpacity="0.06"
        strokeWidth="1"
      />

      {!compact && (
        <path
          d="M36 22 L18 52 M338 14 L382 54 M374 268 L334 286"
          stroke="#050507"
          strokeOpacity="0.14"
          strokeWidth="1.2"
          fill="none"
        />
      )}
    </svg>
  );
}

function isDarkBackedPhoto(url: string): boolean {
  return /(_dark_|hero_)/i.test(url);
}

export function GarmentVisual({
  imageUrl,
  secondaryImageUrl,
  name,
  sku,
  garmentType,
  motifType,
  compact = false,
  className = 'w-full h-full',
}: GarmentVisualProps) {
  const { lang } = useStore();
  const [imgFailed, setImgFailed] = useState(false);
  const [secondaryFailed, setSecondaryFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  useEffect(() => {
    setSecondaryFailed(false);
  }, [secondaryImageUrl]);

  const hasPrimary = Boolean(imageUrl && !imgFailed);
  const hasSecondary = Boolean(secondaryImageUrl && !secondaryFailed);
  const primaryIsDark = imageUrl ? isDarkBackedPhoto(imageUrl) : false;
  const secondaryIsDark = secondaryImageUrl ? isDarkBackedPhoto(secondaryImageUrl) : false;

  return (
    <div
      className="relative w-full h-full overflow-hidden vsq-garment-stage flex items-center justify-center select-none"
      aria-label={!hasPrimary ? name : undefined}
    >
      {/* Hover Chromatic Aura Shift */}
      <div
        aria-hidden="true"
        className="absolute inset-0 vsq-garment-aura opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
      />

      {/* Sculpted Faceted Arch & Color-Blend Backdrop */}
      <SculptedWhiteBackdropSvg compact={compact} />

      {hasPrimary ? (
        <div
          className={`relative z-10 w-full h-full flex items-center justify-center ${
            compact ? 'p-1' : primaryIsDark ? 'p-2.5 sm:p-3.5' : 'p-1.5 sm:p-2'
          }`}
        >
          <img
            src={imageUrl}
            alt={name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`${className} transition-transform duration-300 ease-out group-hover:scale-[1.03] ${
              primaryIsDark
                ? 'object-cover vsq-garment-prism-clip shadow-[0_12px_28px_-14px_rgba(5,5,7,0.45)]'
                : 'object-contain vsq-garment-cutout-light'
            }`}
          />
        </div>
      ) : (
        <div className="relative z-10 flex flex-col items-center justify-center gap-2 px-3 text-center">
          <GarmentSchematicSvg garmentType={garmentType} compact={compact} />
          {!compact && (
            <div className="flex items-center gap-2 text-[11px] font-mono tracking-wider text-[#3F414E]">
              <MotifGlyph motifType={motifType} className="w-3.5 h-3.5 text-[#D91E36]" />
              <span>{sku || garmentType.toUpperCase()}</span>
              <span aria-hidden="true">·</span>
              <span>{tx(lang, 'Студийн архив', 'Studio Archive')}</span>
            </div>
          )}
        </div>
      )}

      {hasSecondary && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 z-20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none ${
            compact ? 'p-1' : secondaryIsDark ? 'p-2.5 sm:p-3.5' : 'p-1.5 sm:p-2'
          }`}
        >
          <img
            src={secondaryImageUrl}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setSecondaryFailed(true)}
            className={`w-full h-full ${
              secondaryIsDark
                ? 'object-cover vsq-garment-prism-clip shadow-[0_12px_28px_-14px_rgba(5,5,7,0.45)]'
                : 'object-contain vsq-garment-cutout-light'
            }`}
          />
        </div>
      )}
    </div>
  );
}
