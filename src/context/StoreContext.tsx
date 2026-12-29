import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  documentId,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { auth, db, googleProvider, isFirebaseConfigured, runFirestoreStartupProbe } from '../lib/firebase';
import { buildFirestoreErrorInfo, OperationType } from '../lib/firestoreError';
import {
  fetchOrderByIdAdmin,
  fetchOrdersPageAdmin,
  fetchProductCostsByIdsAdmin,
  fetchProductsPage,
  getAdminRole,
  mapAdminDoc,
  mapOrderDoc,
  mapProductDoc,
  mapStoreConfigDoc,
  ORDER_PAGE_SIZE,
  parseAdminRole,
  PRODUCT_PAGE_SIZE,
  saveStoreConfigAdmin,
} from '../lib/firestoreService';
import { BOOTSTRAPPED_ADMINS, DEFAULT_STORE_CONFIG, SEED_PRODUCTS } from '../data/seedData';
import type {
  AddedWindowFilter,
  AdminRecord,
  AdminRole,
  AppLanguage,
  AppRoute,
  CartItem,
  DiscountFilter,
  Order,
  PriceFilter,
  Product,
  StoreConfig,
  TextOffsetOverride,
  TextStyleOverride,
} from '../types/vesquex';
import {
  getCartItemKey,
  getSizeStock,
  isProductLive,
  reconcileCartWithProducts,
  resolveProductColorImage,
} from '../utils/commerce';
import { localizeProduct, localizeStoreConfig } from '../utils/i18n';

const CART_STORAGE_KEY = 'vesquex_cart_v1';
const GUEST_ORDERS_KEY = 'vesquex_guest_orders_v1';
const LANG_STORAGE_KEY = 'vesquex_lang_v1';

