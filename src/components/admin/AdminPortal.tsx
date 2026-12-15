import React, { useState } from 'react';
import {
  BarChart3,
  ClipboardList,
  LogIn,
  LogOut,
  Package,
  Settings,
  Shield,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AnalyticsTab } from './AnalyticsTab';
import { OrdersTab } from './OrdersTab';
import { CatalogTab } from './CatalogTab';
import { SettingsTab } from './SettingsTab';
import { AdminsTab } from './AdminsTab';

type AdminSection = 'analytics' | 'orders' | 'catalog' | 'settings' | 'admins';

export function AdminPortal() {
  const {
    user,
    authReady,
    isAdmin,
    authError,
    signInWithGoogle,
    signOutUser,
    adminOrders,
  } = useStore();
  const [section, setSection] = useState<AdminSection>('analytics');

  if (!authReady) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-20 text-center text-sm text-[#5E5C56]">
        Checking authentication status...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20">
        <div className="bg-[#FFFFFF] border border-[#DCDAD3] p-8 flex flex-col gap-5">
          <div>
            <p className="text-xs font-mono text-[#5E5C56] mb-1">Vesquex Operations · RBAC Gate</p>
            <h1 className="font-display text-3xl font-semibold text-[#121211]">Admin Portal</h1>
          </div>

          {!user ? (
            <div className="flex flex-col gap-2 text-sm text-[#4A4843] leading-relaxed">
              <p>
                Sign in with your authorized, email-verified Google account to access Vesquex
                analytics, order verification, catalog inventory, and store configuration.
              </p>
              <p className="text-xs font-mono text-[#5E5C56]">
                Primary admin: baasankhuu1470@gmail.com
              </p>
            </div>
          ) : (
            <div className="p-4 bg-[#FDF2F2] border border-[#E8B4B6] text-xs text-[#B8292F] leading-relaxed">
              <p className="font-semibold">Access Denied</p>
              <p className="mt-1">
                Signed in as <span className="font-mono">{user.email}</span> (
                {user.emailVerified ? 'email verified' : 'email unverified'}), which is not listed
                in the Vesquex admin registry. Sign in with{' '}
                <span className="font-mono">baasankhuu1470@gmail.com</span> or another authorized
                admin account.
              </p>
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="p-3.5 bg-[#FDF2F2] border border-[#E8B4B6] text-xs text-[#B8292F] leading-relaxed"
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
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#121211] text-[#F7F6F3] text-sm font-semibold hover:bg-[#2A2A27] cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign in with baasankhuu1470@gmail.com</span>
                </button>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#DCDAD3] bg-[#F7F6F3] text-xs font-medium text-[#121211] hover:border-[#121211] cursor-pointer"
                >
                  <span>Other Google Account</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle('baasankhuu1470@gmail.com')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#121211] text-[#F7F6F3] text-sm font-semibold hover:bg-[#2A2A27] cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Switch to baasankhuu1470@gmail.com</span>
                </button>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#DCDAD3] bg-[#F7F6F3] text-sm font-medium text-[#121211] hover:border-[#121211] cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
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
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    {
      id: 'orders',
      label: 'Orders',
      icon: <ClipboardList className="w-4 h-4" />,
      count: pendingCount > 0 ? pendingCount : undefined,
    },
    { id: 'catalog', label: 'Catalog & Stock', icon: <Package className="w-4 h-4" /> },
    { id: 'settings', label: 'Store & Drop', icon: <Settings className="w-4 h-4" /> },
    { id: 'admins', label: 'Admin Access', icon: <Shield className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Navigation (240px equivalent on desktop) */}
        <aside className="lg:col-span-3 xl:col-span-2 bg-[#FFFFFF] border border-[#DCDAD3] p-4 flex flex-col gap-4">
          <div className="pb-3 border-b border-[#EAE8E1]">
            <p className="text-[11px] font-mono text-[#5E5C56]">Vesquex Admin</p>
            <p className="text-xs font-semibold text-[#121211] truncate mt-0.5">{user.email}</p>
          </div>

          <nav aria-label="Admin workspace navigation" className="flex flex-row lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  section === item.id
                    ? 'bg-[#121211] text-[#F7F6F3]'
                    : 'text-[#4A4843] hover:bg-[#EFECE6] hover:text-[#121211]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="font-mono text-[11px] text-[#E85D63]">{item.count}</span>
                )}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => void signOutUser()}
            className="mt-auto inline-flex items-center gap-2 px-3 py-2 border-t border-[#EAE8E1] text-xs text-[#5E5C56] hover:text-[#B8292F] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </aside>

        {/* Main Workspace Content */}
        <div className="lg:col-span-9 xl:col-span-10 min-w-0">
          {section === 'analytics' && <AnalyticsTab />}
          {section === 'orders' && <OrdersTab />}
          {section === 'catalog' && <CatalogTab />}
          {section === 'settings' && <SettingsTab />}
          {section === 'admins' && <AdminsTab />}
        </div>
      </div>
    </div>
  );
}
