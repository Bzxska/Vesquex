import React, { useEffect, useRef, useState } from 'react';
import { Home, LayoutGrid, LogIn, PackageSearch, Ruler, UserCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AppRoute } from '../types/vesquex';
import { tx } from '../utils/i18n';

const SCROLL_STOP_DELAY_MS = 210;
const SCROLL_HIDE_THRESHOLD_PX = 6;

export function MobileBottomNav() {
  const {
    lang,
    route,
    navigate,
    isTrackerOpen,
    setTrackerOpen,
    isAccountOpen,
    setAccountOpen,
    isFilterDrawerOpen,
    isCartOpen,
    isCheckoutOpen,
    selectedProduct,
    user,
    storeConfig,
  } = useStore();
  const content = storeConfig.siteContent;

  const [isScrolling, setIsScrolling] = useState(false);
  const [revealCycle, setRevealCycle] = useState(0);
  const stopTimerRef = useRef<number | null>(null);
  const anchorScrollYRef = useRef<number>(
    typeof window !== 'undefined' ? window.scrollY : 0,
  );
  const isScrollingRef = useRef(false);

  useEffect(() => {
    const clearStopTimer = () => {
      if (stopTimerRef.current !== null) {
        window.clearTimeout(stopTimerRef.current);
        stopTimerRef.current = null;
      }
    };

    const finishScroll = () => {
      clearStopTimer();
      anchorScrollYRef.current = window.scrollY;
      if (isScrollingRef.current) {
        isScrollingRef.current = false;
        setIsScrolling(false);
        setRevealCycle((c) => c + 1);
      }
    };

    const scheduleShow = () => {
      clearStopTimer();
      stopTimerRef.current = window.setTimeout(finishScroll, SCROLL_STOP_DELAY_MS);
    };

    const handleScroll = () => {
      const currentY = window.scrollY;
      const delta = Math.abs(currentY - anchorScrollYRef.current);

      if (!isScrollingRef.current && delta < SCROLL_HIDE_THRESHOLD_PX) {
        return;
      }

      anchorScrollYRef.current = currentY;
      if (!isScrollingRef.current) {
        isScrollingRef.current = true;
        setIsScrolling(true);
      }
      scheduleShow();
    };

    const handleScrollEnd = () => {
      if (isScrollingRef.current) {
        finishScroll();
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('scrollend', handleScrollEnd, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('scrollend', handleScrollEnd);
      clearStopTimer();
    };
  }, []);

  const hasActiveOverlay =
    isCartOpen ||
    isCheckoutOpen ||
    isTrackerOpen ||
    isAccountOpen ||
    isFilterDrawerOpen ||
    Boolean(selectedProduct);
  const visible = !isScrolling && !hasActiveOverlay;

  const goToRoute = (to: AppRoute) => {
    if (isTrackerOpen) setTrackerOpen(false);
    if (isAccountOpen) setAccountOpen(false);
    navigate(to);
  };

  const openTracker = () => {
    if (isAccountOpen) setAccountOpen(false);
    setTrackerOpen(true);
  };

  const openAccount = () => {
    if (isTrackerOpen) setTrackerOpen(false);
    setAccountOpen(true);
  };

  const items: {
    id: string;
    label: string;
    active: boolean;
    onClick: () => void;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'home',
      label: content.navHomeLabel || tx(lang, 'Нүүр', 'Home'),
      active: route === '/' && !isTrackerOpen && !isAccountOpen,
      onClick: () => goToRoute('/'),
      icon: <Home className="w-[18px] h-[18px]" aria-hidden="true" />,
    },
    {
      id: 'collection',
      label: content.navCollectionLabel || tx(lang, 'Загвар', 'Collection'),
      active: route === '/collection' && !isTrackerOpen && !isAccountOpen,
      onClick: () => goToRoute('/collection'),
      icon: <LayoutGrid className="w-[18px] h-[18px]" aria-hidden="true" />,
    },
    {
      id: 'sizing',
      label: content.navSizingLabel || tx(lang, 'Хэмжээ', 'Sizing'),
      active: route === '/sizing' && !isTrackerOpen && !isAccountOpen,
      onClick: () => goToRoute('/sizing'),
      icon: <Ruler className="w-[18px] h-[18px]" aria-hidden="true" />,
    },
    {
      id: 'track',
      label: tx(lang, 'Захиалга', 'Track'),
      active: isTrackerOpen,
      onClick: openTracker,
      icon: <PackageSearch className="w-[18px] h-[18px]" aria-hidden="true" />,
    },
    {
      id: 'account',
      label: user ? tx(lang, 'Бүртгэл', 'Account') : tx(lang, 'Нэвтрэх', 'Login'),
      active: isAccountOpen,
      onClick: openAccount,
      icon: user ? (
        <UserCheck className="w-[18px] h-[18px]" aria-hidden="true" />
      ) : (
        <LogIn className="w-[18px] h-[18px]" aria-hidden="true" />
      ),
    },
  ];

  return (
    <div
      aria-hidden={!visible}
      className={`md:hidden fixed bottom-2 inset-x-3 z-40 pb-[env(safe-area-inset-bottom)] ${
        visible ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      <nav
        aria-label={tx(lang, 'Гар утасны үндсэн хэсгүүд', 'Mobile section navigation')}
        className={`relative overflow-hidden y2k-chamfer y2k-space-panel backdrop-blur-xl border border-white/18 shadow-[0_18px_40px_-10px_rgba(0,0,0,0.85),0_0_24px_-12px_rgba(255,77,90,0.45)] vsq-dock-shell ${
          visible ? 'vsq-dock-shell-visible' : 'vsq-dock-shell-hidden'
        }`}
      >
        {/* Top Horizon Hairline & Arrival Crimson/Chrome Sweep */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent"
        />
        {visible && (
          <div
            key={revealCycle}
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 w-1/2 h-[2px] bg-gradient-to-r from-transparent via-[#FF4D5A] via-50% to-white vsq-dock-beam"
          />
        )}

        <div className="grid grid-cols-5 items-stretch h-[50px]">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              tabIndex={visible ? 0 : -1}
              aria-current={item.active ? 'page' : undefined}
              onClick={item.onClick}
              style={{
                transitionDelay: visible ? `${idx * 38}ms` : '0ms',
              }}
              className={`group relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 cursor-pointer active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#FF4D5A] vsq-dock-item ${
                visible ? 'vsq-dock-item-visible' : 'vsq-dock-item-hidden'
              } ${
                item.active
                  ? 'text-[#FFFFFF]'
                  : 'text-[#9D9FAA] hover:text-[#FFFFFF]'
              }`}
            >
              {/* Active Orbital Crimson Reticle & Glow */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 w-6 h-[2px] bg-[#FF4D5A] transition-transform duration-300 ease-[cubic-bezier(0.22,1.24,0.36,1)] ${
                  item.active ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
              {item.active && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-1.5 inset-y-1 bg-radial from-[#FF4D5A]/18 via-transparent to-transparent"
                />
              )}

              <span
                className={`relative z-10 transition-transform duration-200 ${
                  item.active
                    ? 'text-[#FF4D5A] -translate-y-0.5 scale-105'
                    : 'group-hover:-translate-y-0.5'
                }`}
              >
                {item.icon}
              </span>
              <span className="relative z-10 text-[9.5px] font-medium tracking-tight leading-tight whitespace-nowrap truncate max-w-full">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
