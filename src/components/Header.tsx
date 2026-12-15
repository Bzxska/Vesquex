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
        ? 'text-[#121211] border-b border-[#B8292F]'
        : 'text-[#5E5C56] hover:text-[#121211]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#F7F6F3]/95 backdrop-blur-sm border-b border-[#DCDAD3]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            go('/');
          }}
          className="font-display text-2xl font-bold tracking-[0.12em] text-[#121211] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B8292F]"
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
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#121211] text-[#F7F6F3] text-xs font-medium tracking-wide hover:bg-[#2A2A27] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8292F]"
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
            className="md:hidden p-2.5 text-[#121211] hover:bg-[#EAE8E1] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#DCDAD3] bg-[#F7F6F3] px-4 py-3 flex flex-col gap-1"
        >
          <button
            type="button"
            onClick={() => go('/')}
            className="text-left py-2.5 px-2 text-sm font-medium text-[#121211] hover:bg-[#EAE8E1]"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => go('/collection')}
            className="text-left py-2.5 px-2 text-sm font-medium text-[#121211] hover:bg-[#EAE8E1]"
          >
            Collection
          </button>
          <button
            type="button"
            onClick={() => go('/sizing')}
            className="text-left py-2.5 px-2 text-sm font-medium text-[#121211] hover:bg-[#EAE8E1]"
          >
            Sizing Calculator
          </button>
          <button
            type="button"
            onClick={openTrack}
            className="text-left py-2.5 px-2 text-sm font-medium text-[#121211] hover:bg-[#EAE8E1]"
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => go('/admin')}
            className="text-left py-2.5 px-2 text-sm font-medium text-[#121211] hover:bg-[#EAE8E1]"
          >
            Admin Portal
          </button>
        </nav>
      )}
    </header>
  );
}
