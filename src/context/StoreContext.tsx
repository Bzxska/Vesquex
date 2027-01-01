import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { auth, db, googleProvider, isFirebaseConfigured, runFirestoreStartupProbe } from '../lib/firebase';
import {
  clearCachedProducts,
  CONFIG_CACHE_TTL_MS,
  isQuotaExceededError,
  PRODUCTS_CACHE_TTL_MS,
  PRODUCTS_VERSIONED_MAX_AGE_MS,
  readCachedProducts,
  readCachedStoreConfig,
  subscribeCatalogMutations,
  writeCachedProducts,
  writeCachedStoreConfig,
} from '../lib/catalogCache';
import { buildFirestoreErrorInfo, OperationType } from '../lib/firestoreError';
import {
  fetchOrderByIdAdmin,
  fetchOrdersPageAdmin,
  fetchProductCostsByIdsAdmin,
  fetchProductsByIds,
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
  Order,
  PriceFilter,
  Product,
  ProductBundle,
  StoreConfig,
  TextOffsetOverride,
  TextStyleOverride,
} from '../types/vesquex';
import {
  calculateBundleDiscounts,
  getCartItemKey,
  getOrderableSizeLimit,
  isProductLive,
  reconcileCartWithProducts,
  resolveProductColorImage,
  type BundleDiscountResult,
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
  refreshCatalog: (force?: boolean) => Promise<void>;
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
  bundleSummary: BundleDiscountResult;
  cartNotices: string[];
  blockedCartKeys: string[];
  clearCartNotices: () => void;
  addToCart: (
    product: Product,
    size: string,
    quantity: number,
    color?: string,
  ) => { ok: boolean; message?: string };
  addBundleToCart: (
    selections: Array<{ product: Product; size: string; color?: string }>,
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
  selectedBundle: ProductBundle | null;
  setSelectedBundle: (bundle: ProductBundle | null) => void;
  sizingTargetProductId: string | null;
  openSizingForProduct: (productId: string) => void;
  collectionCategory: string;
  setCollectionCategory: (categoryId: string) => void;
  openCollectionCategory: (categoryId: string) => void;
  priceFilter: PriceFilter;
  setPriceFilter: (val: PriceFilter) => void;
  addedFilter: AddedWindowFilter;
  setAddedFilter: (val: AddedWindowFilter) => void;
  selectedSize: string;
  setSelectedSize: (val: string) => void;
  selectedBrand: string;
  setSelectedBrand: (brand: string) => void;
  inStockOnly: boolean;
  setInStockOnly: (val: boolean | ((prev: boolean) => boolean)) => void;
  bestSellerOnly: boolean;
  setBestSellerOnly: (val: boolean | ((prev: boolean) => boolean)) => void;
  activeFilterCount: number;
  resetCollectionFilters: () => void;
  firebaseOffline: boolean;
  firebaseQuotaExceeded: boolean;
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
  const [firebaseQuotaExceeded, setFirebaseQuotaExceeded] = useState(false);

  const [rawProducts, setRawProducts] = useState<Product[]>(() =>
    isFirebaseConfigured ? [] : SEED_PRODUCTS,
  );
  const [extraProducts, setExtraProducts] = useState<Product[]>([]);
  const [hasMoreProducts, setHasMoreProducts] = useState(false);
  const [loadingMoreProducts, setLoadingMoreProducts] = useState(false);
  const lastProductDocRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const hasLoadedExtraProductsRef = useRef(false);
  const attemptedBundleProductIdsRef = useRef<Set<string>>(new Set());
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
  const [selectedBundle, setSelectedBundle] = useState<ProductBundle | null>(null);
  const [sizingTargetProductId, setSizingTargetProductId] = useState<string | null>(null);
  const [collectionCategory, setCollectionCategory] = useState<string>('ALL');
  const [priceFilter, setPriceFilter] = useState<PriceFilter>('all');
  const [addedFilter, setAddedFilter] = useState<AddedWindowFilter>('all');
  const [selectedSize, setSelectedSize] = useState<string>('ALL');
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [bestSellerOnly, setBestSellerOnly] = useState<boolean>(false);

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
    if (selectedSize !== 'ALL') count += 1;
    if (selectedBrand !== 'ALL') count += 1;
    if (inStockOnly) count += 1;
    if (bestSellerOnly) count += 1;
    return count;
  }, [
    collectionCategory,
    priceFilter,
    addedFilter,
    selectedSize,
    selectedBrand,
    inStockOnly,
    bestSellerOnly,
  ]);

  const resetCollectionFilters = useCallback(() => {
    setCollectionCategory('ALL');
    setPriceFilter('all');
    setAddedFilter('all');
    setSelectedSize('ALL');
    setSelectedBrand('ALL');
    setInStockOnly(false);
    setBestSellerOnly(false);
  }, []);

  const refreshNow = useCallback(() => {
    setNowMs(Date.now());
  }, []);

  const hasScheduledTimeBoundary = useMemo(() => {
    const now = Date.now();
    return rawProducts.some(
      (p) => typeof p.publishAtMs === 'number' && p.publishAtMs > now,
    );
  }, [rawProducts]);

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

  // Hydrate any active bundle products living beyond the initial paginated /products batch
  useEffect(() => {
    if (!isFirebaseConfigured || !productsLoaded) return;
    const activeBundles = rawStoreConfig.bundles ?? [];
    if (activeBundles.length === 0) return;

    const loadedIds = new Set(mergedRawProducts.map((p) => p.id));
    const missingIds: string[] = [];
    for (const bundle of activeBundles) {
      if (!bundle.active) continue;
      for (const pid of bundle.productIds) {
        if (pid && !loadedIds.has(pid) && !attemptedBundleProductIdsRef.current.has(pid)) {
          attemptedBundleProductIdsRef.current.add(pid);
          missingIds.push(pid);
        }
      }
    }
    if (missingIds.length === 0) return;

    let cancelled = false;
    void fetchProductsByIds(missingIds).then((fetched) => {
      if (cancelled || fetched.length === 0) return;
      setExtraProducts((prev) => {
        const byId = new Map<string, Product>();
        for (const p of prev) byId.set(p.id, p);
        for (const p of fetched) byId.set(p.id, p);
        return Array.from(byId.values());
      });
    });
    return () => {
      cancelled = true;
    };
  }, [productsLoaded, rawStoreConfig.bundles, mergedRawProducts]);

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

  // Live role sync on /admins/{uid} ONLY when inside /admin (sign-in already performs a one-time role check)
  useEffect(() => {
    if (!isFirebaseConfigured || !authReady || !user || !user.emailVerified || route !== '/admin') {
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
  }, [authReady, user, route]);

  const productsFetchInFlightRef = useRef(false);
  const catalogVersionRef = useRef<number | undefined>(undefined);

  const fetchStoreConfigInitial = useCallback(async (force = false): Promise<StoreConfig | null> => {
    if (!isFirebaseConfigured) {
      setRawStoreConfig(DEFAULT_STORE_CONFIG);
      return DEFAULT_STORE_CONFIG;
    }
    let cachedConfig: StoreConfig | null = null;
    if (!force) {
      const cached = await readCachedStoreConfig();
      if (cached) {
        cachedConfig = cached.config;
        catalogVersionRef.current = cached.config.catalogVersion;
        setRawStoreConfig(cached.config);
        if (Date.now() - cached.savedAt < CONFIG_CACHE_TTL_MS) {
          return cached.config;
        }
      }
    }
    try {
      const snap = await getDoc(doc(db, 'storeConfig', 'main'));
      setFirebaseQuotaExceeded(false);
      const mapped = mapStoreConfigDoc(snap.exists() ? snap.data() : undefined);
      catalogVersionRef.current = mapped.catalogVersion;
      setRawStoreConfig(mapped);
      void writeCachedStoreConfig(mapped);
      return mapped;
    } catch (err) {
      console.error(
        'Firestore Error: ',
        JSON.stringify(buildFirestoreErrorInfo(err, OperationType.GET, 'storeConfig/main')),
      );
      if (isQuotaExceededError(err)) {
        setFirebaseQuotaExceeded(true);
      }
      return cachedConfig;
    }
  }, []);

  const fetchProductsInitial = useCallback(
    async (force = false, knownConfig?: StoreConfig | null) => {
      if (!isFirebaseConfigured) {
        setRawProducts(SEED_PRODUCTS);
        setExtraProducts([]);
        setHasMoreProducts(false);
        lastProductDocRef.current = null;
        setUsingSeedFallback(true);
        setProductsLoaded(true);
        return;
      }
      if (productsFetchInFlightRef.current && !force) return;

      const liveCatalogVersion = knownConfig?.catalogVersion ?? catalogVersionRef.current;

      let hadCachedData = false;
      if (!force) {
        const cached = await readCachedProducts();
        if (cached) {
          hadCachedData = true;
          setRawProducts(cached.products);
          setHasMoreProducts(cached.hasMore);
          setUsingSeedFallback(false);
          setProductsLoaded(true);

          const ageMs = Date.now() - cached.savedAt;
          const versionMatches =
            typeof liveCatalogVersion === 'number' &&
            typeof cached.catalogVersion === 'number' &&
            liveCatalogVersion === cached.catalogVersion &&
            ageMs < PRODUCTS_VERSIONED_MAX_AGE_MS;
          const unversionedFresh =
            typeof liveCatalogVersion !== 'number' && ageMs < PRODUCTS_CACHE_TTL_MS;

          if (versionMatches || unversionedFresh) {
            return;
          }
        }
      }

      productsFetchInFlightRef.current = true;
      try {
        const snap = await getDocs(
          query(collection(db, 'products'), orderBy(documentId()), limit(PRODUCT_PAGE_SIZE)),
        );
        setFirebaseQuotaExceeded(false);
        const versionToSave = knownConfig?.catalogVersion ?? catalogVersionRef.current;
        if (snap.empty) {
          setRawProducts([]);
          setExtraProducts([]);
          hasLoadedExtraProductsRef.current = false;
          setHasMoreProducts(false);
          lastProductDocRef.current = null;
          setUsingSeedFallback(false);
          setProductsLoaded(true);
          void writeCachedProducts([], false, versionToSave);
          return;
        }
        const list = snap.docs
          .map((d) => mapProductDoc(d.id, d.data()))
          .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999) || a.name.localeCompare(b.name));
        const more = snap.docs.length >= PRODUCT_PAGE_SIZE;
        setRawProducts(list);
        if (!hasLoadedExtraProductsRef.current) {
          lastProductDocRef.current = snap.docs[snap.docs.length - 1] ?? null;
          setHasMoreProducts(more);
        } else if (!lastProductDocRef.current) {
          lastProductDocRef.current = snap.docs[snap.docs.length - 1] ?? null;
        }
        setUsingSeedFallback(false);
        setProductsLoaded(true);
        void writeCachedProducts(list, more, versionToSave);
      } catch (err) {
        console.error(
          'Firestore Error: ',
          JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, 'products')),
        );
        if (isQuotaExceededError(err)) {
          setFirebaseQuotaExceeded(true);
        }
        if (!hadCachedData) {
          setHasMoreProducts(false);
          setUsingSeedFallback(false);
          setProductsLoaded(true);
        }
      } finally {
        productsFetchInFlightRef.current = false;
      }
    },
    [],
  );

  const refreshCatalog = useCallback(
    async (force = true) => {
      const liveCfg = await fetchStoreConfigInitial(force);
      await fetchProductsInitial(force, liveCfg);
    },
    [fetchProductsInitial, fetchStoreConfigInitial],
  );

  // Smart versioned initial load: hydrate cache immediately, check storeConfig.catalogVersion (1 read unit after 2m),
  // and skip /products list query completely (0 read units) when catalogVersion matches!
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const hydrateProducts = readCachedProducts().then((cached) => {
        if (!cancelled && cached) {
          setRawProducts(cached.products);
          setHasMoreProducts(cached.hasMore);
          setUsingSeedFallback(false);
          setProductsLoaded(true);
        }
      });
      const liveCfg = await fetchStoreConfigInitial(false);
      await hydrateProducts;
      if (!cancelled) {
        await fetchProductsInitial(false, liveCfg);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchProductsInitial, fetchStoreConfigInitial]);

  // Keep local state and browser cache synced immediately after admin mutations or checkout stock changes
  useEffect(() => {
    return subscribeCatalogMutations((event) => {
      if (event.type === 'product_saved') {
        let nextVersion = catalogVersionRef.current;
        if (event.bumpedCatalogVersion) {
          nextVersion = (catalogVersionRef.current ?? 0) + 1;
          catalogVersionRef.current = nextVersion;
          setRawStoreConfig((prevCfg) => {
            const updatedCfg = { ...prevCfg, catalogVersion: nextVersion };
            void writeCachedStoreConfig(updatedCfg);
            return updatedCfg;
          });
        }
        setRawProducts((prev) => {
          const exists = prev.some((p) => p.id === event.product.id);
          const next = exists
            ? prev.map((p) => (p.id === event.product.id ? { ...p, ...event.product } : p))
            : [...prev, event.product];
          const sorted = next.sort(
            (a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999) || a.name.localeCompare(b.name),
          );
          void writeCachedProducts(sorted, hasMoreProducts, nextVersion);
          return sorted;
        });
        setExtraProducts((prev) =>
          prev.some((p) => p.id === event.product.id)
            ? prev.map((p) => (p.id === event.product.id ? { ...p, ...event.product } : p))
            : prev,
        );
        return;
      }
      if (event.type === 'product_deleted') {
        let nextVersion = catalogVersionRef.current;
        if (event.bumpedCatalogVersion) {
          nextVersion = (catalogVersionRef.current ?? 0) + 1;
          catalogVersionRef.current = nextVersion;
          setRawStoreConfig((prevCfg) => {
            const updatedCfg = { ...prevCfg, catalogVersion: nextVersion };
            void writeCachedStoreConfig(updatedCfg);
            return updatedCfg;
          });
        }
        setRawProducts((prev) => {
          const next = prev.filter((p) => p.id !== event.productId);
          void writeCachedProducts(next, hasMoreProducts, nextVersion);
          return next;
        });
        setExtraProducts((prev) => prev.filter((p) => p.id !== event.productId));
        return;
      }
      if (event.type === 'products_dirty') {
        void clearCachedProducts();
        void fetchProductsInitial(true);
        return;
      }
      if (event.type === 'cost_saved') {
        setLiveProductCosts((prev) => ({ ...prev, [event.productId]: event.costPrice }));
        return;
      }
      if (event.type === 'cost_deleted') {
        setLiveProductCosts((prev) => {
          const copy = { ...prev };
          delete copy[event.productId];
          return copy;
        });
        return;
      }
      if (event.type === 'config_saved') {
        const preservedVersion = event.config.catalogVersion ?? catalogVersionRef.current;
        const nextCfg =
          preservedVersion !== undefined
            ? { ...event.config, catalogVersion: preservedVersion }
            : event.config;
        catalogVersionRef.current = nextCfg.catalogVersion;
        setRawStoreConfig(nextCfg);
        void writeCachedStoreConfig(nextCfg);
      }
    });
  }, [fetchProductsInitial, hasMoreProducts]);

  // Authenticated customer orders: one-time fetch when the customer opens AccountModal or OrderTrackerModal
  useEffect(() => {
    if (!isFirebaseConfigured || !authReady || !user || !user.emailVerified) {
      setCustomerOrders([]);
      return;
    }
    if (!isAccountOpen && !isTrackerOpen) return;
    let cancelled = false;
    const q = query(collection(db, 'orders'), where('userId', '==', user.uid), limit(30));
    void getDocs(q)
      .then((snap) => {
        if (cancelled) return;
        const list = snap.docs
          .map((d) => mapOrderDoc(d.id, d.data()))
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setCustomerOrders(list);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error(
          'Firestore Error: ',
          JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, 'orders')),
        );
        if (isQuotaExceededError(err)) {
          setFirebaseQuotaExceeded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user, isAccountOpen, isTrackerOpen]);

  // Admin orders, admins & private product costs: ONLY active while viewing /admin
  useEffect(() => {
    if (!isFirebaseConfigured || !authReady || !user || !isAdmin || route !== '/admin') {
      if (!isAdmin) {
        setAdminOrdersLive([]);
        setExtraAdminOrders([]);
        setHasMoreOrders(false);
        lastOrderDocRef.current = null;
        hasLoadedExtraOrdersRef.current = false;
        setAdminRecords([]);
        setLiveProductCosts({});
        setExtraProductCosts({});
      }
      return;
    }
    let cancelled = false;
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
        if (isQuotaExceededError(err)) {
          setFirebaseQuotaExceeded(true);
        }
        setAdminOrdersLive([]);
        setHasMoreOrders(false);
      },
    );
    let unsubAdmins: (() => void) | null = null;
    if (canEditAdmin) {
      unsubAdmins = onSnapshot(
        query(collection(db, 'admins'), limit(50)),
        (snap) => {
          setAdminRecords(snap.docs.map((d) => mapAdminDoc(d.id, d.data())));
        },
        (err) => {
          console.error(
            'Firestore Error: ',
            JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, 'admins')),
          );
          if (isQuotaExceededError(err)) {
            setFirebaseQuotaExceeded(true);
          }
          setAdminRecords([]);
        },
      );
    } else {
      setAdminRecords([]);
    }
    // One-time fetch for productCosts (updated in memory via mutation bus on edits)
    void getDocs(query(collection(db, 'productCosts'), orderBy(documentId()), limit(PRODUCT_PAGE_SIZE)))
      .then((snap) => {
        if (cancelled) return;
        const next: Record<string, number> = {};
        for (const d of snap.docs) {
          const raw = Number(d.data().costPrice);
          if (Number.isFinite(raw) && raw >= 0) {
            next[d.id] = Math.round(raw);
          }
        }
        setLiveProductCosts(next);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error(
          'Firestore Error: ',
          JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, 'productCosts')),
        );
        if (isQuotaExceededError(err)) {
          setFirebaseQuotaExceeded(true);
        }
      });
    return () => {
      cancelled = true;
      unsubOrders();
      if (unsubAdmins) unsubAdmins();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user, isAdmin, canEditAdmin, route]);

  const loadMoreProducts = useCallback(async () => {
    if (loadingMoreProducts || !hasMoreProducts) return;
    if (!lastProductDocRef.current) {
      await fetchProductsInitial(true);
      if (!lastProductDocRef.current) return;
    }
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
        if (isAdmin && route === '/admin') {
          const loadedCosts = await fetchProductCostsByIdsAdmin(page.products.map((p) => p.id));
          if (Object.keys(loadedCosts).length > 0) {
            setExtraProductCosts((prev) => ({ ...prev, ...loadedCosts }));
          }
        }
      }
    } finally {
      setLoadingMoreProducts(false);
    }
  }, [loadingMoreProducts, hasMoreProducts, fetchProductsInitial, isAdmin, route]);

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
      const maxStock = getOrderableSizeLimit(product, size);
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

  const addBundleToCart = useCallback(
    (
      selections: Array<{ product: Product; size: string; color?: string }>,
    ): { ok: boolean; message?: string } => {
      if (selections.length === 0) {
        return { ok: false, message: 'Багцад бүтээгдэхүүн алга.' };
      }
      for (const sel of selections) {
        if (!isProductLive(sel.product, nowMs)) {
          return {
            ok: false,
            message: `"${sel.product.name}" одоогоор захиалах боломжгүй байна.`,
          };
        }
        const maxStock = getOrderableSizeLimit(sel.product, sel.size);
        if (maxStock <= 0) {
          return {
            ok: false,
            message: `"${sel.product.name}" (${sel.size}) хэмжээ дууссан байна.`,
          };
        }
      }

      setCart((prev) => {
        const next = [...prev];
        for (const sel of selections) {
          const cleanColor = sel.color?.trim() || sel.product.colors?.[0]?.name || undefined;
          const targetKey = getCartItemKey(sel.product.id, sel.size, cleanColor);
          const maxStock = getOrderableSizeLimit(sel.product, sel.size);
          const resolvedImg = resolveProductColorImage(sel.product, cleanColor);
          const idx = next.findIndex(
            (i) => getCartItemKey(i.productId, i.size, i.color) === targetKey,
          );
          if (idx >= 0) {
            next[idx] = {
              ...next[idx],
              quantity: Math.min(maxStock, next[idx].quantity + 1),
              unitPrice: sel.product.price,
              imageUrl: resolvedImg,
            };
          } else {
            next.push({
              productId: sel.product.id,
              sku: sel.product.sku,
              name: sel.product.name,
              category: sel.product.category,
              size: sel.size,
              color: cleanColor,
              unitPrice: sel.product.price,
              quantity: 1,
              imageUrl: resolvedImg,
              garmentType: sel.product.garmentType,
              motifType: sel.product.motifType,
            });
          }
        }
        return next;
      });

      setCartOpen(true);
      return { ok: true };
    },
    [nowMs],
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
      const maxStock = liveProd ? getOrderableSizeLimit(liveProd, size) : 99;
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
  const bundleSummary = useMemo(
    () => calculateBundleDiscounts(cart, storeConfig.bundles, products, nowMs),
    [cart, storeConfig.bundles, products, nowMs],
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
      refreshCatalog,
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
      bundleSummary,
      cartNotices,
      blockedCartKeys,
      clearCartNotices,
      addToCart,
      addBundleToCart,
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
      selectedBundle,
      setSelectedBundle,
      sizingTargetProductId,
      openSizingForProduct,
      collectionCategory,
      setCollectionCategory,
      openCollectionCategory,
      priceFilter,
      setPriceFilter,
      addedFilter,
      setAddedFilter,
      selectedSize,
      setSelectedSize,
      selectedBrand,
      setSelectedBrand,
      inStockOnly,
      setInStockOnly,
      bestSellerOnly,
      setBestSellerOnly,
      activeFilterCount,
      resetCollectionFilters,
      firebaseOffline,
      firebaseQuotaExceeded,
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
      refreshCatalog,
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
      bundleSummary,
      cartNotices,
      blockedCartKeys,
      clearCartNotices,
      addToCart,
      addBundleToCart,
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
      selectedBundle,
      sizingTargetProductId,
      openSizingForProduct,
      collectionCategory,
      openCollectionCategory,
      priceFilter,
      addedFilter,
      selectedSize,
      selectedBrand,
      inStockOnly,
      bestSellerOnly,
      activeFilterCount,
      resetCollectionFilters,
      firebaseOffline,
      firebaseQuotaExceeded,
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
