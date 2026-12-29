import React, { useEffect, useState } from 'react';
import { Check, Copy, LogIn, LogOut, PackageSearch, Shield, User as UserIcon, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { tx } from '../utils/i18n';

export function AccountModal() {
  const {
    lang,
    isAccountOpen,
    setAccountOpen,
    setTrackerOpen,
    navigate,
    user,
    authReady,
    isAdmin,
    adminRole,
    authError,
    clearAuthError,
    signInWithGoogle,
    signOutUser,
    customerOrders,
    guestSessionOrders,
  } = useStore();

  const [pending, setPending] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL]);

  useEffect(() => {
    if (!isAccountOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isAccountOpen, setAccountOpen]);

  if (!isAccountOpen) return null;

  const orderCount = new Set([
    ...customerOrders.map((o) => o.id),
    ...guestSessionOrders.map((o) => o.id),
  ]).size;

  const handleGoogleSignIn = async () => {
    setPending(true);
    try {
      await signInWithGoogle();
    } finally {
      setPending(false);
    }
  };

  const handleSignOut = async () => {
    setPending(true);
    try {
      await signOutUser();
    } finally {
      setPending(false);
    }
  };

  const openOrders = () => {
    setAccountOpen(false);
    setTrackerOpen(true);
  };

  const openAdmin = () => {
    setAccountOpen(false);
    navigate('/admin');
  };

  const close = () => {
    clearAuthError();
    setAccountOpen(false);
  };

  const initials = (user?.displayName || user?.email || 'V')
    .trim()
    .charAt(0)
    .toUpperCase();

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const roleText =
    adminRole === 'owner'
      ? tx(lang, 'Эзэмшигч', 'Studio Owner')
      : adminRole === 'admin'
        ? tx(lang, 'Студийн админ', 'Studio Admin')
        : tx(lang, 'Харагч (зөвхөн үзэх)', 'Admin Viewer');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#040406]/80 backdrop-blur-sm p-0 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="y2k-space-panel border border-white/15 w-full max-w-md overflow-hidden text-[#F5F6FA]">
        <div className="px-6 py-4 bg-[#07070B]/95 border-b border-white/10 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9D9FAA]">
              {tx(lang, 'Vesquex Бүртгэл', 'Vesquex Account')}
            </p>
            <h2 id="account-heading" className="font-display text-xl font-bold text-[#FFFFFF]">
              {user
                ? tx(lang, 'Таны профайл', 'Your Profile')
                : tx(lang, 'Системд нэвтрэх', 'Sign In')}
            </h2>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label={tx(lang, 'Бүртгэлийн цонх хаах', 'Close account dialog')}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#F5F6FA] hover:bg-white/10 border border-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 flex flex-col gap-5">
          {!authReady ? (
            <p className="text-xs text-[#9D9FAA]">
              {tx(lang, 'Нэвтрэлтийн төлөвийг шалгаж байна...', 'Checking session...')}
            </p>
          ) : user ? (
            <>
              <div className="flex items-center gap-3.5 p-4 bg-[#06060A] border border-white/12">
                {user.photoURL && !avatarFailed ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || user.email || 'User avatar'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-12 h-12 object-cover border border-white/20 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 bg-[#14141D] border border-white/20 flex items-center justify-center font-display text-lg font-bold text-[#FFFFFF] shrink-0">
                    {initials}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#FFFFFF] truncate">
                    {user.displayName || tx(lang, 'Vesquex Хэрэглэгч', 'Vesquex Member')}
                  </p>
                  <p className="text-xs font-mono text-[#9D9FAA] truncate">{user.email}</p>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-[#9D9FAA]">
                    <span>
                      {user.emailVerified
                        ? tx(lang, 'Баталгаажсан', 'Verified')
                        : tx(lang, 'Баталгаажаагүй', 'Unverified')}
                    </span>
                    {isAdmin && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className={adminRole === 'viewer' ? 'text-[#C8CAD6] font-medium' : 'text-[#FF6B74] font-medium'}>
                          {roleText}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="px-3.5 py-2.5 bg-[#06060A] border border-white/10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#7D7F8E]">
                    {tx(lang, 'Account ID (UID)', 'Account ID (UID)')}
                  </p>
                  <p className="text-[11px] font-mono text-[#C8CAD6] truncate">{user.uid}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyUid()}
                  className="inline-flex items-center gap-1 px-2 py-1 border border-white/15 bg-white/[0.04] text-[11px] text-[#FFFFFF] hover:border-white/40 shrink-0 cursor-pointer"
                >
                  {copiedUid ? <Check className="w-3 h-3 text-[#34D399]" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedUid ? tx(lang, 'Хууллаа', 'Copied') : tx(lang, 'Хуулах', 'Copy')}</span>
                </button>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={openOrders}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-[#06060A] border border-white/15 hover:border-[#FF4D5A] flex items-center justify-between text-sm font-medium text-[#FFFFFF] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <PackageSearch className="w-4 h-4 text-[#FF4D5A]" aria-hidden="true" />
                    <span>{tx(lang, 'Миний захиалгууд', 'My Orders')}</span>
                  </span>
                  <span className="font-mono text-xs text-[#9D9FAA] tabular-nums">
                    {orderCount}
                  </span>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={openAdmin}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#06060A] border border-white/15 hover:border-[#FF4D5A] flex items-center justify-between text-sm font-medium text-[#FFFFFF] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Shield className="w-4 h-4 text-[#FF4D5A]" aria-hidden="true" />
                      <span>{tx(lang, 'Студийн удирдлага', 'Studio Control')}</span>
                    </span>
                    <span className="font-mono text-xs text-[#9D9FAA]">→</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={pending}
                onClick={() => void handleSignOut()}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-white/20 bg-white/[0.04] hover:border-[#FF4D5A] hover:text-[#FF6B74] text-xs font-semibold text-[#F5F6FA] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>
                  {pending
                    ? tx(lang, 'Гарч байна...', 'Signing out...')
                    : tx(lang, 'Гарах', 'Sign Out')}
                </span>
              </button>
            </>
          ) : (
            <>
              <div className="flex items-start gap-3.5 p-4 bg-[#06060A] border border-white/12">
                <div className="w-10 h-10 bg-[#14141D] border border-white/15 flex items-center justify-center shrink-0">
                  <UserIcon className="w-5 h-5 text-[#FF4D5A]" aria-hidden="true" />
                </div>
                <div className="text-xs text-[#A2A4B2] leading-relaxed">
                  <p className="text-sm font-semibold text-[#FFFFFF] mb-1">
                    {tx(lang, 'Google хаягаар нэвтрэх', 'Continue with Google')}
                  </p>
                  <p>
                    {tx(
                      lang,
                      'Захиалгын түүхээ бүх төхөөрөмж дээр хадгалах, төлбөрийн мэдээллээ хурдан бөглөх болон студийн удирдлага руу нэвтрэхийн тулд нэвтэрнэ үү.',
                      'Sign in to sync your order history across devices, autofill checkout details, and access studio tools if authorized.',
                    )}
                  </p>
                </div>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="p-3 bg-[#1C0F12] border border-[#FF4D5E]/40 text-xs text-[#FF8590]"
                >
                  {authError}
                </div>
              )}

              <button
                type="button"
                disabled={pending}
                onClick={() => void handleGoogleSignIn()}
                className="w-full min-h-[44px] y2k-chamfer y2k-chrome-btn inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold disabled:opacity-50 transition-all cursor-pointer"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>
                  {pending
                    ? tx(lang, 'Нэвтэрч байна...', 'Signing in...')
                    : tx(lang, 'Google-ээр нэвтрэх', 'Sign in with Google')}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
