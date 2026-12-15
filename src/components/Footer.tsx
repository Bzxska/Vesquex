import React from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { tx } from '../utils/i18n';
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

  return (
    <footer className="relative overflow-hidden border-t border-white/12 y2k-space-bg text-[#A2A4B0]">
      <SpaceBackdrop variant="dark" className="opacity-45" />
      <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5">
          <div className="h-20 w-20 overflow-hidden flex items-center justify-center -ml-2 -mt-2">
            <img
              src="/assets/aistudio/Vesquex_1a023727.jpg"
              alt="Vesquex"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain y2k-logo-blend scale-[1.28]"
            />
          </div>
          <p className="mt-2.5 text-xs text-[#9D9FAA] leading-relaxed max-w-sm">
            {tx(
              lang,
              'Монгол Улсын Улаанбаатар хотод бүтээгдсэн зузаан хийцийн гудамжны хувцас. Цөөн тоогоор үйлдвэрлэгдэх чанартай загварууд, улс орон даяар хүргэлттэй.',
              'Heavyweight architectural streetwear designed in Ulaanbaatar, Mongolia. Small-batch numbered runs with nationwide delivery.',
            )}
          </p>
          {content.instagramHandle && (
            <p className="mt-3 text-xs">
              {tx(lang, 'Инстаграм', 'Instagram')}:{' '}
              <a
                href={content.instagramUrl || 'https://instagram.com'}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-[#FF6B74] hover:text-[#FFFFFF] underline underline-offset-4 transition-colors"
              >
                {content.instagramHandle}
              </a>
            </p>
          )}
        </div>

        <div className="md:col-span-3 flex flex-col gap-2.5 text-xs">
          <p className="font-semibold text-[#FFFFFF] mb-1">{tx(lang, 'Цэс', 'Navigation')}</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-left hover:text-[#FF6B74] transition-colors cursor-pointer"
          >
            {tx(lang, 'Нүүр', 'Home')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/collection')}
            className="text-left hover:text-[#FF6B74] transition-colors cursor-pointer"
          >
            {tx(lang, 'Бүх загвар', 'Collection')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/sizing')}
            className="text-left hover:text-[#FF6B74] transition-colors cursor-pointer"
          >
            {tx(lang, 'Хэмжээний тооцоолуур', 'Sizing Calculator')}
          </button>
          <button
            type="button"
            onClick={() => setTrackerOpen(true)}
            className="text-left hover:text-[#FF6B74] transition-colors cursor-pointer"
          >
            {tx(lang, 'Захиалга шалгах', 'Track Order')}
          </button>
        </div>

        <div className="md:col-span-4 flex flex-col gap-2.5 text-xs">
          <p className="font-semibold text-[#FFFFFF]">
            {tx(lang, 'Бүртгэл ба Захиалга', 'Account & Orders')}
          </p>
          {user ? (
            <div className="flex flex-col gap-2.5">
              <p className="text-[#9D9FAA]">
                {tx(lang, 'Нэвтэрсэн хаяг', 'Signed in as')}:{' '}
                <span className="font-mono text-[#FFFFFF]">{user.email}</span>
                {isAdmin ? (
                  <span className="text-[#FF6B74] font-semibold">
                    {tx(lang, ' · Админ', ' · Admin')}
                  </span>
                ) : (
                  ''
                )}
              </p>
              <div className="flex items-center gap-3">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => navigate('/admin')}
                    className="px-3.5 py-1.5 y2k-chrome-btn font-bold cursor-pointer"
                  >
                    {tx(lang, 'Админ удирдлага', 'Admin Portal')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-white/20 bg-white/[0.04] text-[#F5F6FA] hover:border-[#FF4D5A] transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tx(lang, 'Гарах', 'Sign Out')}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-start gap-2.5">
              <p className="text-[#9D9FAA]">
                {tx(
                  lang,
                  'Захиалгын түүхээ харах эсвэл админ удирдлага руу орох бол Google хаягаар нэвтэрнэ үү.',
                  'Sign in with Google to view your order history or access the Admin Portal.',
                )}
              </p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-white/20 bg-white/[0.04] text-[#F5F6FA] font-medium hover:border-[#FF4D5A] hover:text-[#FF6B74] transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tx(lang, 'Google-ээр нэвтрэх', 'Sign in with Google')}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#7D7F8E]">
          <span>
            {tx(
              lang,
              `© ${new Date().getFullYear()} Vesquex Студио, Улаанбаатар. Бүх эрх хуулиар хамгаалагдсан.`,
              `© ${new Date().getFullYear()} Vesquex Studio, Ulaanbaatar. All rights reserved.`,
            )}
          </span>
          <span className="font-mono">
            {tx(lang, 'Шууд үйлдвэрлэлээс · Төгрөг (₮)', 'Direct-to-consumer · MNT (₮)')}
          </span>
        </div>
      </div>
    </footer>
  );
}
