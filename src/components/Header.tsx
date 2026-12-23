import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AppRoute } from '../types/vesquex';
import { tx } from '../utils/i18n';

export function Header() {
  const {
    lang,
    route,
    navigate,
    cartCount,
    setCartOpen,
    setTrackerOpen,
    isTrackerOpen,
    isAccountOpen,
    setAccountOpen,
    user,
    storeConfig,
  } = useStore();
  const content = storeConfig.siteContent;

  const go = (to: AppRoute) => {
    navigate(to);
  };

  const openTrack = () => {
    setTrackerOpen(true);
  };

  const openAccount = () => {
    setAccountOpen(true);
  };

  const linkClass = (active: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
      active
        ? 'text-[#FFFFFF] border-b-2 border-[#FF4D5A]'
        : 'text-[#9D9FAA] hover:text-[#FFFFFF]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#040407]/90 backdrop-blur-md border-b border-white/12">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-12 md:h-14 flex items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr] md:items-center gap-3 md:gap-6">
        {/* Zone 1: Brand Emblem Logo */}
        <a
          href="/"
          aria-label={tx(lang, 'Vesquex Нүүр хуудас', 'Vesquex Home')}
          onClick={(e) => {
            e.preventDefault();
            go('/');
          }}
          className="group inline-flex items-center shrink-0 whitespace-nowrap md:justify-self-start focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF4D5A]"
        >
          <span className="h-[44px] w-[44px] md:h-[52px] md:w-[52px] overflow-hidden flex items-center justify-center">
            <img
              src="/assets/aistudio/Vesquex_1a023727.jpg"
              alt="Vesquex"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain y2k-logo-blend scale-[1.3] transition-transform duration-200 group-hover:scale-[1.38]"
            />
          </span>
        </a>

        {/* Zone 2: Mathematically Centered Primary Navigation (Desktop) */}
        <nav
          className="hidden md:flex md:justify-self-center items-center justify-center gap-6 lg:gap-8"
          aria-label={tx(lang, 'Үндсэн цэс', 'Primary navigation')}
        >
          <button type="button" onClick={() => go('/')} className={linkClass(route === '/' && !isTrackerOpen && !isAccountOpen)}>
            {content.navHomeLabel || tx(lang, 'Нүүр', 'Home')}
          </button>
          <button
            type="button"
            onClick={() => go('/collection')}
            className={linkClass(route === '/collection' && !isTrackerOpen && !isAccountOpen)}
          >
            {content.navCollectionLabel || tx(lang, 'Бүх загвар', 'Collection')}
          </button>
          <button
            type="button"
            onClick={() => go('/sizing')}
            className={linkClass(route === '/sizing' && !isTrackerOpen && !isAccountOpen)}
          >
            {content.navSizingLabel || tx(lang, 'Хэмжээ', 'Sizing')}
          </button>
          <button type="button" onClick={openTrack} className={linkClass(isTrackerOpen)}>
            {content.navTrackOrderLabel || tx(lang, 'Захиалга шалгах', 'Track Order')}
          </button>
          <button type="button" onClick={openAccount} className={linkClass(isAccountOpen)}>
            {user ? tx(lang, 'Бүртгэл', 'Account') : tx(lang, 'Нэвтрэх', 'Login')}
          </button>
        </nav>

        {/* Zone 3: Bag CTA */}
        <div className="flex items-center gap-2 shrink-0 md:justify-self-end">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={tx(lang, `Сагс нээх (${cartCount} ширхэг)`, `Open shopping bag (${cartCount} items)`)}
            className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-bold tracking-wide transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF4D5A]"
          >
            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{content.bagButtonLabel || tx(lang, 'Сагс', 'Bag')}</span>
            <span className="font-mono tabular-nums">({cartCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
}
