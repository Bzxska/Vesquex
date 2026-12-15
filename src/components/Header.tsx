import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AppRoute } from '../types/vesquex';
import { tx } from '../utils/i18n';

export function Header() {
  const { lang, setLang, route, navigate, cartCount, setCartOpen, setTrackerOpen } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const go = (to: AppRoute) => {
    setMobileMenuOpen(false);
    navigate(to);
  };

  const openTrack = () => {
    setMobileMenuOpen(false);
    setTrackerOpen(true);
  };

  const linkClass = (active: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
      active
        ? 'text-[#FFFFFF] border-b-2 border-[#FF4D5A]'
        : 'text-[#9D9FAA] hover:text-[#FFFFFF]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#040407]/90 backdrop-blur-md border-b border-white/12">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3 md:gap-6">
        {/* Zone 1: Brand Emblem Logo */}
        <a
          href="/"
          aria-label={tx(lang, 'Vesquex Нүүр хуудас', 'Vesquex Home')}
          onClick={(e) => {
            e.preventDefault();
            go('/');
          }}
          className="group inline-flex items-center shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF4D5A]"
        >
          <span className="h-[52px] w-[52px] overflow-hidden flex items-center justify-center">
            <img
              src="/assets/aistudio/Vesquex_1a023727.jpg"
              alt="Vesquex"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain y2k-logo-blend scale-[1.3] transition-transform duration-200 group-hover:scale-[1.38]"
            />
          </span>
        </a>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-6 lg:gap-7" aria-label={tx(lang, 'Үндсэн цэс', 'Primary navigation')}>
          <button type="button" onClick={() => go('/')} className={linkClass(route === '/')}>
            {tx(lang, 'Нүүр', 'Home')}
          </button>
          <button
            type="button"
            onClick={() => go('/collection')}
            className={linkClass(route === '/collection')}
          >
            {tx(lang, 'Бүх загвар', 'Collection')}
          </button>
          <button
            type="button"
            onClick={() => go('/sizing')}
            className={linkClass(route === '/sizing')}
          >
            {tx(lang, 'Хэмжээ', 'Sizing')}
          </button>
          <button type="button" onClick={openTrack} className={linkClass(false)}>
            {tx(lang, 'Захиалга шалгах', 'Track Order')}
          </button>
          <button
            type="button"
            onClick={() => go('/admin')}
            className={linkClass(route === '/admin')}
          >
            {tx(lang, 'Админ', 'Admin')}
          </button>
        </nav>

        {/* Zone 3: Compact MN | EN toggle + Bag CTA + mobile menu toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            className="inline-flex items-center border border-white/18 bg-white/[0.04] p-0.5 shrink-0"
            role="group"
            aria-label={tx(lang, 'Хэл сонгох', 'Language switcher')}
          >
            <button
              type="button"
              onClick={() => setLang('mn')}
              aria-pressed={lang === 'mn'}
              aria-label="Монгол хэл"
              className={`px-2 py-1 text-[11px] font-mono font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                lang === 'mn'
                  ? 'y2k-chrome-btn text-[#050507]'
                  : 'text-[#9D9FAA] hover:text-[#FFFFFF]'
              }`}
            >
              MN
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              aria-label="English language"
              className={`px-2 py-1 text-[11px] font-mono font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                lang === 'en'
                  ? 'y2k-chrome-btn text-[#050507]'
                  : 'text-[#9D9FAA] hover:text-[#FFFFFF]'
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={tx(lang, `Сагс нээх (${cartCount} ширхэг)`, `Open shopping bag (${cartCount} items)`)}
            className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-bold tracking-wide transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF4D5A]"
          >
            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{tx(lang, 'Сагс', 'Bag')}</span>
            <span className="font-mono tabular-nums">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? tx(lang, 'Цэс хаах', 'Close menu') : tx(lang, 'Цэс нээх', 'Open menu')}
            aria-expanded={mobileMenuOpen}
            className="md:hidden p-2 text-[#F5F6FA] hover:bg-white/10 border border-white/15 transition-colors cursor-pointer shrink-0"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label={tx(lang, 'Гар утасны цэс', 'Mobile navigation')}
          className="md:hidden border-t border-white/12 bg-[#07070B] px-4 py-3 flex flex-col gap-1"
        >
          <button
            type="button"
            onClick={() => go('/')}
            className={`text-left py-2.5 px-3 text-sm font-medium ${
              route === '/' ? 'text-[#FFFFFF] bg-white/12 font-semibold' : 'text-[#A2A4B0] hover:bg-white/5 hover:text-[#FFFFFF]'
            }`}
          >
            {tx(lang, 'Нүүр', 'Home')}
          </button>
          <button
            type="button"
            onClick={() => go('/collection')}
            className={`text-left py-2.5 px-3 text-sm font-medium ${
              route === '/collection' ? 'text-[#FFFFFF] bg-white/12 font-semibold' : 'text-[#A2A4B0] hover:bg-white/5 hover:text-[#FFFFFF]'
            }`}
          >
            {tx(lang, 'Бүх загвар', 'Collection')}
          </button>
          <button
            type="button"
            onClick={() => go('/sizing')}
            className={`text-left py-2.5 px-3 text-sm font-medium ${
              route === '/sizing' ? 'text-[#FFFFFF] bg-white/12 font-semibold' : 'text-[#A2A4B0] hover:bg-white/5 hover:text-[#FFFFFF]'
            }`}
          >
            {tx(lang, 'Хэмжээний тооцоолуур', 'Sizing Calculator')}
          </button>
          <button
            type="button"
            onClick={openTrack}
            className="text-left py-2.5 px-3 text-sm font-medium text-[#A2A4B0] hover:bg-white/5 hover:text-[#FFFFFF]"
          >
            {tx(lang, 'Захиалга шалгах', 'Track Order')}
          </button>
          <button
            type="button"
            onClick={() => go('/admin')}
            className={`text-left py-2.5 px-3 text-sm font-medium ${
              route === '/admin' ? 'text-[#FFFFFF] bg-white/12 font-semibold' : 'text-[#A2A4B0] hover:bg-white/5 hover:text-[#FFFFFF]'
            }`}
          >
            {tx(lang, 'Админ удирдлага', 'Admin Portal')}
          </button>
        </nav>
      )}
    </header>
  );
}
