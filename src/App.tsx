import React from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { CollectionView } from './components/CollectionView';
import { SizingView } from './components/SizingView';
import { AdminPortal } from './components/admin/AdminPortal';
import { Footer } from './components/Footer';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { OrderTrackerModal } from './components/OrderTrackerModal';
import { AccountModal } from './components/AccountModal';
import { FilterDrawer } from './components/FilterDrawer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ErrorBoundary } from './components/ErrorBoundary';
import { tx } from './utils/i18n';

function VesquexShell() {
  const { route, firebaseOffline, lang } = useStore();

  return (
    <div className="min-h-screen flex flex-col bg-[#040407] text-[#F5F6FA]">
      <Header />

      {firebaseOffline && (
        <div className="bg-[#1C0F12] border-b border-[#FF4D5E]/40 px-4 py-2 text-center text-xs text-[#FF8590]">
          {tx(
            lang,
            'Firestore холболт түр саатлаа — холболт сэргэтэл түр хадгалагдсан архивыг харуулж байна.',
            'Firestore connection interrupted — displaying cached studio archive until reconnected.',
          )}
        </div>
      )}

      <main className="flex-1">
        {route === '/' && <HomeView />}
        {route === '/collection' && <CollectionView />}
        {route === '/sizing' && <SizingView />}
        {route === '/admin' && <AdminPortal />}
      </main>

      <Footer />

      {/* Interactive Overlays */}
      <ProductDetailModal />
      <CartDrawer />
      <CheckoutModal />
      <OrderTrackerModal />
      <AccountModal />
      <FilterDrawer />
      <MobileBottomNav />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <VesquexShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
