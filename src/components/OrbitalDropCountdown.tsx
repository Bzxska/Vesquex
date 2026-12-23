import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AppLanguage } from '../types/vesquex';
import { tx } from '../utils/i18n';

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

function formatDropDateUlat(targetIso: string, lang: AppLanguage): string {
  const targetMs = Date.parse(targetIso);
  if (!Number.isFinite(targetMs)) return '';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ulaanbaatar',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date(targetMs));
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    return `${get('year')}.${get('month')}.${get('day')} · ${get('hour')}:${get('minute')} ${tx(lang, 'УБ', 'UB')}`;
  } catch {
    return '';
  }
}

type RingUnit = 'days' | 'hours' | 'minutes' | 'seconds';

export function OrbitalDropCountdown() {
  const { storeConfig, navigate, lang, refreshNow } = useStore();
  const content = storeConfig.siteContent;
  const enabled = content.dropBannerEnabled === 'true';
  const targetIso = (content.dropBannerTargetIso || '').trim();
  const hasValidTarget = Boolean(targetIso) && Number.isFinite(Date.parse(targetIso));

  const [remaining, setRemaining] = useState<RemainingTime>(() => computeRemaining(targetIso));
  const [activeRing, setActiveRing] = useState<RingUnit | null>(null);
  const wasExpiredRef = useRef<boolean>(computeRemaining(targetIso).expired);

  useEffect(() => {
    if (!enabled || !hasValidTarget) return;
    const initial = computeRemaining(targetIso);
    wasExpiredRef.current = initial.expired;
    setRemaining(initial);
    const timer = window.setInterval(() => {
      const next = computeRemaining(targetIso);
      setRemaining(next);
      if (!wasExpiredRef.current && next.expired) {
        wasExpiredRef.current = true;
        refreshNow();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [enabled, hasValidTarget, targetIso, refreshNow]);

  if (!enabled || !hasValidTarget) return null;

  const pad = (n: number) => String(n).padStart(2, '0');

  // Orbital rotation angles (0deg at top zenith when aligned at zero)
  const dayAngle = remaining.expired ? 0 : Math.min(360, (remaining.days / 14) * 360);
  const hourAngle = remaining.expired ? 0 : (remaining.hours / 24) * 360;
  const minuteAngle = remaining.expired ? 0 : (remaining.minutes / 60) * 360;
  const secondAngle = remaining.expired ? 0 : (remaining.seconds / 60) * 360;

  // Fill progress percentages within each cycle
  const dayPct = remaining.expired ? 100 : Math.max(6, Math.min(100, (1 - remaining.days / 14) * 100));
  const hourPct = remaining.expired ? 100 : Math.max(6, (1 - remaining.hours / 24) * 100);
  const minutePct = remaining.expired ? 100 : Math.max(6, (1 - remaining.minutes / 60) * 100);
  const secondPct = remaining.expired ? 100 : Math.max(6, ((60 - remaining.seconds) / 60) * 100);

  const saleTimestampLabel = formatDropDateUlat(targetIso, lang);

  const ringStroke = (unit: RingUnit, base: string) =>
    activeRing === unit ? '#FF4D5A' : base;

  const units: {
    key: RingUnit;
    label: string;
    value: string;
    pct: number;
    barColor: string;
    textColor: string;
  }[] = [
    {
      key: 'days',
      label: tx(lang, 'Өдөр', 'Days'),
      value: pad(remaining.days),
      pct: dayPct,
      barColor: '#EAEBF1',
      textColor: 'text-[#FFFFFF]',
    },
    {
      key: 'hours',
      label: tx(lang, 'Цаг', 'Hrs'),
      value: pad(remaining.hours),
      pct: hourPct,
      barColor: '#EAEBF1',
      textColor: 'text-[#FFFFFF]',
    },
    {
      key: 'minutes',
      label: tx(lang, 'Мин', 'Min'),
      value: pad(remaining.minutes),
      pct: minutePct,
      barColor: '#FF6B74',
      textColor: 'text-[#FFFFFF]',
    },
    {
      key: 'seconds',
      label: tx(lang, 'Сек', 'Sec'),
      value: pad(remaining.seconds),
      pct: secondPct,
      barColor: '#FF4D5A',
      textColor: 'text-[#FF6B74]',
    },
  ];

  const renderUnit = (u: {
    key: RingUnit;
    label: string;
    value: string;
    pct: number;
    barColor: string;
    textColor: string;
  }) => (
    <div
      key={u.key}
      onMouseEnter={() => setActiveRing(u.key)}
      onMouseLeave={() => setActiveRing(null)}
      className="flex flex-col items-center text-center cursor-default min-w-[54px] sm:min-w-[68px]"
    >
      <p
        className={`font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight tabular-nums leading-none transition-transform duration-200 ${
          activeRing === u.key ? 'scale-105' : ''
        } ${u.textColor}`}
      >
        {u.value}
      </p>
      <span
        className={`mt-1.5 text-[10px] font-mono uppercase tracking-[0.18em] transition-colors ${
          activeRing === u.key ? 'text-[#FF6B74]' : 'text-[#9D9FAA]'
        }`}
      >
        {u.label}
      </span>
      <svg viewBox="0 0 100 2" className="mt-1.5 w-11 sm:w-14 h-[2px]" preserveAspectRatio="none" aria-hidden="true">
        <rect x="0" y="0" width="100" height="2" fill="rgba(255,255,255,0.12)" />
        <rect x="0" y="0" width={u.pct} height="2" fill={activeRing === u.key ? '#FF4D5A' : u.barColor} />
      </svg>
    </div>
  );

  return (
    <div
      className="w-full max-w-4xl mx-auto flex flex-col items-center text-center"
      aria-label={tx(lang, 'Хямдралын цаг тоолуур', 'Sale countdown')}
    >
      {/* Open unboxed kicker & title */}
      <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.22em]">
        <span className="text-[#FF5A67] font-semibold">
          {content.dropBannerBadge || tx(lang, 'ХЯМДРАЛ', 'SALE')}
        </span>
        <span aria-hidden="true" className="text-white/25">
          ·
        </span>
        <h2 className="font-display text-xs sm:text-sm font-bold tracking-tight text-[#FFFFFF] normal-case">
          {remaining.expired
            ? content.dropBannerExpiredText ||
              tx(lang, 'Хямдрал дууссан байна.', 'This sale has ended.')
            : content.dropBannerTitle ||
              tx(lang, 'Онцгой хямдрал дуусах хүртэл', 'Sale Ends Soon')}
        </h2>
      </div>

      {/* Box-Free Symmetrical Layout: Large Kinetic Orbit + Floating Numerals */}
      <div className="mt-3 sm:mt-4 w-full flex flex-col md:flex-row items-center justify-center gap-4 md:gap-8 lg:gap-12">
        {/* Desktop Left Wing: Days & Hours */}
        <div className="hidden md:flex items-center gap-7 lg:gap-9">
          {renderUnit(units[0])}
          <span className="text-2xl font-display text-white/20 -mt-5" aria-hidden="true">:</span>
          {renderUnit(units[1])}
        </div>

        {/* Centerpiece: Large Live Kinetic 4-Orbit Eclipse Reticle */}
        <div
          className="relative w-[176px] h-[176px] sm:w-[216px] sm:h-[216px] shrink-0 flex items-center justify-center"
          role="img"
          aria-label={
            remaining.expired
              ? tx(lang, 'Хямдрал дууссан', 'Sale ended')
              : tx(
                  lang,
                  `Хямдрал дуусахад ${remaining.days} өдөр, ${remaining.hours} цаг, ${remaining.minutes} минут, ${remaining.seconds} секунд үлдлээ`,
                  `${remaining.days} days, ${remaining.hours} hours, ${remaining.minutes} minutes, ${remaining.seconds} seconds left in sale`,
                )
          }
        >
          <div
            className="absolute inset-0 rounded-full pointer-events-none bg-[radial-gradient(circle_at_center,rgba(225,29,72,0.28)_0%,rgba(130,14,36,0.09)_50%,transparent_72%)]"
            aria-hidden="true"
          />

          <svg viewBox="0 0 260 260" className="w-full h-full overflow-visible" aria-hidden="true">
            <line x1="130" y1="6" x2="130" y2="254" stroke="rgba(255,255,255,0.1)" strokeWidth="1" strokeDasharray="3 4" />
            <line x1="6" y1="130" x2="254" y2="130" stroke="rgba(255,255,255,0.1)" strokeWidth="1" strokeDasharray="3 4" />
            <polygon points="130,2 135,11 125,11" fill="#FF4D5A" />

            {/* Ring 1: Days */}
            <circle
              cx="130"
              cy="130"
              r="112"
              fill="none"
              stroke={ringStroke('days', 'rgba(255,255,255,0.18)')}
              strokeWidth={activeRing === 'days' ? '2' : '1.1'}
              className="transition-colors duration-200"
            />
            <g transform={`rotate(${dayAngle} 130 130)`}>
              <circle cx="130" cy="18" r="5.5" fill="#040407" stroke="#FFFFFF" strokeWidth="1.6" />
              <circle cx="130" cy="18" r="2" fill="#FF4D5A" />
            </g>

            {/* Ring 2: Hours */}
            <circle
              cx="130"
              cy="130"
              r="88"
              fill="none"
              stroke={ringStroke('hours', 'rgba(255,255,255,0.22)')}
              strokeWidth={activeRing === 'hours' ? '2' : '1.1'}
              strokeDasharray="6 4"
              className="transition-colors duration-200"
            />
            <g transform={`rotate(${hourAngle} 130 130)`}>
              <rect x="126.2" y="38.2" width="7.6" height="7.6" transform="rotate(45 130 42)" fill="#EAEBF1" />
            </g>

            {/* Ring 3: Minutes */}
            <circle
              cx="130"
              cy="130"
              r="64"
              fill="none"
              stroke={ringStroke('minutes', 'rgba(255,77,90,0.4)')}
              strokeWidth={activeRing === 'minutes' ? '2.2' : '1.2'}
              className="transition-colors duration-200"
            />
            <g transform={`rotate(${minuteAngle} 130 130)`}>
              <circle cx="130" cy="66" r="4.5" fill="#FF4D5A" />
            </g>

            {/* Ring 4: Seconds */}
            <circle
              cx="130"
              cy="130"
              r="42"
              fill="none"
              stroke={ringStroke('seconds', 'rgba(255,255,255,0.3)')}
              strokeWidth={activeRing === 'seconds' ? '2' : '1.1'}
              strokeDasharray="2 3"
              className="transition-colors duration-200"
            />
            <g transform={`rotate(${secondAngle} 130 130)`}>
              <line x1="130" y1="130" x2="130" y2="88" stroke="rgba(255,77,90,0.75)" strokeWidth="1.4" />
              <circle cx="130" cy="88" r="3.6" fill="#FFFFFF" />
            </g>

            {/* Center Core */}
            <circle cx="130" cy="130" r="22" fill="#070409" stroke="rgba(255,255,255,0.38)" strokeWidth="1.3" />
            <path
              d="M130 115L132.5 127.5L145 130L132.5 132.5L130 145L127.5 132.5L115 130L127.5 127.5L130 115Z"
              fill={remaining.expired ? '#FF4D5A' : '#FFFFFF'}
            />
          </svg>
        </div>

        {/* Desktop Right Wing: Minutes & Seconds */}
        <div className="hidden md:flex items-center gap-7 lg:gap-9">
          {renderUnit(units[2])}
          <span className="text-2xl font-display text-white/20 -mt-5" aria-hidden="true">:</span>
          {renderUnit(units[3])}
        </div>

        {/* Mobile Single Open Row (no boxes) */}
        <div className="flex md:hidden items-center justify-center gap-3 sm:gap-5 w-full">
          {renderUnit(units[0])}
          <span className="text-lg font-display text-white/20 -mt-5" aria-hidden="true">:</span>
          {renderUnit(units[1])}
          <span className="text-lg font-display text-white/20 -mt-5" aria-hidden="true">:</span>
          {renderUnit(units[2])}
          <span className="text-lg font-display text-white/20 -mt-5" aria-hidden="true">:</span>
          {renderUnit(units[3])}
        </div>
      </div>

      {/* Compact inline timestamp + CTA */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:gap-5">
        {saleTimestampLabel && (
          <p className="text-[11px] font-mono text-[#9D9FAA] tracking-[0.12em] uppercase tabular-nums">
            {remaining.expired
              ? `${tx(lang, 'Дууссан', 'Ended')} · ${saleTimestampLabel}`
              : `${tx(lang, 'Дуусах', 'Ends')} · ${saleTimestampLabel}`}
          </p>
        )}

        <button
          type="button"
          onClick={() => navigate('/collection')}
          className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold tracking-wide transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF4D5A]"
        >
          <span>{content.dropBannerCtaLabel || tx(lang, 'Хямдрал үзэх', 'Shop Sale')}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
