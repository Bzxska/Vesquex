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
    <div className="min-h-screen flex flex-col bg-[#040407] text-[#F5F6FA]">
      <DropCountdownBanner />
      <Header />

      {firebaseOffline && (
        <div className="bg-[#1C0F12] border-b border-[#FF4D5E]/40 px-4 py-2 text-center text-xs text-[#FF8590]">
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
