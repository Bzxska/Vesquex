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

  const dropTimestampLabel = formatDropDateUlat(targetIso, lang);

  const ringStroke = (unit: RingUnit, base: string) =>
    activeRing === unit ? '#FF4D5A' : base;

  const unitCardClass = (unit: RingUnit) =>
    `group y2k-space-panel border transition-colors duration-200 px-3.5 sm:px-5 py-4 flex flex-col items-center text-center cursor-default ${
      activeRing === unit
        ? 'border-[#FF4D5A]/75'
        : 'border-white/12 hover:border-white/30'
    }`;

  return (
    <div
      className="w-full max-w-5xl mx-auto flex flex-col items-center text-center"
      aria-label={tx(lang, 'Шинэ цувралын цаг тоолуур', 'Capsule drop countdown')}
    >
      {/* Clean unboxed editorial kicker */}
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-[#C9CBD6] mb-3">
        {content.dropBannerBadge && (
          <span className="text-[#FF5A67] font-semibold">{content.dropBannerBadge}</span>
        )}
        {content.dropBannerBadge && (
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
        )}
        <span>
          {remaining.expired
            ? tx(lang, 'Тоолуур дууслаа', 'Drop Window Active')
            : tx(lang, 'Шинэ цувралын хугацаа', 'Next Capsule Drop')}
        </span>
      </div>

      <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#FFFFFF] max-w-2xl text-balance">
        {remaining.expired
          ? content.dropBannerExpiredText ||
            tx(lang, 'Шинэ цуврал худалдаанд гарлаа.', 'New capsule drop is now live.')
          : content.dropBannerTitle ||
            tx(lang, 'Хязгаарлагдмал цуврал гарах хүртэл', 'Countdown to Limited Capsule')}
      </h2>

      {/* Symmetrical Orbital Eclipse Chronometer */}
      <div className="mt-9 w-full grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-6 lg:gap-8">
        {/* Left Wing: Days & Hours */}
        <div className="grid grid-cols-2 md:grid-cols-1 gap-3 sm:gap-3.5 order-2 md:order-1">
          <div
            onMouseEnter={() => setActiveRing('days')}
            onMouseLeave={() => setActiveRing(null)}
            className={unitCardClass('days')}
          >
            <div className="w-full flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.14em] sm:tracking-[0.18em] text-[#9D9FAA] mb-1.5">
              <span className="whitespace-nowrap shrink-0">01</span>
              <span className={`whitespace-nowrap shrink-0 ${activeRing === 'days' ? 'text-[#FF6B74]' : 'text-[#C9CBD6]'}`}>
                {tx(lang, 'Өдөр', 'Days')}
              </span>
            </div>
            <p className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#FFFFFF] tabular-nums leading-none">
              {pad(remaining.days)}
            </p>
            <svg viewBox="0 0 100 2" className="mt-3 w-full h-[2px]" preserveAspectRatio="none" aria-hidden="true">
              <rect x="0" y="0" width="100" height="2" fill="rgba(255,255,255,0.1)" />
              <rect x="0" y="0" width={dayPct} height="2" fill="#EAEBF1" />
            </svg>
          </div>

          <div
            onMouseEnter={() => setActiveRing('hours')}
            onMouseLeave={() => setActiveRing(null)}
            className={unitCardClass('hours')}
          >
            <div className="w-full flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.14em] sm:tracking-[0.18em] text-[#9D9FAA] mb-1.5">
              <span className="whitespace-nowrap shrink-0">02</span>
              <span className={`whitespace-nowrap shrink-0 ${activeRing === 'hours' ? 'text-[#FF6B74]' : 'text-[#C9CBD6]'}`}>
                {tx(lang, 'Цаг', 'Hours')}
              </span>
            </div>
            <p className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#FFFFFF] tabular-nums leading-none">
              {pad(remaining.hours)}
            </p>
            <svg viewBox="0 0 100 2" className="mt-3 w-full h-[2px]" preserveAspectRatio="none" aria-hidden="true">
              <rect x="0" y="0" width="100" height="2" fill="rgba(255,255,255,0.1)" />
              <rect x="0" y="0" width={hourPct} height="2" fill="#EAEBF1" />
            </svg>
          </div>
        </div>

        {/* Centerpiece: Live Kinetic 4-Orbit Eclipse Reticle */}
        <div className="relative flex items-center justify-center order-1 md:order-2 py-2">
          <div
            className="relative w-[228px] h-[228px] sm:w-[264px] sm:h-[264px] flex items-center justify-center"
            role="img"
            aria-label={
              remaining.expired
                ? tx(
                    lang,
                    'Цаг тоолуур дууссан — шинэ цуврал худалдаанд гарлаа',
                    'Countdown finished — new capsule is live',
                  )
                : tx(
                    lang,
                    `${remaining.days} өдөр, ${remaining.hours} цаг, ${remaining.minutes} минут, ${remaining.seconds} секунд үлдлээ`,
                    `${remaining.days} days, ${remaining.hours} hours, ${remaining.minutes} minutes, ${remaining.seconds} seconds remaining`,
                  )
            }
          >
            {/* Subtle Crimson Eclipse Halo */}
            <div
              className="absolute inset-4 rounded-full pointer-events-none bg-[radial-gradient(circle_at_center,rgba(225,29,72,0.24)_0%,rgba(130,14,36,0.08)_54%,transparent_74%)]"
              aria-hidden="true"
            />

            <svg
              viewBox="0 0 260 260"
              className="w-full h-full overflow-visible"
              aria-hidden="true"
            >
              {/* Alignment Zenith Axis */}
              <line
                x1="130"
                y1="6"
                x2="130"
                y2="254"
                stroke="rgba(255,255,255,0.09)"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <line
                x1="6"
                y1="130"
                x2="254"
                y2="130"
                stroke="rgba(255,255,255,0.09)"
                strokeWidth="1"
                strokeDasharray="3 4"
              />

              {/* Zenith Lock Marker */}
              <polygon points="130,3 134,11 126,11" fill="#FF4D5A" />

              {/* Ring 1: Days (outermost, r=112) */}
              <circle
                cx="130"
                cy="130"
                r="112"
                fill="none"
                stroke={ringStroke('days', 'rgba(255,255,255,0.16)')}
                strokeWidth={activeRing === 'days' ? '1.6' : '1'}
                className="transition-colors duration-200"
              />
              <g transform={`rotate(${dayAngle} 130 130)`}>
                <circle cx="130" cy="18" r="5" fill="#040407" stroke="#FFFFFF" strokeWidth="1.5" />
                <circle cx="130" cy="18" r="1.8" fill="#FF4D5A" />
              </g>

              {/* Ring 2: Hours (r=88) */}
              <circle
                cx="130"
                cy="130"
                r="88"
                fill="none"
                stroke={ringStroke('hours', 'rgba(255,255,255,0.2)')}
                strokeWidth={activeRing === 'hours' ? '1.6' : '1'}
                strokeDasharray="6 4"
                className="transition-colors duration-200"
              />
              <g transform={`rotate(${hourAngle} 130 130)`}>
                <rect
                  x="126.5"
                  y="38.5"
                  width="7"
                  height="7"
                  transform="rotate(45 130 42)"
                  fill="#EAEBF1"
                />
              </g>

              {/* Ring 3: Minutes (r=64) */}
              <circle
                cx="130"
                cy="130"
                r="64"
                fill="none"
                stroke={ringStroke('minutes', 'rgba(255,77,90,0.34)')}
                strokeWidth={activeRing === 'minutes' ? '1.8' : '1.1'}
                className="transition-colors duration-200"
              />
              <g transform={`rotate(${minuteAngle} 130 130)`}>
                <circle cx="130" cy="66" r="4.2" fill="#FF4D5A" />
              </g>

              {/* Ring 4: Seconds (innermost active sweep, r=42) */}
              <circle
                cx="130"
                cy="130"
                r="42"
                fill="none"
                stroke={ringStroke('seconds', 'rgba(255,255,255,0.28)')}
                strokeWidth={activeRing === 'seconds' ? '1.8' : '1.1'}
                strokeDasharray="2 3"
                className="transition-colors duration-200"
              />
              <g transform={`rotate(${secondAngle} 130 130)`}>
                <line
                  x1="130"
                  y1="130"
                  x2="130"
                  y2="88"
                  stroke="rgba(255,77,90,0.65)"
                  strokeWidth="1.2"
                />
                <circle cx="130" cy="88" r="3.4" fill="#FFFFFF" />
              </g>

              {/* Inner Eclipse Core */}
              <circle
                cx="130"
                cy="130"
                r="22"
                fill="#070409"
                stroke="rgba(255,255,255,0.35)"
                strokeWidth="1.2"
              />
              <path
                d="M130 115L132.4 127.6L145 130L132.4 132.4L130 145L127.6 132.4L115 130L127.6 127.6L130 115Z"
                fill={remaining.expired ? '#FF4D5A' : '#FFFFFF'}
              />
            </svg>
          </div>
        </div>

        {/* Right Wing: Minutes & Seconds */}
        <div className="grid grid-cols-2 md:grid-cols-1 gap-3 sm:gap-3.5 order-3">
          <div
            onMouseEnter={() => setActiveRing('minutes')}
            onMouseLeave={() => setActiveRing(null)}
            className={unitCardClass('minutes')}
          >
            <div className="w-full flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.14em] sm:tracking-[0.18em] text-[#9D9FAA] mb-1.5">
              <span className="whitespace-nowrap shrink-0">03</span>
              <span className={`whitespace-nowrap shrink-0 ${activeRing === 'minutes' ? 'text-[#FF6B74]' : 'text-[#C9CBD6]'}`}>
                {tx(lang, 'Минут', 'Minutes')}
              </span>
            </div>
            <p className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#FFFFFF] tabular-nums leading-none">
              {pad(remaining.minutes)}
            </p>
            <svg viewBox="0 0 100 2" className="mt-3 w-full h-[2px]" preserveAspectRatio="none" aria-hidden="true">
              <rect x="0" y="0" width="100" height="2" fill="rgba(255,255,255,0.1)" />
              <rect x="0" y="0" width={minutePct} height="2" fill="#FF6B74" />
            </svg>
          </div>

          <div
            onMouseEnter={() => setActiveRing('seconds')}
            onMouseLeave={() => setActiveRing(null)}
            className={unitCardClass('seconds')}
          >
            <div className="w-full flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.14em] sm:tracking-[0.18em] text-[#9D9FAA] mb-1.5">
              <span className="whitespace-nowrap shrink-0">04</span>
              <span className={`whitespace-nowrap shrink-0 ${activeRing === 'seconds' ? 'text-[#FF6B74]' : 'text-[#FF5A67]'}`}>
                {tx(lang, 'Секунд', 'Seconds')}
              </span>
            </div>
            <p className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#FF6B74] tabular-nums leading-none">
              {pad(remaining.seconds)}
            </p>
            <svg viewBox="0 0 100 2" className="mt-3 w-full h-[2px]" preserveAspectRatio="none" aria-hidden="true">
              <rect x="0" y="0" width="100" height="2" fill="rgba(255,255,255,0.1)" />
              <rect x="0" y="0" width={secondPct} height="2" fill="#FF4D5A" />
            </svg>
          </div>
        </div>
      </div>

      {/* Exact Drop Timestamp & Primary CTA */}
      <div className="mt-7 flex flex-col items-center gap-4">
        {dropTimestampLabel && (
          <p className="text-xs font-mono text-[#9D9FAA] tracking-[0.12em] uppercase tabular-nums">
            {remaining.expired
              ? `${tx(lang, 'Нийтлэгдсэн', 'Dropped')} · ${dropTimestampLabel}`
              : `${tx(lang, 'Гарах цаг', 'Releases')} · ${dropTimestampLabel}`}
          </p>
        )}

        <button
          type="button"
          onClick={() => navigate('/collection')}
          className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-2 px-6 py-3 text-xs sm:text-sm font-bold tracking-wide transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF4D5A]"
        >
          <span>{content.dropBannerCtaLabel || tx(lang, 'Загварууд үзэх', 'Shop Capsule')}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
