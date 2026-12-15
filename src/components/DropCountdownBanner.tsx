import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface RemainingTime {
  expired: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function computeRemaining(targetIso: string): RemainingTime {
  const targetMs = Date.parse(targetIso);
  if (!Number.isFinite(targetMs)) {
    return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const diff = targetMs - Date.now();
  if (diff <= 0) {
    return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { expired: false, days, hours, minutes, seconds };
}

export function DropCountdownBanner() {
  const { storeConfig, navigate } = useStore();
  const content = storeConfig.siteContent;
  const enabled = content.dropBannerEnabled === 'true';
  const targetIso = content.dropBannerTargetIso || '';

  const [remaining, setRemaining] = useState<RemainingTime>(() => computeRemaining(targetIso));

  useEffect(() => {
    if (!enabled) return;
    setRemaining(computeRemaining(targetIso));
    const timer = window.setInterval(() => {
      setRemaining(computeRemaining(targetIso));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [enabled, targetIso]);

  if (!enabled) return null;

  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <div className="bg-[#040407] text-[#F5F6FA] border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2.5 min-w-0 truncate">
          {content.dropBannerBadge && (
            <span className="font-mono text-[#FF5A67] font-semibold tracking-wider uppercase shrink-0">
              {content.dropBannerBadge}
            </span>
          )}
          <span aria-hidden="true" className="text-white/30 shrink-0">
            ·
          </span>
          <span className="truncate text-[#C8CAD6]">
            {remaining.expired
              ? content.dropBannerExpiredText || 'Drop is now live.'
              : content.dropBannerTitle || 'Limited Drop Countdown'}
          </span>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          {!remaining.expired && (
            <span
              className="font-mono tabular-nums text-[#FFFFFF] tracking-tight whitespace-nowrap"
              aria-label="Drop countdown timer"
            >
              {remaining.days}d {pad(remaining.hours)}h {pad(remaining.minutes)}m {pad(remaining.seconds)}s
            </span>
          )}
          <button
            type="button"
            onClick={() => navigate('/collection')}
            className="hidden sm:inline-flex items-center gap-1 text-[#FF6B74] hover:text-[#FFFFFF] transition-colors font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{content.dropBannerCtaLabel || 'Shop Capsule'}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
