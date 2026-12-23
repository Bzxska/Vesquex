import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  ClipboardList,
  LogIn,
  LogOut,
  Package,
  Settings,
  Shield,
  Wallet,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { releaseExpiredReservationsAdmin } from '../../lib/firestoreService';
import { tx } from '../../utils/i18n';
import { SpaceBackdrop } from '../SpaceBackdrop';
import { AnalyticsTab } from './AnalyticsTab';
import { ProfitTab } from './ProfitTab';
import { OrdersTab } from './OrdersTab';
import { CatalogTab } from './CatalogTab';
import { SettingsTab } from './SettingsTab';
import { AdminsTab } from './AdminsTab';

type AdminSection = 'analytics' | 'profit' | 'orders' | 'catalog' | 'settings' | 'admins';

export function AdminPortal() {
  const {
    lang,
    user,
    authReady,
    isAdmin,
    authError,
    signInWithGoogle,
    signOutUser,
    adminOrders,
  } = useStore();
  const [section, setSection] = useState<AdminSection>('analytics');
  const autoReleasedRef = useRef(false);

  useEffect(() => {
    if (!authReady || !isAdmin || !user?.email || autoReleasedRef.current || adminOrders.length === 0) {
      return;
    }
    const now = Date.now();
    const hasExpired = adminOrders.some(
      (o) =>
        o.status === 'pending_verification' &&
        typeof o.expiresAtMs === 'number' &&
        o.expiresAtMs <= now,
    );
    if (!hasExpired) return;
    autoReleasedRef.current = true;
    void releaseExpiredReservationsAdmin(user.email, lang).catch(() => {
      // Non-blocking auto cleanup; manual button remains available in OrdersTab
    });
  }, [authReady, isAdmin, user?.email, adminOrders, lang]);

  if (!authReady) {
    return (
      <div className="y2k-space-bg min-h-[60vh] flex items-center justify-center px-4 sm:px-6 py-20 text-center text-sm text-[#9D9FAA]">
        {tx(lang, 'Баталгаажуулалтын төлөвийг шалгаж байна...', 'Checking authentication status...')}
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="relative overflow-hidden y2k-space-bg min-h-[70vh] flex items-center justify-center px-4 py-16">
        <SpaceBackdrop variant="dark" className="opacity-75" />
        <div className="relative z-10 max-w-lg w-full y2k-space-panel border border-white/15 p-8 flex flex-col gap-5">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#9D9FAA] mb-1">
              {tx(lang, 'Vesquex Удирдлага · Хандалтын хяналт', 'Vesquex Operations · Access Control')}
            </p>
            <h1 className="font-display text-3xl font-bold text-[#FFFFFF] tracking-tight">
              {tx(lang, 'Студийн удирдлага', 'Studio Control')}
            </h1>
          </div>

          {!user ? (
            <div className="flex flex-col gap-2 text-sm text-[#A2A4B2] leading-relaxed">
              <p>
                {tx(
                  lang,
                  'Vesquex борлуулалтын шинжилгээ, захиалга баталгаажуулалт, каталог болон дэлгүүрийн тохиргоонд нэвтрэхийн тулд зөвшөөрөгдсөн Google бүртгэлээрээ нэвтэрнэ үү.',
                  'Sign in with an authorized Google account to access Vesquex sales analytics, order verification, catalog inventory, and store settings.',
                )}
              </p>
              <p className="text-xs font-mono text-[#7D7F8E]">
                {tx(lang, 'Үндсэн хаяг', 'Primary Account')}: baasankhuu1470@gmail.com
              </p>
            </div>
          ) : (
            <div className="p-4 bg-[#1D0E12] border border-[#52222A] text-xs text-[#FF8A95] leading-relaxed">
              <p className="font-semibold text-[#FF4D5E]">
                {tx(lang, 'Хандах эрхгүй байна', 'Access Denied')}
              </p>
              <p className="mt-1">
                {lang === 'mn' ? (
                  <>
                    Та <span className="font-mono text-[#FFFFFF]">{user.email}</span> (
                    {user.emailVerified ? 'имэйл баталгаажсан' : 'имэйл баталгаажаагүй'}) хаягаар
                    нэвтэрсэн байгаа бөгөөд Vesquex удирдлагын бүртгэлд ороогүй байна.{' '}
                    <span className="font-mono text-[#FFFFFF]">baasankhuu1470@gmail.com</span> эсвэл
                    зөвшөөрөгдсөн хаягаар нэвтэрнэ үү.
                  </>
                ) : (
                  <>
                    You are signed in as{' '}
                    <span className="font-mono text-[#FFFFFF]">{user.email}</span> (
                    {user.emailVerified ? 'email verified' : 'email unverified'}), which is not in
                    the Vesquex operations directory. Please sign in with{' '}
                    <span className="font-mono text-[#FFFFFF]">baasankhuu1470@gmail.com</span> or an
                    authorized account.
                  </>
                )}
              </p>
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="p-3.5 bg-[#1D0E12] border border-[#52222A] text-xs text-[#FF8A95] leading-relaxed"
            >
              {authError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {!user ? (
              <>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle('baasankhuu1470@gmail.com')}
                  className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold transition-all cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>
                    {tx(lang, 'baasankhuu1470@gmail.com-р нэвтрэх', 'Sign in with baasankhuu1470@gmail.com')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/20 bg-white/[0.04] text-xs font-medium text-[#FFFFFF] hover:border-[#FF4D5A] transition-colors cursor-pointer"
                >
                  <span>{tx(lang, 'Өөр Google бүртгэл', 'Other Google account')}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle('baasankhuu1470@gmail.com')}
                  className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold transition-all cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>
                    {tx(lang, 'baasankhuu1470@gmail.com руу шилжих', 'Switch to baasankhuu1470@gmail.com')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/20 bg-white/[0.04] text-sm font-medium text-[#FFFFFF] hover:border-[#FF6B78] hover:text-[#FF6B78] transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{tx(lang, 'Гарах', 'Sign Out')}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const pendingCount = adminOrders.filter((o) => o.status === 'pending_verification').length;

  const navItems: { id: AdminSection; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'analytics', label: tx(lang, 'Шинжилгээ', 'Analytics'), icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'profit', label: tx(lang, 'Ашиг', 'Profit'), icon: <Wallet className="w-4 h-4" /> },
    {
      id: 'orders',
      label: tx(lang, 'Захиалгууд', 'Orders'),
      icon: <ClipboardList className="w-4 h-4" />,
      count: pendingCount > 0 ? pendingCount : undefined,
    },
    {
      id: 'catalog',
      label: tx(lang, 'Каталог & Үлдэгдэл', 'Catalog & Stock'),
      icon: <Package className="w-4 h-4" />,
    },
    {
      id: 'settings',
      label: tx(lang, 'Дэлгүүр & Дроп', 'Storefront & Drops'),
      icon: <Settings className="w-4 h-4" />,
    },
    { id: 'admins', label: tx(lang, 'Хандалт', 'Access'), icon: <Shield className="w-4 h-4" /> },
  ];

  return (
    <div className="relative overflow-hidden y2k-space-bg min-h-[75vh]">
      <SpaceBackdrop variant="dark" className="opacity-55" />
      <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sidebar Navigation */}
          <aside className="lg:col-span-3 xl:col-span-2 y2k-space-panel border border-white/15 p-4 flex flex-col gap-4">
            <div className="pb-3 border-b border-white/10">
              <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#9D9FAA]">
                {tx(lang, 'Vesquex Студи', 'Vesquex Studio')}
              </p>
              <p className="text-xs font-semibold text-[#FFFFFF] truncate mt-0.5">{user.email}</p>
            </div>

            <nav
              aria-label={tx(lang, 'Удирдлагын цэс', 'Operations navigation')}
              className="flex flex-row lg:flex-col gap-1 overflow-x-auto"
            >
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    section === item.id
                      ? 'y2k-chrome-btn font-bold'
                      : 'text-[#9D9FAA] hover:bg-white/[0.06] hover:text-[#FFFFFF]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        section === item.id ? 'text-[#FFFFFF]' : 'text-[#FF6B78]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              ))}
            </nav>

            <button
              type="button"
              onClick={() => void signOutUser()}
              className="mt-auto inline-flex items-center gap-2 px-3 py-2 border-t border-white/10 text-xs text-[#9D9FAA] hover:text-[#FF6B78] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{tx(lang, 'Гарах', 'Sign Out')}</span>
            </button>
          </aside>

          {/* Main Workspace Content */}
          <div className="lg:col-span-9 xl:col-span-10 min-w-0">
            {section === 'analytics' && <AnalyticsTab />}
            {section === 'profit' && <ProfitTab onOpenCatalog={() => setSection('catalog')} />}
            {section === 'orders' && <OrdersTab />}
            {section === 'catalog' && <CatalogTab />}
            {section === 'settings' && <SettingsTab />}
            {section === 'admins' && <AdminsTab />}
          </div>
        </div>
      </div>
    </div>
  );
}
