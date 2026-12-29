import React from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { tx } from '../utils/i18n';
import { EditableText } from './EditableText';
import { SpaceBackdrop } from './SpaceBackdrop';

export function Footer() {
  const {
    lang,
    navigate,
    setTrackerOpen,
    storeConfig,
    user,
    isAdmin,
    signInWithGoogle,
    signOutUser,
  } = useStore();
  const content = storeConfig.siteContent;
  const igHandle = content.instagramHandle || '@Vesquex';
  const igUrl = content.instagramUrl || 'https://instagram.com/Vesquex';

  return (
    <footer className="relative overflow-hidden border-t border-white/10 y2k-space-bg text-[#A2A4B0]">
      <SpaceBackdrop variant="dark" className="opacity-35" />

      <div className="relative z-10 max-w-[1440px] mx-auto px-5 sm:px-8 pt-10 pb-24 md:pb-10 flex flex-col gap-6">
        {/* Brand emblem, coordinates & copyright */}
        <div className="flex flex-col items-start">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="Vesquex Mongolia"
            className="h-16 w-16 overflow-hidden flex items-center justify-center -ml-2 -mt-2 cursor-pointer"
          >
            <img
              src="/assets/aistudio/Vesquex_1a023727.jpg"
              alt="Vesquex"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain y2k-logo-blend scale-[1.3]"
            />
          </button>

          <p className="mt-1.5 text-xs font-mono text-[#9FA4B8] tracking-tight tabular-nums">
            N47°55&apos;06.680&quot; E106°54&apos;14.693&quot;
          </p>
          <p className="mt-1 text-xs text-[#9FA4B8]">
            {new Date().getFullYear()}{' '}
            <EditableText
              k="footerCopyright"
              label={tx(lang, 'Хөл: Зохиогчийн эрх', 'Footer Copyright')}
              fallback="@Vesquex Mongolia."
            />
          </p>
        </div>

        {/* Minimal horizontal navigation row */}
        <nav
          aria-label={content.footerNavTitle || tx(lang, 'Цэс', 'Footer navigation')}
          className="flex flex-wrap items-center gap-x-7 gap-y-2 text-[13px] text-[#B8BCD0]"
        >
          <button
            type="button"
            onClick={() => navigate('/collection')}
            className="hover:text-[#FFFFFF] transition-colors cursor-pointer"
          >
            {tx(lang, 'Цуглуулга', 'Collection')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/sizing')}
            className="hover:text-[#FFFFFF] transition-colors cursor-pointer"
          >
            {content.navSizingLabel || tx(lang, 'Хэмжээ', 'Sizing')}
          </button>
          <button
            type="button"
            onClick={() => setTrackerOpen(true)}
            className="hover:text-[#FFFFFF] transition-colors cursor-pointer"
          >
            {tx(lang, 'Захиалга', 'Orders')}
          </button>
        </nav>

        {/* Instagram pill CTA + discreet account/admin action */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <a
            href={igUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/18 bg-[#0C0B16]/80 text-xs font-semibold text-[#F5F6FA] hover:border-[#FF4D5A]/70 hover:text-white transition-colors"
          >
            <svg
              className="w-4 h-4 text-[#B9BFE0]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
              <circle cx="12" cy="12" r="4.2" />
              <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
            </svg>
            <span>{igHandle}</span>
          </a>

          <div className="flex items-center gap-3 text-[11px] text-[#7D8196]">
            {user ? (
              <>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => navigate('/admin')}
                    className="font-mono text-[#EAEBF2] hover:text-[#FF6B74] transition-colors cursor-pointer"
                  >
                    {tx(lang, 'Удирдлага', 'Admin')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-1 hover:text-[#FFFFFF] transition-colors cursor-pointer"
                >
                  <LogOut className="w-3 h-3" aria-hidden="true" />
                  <span>{tx(lang, 'Гарах', 'Sign Out')}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-1 hover:text-[#FFFFFF] transition-colors cursor-pointer"
              >
                <LogIn className="w-3 h-3" aria-hidden="true" />
                <span>{tx(lang, 'Нэвтрэх', 'Sign In')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