interface StoreContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  route: AppRoute;
  navigate: (to: AppRoute) => void;
  nowMs: number;
  refreshNow: () => void;
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  adminRole: AdminRole | null;
  canEditAdmin: boolean;
  isOwner: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: (loginHint?: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  products: Product[];
  productsLoaded: boolean;
  hasMoreProducts: boolean;
  loadingMoreProducts: boolean;
  loadMoreProducts: () => Promise<void>;
  usingSeedFallback: boolean;
  storeConfig: StoreConfig;
  customerOrders: Order[];
  guestSessionOrders: Order[];
  addGuestSessionOrder: (order: Order) => void;
  adminOrders: Order[];
  hasMoreOrders: boolean;
  loadingMoreOrders: boolean;
  loadMoreOrders: () => Promise<void>;
  refreshAdminOrder: (orderId: string) => Promise<void>;
  removeAdminOrderLocal: (orderId: string) => void;
  adminRecords: AdminRecord[];
  productCosts: Record<string, number>;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartNotices: string[];
  blockedCartKeys: string[];
  clearCartNotices: () => void;
  addToCart: (
    product: Product,
    size: string,
    quantity: number,
    color?: string,
  ) => { ok: boolean; message?: string };
  updateCartQuantity: (productId: string, size: string, nextQty: number, color?: string) => void;
  removeFromCart: (productId: string, size: string, color?: string) => void;
  clearCart: () => void;
  isCartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  isCheckoutOpen: boolean;
  setCheckoutOpen: (open: boolean) => void;
  isTrackerOpen: boolean;
  setTrackerOpen: (open: boolean) => void;
  isAccountOpen: boolean;
  setAccountOpen: (open: boolean) => void;
  isFilterDrawerOpen: boolean;
  setFilterDrawerOpen: (open: boolean) => void;
  selectedProduct: Product | null;
  selectedProductColor: string | null;
  setSelectedProduct: (product: Product | null, initialColor?: string) => void;
  sizingTargetProductId: string | null;
  openSizingForProduct: (productId: string) => void;
  collectionCategory: string;
  setCollectionCategory: (categoryId: string) => void;
  openCollectionCategory: (categoryId: string) => void;
  priceFilter: PriceFilter;
  setPriceFilter: (val: PriceFilter) => void;
  addedFilter: AddedWindowFilter;
  setAddedFilter: (val: AddedWindowFilter) => void;
  discountFilter: DiscountFilter;
  setDiscountFilter: (val: DiscountFilter) => void;
  selectedSize: string;
  setSelectedSize: (val: string) => void;
  selectedBrand: string;
  setSelectedBrand: (brand: string) => void;
  inStockOnly: boolean;
  setInStockOnly: (val: boolean | ((prev: boolean) => boolean)) => void;
  activeFilterCount: number;
  resetCollectionFilters: () => void;
  firebaseOffline: boolean;
  isTextEditMode: boolean;
  selectedTextKey: string | null;
  selectedTextMeta: { label: string; fallback: string; multiline?: boolean } | null;
  textEditorDraft: {
    siteContent: Record<string, string>;
    textStyles: Record<string, TextStyleOverride>;
    textOffsets: Record<string, TextOffsetOverride>;
  };
  textEditorDirty: boolean;
  textEditorSaving: boolean;
  textEditorFeedback: { type: 'success' | 'error'; text: string } | null;
  clearTextEditorFeedback: () => void;
  enterTextEditMode: (targetRoute?: Exclude<AppRoute, '/admin'>) => void;
  exitTextEditMode: (returnToAdmin?: boolean) => void;
  selectTextKey: (
    key: string,
    meta: { label: string; fallback: string; multiline?: boolean },
  ) => void;
  clearSelectedTextKey: () => void;
  updateTextDraft: (key: string, value: string) => void;
  updateTextStyleDraft: (key: string, patch: Partial<TextStyleOverride>) => void;
  updateTextOffsetDraft: (key: string, x: number, y: number) => void;
  resetTextFieldDraft: (key: string) => void;
  saveTextEditorDraft: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function parseRouteFromPath(pathname: string): AppRoute {
  if (pathname.startsWith('/collection')) return '/collection';
  if (pathname.startsWith('/sizing')) return '/sizing';
  if (pathname.startsWith('/admin')) return '/admin';
  return '/';
}

function loadSavedLanguage(): AppLanguage {
  try {
    localStorage.removeItem(LANG_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return 'mn';
}

function loadSavedCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadGuestSessionOrders(): Order[] {
  try {
    const raw = sessionStorage.getItem(GUEST_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(loadSavedLanguage);
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromPath(window.location.pathname));
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const isAdmin = adminRole !== null;
  const canEditAdmin = adminRole === 'admin' || adminRole === 'owner';
  const isOwner = adminRole === 'owner';
  const [authError, setAuthError] = useState<string | null>(null);
  const [firebaseOffline, setFirebaseOffline] = useState(false);

  const [rawProducts, setRawProducts] = useState<Product[]>(() =>
    isFirebaseConfigured ? [] : SEED_PRODUCTS,
  );
  const [extraProducts, setExtraProducts] = useState<Product[]>([]);
  const [hasMoreProducts, setHasMoreProducts] = useState(false);
  const [loadingMoreProducts, setLoadingMoreProducts] = useState(false);
  const lastProductDocRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const hasLoadedExtraProductsRef = useRef(false);
  const [usingSeedFallback, setUsingSeedFallback] = useState(!isFirebaseConfigured);
  const [rawStoreConfig, setRawStoreConfig] = useState<StoreConfig>(DEFAULT_STORE_CONFIG);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [guestSessionOrders, setGuestSessionOrders] = useState<Order[]>(loadGuestSessionOrders);
  const [adminOrdersLive, setAdminOrdersLive] = useState<Order[]>([]);
  const [extraAdminOrders, setExtraAdminOrders] = useState<Order[]>([]);
  const [hasMoreOrders, setHasMoreOrders] = useState(false);
  const [loadingMoreOrders, setLoadingMoreOrders] = useState(false);
  const lastOrderDocRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const hasLoadedExtraOrdersRef = useRef(false);
  const [adminRecords, setAdminRecords] = useState<AdminRecord[]>([]);
  const [liveProductCosts, setLiveProductCosts] = useState<Record<string, number>>({});
  const [extraProductCosts, setExtraProductCosts] = useState<Record<string, number>>({});

  const [cart, setCart] = useState<CartItem[]>(loadSavedCart);
  const [adjustmentNotices, setAdjustmentNotices] = useState<string[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [productsLoaded, setProductsLoaded] = useState<boolean>(() => !isFirebaseConfigured);
  const [isCartOpen, setCartOpen] = useState(false);
  const [isCheckoutOpen, setCheckoutOpen] = useState(false);
  const [isTrackerOpen, setTrackerOpen] = useState(false);
  const [isAccountOpen, setAccountOpen] = useState(false);
  const [isFilterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedProductColor, setSelectedProductColor] = useState<string | null>(null);
  const [sizingTargetProductId, setSizingTargetProductId] = useState<string | null>(null);
  const [collectionCategory, setCollectionCategory] = useState<string>('ALL');
  const [priceFilter, setPriceFilter] = useState<PriceFilter>('all');
  const [addedFilter, setAddedFilter] = useState<AddedWindowFilter>('all');
  const [discountFilter, setDiscountFilter] = useState<DiscountFilter>('all');
  const [selectedSize, setSelectedSize] = useState<string>('ALL');
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);

  // Live inline text editor state (active only for verified admins/owners)
  const [isTextEditMode, setIsTextEditMode] = useState(false);
  const [selectedTextKey, setSelectedTextKey] = useState<string | null>(null);
  const [selectedTextMeta, setSelectedTextMeta] = useState<{
    label: string;
    fallback: string;
    multiline?: boolean;
  } | null>(null);
  const [textEditorDraft, setTextEditorDraft] = useState<{
    siteContent: Record<string, string>;
    textStyles: Record<string, TextStyleOverride>;
    textOffsets: Record<string, TextOffsetOverride>;
  }>({ siteContent: {}, textStyles: {}, textOffsets: {} });
  const [textEditorDirty, setTextEditorDirty] = useState(false);
  const [textEditorSaving, setTextEditorSaving] = useState(false);
  const [textEditorFeedback, setTextEditorFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (collectionCategory !== 'ALL') count += 1;
    if (priceFilter !== 'all') count += 1;
    if (addedFilter !== 'all') count += 1;
    if (discountFilter !== 'all') count += 1;
    if (selectedSize !== 'ALL') count += 1;
    if (selectedBrand !== 'ALL') count += 1;
    if (inStockOnly) count += 1;
    return count;
  }, [collectionCategory, priceFilter, addedFilter, discountFilter, selectedSize, selectedBrand, inStockOnly]);

  const resetCollectionFilters = useCallback(() => {
    setCollectionCategory('ALL');
    setPriceFilter('all');
    setAddedFilter('all');
    setDiscountFilter('all');
    setSelectedSize('ALL');
    setSelectedBrand('ALL');
    setInStockOnly(false);
  }, []);

  const refreshNow = useCallback(() => {
    setNowMs(Date.now());
  }, []);

  const hasScheduledTimeBoundary = useMemo(() => {
    const now = Date.now();
    const hasPendingDrop = rawProducts.some(
      (p) => typeof p.publishAtMs === 'number' && p.publishAtMs > now,
    );
    if (hasPendingDrop) return true;
    return rawStoreConfig.promoCodes.some(
      (c) =>
        c.active &&
        ((typeof c.startsAtMs === 'number' && c.startsAtMs > now) ||
          (typeof c.expiresAtMs === 'number' && c.expiresAtMs > now)),
    );
  }, [rawProducts, rawStoreConfig.promoCodes]);

  useEffect(() => {
    if (!hasScheduledTimeBoundary) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(id);
  }, [hasScheduledTimeBoundary]);

  const setLang = useCallback((_nextLang: AppLanguage) => {
    setLangState('mn');
  }, []);

  useEffect(() => {
    document.documentElement.lang = 'mn';
    document.title = 'Vesquex Mongolia';
  }, [lang]);

  const mergedRawProducts = useMemo(() => {
    if (extraProducts.length === 0) return rawProducts;
    const byId = new Map<string, Product>();
    for (const p of extraProducts) byId.set(p.id, p);
    for (const p of rawProducts) byId.set(p.id, p);
    return Array.from(byId.values()).sort(
      (a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999) || a.name.localeCompare(b.name),
    );
  }, [rawProducts, extraProducts]);

  const products = useMemo(
    () => mergedRawProducts.map((p) => localizeProduct(p, lang)),
    [mergedRawProducts, lang],
  );

  const adminOrders = useMemo(() => {
    if (extraAdminOrders.length === 0) return adminOrdersLive;
    const byId = new Map<string, Order>();
    for (const o of extraAdminOrders) byId.set(o.id, o);
    for (const o of adminOrdersLive) byId.set(o.id, o);
    return Array.from(byId.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [adminOrdersLive, extraAdminOrders]);

  const productCosts = useMemo(
    () => (Object.keys(extraProductCosts).length === 0 ? liveProductCosts : { ...extraProductCosts, ...liveProductCosts }),
    [liveProductCosts, extraProductCosts],
  );

  const storeConfig = useMemo(
    () => localizeStoreConfig(rawStoreConfig, lang),
    [rawStoreConfig, lang],
  );

  const selectedProduct = useMemo(
    () => (selectedProductId ? products.find((p) => p.id === selectedProductId) ?? null : null),
    [products, selectedProductId],
  );

  const setSelectedProduct = useCallback((product: Product | null, initialColor?: string) => {
    setSelectedProductId(product ? product.id : null);
    setSelectedProductColor(product && initialColor ? initialColor : null);
  }, []);

  // History API SPA navigation
  const navigate = useCallback((to: AppRoute) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
    setRoute(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRouteFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Persist cart & guest session orders
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  const addGuestSessionOrder = useCallback((order: Order) => {
    setGuestSessionOrders((prev) => {
      const next = [order, ...prev.filter((o) => o.id !== order.id)];
      try {
        sessionStorage.setItem(GUEST_ORDERS_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  // Non-blocking startup Firestore connection probe
  useEffect(() => {
    runFirestoreStartupProbe((offline) => setFirebaseOffline(offline));
  }, []);

  // Auth Readiness Gate via onAuthStateChanged
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      setAdminRole(null);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      const role = await getAdminRole(nextUser);
      setAdminRole(role);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Live role sync on /admins/{uid} so grants, downgrades, and revocations apply instantly
  useEffect(() => {
    if (!isFirebaseConfigured || !authReady || !user || !user.emailVerified) {
      return;
    }
    const email = (user.email ?? '').toLowerCase();
    if (BOOTSTRAPPED_ADMINS.includes(email)) {
      setAdminRole('owner');
      return;
    }
    const unsubRole = onSnapshot(
      doc(db, 'admins', user.uid),
      (snap) => {
        if (!snap.exists()) {
          setAdminRole(null);
          return;
        }
        setAdminRole(parseAdminRole(snap.data().role));
      },
      () => {
        setAdminRole(null);
      },
    );
    return () => unsubRole();
  }, [authReady, user]);

  // Public real-time listener: /products first page (ordered by documentId for deterministic cursor pagination)
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setRawProducts(SEED_PRODUCTS);
      setExtraProducts([]);
      setHasMoreProducts(false);
      lastProductDocRef.current = null;
      setUsingSeedFallback(true);
      setProductsLoaded(true);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'products'), orderBy(documentId()), limit(PRODUCT_PAGE_SIZE)),
      (snap) => {
        if (snap.empty) {
          if (snap.metadata.fromCache) {
            return;
          }
          setRawProducts([]);
          setExtraProducts([]);
          hasLoadedExtraProductsRef.current = false;
          setHasMoreProducts(false);
          lastProductDocRef.current = null;
          setUsingSeedFallback(false);
          setProductsLoaded(true);
          return;
        }
        const list = snap.docs
          .map((d) => mapProductDoc(d.id, d.data()))
          .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999) || a.name.localeCompare(b.name));
        setRawProducts(list);
        if (!hasLoadedExtraProductsRef.current) {
          lastProductDocRef.current = snap.docs[snap.docs.length - 1] ?? null;
          setHasMoreProducts(snap.docs.length >= PRODUCT_PAGE_SIZE);
        } else if (!lastProductDocRef.current) {
          lastProductDocRef.current = snap.docs[snap.docs.length - 1] ?? null;
        }
        setUsingSeedFallback(false);
        setProductsLoaded(true);
      },
      (err) => {
        console.error(
          'Firestore Error: ',
          JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, 'products')),
        );
        setHasMoreProducts(false);
        setUsingSeedFallback(false);
        setProductsLoaded(true);
      },
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Public real-time listener: /storeConfig/main
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setRawStoreConfig(DEFAULT_STORE_CONFIG);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'storeConfig', 'main'),
      (snap) => {
        setRawStoreConfig(mapStoreConfigDoc(snap.exists() ? snap.data() : undefined));
      },
      (err) => {
        console.error(
          'Firestore Error: ',
          JSON.stringify(buildFirestoreErrorInfo(err, OperationType.GET, 'storeConfig/main')),
        );
        setRawStoreConfig(DEFAULT_STORE_CONFIG);
      },
    );
    return () => unsub();
  }, []);

  // Authenticated customer orders listener (ONLY when authReady && user && user.emailVerified)
  useEffect(() => {
    if (!isFirebaseConfigured || !authReady || !user || !user.emailVerified) {
      setCustomerOrders([]);
      return;
    }
    const q = query(collection(db, 'orders'), where('userId', '==', user.uid), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapOrderDoc(d.id, d.data()))
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setCustomerOrders(list);
      },
      (err) => {
        console.error(
          'Firestore Error: ',
          JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, 'orders')),
        );
        setCustomerOrders([]);
      },
    );
    return () => unsub();
  }, [authReady, user]);

  // Admin orders, admins & private product costs listeners (ONLY when authReady && user && isAdmin)
  useEffect(() => {
    if (!isFirebaseConfigured || !authReady || !user || !isAdmin) {
      setAdminOrdersLive([]);
      setExtraAdminOrders([]);
      setHasMoreOrders(false);
      lastOrderDocRef.current = null;
      hasLoadedExtraOrdersRef.current = false;
      setAdminRecords([]);
      setLiveProductCosts({});
      setExtraProductCosts({});
      return;
    }
    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(ORDER_PAGE_SIZE)),
      (snap) => {
        setAdminOrdersLive(snap.docs.map((d) => mapOrderDoc(d.id, d.data())));
        if (!hasLoadedExtraOrdersRef.current) {
          lastOrderDocRef.current = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
          setHasMoreOrders(snap.docs.length >= ORDER_PAGE_SIZE);
        } else if (!lastOrderDocRef.current && snap.docs.length > 0) {
          lastOrderDocRef.current = snap.docs[snap.docs.length - 1];
        }
      },
      (err) => {
        console.error(
          'Firestore Error: ',
          JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, 'orders')),
        );
        setAdminOrdersLive([]);
        setHasMoreOrders(false);
      },
    );
    let unsubAdmins: (() => void) | null = null;
    if (canEditAdmin) {
      unsubAdmins = onSnapshot(
        query(collection(db, 'admins'), limit(100)),
        (snap) => {
          setAdminRecords(snap.docs.map((d) => mapAdminDoc(d.id, d.data())));
        },
        (err) => {
          console.error(
            'Firestore Error: ',
            JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, 'admins')),
          );
          setAdminRecords([]);
        },
      );
    } else {
      setAdminRecords([]);
    }
    const unsubCosts = onSnapshot(
      query(collection(db, 'productCosts'), orderBy(documentId()), limit(PRODUCT_PAGE_SIZE)),
      (snap) => {
        const next: Record<string, number> = {};
        for (const d of snap.docs) {
          const raw = Number(d.data().costPrice);
          if (Number.isFinite(raw) && raw >= 0) {
            next[d.id] = Math.round(raw);
          }
        }
        setLiveProductCosts(next);
      },
      (err) => {
        console.error(
          'Firestore Error: ',
          JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, 'productCosts')),
        );
        setLiveProductCosts({});
      },
    );
    return () => {
      unsubOrders();
      if (unsubAdmins) unsubAdmins();
      unsubCosts();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user, isAdmin, canEditAdmin]);

  const loadMoreProducts = useCallback(async () => {
    if (loadingMoreProducts || !hasMoreProducts || !lastProductDocRef.current) return;
    setLoadingMoreProducts(true);
    try {
      const page = await fetchProductsPage(lastProductDocRef.current, PRODUCT_PAGE_SIZE);
      if (page.lastDoc) lastProductDocRef.current = page.lastDoc;
      setHasMoreProducts(page.hasMore);
      if (page.products.length > 0) {
        hasLoadedExtraProductsRef.current = true;
        setExtraProducts((prev) => {
          const byId = new Map<string, Product>();
          for (const p of prev) byId.set(p.id, p);
          for (const p of page.products) byId.set(p.id, p);
          return Array.from(byId.values());
        });
        if (isAdmin) {
          const loadedCosts = await fetchProductCostsByIdsAdmin(page.products.map((p) => p.id));
          if (Object.keys(loadedCosts).length > 0) {
            setExtraProductCosts((prev) => ({ ...prev, ...loadedCosts }));
          }
        }
      }
    } finally {
      setLoadingMoreProducts(false);
    }
  }, [loadingMoreProducts, hasMoreProducts, isAdmin]);

  const loadMoreOrders = useCallback(async () => {
    if (loadingMoreOrders || !hasMoreOrders || !lastOrderDocRef.current) return;
    setLoadingMoreOrders(true);
    try {
      const page = await fetchOrdersPageAdmin(lastOrderDocRef.current, ORDER_PAGE_SIZE);
      if (page.lastDoc) lastOrderDocRef.current = page.lastDoc;
      setHasMoreOrders(page.hasMore);
      if (page.orders.length > 0) {
        hasLoadedExtraOrdersRef.current = true;
        setExtraAdminOrders((prev) => {
          const byId = new Map<string, Order>();
          for (const o of prev) byId.set(o.id, o);
          for (const o of page.orders) byId.set(o.id, o);
          return Array.from(byId.values());
        });
      }
    } finally {
      setLoadingMoreOrders(false);
    }
  }, [loadingMoreOrders, hasMoreOrders]);

  const refreshAdminOrder = useCallback(async (orderId: string) => {
    const updated = await fetchOrderByIdAdmin(orderId);
    if (!updated) return;
    setExtraAdminOrders((prev) => {
      const idx = prev.findIndex((o) => o.id === orderId);
      if (idx === -1) return prev;
      const next = [...prev];
      next[idx] = updated;
      return next;
    });
  }, []);

  const removeAdminOrderLocal = useCallback((orderId: string) => {
    setExtraAdminOrders((prev) => prev.filter((o) => o.id !== orderId));
  }, []);

  const signInWithGoogle = useCallback(
    async (loginHint?: string) => {
      setAuthError(null);
      if (!isFirebaseConfigured) {
        setAuthError(
          lang === 'en'
            ? 'Firebase config (firebase-applet-config.json) is missing. Enter your Vesquex Firebase project values to enable Google sign-in.'
            : 'Firebase тохиргоо (firebase-applet-config.json) оруулаагүй байна. Өөрийн Vesquex Firebase төслийн утгуудыг бөглөснөөр Google нэвтрэлт идэвхжинэ.',
        );
        return;
      }
      try {
        const provider = loginHint
          ? (() => {
              const hinted = new GoogleAuthProvider();
              hinted.setCustomParameters({ prompt: 'select_account', login_hint: loginHint });
              return hinted;
            })()
          : googleProvider;
        await signInWithPopup(auth, provider);
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code ?? '';
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
          return;
        }
        if (code === 'auth/unauthorized-domain') {
          setAuthError(
            lang === 'en'
              ? `Unauthorized domain (${window.location.hostname}). Add "${window.location.hostname}" under Firebase Console → Authentication → Settings → Authorized domains.`
              : `Энэ домэйн зөвшөөрөгдөөгүй байна (${window.location.hostname}). Firebase Console → Authentication → Settings → Authorized domains хэсэгт "${window.location.hostname}" хаягийг нэмнэ үү.`,
          );
          return;
        }
        if (code === 'auth/operation-not-allowed') {
          setAuthError(
            lang === 'en'
              ? 'Enable Google sign-in under Firebase Console → Authentication → Sign-in method.'
              : 'Firebase Console → Authentication → Sign-in method хэсэгт Google нэвтрэлтийг идэвхжүүлнэ үү.',
          );
          return;
        }
        if (code === 'auth/popup-blocked') {
          setAuthError(
            lang === 'en'
              ? 'Popup blocked by browser. Allow popups for this site and try again.'
              : 'Хөтчийн цонх (popup) хаагдсан байна. Хөтчийн тохиргооноос энэ сайтын popup зөвшөөрлийг нээгээд дахин оролдоно уу.',
          );
          return;
        }
        setAuthError(
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Sign-in failed.'
              : 'Нэвтрэх явцад алдаа гарлаа.',
        );
      }
    },
    [lang],
  );

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    if (!isFirebaseConfigured) return;
    await signOut(auth);
  }, []);

  // Reconcile cart against live products once initial snapshot is loaded
  const cartReconciliation = useMemo(() => {
    if (!productsLoaded) {
      return { items: cart, changed: false, notices: [] as string[], blockedItemKeys: [] as string[] };
    }
    return reconcileCartWithProducts(cart, products, nowMs, lang);
  }, [cart, products, productsLoaded, nowMs, lang]);

  useEffect(() => {
    if (!productsLoaded || !cartReconciliation.changed) return;
    setCart(cartReconciliation.items);
    if (cartReconciliation.notices.length > 0) {
      setAdjustmentNotices((prev) =>
        Array.from(new Set([...prev, ...cartReconciliation.notices])).slice(-8),
      );
    }
  }, [productsLoaded, cartReconciliation]);

  const blockedCartKeys = cartReconciliation.blockedItemKeys;

  const cartNotices = useMemo(() => {
    const blockedSet = new Set(cartReconciliation.notices);
    const merged = [...adjustmentNotices];
    for (const n of blockedSet) {
      if (!merged.includes(n)) merged.push(n);
    }
    return merged;
  }, [adjustmentNotices, cartReconciliation.notices]);

  const clearCartNotices = useCallback(() => {
    setAdjustmentNotices([]);
  }, []);

  const addToCart = useCallback(
    (
      product: Product,
      size: string,
      quantity: number,
      color?: string,
    ): { ok: boolean; message?: string } => {
      if (!isProductLive(product, nowMs)) {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'This item is not yet released or is unavailable.'
              : 'Энэ загварын нээлт хараахан эхлээгүй эсвэл идэвхгүй байна.',
        };
      }
      const cleanColor = color?.trim() || product.colors?.[0]?.name || undefined;
      const targetKey = getCartItemKey(product.id, size, cleanColor);
      const maxStock = getSizeStock(product, size);
      if (maxStock <= 0) {
        return {
          ok: false,
          message: lang === 'en' ? 'Selected size is out of stock.' : 'Сонгосон хэмжээ дууссан байна.',
        };
      }
      const qtyToAdd = Math.max(1, Math.floor(quantity));
      const resolvedImg = resolveProductColorImage(product, cleanColor);
      let cappedMessage: string | undefined;

      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => getCartItemKey(i.productId, i.size, i.color) === targetKey,
        );
        if (idx >= 0) {
          const currentQty = prev[idx].quantity;
          const nextQty = Math.min(maxStock, currentQty + qtyToAdd);
          if (currentQty + qtyToAdd > maxStock) {
            cappedMessage =
              lang === 'en'
                ? `Capped at available stock (${maxStock}).`
                : `Үлдэгдэл ${maxStock} ширхэгээр хязгаарлагдлаа.`;
          }
          const copy = [...prev];
          copy[idx] = {
            ...copy[idx],
            quantity: nextQty,
            unitPrice: product.price,
            imageUrl: resolvedImg,
          };
          return copy;
        }
        const initialQty = Math.min(maxStock, qtyToAdd);
        if (qtyToAdd > maxStock) {
          cappedMessage =
            lang === 'en'
              ? `Capped at available stock (${maxStock}).`
              : `Үлдэгдэл ${maxStock} ширхэгээр хязгаарлагдлаа.`;
        }
        return [
          ...prev,
          {
            productId: product.id,
            sku: product.sku,
            name: product.name,
            category: product.category,
            size,
            color: cleanColor,
            unitPrice: product.price,
            quantity: initialQty,
            imageUrl: resolvedImg,
            garmentType: product.garmentType,
            motifType: product.motifType,
          },
        ];
      });

      setCartOpen(true);
      return { ok: true, message: cappedMessage };
    },
    [lang, nowMs],
  );

  const updateCartQuantity = useCallback(
    (productId: string, size: string, nextQty: number, color?: string) => {
      const targetKey = getCartItemKey(productId, size, color);
      if (nextQty <= 0) {
        setCart((prev) =>
          prev.filter((i) => getCartItemKey(i.productId, i.size, i.color) !== targetKey),
        );
        return;
      }
      const liveProd = products.find((p) => p.id === productId);
      const maxStock = liveProd ? getSizeStock(liveProd, size) : 99;
      const clamped = Math.min(maxStock, Math.floor(nextQty));
      if (clamped <= 0) {
        setCart((prev) =>
          prev.filter((i) => getCartItemKey(i.productId, i.size, i.color) !== targetKey),
        );
        return;
      }
      setCart((prev) =>
        prev.map((i) =>
          getCartItemKey(i.productId, i.size, i.color) === targetKey
            ? { ...i, quantity: clamped }
            : i,
        ),
      );
    },
    [products],
  );

  const removeFromCart = useCallback((productId: string, size: string, color?: string) => {
    const targetKey = getCartItemKey(productId, size, color);
    setCart((prev) =>
      prev.filter((i) => getCartItemKey(i.productId, i.size, i.color) !== targetKey),
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAdjustmentNotices([]);
  }, []);

  const openSizingForProduct = useCallback(
    (productId: string) => {
      setSizingTargetProductId(productId);
      setSelectedProductId(null);
      navigate('/sizing');
    },
    [navigate],
  );

  const openCollectionCategory = useCallback(
    (categoryId: string) => {
      setCollectionCategory(categoryId || 'ALL');
      setSelectedProductId(null);
      navigate('/collection');
    },
    [navigate],
  );

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),
    [cart],
  );

  const clearAuthError = useCallback(() => setAuthError(null), []);

  // Automatically leave live text edit mode if admin edit privileges are revoked
  useEffect(() => {
    if (!canEditAdmin && isTextEditMode) {
      setIsTextEditMode(false);
      setSelectedTextKey(null);
      setSelectedTextMeta(null);
    }
  }, [canEditAdmin, isTextEditMode]);

  const clearTextEditorFeedback = useCallback(() => setTextEditorFeedback(null), []);

  const enterTextEditMode = useCallback(
    (targetRoute: Exclude<AppRoute, '/admin'> = '/') => {
      if (!canEditAdmin) return;
      setTextEditorDraft({
        siteContent: { ...rawStoreConfig.siteContent },
        textStyles: { ...(rawStoreConfig.textStyles ?? {}) },
        textOffsets: { ...(rawStoreConfig.textOffsets ?? {}) },
      });
      setTextEditorDirty(false);
      setTextEditorFeedback(null);
      setSelectedTextKey(null);
      setSelectedTextMeta(null);
      setIsTextEditMode(true);
      navigate(targetRoute);
    },
    [canEditAdmin, rawStoreConfig, navigate],
  );

  const exitTextEditMode = useCallback(
    (returnToAdmin = false) => {
      setIsTextEditMode(false);
      setSelectedTextKey(null);
      setSelectedTextMeta(null);
      setTextEditorFeedback(null);
      setTextEditorDirty(false);
      if (returnToAdmin) {
        navigate('/admin');
      }
    },
    [navigate],
  );

  const selectTextKey = useCallback(
    (key: string, meta: { label: string; fallback: string; multiline?: boolean }) => {
      setSelectedTextKey(key);
      setSelectedTextMeta(meta);
      setTextEditorFeedback(null);
    },
    [],
  );

  const clearSelectedTextKey = useCallback(() => {
    setSelectedTextKey(null);
    setSelectedTextMeta(null);
  }, []);

  const updateTextDraft = useCallback((key: string, value: string) => {
    setTextEditorDraft((prev) => ({
      ...prev,
      siteContent: {
        ...prev.siteContent,
        [key]: value.slice(0, 400),
      },
    }));
    setTextEditorDirty(true);
  }, []);

  const updateTextStyleDraft = useCallback((key: string, patch: Partial<TextStyleOverride>) => {
    setTextEditorDraft((prev) => {
      const nextEntry: TextStyleOverride = {
        ...(prev.textStyles[key] ?? {}),
        ...patch,
      };
      if (nextEntry.font === 'default') delete nextEntry.font;
      if (typeof nextEntry.scale === 'number') {
        const clamped = Math.max(0.6, Math.min(1.8, Number(nextEntry.scale.toFixed(2))));
        if (Math.abs(clamped - 1) <= 0.005) {
          delete nextEntry.scale;
        } else {
          nextEntry.scale = clamped;
        }
      }
      const nextStyles = { ...prev.textStyles };
      if (Object.keys(nextEntry).length === 0) {
        delete nextStyles[key];
      } else {
        nextStyles[key] = nextEntry;
      }
      return { ...prev, textStyles: nextStyles };
    });
    setTextEditorDirty(true);
  }, []);

  const updateTextOffsetDraft = useCallback((key: string, x: number, y: number) => {
    const cx = Math.max(-240, Math.min(240, Math.round(x)));
    const cy = Math.max(-240, Math.min(240, Math.round(y)));
    setTextEditorDraft((prev) => {
      const nextOffsets = { ...prev.textOffsets };
      if (cx === 0 && cy === 0) {
        delete nextOffsets[key];
      } else {
        nextOffsets[key] = { x: cx, y: cy };
      }
      return { ...prev, textOffsets: nextOffsets };
    });
    setTextEditorDirty(true);
  }, []);

  const resetTextFieldDraft = useCallback((key: string) => {
    setTextEditorDraft((prev) => {
      const nextContent = { ...prev.siteContent };
      if (key in DEFAULT_STORE_CONFIG.siteContent) {
        nextContent[key] = DEFAULT_STORE_CONFIG.siteContent[key];
      } else {
        delete nextContent[key];
      }
      const nextStyles = { ...prev.textStyles };
      delete nextStyles[key];
      const nextOffsets = { ...prev.textOffsets };
      delete nextOffsets[key];
      return {
        siteContent: nextContent,
        textStyles: nextStyles,
        textOffsets: nextOffsets,
      };
    });
    setTextEditorDirty(true);
  }, []);

  const saveTextEditorDraft = useCallback(async () => {
    if (!canEditAdmin || textEditorSaving) return;
    setTextEditorSaving(true);
    setTextEditorFeedback(null);
    const updatedConfig: StoreConfig = {
      ...rawStoreConfig,
      siteContent: textEditorDraft.siteContent,
      textStyles: textEditorDraft.textStyles,
      textOffsets: textEditorDraft.textOffsets,
    };
    try {
      if (isFirebaseConfigured) {
        await saveStoreConfigAdmin(updatedConfig);
      } else {
        setRawStoreConfig(updatedConfig);
      }
      setTextEditorDirty(false);
      setTextEditorFeedback({
        type: 'success',
        text: lang === 'en' ? 'Saved to live storefront.' : 'Бүх бичвэр хадгалагдлаа.',
      });
    } catch (err) {
      setTextEditorFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Failed to save changes.'
              : 'Хадгалах үед алдаа гарлаа.',
      });
    } finally {
      setTextEditorSaving(false);
    }
  }, [canEditAdmin, textEditorSaving, rawStoreConfig, textEditorDraft, lang]);

  const value: StoreContextValue = useMemo(
    () => ({
      lang,
      setLang,
      route,
      navigate,
      nowMs,
      refreshNow,
      user,
      authReady,
      isAdmin,
      adminRole,
      canEditAdmin,
      isOwner,
      authError,
      clearAuthError,
      signInWithGoogle,
      signOutUser,
      products,
      productsLoaded,
      hasMoreProducts,
      loadingMoreProducts,
      loadMoreProducts,
      usingSeedFallback,
      storeConfig,
      customerOrders,
      guestSessionOrders,
      addGuestSessionOrder,
      adminOrders,
      hasMoreOrders,
      loadingMoreOrders,
      loadMoreOrders,
      refreshAdminOrder,
      removeAdminOrderLocal,
      adminRecords,
      productCosts,
      cart,
      cartCount,
      cartSubtotal,
      cartNotices,
      blockedCartKeys,
      clearCartNotices,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      isCartOpen,
      setCartOpen,
      isCheckoutOpen,
      setCheckoutOpen,
      isTrackerOpen,
      setTrackerOpen,
      isAccountOpen,
      setAccountOpen,
      isFilterDrawerOpen,
      setFilterDrawerOpen,
      selectedProduct,
      selectedProductColor,
      setSelectedProduct,
      sizingTargetProductId,
      openSizingForProduct,
      collectionCategory,
      setCollectionCategory,
      openCollectionCategory,
      priceFilter,
      setPriceFilter,
      addedFilter,
      setAddedFilter,
      discountFilter,
      setDiscountFilter,
      selectedSize,
      setSelectedSize,
      selectedBrand,
      setSelectedBrand,
      inStockOnly,
      setInStockOnly,
      activeFilterCount,
      resetCollectionFilters,
      firebaseOffline,
      isTextEditMode,
      selectedTextKey,
      selectedTextMeta,
      textEditorDraft,
      textEditorDirty,
      textEditorSaving,
      textEditorFeedback,
      clearTextEditorFeedback,
      enterTextEditMode,
      exitTextEditMode,
      selectTextKey,
      clearSelectedTextKey,
      updateTextDraft,
      updateTextStyleDraft,
      updateTextOffsetDraft,
      resetTextFieldDraft,
      saveTextEditorDraft,
    }),
    [
      lang,
      setLang,
      route,
      navigate,
      nowMs,
      refreshNow,
      user,
      authReady,
      isAdmin,
      adminRole,
      canEditAdmin,
      isOwner,
      authError,
      clearAuthError,
      signInWithGoogle,
      signOutUser,
      products,
      productsLoaded,
      hasMoreProducts,
      loadingMoreProducts,
      loadMoreProducts,
      usingSeedFallback,
      storeConfig,
      customerOrders,
      guestSessionOrders,
      addGuestSessionOrder,
      adminOrders,
      hasMoreOrders,
      loadingMoreOrders,
      loadMoreOrders,
      refreshAdminOrder,
      removeAdminOrderLocal,
      adminRecords,
      productCosts,
      cart,
      cartCount,
      cartSubtotal,
      cartNotices,
      blockedCartKeys,
      clearCartNotices,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      isCartOpen,
      isCheckoutOpen,
      isTrackerOpen,
      isAccountOpen,
      isFilterDrawerOpen,
      selectedProduct,
      selectedProductColor,
      setSelectedProduct,
      sizingTargetProductId,
      openSizingForProduct,
      collectionCategory,
      openCollectionCategory,
      priceFilter,
      addedFilter,
      discountFilter,
      selectedSize,
      selectedBrand,
      inStockOnly,
      activeFilterCount,
      resetCollectionFilters,
      firebaseOffline,
      isTextEditMode,
      selectedTextKey,
      selectedTextMeta,
      textEditorDraft,
      textEditorDirty,
      textEditorSaving,
      textEditorFeedback,
      clearTextEditorFeedback,
      enterTextEditMode,
      exitTextEditMode,
      selectTextKey,
      clearSelectedTextKey,
      updateTextDraft,
      updateTextStyleDraft,
      updateTextOffsetDraft,
      resetTextFieldDraft,
      saveTextEditorDraft,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
