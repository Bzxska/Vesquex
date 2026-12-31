import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  documentId,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, isFirebaseConfigured } from './firebase';
import {
  deleteCachedProductMedia,
  emitCatalogMutation,
  PRODUCT_MEDIA_CACHE_TTL_MS,
  readCachedProductMedia,
  writeCachedProductMedia,
} from './catalogCache';
import { handleFirestoreError, OperationType } from './firestoreError';
import { BOOTSTRAPPED_ADMINS, DEFAULT_STORE_CONFIG, SEED_PRODUCTS } from '../data/seedData';
import type {
  AdminRecord,
  AdminRole,
  AppLanguage,
  Order,
  OrderItem,
  OrderStatus,
  OrderStatusLookup,
  Product,
  ProductColorVariant,
  ProductMedia,
  ProductMediaColorImage,
  PromoCode,
  StoreConfig,
  TextFontChoice,
  TextOffsetOverride,
  TextStyleOverride,
} from '../types/vesquex';
import {
  buildItemsSummary,
  buildOrderLookupId,
  buildPhoneIgHash,
  buildPhoneLookupId,
  buildPromoCustomerKey,
  calculateCheckoutTotals,
  deriveProductStock,
  generateOrderId,
  generateOrderNumber,
  getOrderableSizeLimit,
  isProductLive,
  isValidInstagramUsername,
  normalizeInstagramUsername,
  normalizePhone,
  sanitizeDocId,
  validateAndApplyPromo,
} from '../utils/commerce';

export function timestampToMs(val: unknown): number {
  if (!val) return Date.now();
  if (val instanceof Timestamp) return val.toMillis();
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
}

function sanitizeColorVariants(raw: unknown): ProductColorVariant[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: ProductColorVariant[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const name = String(obj.name ?? '').trim().slice(0, 32);
    const rawHex = String(obj.hex ?? '').trim();
    const hex = /^#[0-9a-fA-F]{3,8}$/.test(rawHex) ? rawHex : '#0E0E12';
    if (!name) continue;
    const variant: ProductColorVariant = { name, hex };
    const imageUrl = typeof obj.imageUrl === 'string' ? obj.imageUrl.trim().slice(0, 450000) : '';
    if (imageUrl) {
      variant.imageUrl = imageUrl;
    }
    out.push(variant);
    if (out.length >= 12) break;
  }
  return out.length > 0 ? out : undefined;
}

export function mapProductDoc(id: string, data: DocumentData): Product {
  const sizes = Array.isArray(data.sizes)
    ? data.sizes.map((s: unknown) => String(s).slice(0, 16)).slice(0, 10)
    : ['S', 'M', 'L', 'XL'];

  let sizeStock: Record<string, number> | undefined;
  if (data.sizeStock && typeof data.sizeStock === 'object') {
    sizeStock = {};
    for (const [k, v] of Object.entries(data.sizeStock as Record<string, unknown>)) {
      const n = Number(v);
      if (Number.isFinite(n)) {
        sizeStock[k] = Math.min(100000, Math.max(0, Math.floor(n)));
      }
    }
  }

  const colors = sanitizeColorVariants(data.colors);
  const rawStock = Number(data.stock ?? 0);
  const product: Product = {
    id,
    name: String(data.name ?? ''),
    sku: String(data.sku ?? ''),
    category: String(data.category ?? 'Outerwear'),
    brand: typeof data.brand === 'string' ? data.brand.trim() : undefined,
    price: Math.max(0, Math.round(Number(data.price ?? 0))),
    compareAtPrice: typeof data.compareAtPrice === 'number' && Number.isFinite(data.compareAtPrice) ? Math.max(0, Math.round(data.compareAtPrice)) : undefined,
    colorName: typeof data.colorName === 'string' && data.colorName.trim() ? data.colorName.trim() : undefined,
    colorHex: typeof data.colorHex === 'string' && data.colorHex.trim() ? data.colorHex.trim() : undefined,
    description: String(data.description ?? ''),
    fabricSpec: String(data.fabricSpec ?? ''),
    motifType: data.motifType ?? 'spike',
    garmentType: data.garmentType ?? 'hoodie',
    sizes,
    colors,
    sizeStock,
    unlimitedStock: typeof data.unlimitedStock === 'boolean' ? data.unlimitedStock : undefined,
    allowPreorder: typeof data.allowPreorder === 'boolean' ? data.allowPreorder : undefined,
    stock: deriveProductStock({ sizes, stock: rawStock, sizeStock }),
    active: Boolean(data.active ?? true),
    featured: typeof data.featured === 'boolean' ? data.featured : undefined,
    displayOrder: typeof data.displayOrder === 'number' ? data.displayOrder : 999,
    dropTag: typeof data.dropTag === 'string' ? data.dropTag : undefined,
    imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
    hoverImageUrl: typeof data.hoverImageUrl === 'string' ? data.hoverImageUrl : undefined,
    galleryUrls: Array.isArray(data.galleryUrls)
      ? data.galleryUrls.map(String).slice(0, 4)
      : undefined,
    hasExternalMedia:
      typeof data.hasExternalMedia === 'boolean' ? data.hasExternalMedia : undefined,
    customSizeChart: data.customSizeChart ?? undefined,
    publishAtMs: data.publishAt ? timestampToMs(data.publishAt) : undefined,
    lastReservationOrderId:
      typeof data.lastReservationOrderId === 'string' ? data.lastReservationOrderId : undefined,
    createdAtMs: data.createdAt ? timestampToMs(data.createdAt) : undefined,
    updatedAtMs: data.updatedAt ? timestampToMs(data.updatedAt) : undefined,
  };
  return product;
}

export function mergeProductWithMedia(product: Product, media: ProductMedia | null): Product {
  if (!media) return product;
  const colorMap = new Map<string, string>();
  if (Array.isArray(media.colorImages)) {
    for (const item of media.colorImages) {
      if (item.name && item.imageUrl) {
        colorMap.set(item.name.trim().toLowerCase(), item.imageUrl);
      }
    }
  }
  const mergedColors = product.colors
    ? product.colors.map((c) => {
        if (c.imageUrl) return c;
        const externalImg = colorMap.get(c.name.trim().toLowerCase());
        return externalImg ? { ...c, imageUrl: externalImg } : c;
      })
    : product.colors;

  return {
    ...product,
    hoverImageUrl: media.hoverImageUrl || product.hoverImageUrl,
    galleryUrls:
      media.galleryUrls && media.galleryUrls.length > 0 ? media.galleryUrls : product.galleryUrls,
    colors: mergedColors,
  };
}

export async function fetchProductMediaCached(
  productId: string,
  expectedProductUpdatedAtMs?: number,
): Promise<ProductMedia | null> {
  const docId = sanitizeDocId(productId);
  if (!docId) return null;

  const cached = await readCachedProductMedia(docId);
  if (cached) {
    const withinTtl = Date.now() - cached.savedAt < PRODUCT_MEDIA_CACHE_TTL_MS;
    const versionValid =
      !expectedProductUpdatedAtMs ||
      !cached.productUpdatedAtMs ||
      cached.productUpdatedAtMs >= expectedProductUpdatedAtMs;
    if (withinTtl && versionValid) {
      const m = cached.media;
      const hasAny = Boolean(
        m.hoverImageUrl ||
          (m.galleryUrls && m.galleryUrls.length > 0) ||
          (m.colorImages && m.colorImages.length > 0),
      );
      return hasAny ? m : null;
    }
  }

  if (!isFirebaseConfigured) return null;

  try {
    const snap = await getDoc(doc(db, 'productMedia', docId));
    if (!snap.exists()) {
      void writeCachedProductMedia(docId, {}, expectedProductUpdatedAtMs);
      return null;
    }
    const d = snap.data();
    const colorImages: ProductMediaColorImage[] = [];
    if (Array.isArray(d.colorImages)) {
      for (const entry of d.colorImages) {
        if (!entry || typeof entry !== 'object') continue;
        const obj = entry as Record<string, unknown>;
        const name = String(obj.name ?? '').trim().slice(0, 32);
        const imageUrl = typeof obj.imageUrl === 'string' ? obj.imageUrl.trim().slice(0, 450000) : '';
        if (name && imageUrl) {
          colorImages.push({ name, imageUrl });
          if (colorImages.length >= 12) break;
        }
      }
    }
    const media: ProductMedia = {
      hoverImageUrl:
        typeof d.hoverImageUrl === 'string' && d.hoverImageUrl.trim()
          ? d.hoverImageUrl.trim()
          : undefined,
      galleryUrls: Array.isArray(d.galleryUrls)
        ? d.galleryUrls.map(String).filter(Boolean).slice(0, 4)
        : undefined,
      colorImages: colorImages.length > 0 ? colorImages : undefined,
      updatedAtMs: d.updatedAt ? timestampToMs(d.updatedAt) : undefined,
    };
    void writeCachedProductMedia(
      docId,
      media,
      expectedProductUpdatedAtMs ?? media.updatedAtMs,
    );
    return media;
  } catch {
    return cached?.media ?? null;
  }
}

