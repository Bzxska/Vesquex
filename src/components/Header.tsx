import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AppRoute } from '../types/vesquex';

export function Header() {
  const { route, navigate, cartCount, setCartOpen, setTrackerOpen } = useStore();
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
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3 md:gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            go('/');
          }}
          className="font-display text-lg sm:text-2xl font-extrabold tracking-[0.12em] sm:tracking-[0.14em] text-[#FFFFFF] hover:text-[#FF6B74] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF4D5A]"
        >
          VESQUEX
        </a>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          <button type="button" onClick={() => go('/')} className={linkClass(route === '/')}>
            Home
          </button>
          <button
            type="button"
            onClick={() => go('/collection')}
            className={linkClass(route === '/collection')}
          >
            Collection
          </button>
          <button
            type="button"
            onClick={() => go('/sizing')}
            className={linkClass(route === '/sizing')}
          >
            Sizing
          </button>
          <button type="button" onClick={openTrack} className={linkClass(false)}>
            Track Order
          </button>
          <button
            type="button"
            onClick={() => go('/admin')}
            className={linkClass(route === '/admin')}
          >
            Admin
          </button>
        </nav>

        {/* Zone 3: 1 primary action (Bag) + mobile menu toggle on small screens */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={`Open shopping bag (${cartCount} items)`}
            className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-bold tracking-wide transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF4D5A]"
          >
            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Bag</span>
            <span className="font-mono tabular-nums">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden p-2 text-[#F5F6FA] hover:bg-white/10 border border-white/15 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-white/12 bg-[#07070B] px-4 py-3 flex flex-col gap-1"
        >
          <button
            type="button"
            onClick={() => go('/')}
            className={`text-left py-2.5 px-3 text-sm font-medium ${
              route === '/' ? 'text-[#FFFFFF] bg-white/12 font-semibold' : 'text-[#A2A4B0] hover:bg-white/5 hover:text-[#FFFFFF]'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => go('/collection')}
            className={`text-left py-2.5 px-3 text-sm font-medium ${
              route === '/collection' ? 'text-[#FFFFFF] bg-white/12 font-semibold' : 'text-[#A2A4B0] hover:bg-white/5 hover:text-[#FFFFFF]'
            }`}
          >
            Collection
          </button>
          <button
            type="button"
            onClick={() => go('/sizing')}
            className={`text-left py-2.5 px-3 text-sm font-medium ${
              route === '/sizing' ? 'text-[#FFFFFF] bg-white/12 font-semibold' : 'text-[#A2A4B0] hover:bg-white/5 hover:text-[#FFFFFF]'
            }`}
          >
            Sizing Calculator
          </button>
          <button
            type="button"
            onClick={openTrack}
            className="text-left py-2.5 px-3 text-sm font-medium text-[#A2A4B0] hover:bg-white/5 hover:text-[#FFFFFF]"
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => go('/admin')}
            className={`text-left py-2.5 px-3 text-sm font-medium ${
              route === '/admin' ? 'text-[#FFFFFF] bg-white/12 font-semibold' : 'text-[#A2A4B0] hover:bg-white/5 hover:text-[#FFFFFF]'
            }`}
          >
            Admin Portal
          </button>
        </nav>
      )}
    </header>
  );
}
