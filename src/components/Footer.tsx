import React from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function Footer() {
  const {
    navigate,
    setTrackerOpen,
    storeConfig,
    user,
    isAdmin,
    signInWithGoogle,
    signOutUser,
  } = useStore();
  const content = storeConfig.siteContent;

  return (
    <footer className="border-t border-[#DCDAD3] bg-[#F7F6F3] text-[#4A4843]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5">
          <p className="font-display text-xl font-bold tracking-[0.12em] text-[#121211]">
            VESQUEX
          </p>
          <p className="mt-2 text-xs text-[#5E5C56] leading-relaxed max-w-sm">
            Direct-to-consumer architectural streetwear designed in Ulaanbaatar, Mongolia. Small-batch
            heavyweight garments with nationwide delivery.
          </p>
          {content.instagramHandle && (
            <p className="mt-3 text-xs">
              Instagram:{' '}
              <a
                href={content.instagramUrl || 'https://instagram.com'}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-[#121211] hover:text-[#B8292F] underline underline-offset-2"
              >
                {content.instagramHandle}
              </a>
            </p>
          )}
        </div>

        <div className="md:col-span-3 flex flex-col gap-2 text-xs">
          <p className="font-semibold text-[#121211] mb-1">Navigation</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-left hover:text-[#121211] cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => navigate('/collection')}
            className="text-left hover:text-[#121211] cursor-pointer"
          >
            Full Collection
          </button>
          <button
            type="button"
            onClick={() => navigate('/sizing')}
            className="text-left hover:text-[#121211] cursor-pointer"
          >
            Sizing Calculator
          </button>
          <button
            type="button"
            onClick={() => setTrackerOpen(true)}
            className="text-left hover:text-[#121211] cursor-pointer"
          >
            Track Order
          </button>
        </div>

        <div className="md:col-span-4 flex flex-col gap-2.5 text-xs">
          <p className="font-semibold text-[#121211]">Account & Orders</p>
          {user ? (
            <div className="flex flex-col gap-2">
              <p className="text-[#5E5C56]">
                Signed in as <span className="font-mono text-[#121211]">{user.email}</span>
                {isAdmin ? ' · Admin' : ''}
              </p>
              <div className="flex items-center gap-3">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => navigate('/admin')}
                    className="px-3 py-1.5 bg-[#121211] text-[#F7F6F3] font-medium hover:bg-[#2A2A27] cursor-pointer"
                  >
                    Admin Portal
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#DCDAD3] bg-[#FFFFFF] text-[#121211] hover:bg-[#EFECE6] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-start gap-2">
              <p className="text-[#5E5C56]">
                Sign in with Google to view your order history or access the Admin Portal.
              </p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#DCDAD3] bg-[#FFFFFF] text-[#121211] font-medium hover:border-[#121211] cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign in with Google</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-[#E2E0D8]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#727069]">
          <span>© {new Date().getFullYear()} Vesquex Studio, Ulaanbaatar. All rights reserved.</span>
          <span className="font-mono">Direct-to-Consumer · MNT (₮)</span>
        </div>
      </div>
    </footer>
  );
}
