import React from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { DropCountdownBanner } from './components/DropCountdownBanner';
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
import { ErrorBoundary } from './components/ErrorBoundary';

function VesquexShell() {
  const { route, firebaseOffline } = useStore();

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F3] text-[#121211]">
      <DropCountdownBanner />
      <Header />

      {firebaseOffline && (
        <div className="bg-[#FDF2F2] border-b border-[#E8B4B6] px-4 py-2 text-center text-xs text-[#B8292F]">
          Firestore appears offline — displaying cached studio archive until connection resumes.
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