export function mapOrderDoc(id: string, data: DocumentData): Order {
  return {
    id,
    orderNumber: String(data.orderNumber ?? ''),
    userId: String(data.userId ?? 'guest'),
    customerName: String(data.customerName ?? ''),
    customerEmail: String(data.customerEmail ?? ''),
    customerPhone: String(data.customerPhone ?? ''),
    instagramUsername:
      typeof data.instagramUsername === 'string' && data.instagramUsername
        ? data.instagramUsername
        : undefined,
    shippingAddress: String(data.shippingAddress ?? ''),
    city: String(data.city ?? ''),
    postalCode: String(data.postalCode ?? '00000'),
    items: Array.isArray(data.items) ? (data.items as OrderItem[]) : [],
    itemsCount: Number(data.itemsCount ?? 0),
    subtotal: Number(data.subtotal ?? 0),
    shippingFee: Number(data.shippingFee ?? 0),
    total: Number(data.total ?? 0),
    paymentMethod: 'bank_transfer',
    bankTransferRef: String(data.bankTransferRef ?? ''),
    senderBankName: String(data.senderBankName ?? ''),
    senderAccountName: String(data.senderAccountName ?? ''),
    status: (data.status as OrderStatus) ?? 'pending_verification',
    discountAmount: typeof data.discountAmount === 'number' ? data.discountAmount : undefined,
    promoCode: typeof data.promoCode === 'string' ? data.promoCode : undefined,
    transferNote: typeof data.transferNote === 'string' ? data.transferNote : undefined,
    stockDeducted: typeof data.stockDeducted === 'boolean' ? data.stockDeducted : undefined,
    expiresAtMs: data.expiresAt ? timestampToMs(data.expiresAt) : undefined,
    adminNotes: typeof data.adminNotes === 'string' ? data.adminNotes : undefined,
    verifiedBy: typeof data.verifiedBy === 'string' ? data.verifiedBy : undefined,
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

function mapPromoCodeEntry(raw: unknown): PromoCode | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const code = String(p.code ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
  if (!code) return null;
  const mapped: PromoCode = {
    code,
    type: p.type === 'fixed' ? 'fixed' : 'percent',
    value: Math.max(0, Number(p.value ?? 0)),
    active: Boolean(p.active ?? true),
  };
  if (typeof p.minSubtotal === 'number' && Number.isFinite(p.minSubtotal) && p.minSubtotal > 0) {
    mapped.minSubtotal = Math.round(p.minSubtotal);
  }
  if (typeof p.startsAtMs === 'number' && Number.isFinite(p.startsAtMs)) {
    mapped.startsAtMs = Math.round(p.startsAtMs);
  }
  if (typeof p.expiresAtMs === 'number' && Number.isFinite(p.expiresAtMs)) {
    mapped.expiresAtMs = Math.round(p.expiresAtMs);
  }
  if (typeof p.maxUses === 'number' && Number.isFinite(p.maxUses) && p.maxUses > 0) {
    mapped.maxUses = Math.floor(p.maxUses);
  }
  if (typeof p.usedCount === 'number' && Number.isFinite(p.usedCount) && p.usedCount >= 0) {
    mapped.usedCount = Math.floor(p.usedCount);
  }
  if (
    typeof p.perCustomerLimit === 'number' &&
    Number.isFinite(p.perCustomerLimit) &&
    p.perCustomerLimit > 0
  ) {
    mapped.perCustomerLimit = Math.floor(p.perCustomerLimit);
  }
  return mapped;
}

export function mapStoreConfigDoc(data: DocumentData | undefined): StoreConfig {
  if (!data) return DEFAULT_STORE_CONFIG;

  const rawSiteContent: Record<string, string> = {
    ...DEFAULT_STORE_CONFIG.siteContent,
    ...(data.siteContent && typeof data.siteContent === 'object' ? data.siteContent : {}),
  };

  const mappedCategories =
    Array.isArray(data.categories) && data.categories.length > 0
      ? data.categories.map((c: { id?: string; label?: string }) => ({
          id: String(c.id ?? ''),
          label: String(c.label ?? c.id ?? ''),
        }))
      : DEFAULT_STORE_CONFIG.categories;

  const mappedPromos = Array.isArray(data.promoCodes)
    ? (data.promoCodes.map(mapPromoCodeEntry).filter(Boolean) as PromoCode[])
    : DEFAULT_STORE_CONFIG.promoCodes;

  const rawResHours =
    typeof data.reservationWindowHours === 'number' && Number.isFinite(data.reservationWindowHours)
      ? Math.min(168, Math.max(1, Math.round(data.reservationWindowHours)))
      : (DEFAULT_STORE_CONFIG.reservationWindowHours ?? 24);

  return {
    bankName: String(data.bankName ?? DEFAULT_STORE_CONFIG.bankName),
    accountHolder: String(data.accountHolder ?? DEFAULT_STORE_CONFIG.accountHolder),
    accountNumber: String(data.accountNumber ?? DEFAULT_STORE_CONFIG.accountNumber),
    transferInstructions: String(
      data.transferInstructions ?? DEFAULT_STORE_CONFIG.transferInstructions,
    ),
    currency: String(data.currency ?? 'MNT'),
    freeShippingThreshold:
      typeof data.freeShippingThreshold === 'number'
        ? data.freeShippingThreshold
        : DEFAULT_STORE_CONFIG.freeShippingThreshold,
    flatShippingFee:
      typeof data.flatShippingFee === 'number'
        ? data.flatShippingFee
        : DEFAULT_STORE_CONFIG.flatShippingFee,
    reservationWindowHours: rawResHours,
    categories: mappedCategories,
    promoCodes: mappedPromos,
    sizeCharts: data.sizeCharts
      ? {
          tops: Array.isArray(data.sizeCharts.tops)
            ? data.sizeCharts.tops
            : DEFAULT_STORE_CONFIG.sizeCharts.tops,
          tees: Array.isArray(data.sizeCharts.tees)
            ? data.sizeCharts.tees
            : DEFAULT_STORE_CONFIG.sizeCharts.tees,
          bottoms: Array.isArray(data.sizeCharts.bottoms)
            ? data.sizeCharts.bottoms
            : DEFAULT_STORE_CONFIG.sizeCharts.bottoms,
          accessorySizeLabel: String(
            data.sizeCharts.accessorySizeLabel ?? DEFAULT_STORE_CONFIG.sizeCharts.accessorySizeLabel,
          ),
          accessoryRange: String(
            data.sizeCharts.accessoryRange ?? DEFAULT_STORE_CONFIG.sizeCharts.accessoryRange,
          ),
          accessoryNote: String(
            data.sizeCharts.accessoryNote ?? DEFAULT_STORE_CONFIG.sizeCharts.accessoryNote,
          ),
        }
      : DEFAULT_STORE_CONFIG.sizeCharts,
    siteContent: rawSiteContent,
    textOffsets:
      data.textOffsets && typeof data.textOffsets === 'object'
        ? Object.fromEntries(
            Object.entries(data.textOffsets as Record<string, unknown>)
              .slice(0, 120)
              .map(([key, val]) => {
                const raw = val && typeof val === 'object' ? (val as Record<string, unknown>) : {};
                const x = Number(raw.x);
                const y = Number(raw.y);
                const clean: TextOffsetOverride = {};
                if (Number.isFinite(x)) clean.x = Math.max(-240, Math.min(240, Math.round(x)));
                if (Number.isFinite(y)) clean.y = Math.max(-240, Math.min(240, Math.round(y)));
                return [key, clean];
              }),
          )
        : undefined,
    textStyles:
      data.textStyles && typeof data.textStyles === 'object'
        ? Object.fromEntries(
            Object.entries(data.textStyles as Record<string, unknown>)
              .slice(0, 120)
              .map(([key, val]) => {
                const raw = val && typeof val === 'object' ? (val as Record<string, unknown>) : {};
                const clean: TextStyleOverride = {};
                if (
                  raw.font === 'default' ||
                  raw.font === 'display' ||
                  raw.font === 'sans' ||
                  raw.font === 'mono'
                ) {
                  clean.font = raw.font as TextFontChoice;
                }
                const scale = Number(raw.scale);
                if (Number.isFinite(scale) && scale > 0) {
                  clean.scale = Math.max(0.6, Math.min(1.8, Number(scale.toFixed(2))));
                }
                return [key, clean];
              }),
          )
        : undefined,
    customTexts: data.customTexts,
    catalogVersion:
      typeof data.catalogVersion === 'number' && Number.isFinite(data.catalogVersion)
        ? Math.max(0, Math.floor(data.catalogVersion))
        : undefined,
    updatedAtMs: data.updatedAt ? timestampToMs(data.updatedAt) : undefined,
  };
}

export function parseAdminRole(value: unknown): AdminRole | null {
  if (value === 'owner' || value === 'admin' || value === 'viewer') return value;
  return null;
}

export async function getAdminRole(user: User | null): Promise<AdminRole | null> {
  if (!user || !user.emailVerified) return null;
  const email = (user.email ?? '').toLowerCase();
  if (BOOTSTRAPPED_ADMINS.includes(email)) {
    return 'owner';
  }
  if (!isFirebaseConfigured) return null;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    if (!snap.exists()) return null;
    return parseAdminRole(snap.data().role);
  } catch {
    return null;
  }
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  return (await getAdminRole(user)) !== null;
}

export interface PromoUsageSnapshot {
  liveUsedCount: number;
  customerUses: number;
}

export async function fetchPromoUsageSnapshot(
  promoCode: string,
  customerPhone = '',
  customerEmail = '',
): Promise<PromoUsageSnapshot> {
  const cleanCode = promoCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
  if (!cleanCode || !isFirebaseConfigured) {
    return { liveUsedCount: 0, customerUses: 0 };
  }

  let liveUsedCount = 0;
  let customerUses = 0;
  try {
    const usageSnap = await getDoc(doc(db, 'promoUsage', cleanCode));
    if (usageSnap.exists()) {
      const val = Number(usageSnap.data().usedCount ?? 0);
      if (Number.isFinite(val)) liveUsedCount = Math.max(0, Math.floor(val));
    }

    const customerKey = await buildPromoCustomerKey(customerPhone, customerEmail);
    if (customerKey) {
      const redempSnap = await getDoc(
        doc(db, 'promoUsage', cleanCode, 'redemptions', customerKey),
      );
      if (redempSnap.exists()) {
        const val = Number(redempSnap.data().uses ?? 0);
        if (Number.isFinite(val)) customerUses = Math.max(0, Math.floor(val));
      }
    }
  } catch {
    // Non-fatal pre-check; transaction enforces authoritative check at submit time
  }

  return { liveUsedCount, customerUses };
}

export async function fetchPromoUsageMapAdmin(
  codes: string[],
): Promise<Record<string, number>> {
  if (!isFirebaseConfigured || codes.length === 0) return {};
  const uniqueCodes = Array.from(
    new Set(
      codes
        .map((c) => c.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32))
        .filter(Boolean),
    ),
  );
  const result: Record<string, number> = {};
  await Promise.all(
    uniqueCodes.map(async (code) => {
      try {
        const snap = await getDoc(doc(db, 'promoUsage', code));
        if (snap.exists()) {
          const val = Number(snap.data().usedCount ?? 0);
          result[code] = Number.isFinite(val) ? Math.max(0, Math.floor(val)) : 0;
        } else {
          result[code] = 0;
        }
      } catch {
        // Ignore single lookup error
      }
    }),
  );
  return result;
}

