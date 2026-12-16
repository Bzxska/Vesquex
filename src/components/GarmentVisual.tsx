import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import type { GarmentType, MotifType } from '../types/vesquex';
import { tx } from '../utils/i18n';

interface GarmentVisualProps {
  imageUrl?: string;
  name: string;
  sku?: string;
  garmentType: GarmentType;
  motifType: MotifType;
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

function GarmentSchematicSvg({ garmentType }: { garmentType: GarmentType }) {
  switch (garmentType) {
    case 'beanie':
      return (
        <svg viewBox="0 0 200 160" fill="none" className="w-44 h-36" aria-hidden="true">
          <path
            d="M44 106C44 62 66 36 100 36C134 36 156 62 156 106"
            fill="#14151D"
            stroke="#A8AAB8"
            strokeWidth="2"
          />
          <rect x="40" y="96" width="120" height="32" rx="6" fill="#0D0E14" stroke="#E2E4EC" strokeWidth="2" />
          {[56, 70, 84, 98, 112, 126, 140].map((x) => (
            <path key={x} d={`M${x} 42V126`} stroke="#38394A" strokeWidth="1.4" strokeLinecap="round" />
          ))}
          <rect x="88" y="106" width="24" height="12" rx="1.5" fill="#FFFFFF" />
          <circle cx="100" cy="112" r="2.5" stroke="#040407" strokeWidth="1.3" />
        </svg>
      );
    case 'cap':
      return (
        <svg viewBox="0 0 200 160" fill="none" className="w-44 h-36" aria-hidden="true">
          <path d="M46 104C46 66 72 44 104 44C136 44 154 68 154 104H46Z" fill="#14151D" stroke="#E2E4EC" strokeWidth="2" />
          <path d="M42 104C78 96 132 96 172 112C142 122 84 122 42 104Z" fill="#0D0E14" stroke="#A8AAB8" strokeWidth="2" />
        </svg>
      );
    case 'cargo':
      return (
        <svg viewBox="0 0 200 160" fill="none" className="w-44 h-36" aria-hidden="true">
          <path d="M62 24H138L148 138H112L100 72L88 138H52L62 24Z" fill="#14151D" stroke="#E2E4EC" strokeWidth="2" />
          <rect x="50" y="66" width="20" height="26" fill="#1D1E29" stroke="#A8AAB8" strokeWidth="1.5" />
          <rect x="130" y="66" width="20" height="26" fill="#1D1E29" stroke="#A8AAB8" strokeWidth="1.5" />
        </svg>
      );
    case 'tee':
      return (
        <svg viewBox="0 0 200 160" fill="none" className="w-44 h-36" aria-hidden="true">
          <path d="M72 28L34 48L48 76L66 68V134H134V68L152 76L166 48L128 28C118 38 82 38 72 28Z" fill="#151620" stroke="#E2E4EC" strokeWidth="2" />
        </svg>
      );
    case 'jacket':
      return (
        <svg viewBox="0 0 200 160" fill="none" className="w-44 h-36" aria-hidden="true">
          <path d="M76 26H124L162 56L150 132H132L126 76V134H74V76L68 132H50L38 56L76 26Z" fill="#14151D" stroke="#E2E4EC" strokeWidth="2" />
          <path d="M100 28V134" stroke="#4D4E63" strokeWidth="1.8" />
          <rect x="108" y="54" width="3" height="14" fill="#FFFFFF" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 200 160" fill="none" className="w-44 h-36" aria-hidden="true">
          <path d="M74 32C74 20 126 20 126 32L164 56L152 132H134L128 76V134H72V76L66 132H48L36 56L74 32Z" fill="#14151D" stroke="#E2E4EC" strokeWidth="2" />
          <path d="M78 96H122L128 122H72L78 96Z" stroke="#4D4E63" strokeWidth="1.6" />
        </svg>
      );
  }
}

export function GarmentVisual({
  imageUrl,
  name,
  sku,
  garmentType,
  motifType,
  className = 'w-full h-full',
}: GarmentVisualProps) {
  const { lang } = useStore();
  const [imgFailed, setImgFailed] = useState(false);

  if (imageUrl && !imgFailed) {
    return (
      <img
        src={imageUrl}
        alt={name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${className} object-cover`}
      />
    );
  }

  return (
    <div
      className={`${className} relative flex flex-col items-center justify-center bg-[#09090E] text-[#F5F6FA] select-none overflow-hidden`}
      aria-label={name}
    >
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.28) 0.85px, transparent 0.85px)',
          backgroundSize: '20px 20px',
        }}
      />
      <div className="relative z-10 flex flex-col items-center gap-3 px-4 text-center">
        <GarmentSchematicSvg garmentType={garmentType} />
        <div className="flex items-center gap-2 text-[11px] font-mono tracking-wider text-[#9D9FAA]">
          <MotifGlyph motifType={motifType} className="w-3.5 h-3.5 text-[#FFFFFF]" />
          <span>{sku || garmentType.toUpperCase()}</span>
          <span aria-hidden="true">·</span>
          <span>{tx(lang, 'Студийн архив', 'Studio Archive')}</span>
        </div>
      </div>
    </div>
  );
}
