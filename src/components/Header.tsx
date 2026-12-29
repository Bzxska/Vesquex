import React, { useEffect, useState } from 'react';
import { Shield, ShoppingBag, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AppRoute } from '../types/vesquex';
import { tx } from '../utils/i18n';
import { EditableText } from './EditableText';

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
    isAdmin,
    storeConfig,
  } = useStore();
  const content = storeConfig.siteContent;
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL]);

  const showAdminBar = Boolean(user && isAdmin);
  const adminShortName =
    user?.displayName?.trim().split(/\s+/)[0] ||
    user?.email?.split('@')[0] ||
    tx(lang, 'Бүртгэл', 'Account');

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
      <div
        className={`max-w-[1440px] mx-auto px-4 sm:px-6 h-12 md:h-14 flex items-center justify-between gap-3 ${
          showAdminBar
            ? 'lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:gap-4 xl:gap-6'
            : 'md:grid md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-6'
        }`}
      >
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
          className={`hidden md:flex items-center justify-center ${
            showAdminBar
              ? 'lg:justify-self-center gap-4 lg:gap-5 xl:gap-8'
              : 'md:justify-self-center gap-6 lg:gap-8'
          }`}
          aria-label={tx(lang, 'Үндсэн цэс', 'Primary navigation')}
        >
          <button type="button" onClick={() => go('/')} className={linkClass(route === '/' && !isTrackerOpen && !isAccountOpen)}>
            <EditableText k="navHomeLabel" label={tx(lang, 'Цэс: Нүүр', 'Nav: Home')} fallback={tx(lang, 'Нүүр', 'Home')} />
          </button>
          <button
            type="button"
            onClick={() => go('/collection')}
            className={linkClass(route === '/collection' && !isTrackerOpen && !isAccountOpen)}
          >
            <EditableText k="navCollectionLabel" label={tx(lang, 'Цэс: Бүх загвар', 'Nav: Collection')} fallback={tx(lang, 'Бүх загвар', 'Collection')} />
          </button>
          <button
            type="button"
            onClick={() => go('/sizing')}
            className={linkClass(route === '/sizing' && !isTrackerOpen && !isAccountOpen)}
          >
            <EditableText k="navSizingLabel" label={tx(lang, 'Цэс: Хэмжээ', 'Nav: Sizing')} fallback={tx(lang, 'Хэмжээ', 'Sizing')} />
          </button>
          <button type="button" onClick={openTrack} className={linkClass(isTrackerOpen)}>
            <EditableText k="navTrackOrderLabel" label={tx(lang, 'Цэс: Захиалга шалгах', 'Nav: Track Order')} fallback={tx(lang, 'Захиалга шалгах', 'Track Order')} />
          </button>
          {!showAdminBar && (
            <button type="button" onClick={openAccount} className={linkClass(isAccountOpen)}>
              {user ? tx(lang, 'Бүртгэл', 'Account') : tx(lang, 'Нэвтрэх', 'Login')}
            </button>
          )}
        </nav>

        {/* Zone 3: Admin Controls + Bag CTA */}
        {showAdminBar ? (
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 lg:justify-self-end">
            <button
              type="button"
              onClick={() => go('/admin')}
              aria-label={tx(lang, 'Админ самбар', 'Admin portal')}
              aria-current={route === '/admin' ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 border text-xs font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF4D5A] ${
                route === '/admin'
                  ? 'bg-[#210A11] border-[#FF4D5A] text-[#FFFFFF] shadow-[0_0_18px_-6px_rgba(255,77,90,0.65)]'
                  : 'bg-[#0B080C]/90 border-white/22 text-[#F5F6FA] hover:bg-[#190B10] hover:border-[#FF4D5A]/75 hover:text-[#FFFFFF]'
              }`}
            >
              <Shield
                className={`w-3.5 h-3.5 shrink-0 ${route === '/admin' ? 'text-[#FF6B74]' : 'text-[#FF4D5A]'}`}
                aria-hidden="true"
              />
              <span>{tx(lang, 'Админ', 'Admin')}</span>
            </button>

            <button
              type="button"
              onClick={openAccount}
              aria-label={tx(lang, 'Хэрэглэгчийн бүртгэл', 'User account')}
              className={`inline-flex items-center gap-2 h-8 sm:h-9 pl-1.5 pr-1.5 sm:pr-3 border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF4D5A] ${
                isAccountOpen
                  ? 'bg-[#190B10] border-[#FF4D5A] text-[#FFFFFF]'
                  : 'bg-[#070609]/90 border-white/30 text-[#F5F6FA] hover:bg-[#140D11] hover:border-white/75'
              }`}
            >
              {user?.photoURL && !avatarFailed ? (
                <img
                  src={user.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-5 h-5 sm:w-6 sm:h-6 rounded-full object-cover shrink-0 ring-1 ring-white/25"
                />
              ) : (
                <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#1F0F15] border border-[#FF4D5A]/35 flex items-center justify-center shrink-0">
                  <User className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#FF8590]" aria-hidden="true" />
                </span>
              )}
              <span className="hidden sm:inline max-w-[116px] truncate">{adminShortName}</span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={tx(lang, `Сагс нээх (${cartCount} ширхэг)`, `Open shopping bag (${cartCount} items)`)}
              className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-1.5 h-8 sm:h-9 px-3 sm:px-4 text-xs font-bold tracking-wide transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF4D5A]"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                <EditableText
                  k="bagButtonLabel"
                  label={tx(lang, 'Товч: Сагс', 'Button: Bag')}
                  fallback={tx(lang, 'Сагс', 'Bag')}
                />
              </span>
              <span className="font-mono tabular-nums">({cartCount})</span>
            </button>
          </div>
        ) : (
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
        )}
      </div>
    </header>
  );
}
