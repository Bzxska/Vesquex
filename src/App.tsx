import React, { Suspense, lazy } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ErrorBoundary } from './components/ErrorBoundary';
import { tx } from './utils/i18n';

const CollectionView = lazy(() =>
  import('./components/CollectionView').then((m) => ({ default: m.CollectionView })),
);
const SizingView = lazy(() =>
  import('./components/SizingView').then((m) => ({ default: m.SizingView })),
);
const AdminPortal = lazy(() =>
  import('./components/admin/AdminPortal').then((m) => ({ default: m.AdminPortal })),
);
const ProductDetailModal = lazy(() =>
  import('./components/ProductDetailModal').then((m) => ({ default: m.ProductDetailModal })),
);
const BundleDetailModal = lazy(() =>
  import('./components/BundleDetailModal').then((m) => ({ default: m.BundleDetailModal })),
);
const CartDrawer = lazy(() =>
  import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer })),
);
const CheckoutModal = lazy(() =>
  import('./components/CheckoutModal').then((m) => ({ default: m.CheckoutModal })),
);
const OrderTrackerModal = lazy(() =>
  import('./components/OrderTrackerModal').then((m) => ({ default: m.OrderTrackerModal })),
);
const AccountModal = lazy(() =>
  import('./components/AccountModal').then((m) => ({ default: m.AccountModal })),
);
const FilterDrawer = lazy(() =>
  import('./components/FilterDrawer').then((m) => ({ default: m.FilterDrawer })),
);
const LiveTextEditorDock = lazy(() =>
  import('./components/LiveTextEditorDock').then((m) => ({ default: m.LiveTextEditorDock })),
);

function RouteLoadingFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center bg-[#040407]">
      <div className="w-6 h-6 border-2 border-white/20 border-t-[#FF4D5A] rounded-full animate-spin" />
    </div>
  );
}

function VesquexShell() {
  const {
    route,
    firebaseOffline,
    firebaseQuotaExceeded,
    products,
    refreshCatalog,
    lang,
    selectedProduct,
    selectedBundle,
    isCartOpen,
    isCheckoutOpen,
    isTrackerOpen,
    isAccountOpen,
    isFilterDrawerOpen,
    isTextEditMode,
    canEditAdmin,
  } = useStore();

  return (
    <div className="min-h-screen flex flex-col bg-[#040407] text-[#F5F6FA]">
      <Header />

      {firebaseQuotaExceeded && products.length === 0 && (
        <div className="bg-[#1C0B10] border-b border-[#FF4D5A]/50 px-4 py-2.5 text-center text-xs text-[#FFD6DC] flex flex-wrap items-center justify-center gap-3">
          <span>
            {tx(
              lang,
              'Өгөгдлийн сангийн өдрийн үнэгүй уншилтын хязгаар түр дүүрсэн байна (Номхон далайн цагаар 00:00 / Улаанбаатарын цагаар 16:00 цагт шинэчлэгдэнэ).',
              'Daily free database read quota reached (resets at midnight Pacific Time).',
            )}
          </span>
          <button
            type="button"
            onClick={() => void refreshCatalog(true)}
            className="px-2.5 py-1 bg-white/10 hover:bg-white/20 border border-white/25 text-white font-mono text-[11px] cursor-pointer"
          >
            {tx(lang, 'Дахин шалгах', 'Retry')}
          </button>
        </div>
      )}

      {firebaseOffline && !firebaseQuotaExceeded && (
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
        <Suspense fallback={<RouteLoadingFallback />}>
          {route === '/collection' && <CollectionView />}
          {route === '/sizing' && <SizingView />}
          {route === '/admin' && <AdminPortal />}
        </Suspense>
      </main>

      <Footer />

      {/* Interactive Overlays — mounted only when open to eliminate idle re-renders */}
      <Suspense fallback={null}>
        {selectedProduct && <ProductDetailModal />}
        {selectedBundle && <BundleDetailModal />}
        {isCartOpen && <CartDrawer />}
        {isCheckoutOpen && <CheckoutModal />}
        {isTrackerOpen && <OrderTrackerModal />}
        {isAccountOpen && <AccountModal />}
        {isFilterDrawerOpen && <FilterDrawer />}
        {isTextEditMode && canEditAdmin && <LiveTextEditorDock />}
      </Suspense>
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