export interface CreateOrderInput {
  user: User | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  instagramUsername?: string;
  shippingAddress: string;
  city: string;
  postalCode?: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount?: number;
  promoCode?: string;
  shippingFee: number;
  total: number;
  bankTransferRef?: string;
  senderBankName: string;
  senderAccountName: string;
  transferNote?: string;
  liveProducts: Product[];
  storeConfig?: StoreConfig;
  lang?: AppLanguage;
}

class DomainCheckoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DomainCheckoutError';
  }
}

export async function createBankTransferOrder(input: CreateOrderInput): Promise<Order> {
  const lang = input.lang ?? 'mn';
  if (input.items.length === 0) {
    throw new Error(lang === 'en' ? 'Your cart is empty.' : 'Таны сагс хоосон байна.');
  }
  if (input.items.length > 10) {
    throw new Error(
      lang === 'en'
        ? 'Maximum 10 distinct line items per order.'
        : 'Нэг захиалгад хамгийн ихдээ 10 төрлийн мөр багтах боломжтой.',
    );
  }

  const nowMs = Date.now();
  const cleanPhone = normalizePhone(input.customerPhone);
  const rawInstagram = (input.instagramUsername ?? '').trim();
  const cleanInstagram = rawInstagram ? normalizeInstagramUsername(rawInstagram) : '';
  if (rawInstagram && !isValidInstagramUsername(cleanInstagram)) {
    throw new Error(
      lang === 'en'
        ? 'Please enter a valid Instagram username (1–30 letters, numbers, dots, or underscores).'
        : 'Хүчинтэй Instagram хэрэглэгчийн нэр оруулна уу (1–30 латин үсэг, тоо, цэг, доогуур зураас).',
    );
  }
  const cleanName = input.customerName.trim().slice(0, 100);
  const cleanEmail = input.customerEmail.trim().slice(0, 150);
  const userId = input.user && input.user.emailVerified ? input.user.uid : 'guest';
  const cleanPromo = input.promoCode
    ? input.promoCode
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 32)
    : '';
  const bankTransferRef = (input.bankTransferRef?.trim() || `${cleanName} ${cleanPhone}`).slice(
    0,
    80,
  );
  const fallbackConfig = input.storeConfig ?? DEFAULT_STORE_CONFIG;

  // Non-Firebase demo/offline fallback
  if (!isFirebaseConfigured) {
    const authItems: OrderItem[] = [];
    for (const item of input.items) {
      const liveProduct = input.liveProducts.find((p) => p.id === item.productId);
      if (!liveProduct || !isProductLive(liveProduct, nowMs)) {
        throw new Error(
          lang === 'en'
            ? `"${item.name}" is currently unavailable.`
            : `"${item.name}" бүтээгдэхүүн одоогоор борлуулалтанд байхгүй байна.`,
        );
      }
      const available = getOrderableSizeLimit(liveProduct, item.size);
      if (item.quantity > available) {
        throw new Error(
          lang === 'en'
            ? `Only ${available} unit(s) remain for "${liveProduct.name}" (${item.size}).`
            : `"${liveProduct.name}" (${item.size}) хэмжээнээс зөвхөн ${available} ширхэг үлдсэн байна.`,
        );
      }
      const cleanColor = item.color?.trim().slice(0, 40) || undefined;
      authItems.push({
        productId: liveProduct.id,
        sku: liveProduct.sku,
        name: liveProduct.name.slice(0, 120),
        category: liveProduct.category,
        size: item.size.slice(0, 16),
        ...(cleanColor ? { color: cleanColor } : {}),
        unitPrice: Math.round(liveProduct.price),
        quantity: Math.floor(item.quantity),
      });
    }

    const subtotal = authItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const itemsCount = authItems.reduce((sum, i) => sum + i.quantity, 0);
    let discountAmount = 0;
    let appliedPromo: string | undefined;
    if (cleanPromo) {
      const promoCheck = validateAndApplyPromo(
        cleanPromo,
        subtotal,
        fallbackConfig.promoCodes,
        lang,
        { nowMs },
      );
      if (!promoCheck.valid) {
        throw new Error(promoCheck.message);
      }
      discountAmount = promoCheck.discountAmount;
      appliedPromo = promoCheck.code;
    }
    const totals = calculateCheckoutTotals(subtotal, discountAmount, fallbackConfig);
    const resHours = Math.min(168, Math.max(1, fallbackConfig.reservationWindowHours ?? 24));
    const expiresAtMs = nowMs + resHours * 3600_000;

    return {
      id: generateOrderId(nowMs),
      orderNumber: generateOrderNumber(new Date(nowMs)),
      userId,
      customerName: cleanName,
      customerEmail: cleanEmail,
      customerPhone: cleanPhone,
      ...(cleanInstagram ? { instagramUsername: cleanInstagram } : {}),
      shippingAddress: input.shippingAddress.trim().slice(0, 300),
      city: input.city.trim().slice(0, 80),
      postalCode: (input.postalCode?.trim() || '00000').slice(0, 24),
      items: authItems,
      itemsCount,
      subtotal,
      shippingFee: totals.shippingFee,
      total: totals.total,
      paymentMethod: 'bank_transfer',
      bankTransferRef,
      senderBankName: input.senderBankName.trim().slice(0, 100),
      senderAccountName: input.senderAccountName.trim().slice(0, 100),
      status: 'pending_verification',
      stockDeducted: true,
      expiresAtMs,
      discountAmount: discountAmount > 0 ? discountAmount : undefined,
      promoCode: appliedPromo,
      transferNote: input.transferNote?.trim() ? input.transferNote.trim().slice(0, 300) : undefined,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };
  }

  const customerKey = await buildPromoCustomerKey(cleanPhone, cleanEmail);
  const phoneLookupId = await buildPhoneLookupId(cleanPhone, lang);
  const phoneIgHash = cleanInstagram ? await buildPhoneIgHash(cleanPhone, cleanInstagram) : null;
  const uniqueProductIds = Array.from(new Set(input.items.map((i) => i.productId)));

  let lastOrderId = generateOrderId(nowMs);

  for (let attempt = 0; attempt < 3; attempt++) {
    const attemptNowMs = Date.now();
    const orderId = generateOrderId(attemptNowMs);
    lastOrderId = orderId;
    const orderNumber = generateOrderNumber(new Date(attemptNowMs));
    const lookupId = await buildOrderLookupId(orderNumber, cleanPhone, lang);

    try {
      const createdOrder = await runTransaction(db, async (transaction) => {
        // 1. ALL READS FIRST
        const cfgRef = doc(db, 'storeConfig', 'main');
        const cfgSnap = await transaction.get(cfgRef);
        const liveConfig = cfgSnap.exists() ? mapStoreConfigDoc(cfgSnap.data()) : fallbackConfig;

        const orderNumRef = doc(db, 'orderNumbers', orderNumber);
        const orderNumSnap = await transaction.get(orderNumRef);
        if (orderNumSnap.exists()) {
          throw new Error('__ORDER_NUMBER_COLLISION__');
        }

        const phoneOrdersRef = doc(db, 'phoneOrders', phoneLookupId);
        const phoneOrdersSnap = await transaction.get(phoneOrdersRef);

        const productMap = new Map<
          string,
          { ref: ReturnType<typeof doc>; product: Product; rawStock: number }
        >();
        for (const pid of uniqueProductIds) {
          const pRef = doc(db, 'products', pid);
          const pSnap = await transaction.get(pRef);
          if (!pSnap.exists()) {
            const missingItem = input.items.find((i) => i.productId === pid);
            throw new DomainCheckoutError(
              lang === 'en'
                ? `"${missingItem?.name ?? pid}" is no longer available.`
                : `"${missingItem?.name ?? pid}" бүтээгдэхүүн олдсонгүй.`,
            );
          }
          const rawData = pSnap.data();
          productMap.set(pid, {
            ref: pRef,
            product: mapProductDoc(pSnap.id, rawData),
            rawStock: Number(rawData.stock ?? 0),
          });
        }

        let promoUsageSnapData: { exists: boolean; usedCount: number } = {
          exists: false,
          usedCount: 0,
        };
        let redemptionSnapData: { exists: boolean; uses: number } = {
          exists: false,
          uses: 0,
        };

        if (cleanPromo) {
          const pUsageSnap = await transaction.get(doc(db, 'promoUsage', cleanPromo));
          if (pUsageSnap.exists()) {
            promoUsageSnapData = {
              exists: true,
              usedCount: Math.max(0, Math.floor(Number(pUsageSnap.data().usedCount ?? 0))),
            };
          }
          if (customerKey) {
            const redempSnap = await transaction.get(
              doc(db, 'promoUsage', cleanPromo, 'redemptions', customerKey),
            );
            if (redempSnap.exists()) {
              redemptionSnapData = {
                exists: true,
                uses: Math.max(0, Math.floor(Number(redempSnap.data().uses ?? 0))),
              };
            }
          }
        }

        // 2. VALIDATE STOCK, AVAILABILITY, & COMPUTE AUTHORITATIVE TOTALS
        const deductedByProductAndSize = new Map<string, Map<string, number>>();
        const authoritativeItems: OrderItem[] = [];

        for (const item of input.items) {
          const entry = productMap.get(item.productId)!;
          const liveProduct = entry.product;

          if (!isProductLive(liveProduct, attemptNowMs)) {
            throw new DomainCheckoutError(
              lang === 'en'
                ? `"${liveProduct.name}" is currently unavailable or not yet dropped.`
                : `"${liveProduct.name}" бүтээгдэхүүн одоогоор захиалах боломжгүй байна.`,
            );
          }

          const sizeMap = deductedByProductAndSize.get(liveProduct.id) ?? new Map<string, number>();
          const qtyRequested = Math.floor(item.quantity);
          const alreadyQueuedQty = sizeMap.get(item.size) ?? 0;
          const totalNeededForSize = alreadyQueuedQty + qtyRequested;
          const available = getOrderableSizeLimit(liveProduct, item.size);

          if (qtyRequested < 1 || totalNeededForSize > available) {
            throw new DomainCheckoutError(
              lang === 'en'
                ? `Only ${available} unit(s) remain for "${liveProduct.name}" (${item.size}).`
                : `"${liveProduct.name}" (${item.size}) хэмжээнээс зөвхөн ${available} ширхэг үлдсэн байна.`,
            );
          }

          sizeMap.set(item.size, totalNeededForSize);
          deductedByProductAndSize.set(liveProduct.id, sizeMap);

          const cleanColor = item.color?.trim().slice(0, 40) || undefined;
          authoritativeItems.push({
            productId: liveProduct.id,
            sku: liveProduct.sku,
            name: liveProduct.name.slice(0, 120),
            category: liveProduct.category,
            size: item.size.slice(0, 16),
            ...(cleanColor ? { color: cleanColor } : {}),
            unitPrice: Math.round(liveProduct.price),
            quantity: qtyRequested,
          });
        }

        const subtotal = authoritativeItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
        const itemsCount = authoritativeItems.reduce((sum, i) => sum + i.quantity, 0);

        let discountAmount = 0;
        let appliedPromoCode: string | undefined;

        if (cleanPromo) {
          const promoRes = validateAndApplyPromo(cleanPromo, subtotal, liveConfig.promoCodes, lang, {
            nowMs: attemptNowMs,
            liveUsedCount: promoUsageSnapData.usedCount,
            customerUses: redemptionSnapData.uses,
          });
          if (!promoRes.valid) {
            throw new DomainCheckoutError(promoRes.message);
          }
          discountAmount = promoRes.discountAmount;
          appliedPromoCode = promoRes.code;
        }

        const totals = calculateCheckoutTotals(subtotal, discountAmount, liveConfig);
        const resHours = Math.min(168, Math.max(1, Math.round(liveConfig.reservationWindowHours ?? 24)));
        // Cap reservation delta at 167h55m so up to 5m client clock skew never fails Firestore's <= +168h rule
        const safeWindowMs = Math.min(resHours * 3600_000, (168 * 60 - 5) * 60_000);
        const expiresAtMs = attemptNowMs + Math.max(120_000, safeWindowMs);

        // 3. WRITE ATOMICALLY (PRODUCTS + LOCK + ORDER + STATUS + PROMO USAGE)
        for (const [pid, sizeMap] of deductedByProductAndSize.entries()) {
          const { ref: prodRef, product: currentProduct, rawStock } = productMap.get(pid)!;
          if (currentProduct.unlimitedStock) {
            transaction.update(prodRef, {
              lastReservationOrderId: orderId,
              updatedAt: serverTimestamp(),
            });
            continue;
          }
          const nextSizeStock: Record<string, number> = { ...(currentProduct.sizeStock ?? {}) };
          if (Object.keys(nextSizeStock).length === 0) {
            for (const sz of currentProduct.sizes) {
              nextSizeStock[sz] = Math.floor(
                currentProduct.stock / Math.max(1, currentProduct.sizes.length),
              );
            }
          }

          for (const [sz, qtyToDeduct] of sizeMap.entries()) {
            const prevQty = nextSizeStock[sz] ?? 0;
            nextSizeStock[sz] = Math.max(0, prevQty - qtyToDeduct);
          }

          const recomputedStock = Math.min(
            100000,
            Math.max(
              0,
              deriveProductStock({
                sizes: currentProduct.sizes,
                stock: currentProduct.stock,
                sizeStock: nextSizeStock,
              }),
            ),
          );

          if (!currentProduct.allowPreorder && recomputedStock >= rawStock && rawStock > 0) {
            // Ensure Firestore rule incoming().stock < existing().stock passes even on mismatched legacy docs
            throw new DomainCheckoutError(
              lang === 'en'
                ? `Inventory sync mismatch for "${currentProduct.name}". Please retry or contact support.`
                : `"${currentProduct.name}" үлдэгдлийн бүртгэл зөрүүтэй байна. Дахин оролдоно уу.`,
            );
          }

          transaction.update(prodRef, {
            sizeStock: nextSizeStock,
            stock: recomputedStock,
            lastReservationOrderId: orderId,
            updatedAt: serverTimestamp(),
          });
        }

        const orderRef = doc(db, 'orders', orderId);
        const orderDocPayload: Record<string, unknown> = {
          orderNumber,
          userId,
          customerName: cleanName,
          customerEmail: cleanEmail,
          customerPhone: cleanPhone,
          ...(cleanInstagram ? { instagramUsername: cleanInstagram } : {}),
          shippingAddress: input.shippingAddress.trim().slice(0, 300),
          city: input.city.trim().slice(0, 80),
          postalCode: (input.postalCode?.trim() || '00000').slice(0, 24),
          items: authoritativeItems,
          itemsCount,
          subtotal,
          shippingFee: totals.shippingFee,
          total: totals.total,
          paymentMethod: 'bank_transfer',
          bankTransferRef,
          senderBankName: input.senderBankName.trim().slice(0, 100),
          senderAccountName: input.senderAccountName.trim().slice(0, 100),
          status: 'pending_verification',
          stockDeducted: true,
          expiresAt: Timestamp.fromMillis(expiresAtMs),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        if (discountAmount > 0 && appliedPromoCode) {
          orderDocPayload.discountAmount = discountAmount;
          orderDocPayload.promoCode = appliedPromoCode;
        } else if (appliedPromoCode) {
          orderDocPayload.promoCode = appliedPromoCode;
        }
        if (input.transferNote && input.transferNote.trim()) {
          orderDocPayload.transferNote = input.transferNote.trim().slice(0, 300);
        }

        transaction.set(orderNumRef, {
          orderId,
          createdAt: serverTimestamp(),
        });

        transaction.set(orderRef, orderDocPayload);

        const rawSummary = buildItemsSummary(authoritativeItems).slice(0, 10);
        const safeItemsSummary = rawSummary.length > 0 ? rawSummary : ['Vesquex Order'];

        transaction.set(doc(db, 'orderStatus', lookupId), {
          orderId,
          orderNumber,
          status: 'pending_verification',
          itemsCount,
          itemsSummary: safeItemsSummary,
          total: totals.total,
          expiresAt: Timestamp.fromMillis(expiresAtMs),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const existingPhoneOrders = phoneOrdersSnap.exists() && Array.isArray(phoneOrdersSnap.data().orders)
          ? (phoneOrdersSnap.data().orders as Record<string, unknown>[])
          : [];
        const newPhoneEntry: Record<string, unknown> = {
          orderId,
          orderNumber,
          status: 'pending_verification',
          itemsCount,
          itemsSummary: safeItemsSummary,
          total: totals.total,
          ...(phoneIgHash ? { igHash: phoneIgHash } : {}),
          expiresAtMs: Math.round(expiresAtMs),
          createdAtMs: Math.round(attemptNowMs),
          updatedAtMs: Math.round(attemptNowMs),
        };
        const nextPhoneOrders = [
          newPhoneEntry,
          ...existingPhoneOrders.filter(
            (e) => e && e.orderId !== orderId && e.orderNumber !== orderNumber,
          ),
        ].slice(0, 20);
        if (phoneOrdersSnap.exists()) {
          transaction.update(phoneOrdersRef, {
            lastOrderId: orderId,
            orders: nextPhoneOrders,
            updatedAt: serverTimestamp(),
          });
        } else {
          transaction.set(phoneOrdersRef, {
            lastOrderId: orderId,
            orders: nextPhoneOrders,
            updatedAt: serverTimestamp(),
          });
        }

        if (appliedPromoCode) {
          const promoUsageRef = doc(db, 'promoUsage', appliedPromoCode);
          if (promoUsageSnapData.exists) {
            transaction.update(promoUsageRef, {
              usedCount: promoUsageSnapData.usedCount + 1,
              lastOrderId: orderId,
              updatedAt: serverTimestamp(),
            });
          } else {
            transaction.set(promoUsageRef, {
              usedCount: 1,
              lastOrderId: orderId,
              updatedAt: serverTimestamp(),
            });
          }

          if (customerKey) {
            const redempRef = doc(db, 'promoUsage', appliedPromoCode, 'redemptions', customerKey);
            if (redemptionSnapData.exists) {
              transaction.update(redempRef, {
                uses: redemptionSnapData.uses + 1,
                lastOrderId: orderId,
                updatedAt: serverTimestamp(),
              });
            } else {
              transaction.set(redempRef, {
                uses: 1,
                lastOrderId: orderId,
                updatedAt: serverTimestamp(),
              });
            }
          }
        }

        return {
          id: orderId,
          orderNumber,
          userId,
          customerName: cleanName,
          customerEmail: cleanEmail,
          customerPhone: cleanPhone,
          ...(cleanInstagram ? { instagramUsername: cleanInstagram } : {}),
          shippingAddress: input.shippingAddress.trim().slice(0, 300),
          city: input.city.trim().slice(0, 80),
          postalCode: (input.postalCode?.trim() || '00000').slice(0, 24),
          items: authoritativeItems,
          itemsCount,
          subtotal,
          shippingFee: totals.shippingFee,
          total: totals.total,
          paymentMethod: 'bank_transfer' as const,
          bankTransferRef,
          senderBankName: input.senderBankName.trim().slice(0, 100),
          senderAccountName: input.senderAccountName.trim().slice(0, 100),
          status: 'pending_verification' as const,
          stockDeducted: true,
          expiresAtMs,
          discountAmount: discountAmount > 0 ? discountAmount : undefined,
          promoCode: appliedPromoCode,
          transferNote: input.transferNote?.trim()
            ? input.transferNote.trim().slice(0, 300)
            : undefined,
          createdAtMs: attemptNowMs,
          updatedAtMs: attemptNowMs,
        };
      });

      emitCatalogMutation({ type: 'products_dirty' });
      return createdOrder;
    } catch (error) {
      if (error instanceof Error && error.message === '__ORDER_NUMBER_COLLISION__') {
        continue;
      }
      if (error instanceof DomainCheckoutError) {
        throw new Error(error.message);
      }
      handleFirestoreError(error, OperationType.CREATE, `orders/${lastOrderId}`);
    }
  }

  throw new Error(
    lang === 'en'
      ? 'Could not allocate a unique order number. Please try again.'
      : 'Захиалгын дугаар давхцсан тул дахин оролдоно уу.',
  );
}

export async function updateCustomerTransferMetadata(
  orderId: string,
  payload: {
    bankTransferRef: string;
    senderBankName: string;
    senderAccountName: string;
    transferNote?: string;
  },
): Promise<void> {
  if (!isFirebaseConfigured) return;
  const updateBody: Record<string, unknown> = {
    bankTransferRef: payload.bankTransferRef.trim().slice(0, 80),
    senderBankName: payload.senderBankName.trim().slice(0, 100),
    senderAccountName: payload.senderAccountName.trim().slice(0, 100),
    updatedAt: serverTimestamp(),
  };
  if (payload.transferNote && payload.transferNote.trim()) {
    updateBody.transferNote = payload.transferNote.trim().slice(0, 300);
  } else {
    updateBody.transferNote = deleteField();
  }
  try {
    await updateDoc(doc(db, 'orders', orderId), updateBody);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function lookupOrderStatusRemote(
  orderNumber: string,
  customerPhone: string,
  fallbackOrders: Order[] = [],
  lang: AppLanguage = 'mn',
): Promise<OrderStatusLookup | null> {
  const lookupId = await buildOrderLookupId(orderNumber, customerPhone, lang);

  if (isFirebaseConfigured) {
    try {
      const snap = await getDoc(doc(db, 'orderStatus', lookupId));
      if (snap.exists()) {
        const d = snap.data();
        return {
          orderId: typeof d.orderId === 'string' ? d.orderId : undefined,
          orderNumber: String(d.orderNumber ?? ''),
          status: (d.status as OrderStatus) ?? 'pending_verification',
          itemsCount: Number(d.itemsCount ?? 0),
          itemsSummary: Array.isArray(d.itemsSummary) ? d.itemsSummary.map(String) : [],
          total: Number(d.total ?? 0),
          expiresAtMs: d.expiresAt ? timestampToMs(d.expiresAt) : undefined,
          createdAtMs: timestampToMs(d.createdAt),
          updatedAtMs: timestampToMs(d.updatedAt),
        };
      }
    } catch {
      // Fallback check below
    }
  }

  // Fallback against local session / authenticated orders
  const cleanOrder = orderNumber.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const cleanPhone = normalizePhone(customerPhone);
  const localMatch = fallbackOrders.find(
    (o) =>
      o.orderNumber.toUpperCase() === cleanOrder &&
      normalizePhone(o.customerPhone) === cleanPhone,
  );
  if (localMatch) {
    return {
      orderId: localMatch.id,
      orderNumber: localMatch.orderNumber,
      status: localMatch.status,
      itemsCount: localMatch.itemsCount,
      itemsSummary: buildItemsSummary(localMatch.items),
      total: localMatch.total,
      expiresAtMs: localMatch.expiresAtMs,
      createdAtMs: localMatch.createdAtMs,
      updatedAtMs: localMatch.updatedAtMs,
    };
  }
  return null;
}

function mapPhoneOrderEntry(raw: unknown): OrderStatusLookup | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const orderNumber = String(d.orderNumber ?? '').trim();
  if (!orderNumber) return null;
  return {
    orderId: typeof d.orderId === 'string' ? d.orderId : undefined,
    orderNumber,
    status: (d.status as OrderStatus) ?? 'pending_verification',
    itemsCount: Number(d.itemsCount ?? 0),
    itemsSummary: Array.isArray(d.itemsSummary) ? d.itemsSummary.map(String) : [],
    total: Number(d.total ?? 0),
    igHash: typeof d.igHash === 'string' && d.igHash ? d.igHash : undefined,
    expiresAtMs:
      typeof d.expiresAtMs === 'number' && Number.isFinite(d.expiresAtMs)
        ? d.expiresAtMs
        : undefined,
    createdAtMs: timestampToMs(d.createdAtMs ?? d.createdAt),
    updatedAtMs: timestampToMs(d.updatedAtMs ?? d.updatedAt),
  };
}

export async function lookupOrdersByPhoneRemote(
  customerPhone: string,
  fallbackOrders: Order[] = [],
  lang: AppLanguage = 'mn',
  instagramUsername = '',
): Promise<OrderStatusLookup[]> {
  const cleanPhone = normalizePhone(customerPhone);
  const phoneLookupId = await buildPhoneLookupId(cleanPhone, lang);
  const cleanIg = instagramUsername.trim() ? normalizeInstagramUsername(instagramUsername) : '';
  const targetIgHash = cleanIg ? await buildPhoneIgHash(cleanPhone, cleanIg) : null;
  const byNumber = new Map<string, OrderStatusLookup>();

  if (isFirebaseConfigured) {
    try {
      const snap = await getDoc(doc(db, 'phoneOrders', phoneLookupId));
      if (snap.exists() && Array.isArray(snap.data().orders)) {
        for (const rawEntry of snap.data().orders) {
          const parsed = mapPhoneOrderEntry(rawEntry);
          if (parsed) {
            byNumber.set(parsed.orderNumber, parsed);
          }
        }
      }
    } catch {
      // Fallback check below
    }
  }

  for (const local of fallbackOrders) {
    if (normalizePhone(local.customerPhone) !== cleanPhone) continue;
    const localIgHash = local.instagramUsername
      ? await buildPhoneIgHash(cleanPhone, local.instagramUsername)
      : null;
    const summary: OrderStatusLookup = {
      orderId: local.id,
      orderNumber: local.orderNumber,
      status: local.status,
      itemsCount: local.itemsCount,
      itemsSummary: buildItemsSummary(local.items),
      total: local.total,
      igHash: localIgHash ?? undefined,
      expiresAtMs: local.expiresAtMs,
      createdAtMs: local.createdAtMs,
      updatedAtMs: local.updatedAtMs,
    };
    const existing = byNumber.get(summary.orderNumber);
    if (!existing || summary.updatedAtMs >= existing.updatedAtMs) {
      byNumber.set(summary.orderNumber, summary);
    }
  }

  const allMatches = Array.from(byNumber.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  if (!cleanIg) return allMatches;
  if (!targetIgHash) return [];
  return allMatches.filter((entry) => entry.igHash === targetIgHash);
}

export interface StatusUpdateResult {
  stockAction: 'deducted' | 'restored' | 'unchanged';
}

export async function updateOrderStatusAdmin(
  orderId: string,
  nextStatus: OrderStatus,
  adminEmail: string,
  adminNotes?: string,
  lang: AppLanguage = 'mn',
): Promise<StatusUpdateResult> {
  let stockAction: 'deducted' | 'restored' | 'unchanged' = 'unchanged';
  let syncedOrder: Order | null = null;

  try {
    await runTransaction(db, async (transaction) => {
      const orderRef = doc(db, 'orders', orderId);
      const orderSnap = await transaction.get(orderRef);
      if (!orderSnap.exists()) {
        throw new Error(lang === 'en' ? 'Order not found.' : 'Захиалга олдсонгүй.');
      }

      const order = mapOrderDoc(orderSnap.id, orderSnap.data());
      syncedOrder = order;
      const wasDeducted = Boolean(order.stockDeducted);
      // Pending verification now reserves stock atomically; only 'cancelled' releases stock back.
      const nextShouldBeDeducted = nextStatus !== 'cancelled';

      const needsDeduct = !wasDeducted && nextShouldBeDeducted;
      const needsRestore = wasDeducted && !nextShouldBeDeducted;

      // Perform ALL transaction.get reads before any transaction.update writes
      const uniqueProductIds = Array.from(new Set(order.items.map((i) => i.productId)));
      const productSnaps = new Map<string, { ref: ReturnType<typeof doc>; data: DocumentData }>();

      if (needsDeduct || needsRestore) {
        for (const pid of uniqueProductIds) {
          const pRef = doc(db, 'products', pid);
          const pSnap = await transaction.get(pRef);
          if (pSnap.exists()) {
            productSnaps.set(pid, { ref: pRef, data: pSnap.data() });
          }
        }
      }

      // Apply stock adjustments
      if (needsDeduct || needsRestore) {
        stockAction = needsDeduct ? 'deducted' : 'restored';
        const direction = needsDeduct ? -1 : 1;

        for (const [pid, { ref, data }] of productSnaps.entries()) {
          const currentProduct = mapProductDoc(pid, data);
          if (currentProduct.unlimitedStock) continue;
          const nextSizeStock: Record<string, number> = { ...(currentProduct.sizeStock ?? {}) };
          if (Object.keys(nextSizeStock).length === 0) {
            for (const sz of currentProduct.sizes) {
              nextSizeStock[sz] = Math.floor(
                currentProduct.stock / Math.max(1, currentProduct.sizes.length),
              );
            }
          }

          for (const item of order.items) {
            if (item.productId !== pid) continue;
            const prevQty = nextSizeStock[item.size] ?? 0;
            const nextQty = Math.min(100000, Math.max(0, prevQty + direction * item.quantity));
            nextSizeStock[item.size] = nextQty;
          }

          const recomputedStock = deriveProductStock({
            sizes: currentProduct.sizes,
            stock: currentProduct.stock,
            sizeStock: nextSizeStock,
          });

          transaction.update(ref, {
            sizeStock: nextSizeStock,
            stock: Math.min(100000, Math.max(0, recomputedStock)),
            updatedAt: serverTimestamp(),
          });
        }
      }

      const orderUpdate: Record<string, unknown> = {
        status: nextStatus,
        stockDeducted: nextShouldBeDeducted,
        verifiedBy: adminEmail.slice(0, 150),
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'verified' || nextStatus === 'shipped' || nextStatus === 'cancelled') {
        orderUpdate.expiresAt = deleteField();
      }
      if (adminNotes && adminNotes.trim()) {
        orderUpdate.adminNotes = adminNotes.trim().slice(0, 300);
      } else {
        orderUpdate.adminNotes = deleteField();
      }

      transaction.update(orderRef, orderUpdate);
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'Захиалга олдсонгүй.' || error.message === 'Order not found.')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }

  // Non-fatal upsert to /orderStatus/{lookupId} and /phoneOrders/{phoneHash}
  if (syncedOrder) {
    const order = syncedOrder as Order;
    const rawSummary = buildItemsSummary(order.items).slice(0, 10);
    const safeSummary = rawSummary.length > 0 ? rawSummary : ['Vesquex Order'];
    try {
      const lookupId = await buildOrderLookupId(order.orderNumber, order.customerPhone);
      const statusRef = doc(db, 'orderStatus', lookupId);
      const existing = await getDoc(statusRef);
      if (existing.exists()) {
        const patch: Record<string, unknown> = {
          status: nextStatus,
          itemsCount: order.itemsCount,
          itemsSummary: safeSummary,
          total: order.total,
          updatedAt: serverTimestamp(),
        };
        if (nextStatus !== 'pending_verification') {
          patch.expiresAt = deleteField();
        }
        await updateDoc(statusRef, patch);
      } else {
        const createBody: Record<string, unknown> = {
          orderId: order.id,
          orderNumber: order.orderNumber,
          status: nextStatus,
          itemsCount: order.itemsCount,
          itemsSummary: safeSummary,
          total: order.total,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (nextStatus === 'pending_verification' && order.expiresAtMs) {
          createBody.expiresAt = Timestamp.fromMillis(order.expiresAtMs);
        }
        await setDoc(statusRef, createBody);
      }
    } catch {
      // Non-fatal sync
    }

    try {
      const phoneLookupId = await buildPhoneLookupId(order.customerPhone);
      const phoneRef = doc(db, 'phoneOrders', phoneLookupId);
      const phoneSnap = await getDoc(phoneRef);
      const existingList =
        phoneSnap.exists() && Array.isArray(phoneSnap.data().orders)
          ? (phoneSnap.data().orders as Record<string, unknown>[])
          : [];
      const nowStampMs = Date.now();
      const igHash = order.instagramUsername
        ? await buildPhoneIgHash(order.customerPhone, order.instagramUsername)
        : null;
      const updatedEntry: Record<string, unknown> = {
        orderId: order.id,
        orderNumber: order.orderNumber,
        status: nextStatus,
        itemsCount: Math.max(1, order.itemsCount),
        itemsSummary: safeSummary,
        total: order.total,
        ...(igHash ? { igHash } : {}),
        createdAtMs: Math.round(order.createdAtMs || nowStampMs),
        updatedAtMs: Math.round(nowStampMs),
      };
      if (nextStatus === 'pending_verification' && order.expiresAtMs) {
        updatedEntry.expiresAtMs = Math.round(order.expiresAtMs);
      }
      const nextList = [
        updatedEntry,
        ...existingList.filter(
          (e) => e && e.orderId !== order.id && e.orderNumber !== order.orderNumber,
        ),
      ]
        .sort((a, b) => Number(b.createdAtMs ?? 0) - Number(a.createdAtMs ?? 0))
        .slice(0, 20);
      await setDoc(phoneRef, {
        lastOrderId: String(nextList[0].orderId || order.id),
        orders: nextList,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal sync
    }
  }

  if (stockAction !== 'unchanged') {
    emitCatalogMutation({ type: 'products_dirty' });
  }
  return { stockAction };
}

export interface DeleteOrderResult {
  stockRestored: boolean;
}

export async function deleteOrderAdmin(
  orderId: string,
  lang: AppLanguage = 'mn',
): Promise<DeleteOrderResult> {
  const orderRef = doc(db, 'orders', orderId);
  let orderNumber = '';
  let customerPhone = '';
  let stockRestored = false;

  try {
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(orderRef);
      if (!snap.exists()) {
        return;
      }

      const order = mapOrderDoc(snap.id, snap.data());
      orderNumber = order.orderNumber;
      customerPhone = order.customerPhone;

      if (order.stockDeducted === true) {
        const uniqueProductIds = Array.from(new Set(order.items.map((i) => i.productId)));
        const productSnaps = new Map<string, { ref: ReturnType<typeof doc>; data: DocumentData }>();
        for (const pid of uniqueProductIds) {
          const pRef = doc(db, 'products', pid);
          const pSnap = await transaction.get(pRef);
          if (pSnap.exists()) {
            productSnaps.set(pid, { ref: pRef, data: pSnap.data() });
          }
        }

        for (const [pid, { ref, data }] of productSnaps.entries()) {
          const currentProduct = mapProductDoc(pid, data);
          const nextSizeStock: Record<string, number> = { ...(currentProduct.sizeStock ?? {}) };
          if (Object.keys(nextSizeStock).length === 0) {
            for (const sz of currentProduct.sizes) {
              nextSizeStock[sz] = Math.floor(
                currentProduct.stock / Math.max(1, currentProduct.sizes.length),
              );
            }
          }

          for (const item of order.items) {
            if (item.productId !== pid) continue;
            const prevQty = nextSizeStock[item.size] ?? 0;
            nextSizeStock[item.size] = Math.min(100000, Math.max(0, prevQty + item.quantity));
          }

          const recomputedStock = deriveProductStock({
            sizes: currentProduct.sizes,
            stock: currentProduct.stock,
            sizeStock: nextSizeStock,
          });

          transaction.update(ref, {
            sizeStock: nextSizeStock,
            stock: Math.min(100000, Math.max(0, recomputedStock)),
            updatedAt: serverTimestamp(),
          });
          stockRestored = true;
        }
      }

      transaction.delete(orderRef);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `orders/${orderId}`);
  }

  if (orderNumber && customerPhone) {
    try {
      const lookupId = await buildOrderLookupId(orderNumber, customerPhone, lang);
      await deleteDoc(doc(db, 'orderStatus', lookupId));
    } catch {
      // Best-effort cleanup
    }
    try {
      const phoneLookupId = await buildPhoneLookupId(customerPhone, lang);
      const phoneRef = doc(db, 'phoneOrders', phoneLookupId);
      const phoneSnap = await getDoc(phoneRef);
      if (phoneSnap.exists() && Array.isArray(phoneSnap.data().orders)) {
        const remaining = (phoneSnap.data().orders as Record<string, unknown>[]).filter(
          (e) => e && e.orderId !== orderId && e.orderNumber !== orderNumber,
        );
        if (remaining.length === 0) {
          await deleteDoc(phoneRef);
        } else {
          await setDoc(phoneRef, {
            lastOrderId: String(remaining[0].orderId || ''),
            orders: remaining.slice(0, 20),
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch {
      // Best-effort cleanup
    }
  }
  if (orderNumber) {
    try {
      await deleteDoc(doc(db, 'orderNumbers', orderNumber));
    } catch {
      // Best-effort cleanup
    }
  }

  return { stockRestored };
}

export async function backfillPhoneOrderLookupsAdmin(orders: Order[]): Promise<number> {
  if (!isFirebaseConfigured || orders.length === 0) return 0;

  const grouped = new Map<string, Order[]>();
  for (const order of orders) {
    const cleanPhone = normalizePhone(order.customerPhone);
    if (cleanPhone.length < 8) continue;
    const list = grouped.get(cleanPhone) ?? [];
    list.push(order);
    grouped.set(cleanPhone, list);
  }

  let syncedPhones = 0;
  for (const [phone, groupOrders] of grouped.entries()) {
    try {
      const phoneLookupId = await buildPhoneLookupId(phone);
      const sorted = groupOrders
        .slice()
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
        .slice(0, 20);
      const entries = await Promise.all(
        sorted.map(async (order) => {
          const rawSummary = buildItemsSummary(order.items).slice(0, 10);
          const igHash = order.instagramUsername
            ? await buildPhoneIgHash(phone, order.instagramUsername)
            : null;
          const entry: Record<string, unknown> = {
            orderId: order.id,
            orderNumber: order.orderNumber,
            status: order.status,
            itemsCount: Math.max(1, order.itemsCount),
            itemsSummary: rawSummary.length > 0 ? rawSummary : ['Vesquex Order'],
            total: order.total,
            ...(igHash ? { igHash } : {}),
            createdAtMs: Math.round(order.createdAtMs || Date.now()),
            updatedAtMs: Math.round(order.updatedAtMs || order.createdAtMs || Date.now()),
          };
          if (order.status === 'pending_verification' && order.expiresAtMs) {
            entry.expiresAtMs = Math.round(order.expiresAtMs);
          }
          return entry;
        }),
      );
      await setDoc(doc(db, 'phoneOrders', phoneLookupId), {
        lastOrderId: sorted[0].id,
        orders: entries,
        updatedAt: serverTimestamp(),
      });
      syncedPhones += 1;
    } catch {
      // Skip malformed legacy entries
    }
  }

  return syncedPhones;
}

export interface ReleaseExpiredResult {
  scannedCount: number;
  cancelledCount: number;
}

export async function releaseExpiredReservationsAdmin(
  adminEmail: string,
  lang: AppLanguage = 'mn',
): Promise<ReleaseExpiredResult> {
  if (!isFirebaseConfigured) return { scannedCount: 0, cancelledCount: 0 };

  const nowMs = Date.now();
  const pendingSnap = await getDocs(
    query(collection(db, 'orders'), where('status', '==', 'pending_verification'), limit(100)),
  );

  let cancelledCount = 0;
  const expiredNote =
    lang === 'en'
      ? 'Auto-cancelled: unpaid reservation deadline expired (stock restored).'
      : 'Төлбөрийн хүлээлгийн хугацаа дууссан тул цуцлагдаж үлдэгдэл сэргээгдлээ.';

  for (const docSnap of pendingSnap.docs) {
    const order = mapOrderDoc(docSnap.id, docSnap.data());
    if (order.expiresAtMs && order.expiresAtMs <= nowMs) {
      await updateOrderStatusAdmin(order.id, 'cancelled', adminEmail, expiredNote, lang);
      cancelledCount += 1;
    }
  }

  return { scannedCount: pendingSnap.size, cancelledCount };
}

function extractExternalMedia(product: Omit<Product, 'createdAtMs' | 'updatedAtMs'>): {
  hasMedia: boolean;
  media: ProductMedia;
  strippedColors: ProductColorVariant[] | undefined;
} {
  const hoverImageUrl = product.hoverImageUrl?.trim()
    ? product.hoverImageUrl.trim().slice(0, 450000)
    : undefined;
  const galleryUrls =
    product.galleryUrls && product.galleryUrls.filter(Boolean).length > 0
      ? product.galleryUrls
          .filter(Boolean)
          .slice(0, 4)
          .map((u) => u.trim().slice(0, 450000))
      : undefined;

  const cleanColors = sanitizeColorVariants(product.colors);
  const colorImages: ProductMediaColorImage[] = [];
  const strippedColors = cleanColors?.map((c) => {
    if (c.imageUrl) {
      colorImages.push({ name: c.name, imageUrl: c.imageUrl });
    }
    return { name: c.name, hex: c.hex };
  });

  const hasMedia = Boolean(
    hoverImageUrl ||
      (galleryUrls && galleryUrls.length > 0) ||
      colorImages.length > 0,
  );

  return {
    hasMedia,
    media: {
      hoverImageUrl,
      galleryUrls,
      colorImages: colorImages.length > 0 ? colorImages.slice(0, 12) : undefined,
    },
    strippedColors: strippedColors && strippedColors.length > 0 ? strippedColors : undefined,
  };
}

function buildProductWriteFields(
  product: Omit<Product, 'createdAtMs' | 'updatedAtMs'>,
  isCreate: boolean,
  externalizeMedia = true,
): Record<string, unknown> {
  const cleanSizes = product.sizes.map((s) => s.trim().slice(0, 16)).filter(Boolean).slice(0, 10);
  const cleanSizeStock: Record<string, number> = {};
  if (product.sizeStock) {
    for (const sz of cleanSizes) {
      const raw = Number(product.sizeStock[sz] ?? 0);
      cleanSizeStock[sz] = Math.min(
        100000,
        Math.max(0, Math.floor(Number.isFinite(raw) ? raw : 0)),
      );
    }
  }
  const hasSizeStock = Object.keys(cleanSizeStock).length > 0;
  const computedStock = hasSizeStock
    ? deriveProductStock({ sizes: cleanSizes, stock: product.stock, sizeStock: cleanSizeStock })
    : Math.min(100000, Math.max(0, Math.floor(product.stock)));

  const cleanedSku = (product.sku ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 40);
  const autoSku =
    cleanedSku.length >= 2
      ? cleanedSku
      : `VSQ-${Date.now().toString(36).toUpperCase().slice(-6)}${Math.random().toString(36).toUpperCase().slice(2, 4)}`;

  const payload: Record<string, unknown> = {
    name: product.name.trim().slice(0, 120),
    sku: autoSku,
    category: product.category.trim().slice(0, 40),
    price: Math.min(50000000, Math.max(0, Math.round(product.price))),
    description: product.description.trim().slice(0, 600),
    fabricSpec: product.fabricSpec.trim().slice(0, 120),
    motifType: product.motifType,
    garmentType: product.garmentType,
    sizes: cleanSizes.length > 0 ? cleanSizes : ['OS'],
    stock: computedStock,
    active: Boolean(product.active),
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }

  const setOrDelete = (key: string, val: unknown) => {
    if (val !== undefined && val !== null && val !== '') {
      payload[key] = val;
    } else if (!isCreate) {
      payload[key] = deleteField();
    }
  };

  const { hasMedia, strippedColors } = extractExternalMedia(product);
  const cleanColors = externalizeMedia ? strippedColors : sanitizeColorVariants(product.colors);

  setOrDelete(
    'compareAtPrice',
    typeof product.compareAtPrice === 'number' && Number.isFinite(product.compareAtPrice) && product.compareAtPrice > 0
      ? Math.min(50000000, Math.max(0, Math.round(product.compareAtPrice)))
      : undefined,
  );
  setOrDelete('colors', cleanColors);
  setOrDelete('sizeStock', hasSizeStock ? cleanSizeStock : undefined);
  setOrDelete('unlimitedStock', product.unlimitedStock ? true : undefined);
  setOrDelete('allowPreorder', product.allowPreorder ? true : undefined);
  setOrDelete('featured', typeof product.featured === 'boolean' ? product.featured : undefined);
  setOrDelete(
    'displayOrder',
    typeof product.displayOrder === 'number'
      ? Math.min(10000, Math.max(0, Math.floor(product.displayOrder)))
      : undefined,
  );
  setOrDelete('dropTag', product.dropTag?.trim() ? product.dropTag.trim().slice(0, 40) : undefined);
  setOrDelete('brand', product.brand?.trim() ? product.brand.trim().slice(0, 40) : undefined);
  setOrDelete('colorName', product.colorName?.trim() ? product.colorName.trim().slice(0, 32) : undefined);
  setOrDelete('colorHex', product.colorHex?.trim() ? product.colorHex.trim().slice(0, 9) : undefined);
  setOrDelete(
    'imageUrl',
    product.imageUrl?.trim() ? product.imageUrl.trim().slice(0, 450000) : undefined,
  );
  if (externalizeMedia) {
    setOrDelete('hoverImageUrl', undefined);
    setOrDelete('galleryUrls', undefined);
    setOrDelete('hasExternalMedia', hasMedia ? true : undefined);
  } else {
    setOrDelete(
      'hoverImageUrl',
      product.hoverImageUrl?.trim() ? product.hoverImageUrl.trim().slice(0, 450000) : undefined,
    );
    setOrDelete(
      'galleryUrls',
      product.galleryUrls && product.galleryUrls.filter(Boolean).length > 0
        ? product.galleryUrls
            .filter(Boolean)
            .slice(0, 4)
            .map((u) => u.slice(0, 450000))
        : undefined,
    );
    setOrDelete('hasExternalMedia', product.hasExternalMedia ? true : undefined);
  }
  setOrDelete('customSizeChart', product.customSizeChart ?? undefined);
  setOrDelete(
    'publishAt',
    typeof product.publishAtMs === 'number' && Number.isFinite(product.publishAtMs)
      ? Timestamp.fromMillis(Math.round(product.publishAtMs))
      : undefined,
  );

  return payload;
}

export async function bumpCatalogVersionAdmin(): Promise<boolean> {
  if (!isFirebaseConfigured) return false;
  try {
    await updateDoc(doc(db, 'storeConfig', 'main'), {
      catalogVersion: increment(1),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    // Non-fatal if /storeConfig/main has not been created yet
    return false;
  }
}

async function syncProductMediaAdmin(
  docId: string,
  hasMedia: boolean,
  media: ProductMedia,
  productUpdatedAtMs: number,
): Promise<void> {
  const mediaRef = doc(db, 'productMedia', docId);
  if (!hasMedia) {
    try {
      await deleteDoc(mediaRef);
    } catch {
      // Non-fatal if doc does not exist
    }
    void deleteCachedProductMedia(docId);
    return;
  }
  const mediaPayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (media.hoverImageUrl) mediaPayload.hoverImageUrl = media.hoverImageUrl;
  if (media.galleryUrls && media.galleryUrls.length > 0) {
    mediaPayload.galleryUrls = media.galleryUrls;
  }
  if (media.colorImages && media.colorImages.length > 0) {
    mediaPayload.colorImages = media.colorImages;
  }
  await setDoc(mediaRef, mediaPayload);
  void writeCachedProductMedia(
    docId,
    { ...media, updatedAtMs: productUpdatedAtMs },
    productUpdatedAtMs,
  );
}

async function ensureSeedPersistedBeforeMutation(excludeId?: string): Promise<void> {
  const existingSnap = await getDocs(collection(db, 'products'));
  if (!existingSnap.empty) return;
  const batch = writeBatch(db);
  for (const seed of SEED_PRODUCTS) {
    const docId = sanitizeDocId(seed.id);
    if (excludeId && docId === excludeId) continue;
    batch.set(doc(db, 'products', docId), buildProductWriteFields(seed, true, false));
  }
  await batch.commit();
}

function isNotFoundFirestoreError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
  return code === 'not-found';
}

export async function updateProductFlagsAdmin(
  product: Product,
  patch: { active?: boolean; featured?: boolean; displayOrder?: number },
): Promise<void> {
  const docId = sanitizeDocId(product.id);
  const updateBody: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof patch.active === 'boolean') updateBody.active = patch.active;
  if (typeof patch.featured === 'boolean') updateBody.featured = patch.featured;
  if (typeof patch.displayOrder === 'number' && Number.isFinite(patch.displayOrder)) {
    updateBody.displayOrder = Math.min(10000, Math.max(0, Math.floor(patch.displayOrder)));
  }
  try {
    await updateDoc(doc(db, 'products', docId), updateBody);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${docId}`);
  }
  const bumped = await bumpCatalogVersionAdmin();
  emitCatalogMutation({
    type: 'product_saved',
    product: {
      ...product,
      ...patch,
      updatedAtMs: Date.now(),
    },
    bumpedCatalogVersion: bumped,
  });
}

export async function saveProductAdmin(
  product: Omit<Product, 'createdAtMs' | 'updatedAtMs'>,
  isEditingSeedFallback = false,
): Promise<string> {
  const docId = sanitizeDocId(product.id || product.name || product.sku);
  if (isEditingSeedFallback) {
    await ensureSeedPersistedBeforeMutation(docId);
  }
  const { hasMedia, media, strippedColors } = extractExternalMedia(product);
  const ref = doc(db, 'products', docId);
  const likelyExisting = Boolean(product.id && !isEditingSeedFallback);
  let didCreate = false;
  try {
    if (likelyExisting) {
      try {
        await updateDoc(ref, buildProductWriteFields(product, false, true));
      } catch (updateErr) {
        if (isNotFoundFirestoreError(updateErr)) {
          didCreate = true;
          await setDoc(ref, buildProductWriteFields(product, true, true));
        } else {
          throw updateErr;
        }
      }
    } else {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        await updateDoc(ref, buildProductWriteFields(product, false, true));
      } else {
        didCreate = true;
        await setDoc(ref, buildProductWriteFields(product, true, true));
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      didCreate ? OperationType.CREATE : OperationType.UPDATE,
      `products/${docId}`,
    );
  }

  const nowStamp = Date.now();
  try {
    await syncProductMediaAdmin(docId, hasMedia, media, nowStamp);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `productMedia/${docId}`);
  }

  const bumped = await bumpCatalogVersionAdmin();
  emitCatalogMutation({
    type: 'product_saved',
    product: {
      ...product,
      id: docId,
      colors: strippedColors,
      hoverImageUrl: undefined,
      galleryUrls: undefined,
      hasExternalMedia: hasMedia ? true : undefined,
      stock: deriveProductStock({
        sizes: product.sizes,
        stock: product.stock,
        sizeStock: product.sizeStock,
      }),
      updatedAtMs: nowStamp,
    },
    bumpedCatalogVersion: bumped,
  });
  return docId;
}

export async function deleteProductAdmin(
  productId: string,
  isSeedFallback = false,
): Promise<void> {
  const docId = sanitizeDocId(productId);
  if (isSeedFallback) {
    await ensureSeedPersistedBeforeMutation(docId);
  }
  try {
    await deleteDoc(doc(db, 'products', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${docId}`);
  }
  try {
    await deleteDoc(doc(db, 'productMedia', docId));
  } catch {
    // Non-fatal if no external media doc existed
  }
  void deleteCachedProductMedia(docId);
  const bumped = await bumpCatalogVersionAdmin();
  emitCatalogMutation({
    type: 'product_deleted',
    productId: docId,
    bumpedCatalogVersion: bumped,
  });
}

export async function saveProductCostAdmin(productId: string, costPrice: number): Promise<void> {
  if (!isFirebaseConfigured) return;
  const docId = sanitizeDocId(productId);
  const clamped = Math.min(50000000, Math.max(0, Math.round(Number.isFinite(costPrice) ? costPrice : 0)));
  try {
    await setDoc(doc(db, 'productCosts', docId), {
      costPrice: clamped,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `productCosts/${docId}`);
  }
  emitCatalogMutation({ type: 'cost_saved', productId: docId, costPrice: clamped });
}

export async function deleteProductCostAdmin(productId: string): Promise<void> {
  if (!isFirebaseConfigured) return;
  const docId = sanitizeDocId(productId);
  try {
    await deleteDoc(doc(db, 'productCosts', docId));
  } catch {
    // Non-fatal if no cost document exists yet for this product
  }
  emitCatalogMutation({ type: 'cost_deleted', productId: docId });
}

export async function seedDefaultCatalogAdmin(): Promise<number> {
  const batch = writeBatch(db);
  for (const seed of SEED_PRODUCTS) {
    const docId = sanitizeDocId(seed.id);
    batch.set(doc(db, 'products', docId), buildProductWriteFields(seed, true, false));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
  await bumpCatalogVersionAdmin();
  emitCatalogMutation({ type: 'products_dirty' });
  return SEED_PRODUCTS.length;
}

export async function saveStoreConfigAdmin(config: StoreConfig): Promise<void> {
  const ref = doc(db, 'storeConfig', 'main');

  // Clamp siteContent to max 160 keys, each value <= 400 chars
  const cleanSiteContent: Record<string, string> = {};
  const entries = Object.entries(config.siteContent).slice(0, 160);
  for (const [k, v] of entries) {
    cleanSiteContent[k] = String(v ?? '').slice(0, 400);
  }

  const payload: Record<string, unknown> = {
    bankName: config.bankName.trim().slice(0, 100),
    accountHolder: config.accountHolder.trim().slice(0, 120),
    accountNumber: config.accountNumber.trim().slice(0, 64),
    transferInstructions: config.transferInstructions.trim().slice(0, 400),
    currency: (config.currency || 'MNT').trim().slice(0, 8),
    freeShippingThreshold: Math.min(50000000, Math.max(0, Math.round(config.freeShippingThreshold))),
    flatShippingFee: Math.min(1000000, Math.max(0, Math.round(config.flatShippingFee))),
    reservationWindowHours: Math.min(
      168,
      Math.max(1, Math.round(config.reservationWindowHours ?? 24)),
    ),
    categories: config.categories.slice(0, 20).map((c) => ({
      id: c.id.trim().slice(0, 40),
      label: c.label.trim().slice(0, 60),
    })),
    promoCodes: config.promoCodes.slice(0, 20).map((p) => {
      const clean: Record<string, unknown> = {
        code: p.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32),
        type: p.type,
        value:
          p.type === 'percent'
            ? Math.min(100, Math.max(0, Number(p.value)))
            : Math.min(50000000, Math.max(0, Math.round(Number(p.value)))),
        active: Boolean(p.active),
      };
      if (typeof p.minSubtotal === 'number' && p.minSubtotal > 0) {
        clean.minSubtotal = Math.min(50000000, Math.round(p.minSubtotal));
      }
      if (typeof p.startsAtMs === 'number' && Number.isFinite(p.startsAtMs)) {
        clean.startsAtMs = Math.round(p.startsAtMs);
      }
      if (typeof p.expiresAtMs === 'number' && Number.isFinite(p.expiresAtMs)) {
        clean.expiresAtMs = Math.round(p.expiresAtMs);
      }
      if (typeof p.maxUses === 'number' && Number.isFinite(p.maxUses) && p.maxUses > 0) {
        clean.maxUses = Math.floor(p.maxUses);
      }
      if (typeof p.usedCount === 'number' && Number.isFinite(p.usedCount) && p.usedCount >= 0) {
        clean.usedCount = Math.floor(p.usedCount);
      }
      if (
        typeof p.perCustomerLimit === 'number' &&
        Number.isFinite(p.perCustomerLimit) &&
        p.perCustomerLimit > 0
      ) {
        clean.perCustomerLimit = Math.floor(p.perCustomerLimit);
      }
      return clean;
    }),
    sizeCharts: config.sizeCharts,
    siteContent: cleanSiteContent,
    updatedAt: serverTimestamp(),
  };

  // Update preserves omitted top-level fields automatically (no pre-save getDoc needed).
  if (config.textOffsets !== undefined) {
    payload.textOffsets = config.textOffsets;
  }
  if (config.textStyles !== undefined) {
    payload.textStyles = config.textStyles;
  }
  if (config.customTexts !== undefined) {
    payload.customTexts = config.customTexts;
  }

  let didCreate = false;
  try {
    try {
      await updateDoc(ref, payload);
    } catch (updateErr) {
      if (isNotFoundFirestoreError(updateErr)) {
        didCreate = true;
        await setDoc(ref, {
          ...payload,
          catalogVersion:
            typeof config.catalogVersion === 'number' && Number.isFinite(config.catalogVersion)
              ? Math.max(0, Math.floor(config.catalogVersion))
              : 1,
        });
      } else {
        throw updateErr;
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      didCreate ? OperationType.CREATE : OperationType.UPDATE,
      'storeConfig/main',
    );
  }

  emitCatalogMutation({
    type: 'config_saved',
    config: {
      ...config,
      siteContent: cleanSiteContent,
      updatedAtMs: Date.now(),
    },
  });
}

export async function addAdminUser(
  uid: string,
  email: string,
  role: AdminRole,
): Promise<void> {
  const cleanUid = sanitizeDocId(uid);
  const cleanEmail = email.trim().toLowerCase().slice(0, 150);
  if (!cleanUid || cleanUid.length > 128) {
    throw new Error('Invalid Firebase Auth UID.');
  }
  if (cleanEmail.length < 5 || !cleanEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      email: cleanEmail,
      role,
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${cleanUid}`);
  }
}

export async function updateAdminRole(uid: string, role: AdminRole): Promise<void> {
  const cleanUid = sanitizeDocId(uid);
  try {
    await updateDoc(doc(db, 'admins', cleanUid), { role });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `admins/${cleanUid}`);
  }
}

export async function removeAdminUser(uid: string): Promise<void> {
  const cleanUid = sanitizeDocId(uid);
  try {
    await deleteDoc(doc(db, 'admins', cleanUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${cleanUid}`);
  }
}

export function mapAdminDoc(uid: string, data: DocumentData): AdminRecord {
  const parsedRole = parseAdminRole(data.role) ?? 'viewer';
  return {
    uid,
    email: String(data.email ?? ''),
    role: parsedRole,
    addedAtMs: data.addedAt ? timestampToMs(data.addedAt) : undefined,
  };
}

export const PRODUCT_PAGE_SIZE = 40;
export const ORDER_PAGE_SIZE = 50;

export async function fetchProductsPage(
  afterDoc: QueryDocumentSnapshot<DocumentData>,
  pageSize = PRODUCT_PAGE_SIZE,
): Promise<{
  products: Product[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}> {
  if (!isFirebaseConfigured) {
    return { products: [], lastDoc: null, hasMore: false };
  }
  try {
    const snap = await getDocs(
      query(
        collection(db, 'products'),
        orderBy(documentId()),
        startAfter(afterDoc),
        limit(pageSize),
      ),
    );
    const products = snap.docs.map((d) => mapProductDoc(d.id, d.data()));
    const lastDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    return {
      products,
      lastDoc,
      hasMore: snap.docs.length >= pageSize,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
    return { products: [], lastDoc: null, hasMore: false };
  }
}

export async function fetchProductCostsByIdsAdmin(
  productIds: string[],
): Promise<Record<string, number>> {
  if (!isFirebaseConfigured || productIds.length === 0) return {};
  const result: Record<string, number> = {};
  const uniqueIds = Array.from(new Set(productIds.filter(Boolean)));
  const chunkSize = 30;
  for (let i = 0; i < uniqueIds.length; i += chunkSize) {
    const chunk = uniqueIds.slice(i, i + chunkSize);
    try {
      const snap = await getDocs(
        query(collection(db, 'productCosts'), where(documentId(), 'in', chunk)),
      );
      for (const d of snap.docs) {
        const raw = Number(d.data().costPrice);
        if (Number.isFinite(raw) && raw >= 0) {
          result[d.id] = Math.round(raw);
        }
      }
    } catch {
      // Non-fatal so extra product browsing never fails if a cost read is denied
    }
  }
  return result;
}

export async function fetchOrdersPageAdmin(
  afterDoc: QueryDocumentSnapshot<DocumentData>,
  pageSize = ORDER_PAGE_SIZE,
): Promise<{
  orders: Order[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}> {
  if (!isFirebaseConfigured) {
    return { orders: [], lastDoc: null, hasMore: false };
  }
  try {
    const snap = await getDocs(
      query(
        collection(db, 'orders'),
        orderBy('createdAt', 'desc'),
        startAfter(afterDoc),
        limit(pageSize),
      ),
    );
    const orders = snap.docs.map((d) => mapOrderDoc(d.id, d.data()));
    const lastDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    return {
      orders,
      lastDoc,
      hasMore: snap.docs.length >= pageSize,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
    return { orders: [], lastDoc: null, hasMore: false };
  }
}

export async function fetchOrderByIdAdmin(orderId: string): Promise<Order | null> {
  if (!isFirebaseConfigured || !orderId) return null;
  try {
    const snap = await getDoc(doc(db, 'orders', orderId));
    return snap.exists() ? mapOrderDoc(snap.id, snap.data()) : null;
  } catch {
    return null;
  }
}
