import type {
  AppLanguage,
  AppliedBundleSummary,
  CartItem,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  ProductBundle,
  ProductColorVariant,
  StoreConfig,
} from '../types/vesquex';

export function formatMnt(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('en-US')}₮`;
}

export function getDiscountPercent(price: number, compareAtPrice?: number): number | null {
  if (
    typeof compareAtPrice !== 'number' ||
    !Number.isFinite(compareAtPrice) ||
    !Number.isFinite(price) ||
    compareAtPrice <= price ||
    compareAtPrice <= 0
  ) {
    return null;
  }
  const pct = Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
  return Math.max(1, Math.min(99, pct));
}

export function sanitizeDocId(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
    .slice(0, 128);
  return cleaned || `item-${Date.now()}`;
}

export function isProductLive(
  product: Pick<Product, 'active' | 'publishAtMs'>,
  nowMs: number = Date.now(),
): boolean {
  if (!product.active) return false;
  if (typeof product.publishAtMs === 'number' && Number.isFinite(product.publishAtMs)) {
    return product.publishAtMs <= nowMs;
  }
  return true;
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('976')) {
    return digits.slice(3);
  }
  return digits;
}

export function isValidMongolianPhone(raw: string): boolean {
  return /^\d{8}$/.test(normalizePhone(raw));
}

export function normalizeInstagramUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

export function isValidInstagramUsername(raw: string): boolean {
  return /^[a-z0-9._]{1,30}$/.test(normalizeInstagramUsername(raw));
}

export function normalizeOrderNumber(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[^A-Z0-9-]/g, '');
}

export async function buildOrderLookupId(
  orderNumber: string,
  customerPhone: string,
  lang: AppLanguage = 'mn',
): Promise<string> {
  const cleanOrder = normalizeOrderNumber(orderNumber);
  const cleanPhone = normalizePhone(customerPhone);

  if (cleanOrder.length < 4 || cleanPhone.length < 8) {
    throw new Error(
      lang === 'en'
        ? 'Please enter a valid order number (min 4 chars) and 8-digit phone number.'
        : 'Захиалгын дугаар (дор хаяж 4 тэмдэгт) болон 8 оронтой утасны дугаараа зөв оруулна уу.',
    );
  }

  const input = `${cleanOrder}::${cleanPhone}`;
  const encoded = new TextEncoder().encode(input);
  const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  const hex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `trk_${hex.slice(0, 32)}`;
}

export async function buildPhoneLookupId(
  customerPhone: string,
  lang: AppLanguage = 'mn',
): Promise<string> {
  const cleanPhone = normalizePhone(customerPhone);
  if (cleanPhone.length < 8) {
    throw new Error(
      lang === 'en'
        ? 'Please enter a valid 8-digit phone number (e.g. 99112233).'
        : '8 оронтой утасны дугаараа зөв оруулна уу (Жишээ: 99112233).',
    );
  }

  const input = `phone-lookup::${cleanPhone}`;
  const encoded = new TextEncoder().encode(input);
  const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  const hex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `phn_${hex.slice(0, 32)}`;
}

export async function buildPhoneIgHash(
  customerPhone: string,
  instagramUsername: string,
): Promise<string | null> {
  const cleanPhone = normalizePhone(customerPhone);
  const cleanIg = normalizeInstagramUsername(instagramUsername);
  if (cleanPhone.length < 8 || !isValidInstagramUsername(cleanIg)) return null;
  const input = `phone-ig::${cleanPhone}::${cleanIg}`;
  const encoded = new TextEncoder().encode(input);
  const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  const hex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `ig_${hex.slice(0, 32)}`;
}

function randomFromAlphabet(alphabet: string, length: number): string {
  const bytes = new Uint8Array(length);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function generateOrderId(now = Date.now()): string {
  const suffix = randomFromAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 6);
  return `ord_${now}_${suffix}`;
}

export function generateOrderNumber(date = new Date()): string {
  const yy = String(date.getUTCFullYear()).slice(-2);
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const rand = randomFromAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 6);
  return `ZYV-${yy}${mm}${dd}-${rand}`;
}

export function deriveProductStock(product: Pick<Product, 'stock' | 'sizeStock' | 'sizes'>): number {
  if (product.sizeStock && Object.keys(product.sizeStock).length > 0) {
    return Object.values(product.sizeStock).reduce((sum, qty) => {
      const n = Number.isFinite(qty) ? Math.max(0, Math.floor(qty)) : 0;
      return sum + n;
    }, 0);
  }
  return Number.isFinite(product.stock) ? Math.max(0, Math.floor(product.stock)) : 0;
}

export function getSizeStock(
  product: Pick<Product, 'stock' | 'sizeStock' | 'sizes' | 'unlimitedStock'>,
  size: string,
): number {
  if (product.unlimitedStock) {
    return product.sizes.includes(size) ? 99 : 0;
  }
  if (product.sizeStock && Object.prototype.hasOwnProperty.call(product.sizeStock, size)) {
    const val = product.sizeStock[size];
    return Number.isFinite(val) ? Math.max(0, Math.floor(val)) : 0;
  }
  if (product.sizes.includes(size)) {
    return Math.max(0, Math.floor(product.stock));
  }
  return 0;
}

export function getOrderableSizeLimit(
  product: Pick<Product, 'stock' | 'sizeStock' | 'sizes' | 'unlimitedStock' | 'allowPreorder'>,
  size: string,
): number {
  if (!product.sizes.includes(size)) return 0;
  if (product.unlimitedStock || product.allowPreorder) return 99;
  return getSizeStock(product, size);
}

export function isSizePreorder(
  product: Pick<Product, 'stock' | 'sizeStock' | 'sizes' | 'unlimitedStock' | 'allowPreorder'>,
  size: string,
): boolean {
  return Boolean(
    !product.unlimitedStock &&
      product.allowPreorder &&
      product.sizes.includes(size) &&
      getSizeStock(product, size) <= 0,
  );
}

export function isProductSoldOut(
  product: Pick<Product, 'stock' | 'sizeStock' | 'sizes' | 'unlimitedStock' | 'allowPreorder'>,
): boolean {
  if (product.unlimitedStock || product.allowPreorder) return false;
  return product.stock <= 0 || !product.sizes.some((sz) => getSizeStock(product, sz) > 0);
}

export interface BundlePricingSummary {
  valid: boolean;
  products: Product[];
  missingProductIds: string[];
  hasUnavailableProduct: boolean;
  hasSoldOutProduct: boolean;
  retailTotal: number;
  bundlePrice: number;
  savings: number;
  discountPercent: number;
}

export function getBundlePricing(
  bundle: ProductBundle,
  products: Product[],
  nowMs: number = Date.now(),
): BundlePricingSummary {
  const uniqueIds = Array.from(new Set((bundle.productIds ?? []).filter(Boolean)));
  const productById = new Map<string, Product>();
  for (const p of products) {
    productById.set(p.id, p);
  }

  const matchedProducts: Product[] = [];
  const missingProductIds: string[] = [];
  let hasUnavailableProduct = false;
  let hasSoldOutProduct = false;
  let retailTotal = 0;

  for (const pid of uniqueIds) {
    const prod = productById.get(pid);
    if (!prod) {
      missingProductIds.push(pid);
      hasUnavailableProduct = true;
      continue;
    }
    matchedProducts.push(prod);
    if (!isProductLive(prod, nowMs)) {
      hasUnavailableProduct = true;
    }
    if (isProductSoldOut(prod)) {
      hasSoldOutProduct = true;
    }
    retailTotal += Math.max(0, Math.round(prod.price));
  }

  const bundlePrice = Math.max(0, Math.round(Number.isFinite(bundle.bundlePrice) ? bundle.bundlePrice : 0));
  const savings = Math.max(0, retailTotal - bundlePrice);
  const discountPercent = retailTotal > 0 ? Math.max(0, Math.min(99, Math.round((savings / retailTotal) * 100))) : 0;
  const valid =
    Boolean(bundle.active) &&
    uniqueIds.length >= 2 &&
    missingProductIds.length === 0 &&
    !hasUnavailableProduct &&
    savings > 0;

  return {
    valid,
    products: matchedProducts,
    missingProductIds,
    hasUnavailableProduct,
    hasSoldOutProduct,
    retailTotal,
    bundlePrice,
    savings,
    discountPercent,
  };
}

export interface PartialBundleSummary {
  bundle: ProductBundle;
  retailTotal: number;
  savings: number;
  inBagProductIds: string[];
  missingProductIds: string[];
}

export interface BundleDiscountResult {
  discountAmount: number;
  appliedBundles: AppliedBundleSummary[];
  partialBundles: PartialBundleSummary[];
}

export function calculateBundleDiscounts(
  items: Array<Pick<CartItem, 'productId' | 'quantity' | 'unitPrice'>>,
  bundles: ProductBundle[] | undefined,
  products: Product[],
  nowMs: number = Date.now(),
): BundleDiscountResult {
  if (!Array.isArray(bundles) || bundles.length === 0 || items.length === 0) {
    return { discountAmount: 0, appliedBundles: [], partialBundles: [] };
  }

  const remainingQty = new Map<string, number>();
  let subtotal = 0;
  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    if (qty <= 0) continue;
    remainingQty.set(item.productId, (remainingQty.get(item.productId) ?? 0) + qty);
    subtotal += Math.max(0, Math.round(item.unitPrice)) * qty;
  }

  const eligible = bundles
    .map((bundle) => {
      const uniqueIds = Array.from(new Set((bundle.productIds ?? []).filter(Boolean)));
      const pricing = getBundlePricing(bundle, products, nowMs);
      return { bundle, uniqueIds, pricing };
    })
    .filter((entry) => entry.pricing.valid)
    .sort((a, b) => {
      if (b.pricing.savings !== a.pricing.savings) return b.pricing.savings - a.pricing.savings;
      if (b.uniqueIds.length !== a.uniqueIds.length) return b.uniqueIds.length - a.uniqueIds.length;
      return a.bundle.id.localeCompare(b.bundle.id);
    });

  let rawDiscount = 0;
  const appliedBundles: AppliedBundleSummary[] = [];

  for (const { bundle, uniqueIds, pricing } of eligible) {
    let maxSets = Infinity;
    for (const pid of uniqueIds) {
      const avail = remainingQty.get(pid) ?? 0;
      if (avail < maxSets) maxSets = avail;
    }
    if (!Number.isFinite(maxSets) || maxSets <= 0) continue;

    for (const pid of uniqueIds) {
      remainingQty.set(pid, Math.max(0, (remainingQty.get(pid) ?? 0) - maxSets));
    }

    rawDiscount += pricing.savings * maxSets;
    appliedBundles.push({
      id: bundle.id,
      name: bundle.name.slice(0, 100),
      productIds: uniqueIds.slice(0, 8),
      retailTotal: pricing.retailTotal,
      bundlePrice: pricing.bundlePrice,
      savings: pricing.savings,
      count: maxSets,
    });
  }

  const partialBundles: PartialBundleSummary[] = [];
  for (const { bundle, uniqueIds, pricing } of eligible) {
    const inBagProductIds = uniqueIds.filter((pid) => (remainingQty.get(pid) ?? 0) > 0);
    const missingProductIds = uniqueIds.filter((pid) => (remainingQty.get(pid) ?? 0) <= 0);
    if (inBagProductIds.length > 0 && missingProductIds.length > 0) {
      partialBundles.push({
        bundle,
        retailTotal: pricing.retailTotal,
        savings: pricing.savings,
        inBagProductIds,
        missingProductIds,
      });
    }
  }
  partialBundles.sort((a, b) => {
    if (a.missingProductIds.length !== b.missingProductIds.length) {
      return a.missingProductIds.length - b.missingProductIds.length;
    }
    return b.savings - a.savings;
  });

  return {
    discountAmount: Math.min(subtotal, Math.max(0, Math.round(rawDiscount))),
    appliedBundles: appliedBundles.slice(0, 10),
    partialBundles,
  };
}

export interface CartReconciliationResult {
  items: CartItem[];
  changed: boolean;
  notices: string[];
  blockedItemKeys: string[];
}

export function getCartItemKey(productId: string, size: string, color?: string): string {
  const cleanColor = color?.trim();
  return cleanColor ? `${productId}::${size}::${cleanColor}` : `${productId}::${size}`;
}

export function getProductColorOptions(
  product: Pick<Product, 'colorName' | 'colorHex' | 'imageUrl' | 'colors'>,
): ProductColorVariant[] {
  const extras = Array.isArray(product.colors) ? product.colors : [];
  const primaryName = product.colorName?.trim();
  const primaryHex = product.colorHex?.trim();

  if (!primaryName && !primaryHex) {
    return extras;
  }

  const label = primaryName || 'Үндсэн';
  const primaryVariant: ProductColorVariant = {
    name: label,
    hex: primaryHex || '#0E0E12',
    imageUrl: product.imageUrl,
  };

  const lowerLabel = label.toLowerCase();
  const dedupedExtras = extras.filter((c) => c.name.trim().toLowerCase() !== lowerLabel);
  return [primaryVariant, ...dedupedExtras];
}

export function resolveProductColorImage(
  product: Pick<Product, 'imageUrl' | 'colorName' | 'colors'>,
  color?: string,
): string | undefined {
  const cleanColor = color?.trim();
  if (cleanColor) {
    const primaryName = product.colorName?.trim();
    if (primaryName && primaryName.toLowerCase() === cleanColor.toLowerCase()) {
      return product.imageUrl;
    }
    if (Array.isArray(product.colors)) {
      const matched = product.colors.find((c) => c.name === cleanColor);
      if (matched?.imageUrl) return matched.imageUrl;
    }
  }
  return product.imageUrl;
}

export function resolveProductColorHoverImage(
  product: Pick<Product, 'imageUrl' | 'hoverImageUrl' | 'galleryUrls' | 'colors'>,
  _color?: string,
): string | undefined {
  return product.hoverImageUrl || product.galleryUrls?.[0];
}

export function reconcileCartWithProducts(
  cart: CartItem[],
  products: Product[],
  nowMs: number = Date.now(),
  lang: AppLanguage = 'mn',
): CartReconciliationResult {
  if (cart.length === 0 || products.length === 0) {
    return { items: cart, changed: false, notices: [], blockedItemKeys: [] };
  }

  let changed = false;
  const notices: string[] = [];
  const blockedItemKeys: string[] = [];
  const nextItems: CartItem[] = [];

  for (const item of cart) {
    const cleanColor = item.color?.trim() || undefined;
    const key = getCartItemKey(item.productId, item.size, cleanColor);
    const labelSuffix = cleanColor ? `${cleanColor} / ${item.size}` : item.size;
    const live = products.find((p) => p.id === item.productId);

    if (!live || !isProductLive(live, nowMs)) {
      blockedItemKeys.push(key);
      notices.push(
        lang === 'en'
          ? `"${item.name}" (${labelSuffix}) is currently unavailable — please remove it.`
          : `"${item.name}" (${labelSuffix}) одоогоор захиалах боломжгүй байна — сагснаас хасна уу.`,
      );
      nextItems.push(item);
      continue;
    }

    const resolvedImg = resolveProductColorImage(live, cleanColor);
    const available = getOrderableSizeLimit(live, item.size);
    if (available <= 0) {
      blockedItemKeys.push(key);
      notices.push(
        lang === 'en'
          ? `"${live.name}" (${labelSuffix}) just sold out — please remove it.`
          : `"${live.name}" (${labelSuffix}) хэмжээ дууссан байна — сагснаас хасна уу.`,
      );
      nextItems.push({
        ...item,
        name: live.name,
        sku: live.sku,
        category: live.category,
        color: cleanColor,
        unitPrice: live.price,
        imageUrl: resolvedImg,
        garmentType: live.garmentType,
        motifType: live.motifType,
      });
      if (item.unitPrice !== live.price || item.name !== live.name || item.imageUrl !== resolvedImg) {
        changed = true;
      }
      continue;
    }

    let nextQty = item.quantity;
    if (item.quantity > available) {
      nextQty = available;
      changed = true;
      notices.push(
        lang === 'en'
          ? `Adjusted "${live.name}" (${labelSuffix}) quantity from ${item.quantity} to ${available} remaining in stock.`
          : `"${live.name}" (${labelSuffix}) тоо ширхэгийг үлдэгдэл ${available} ширхэгээр шинэчиллээ.`,
      );
    }

    if (item.unitPrice !== live.price) {
      changed = true;
      notices.push(
        lang === 'en'
          ? `Price updated for "${live.name}": ${formatMnt(item.unitPrice)} → ${formatMnt(live.price)}.`
          : `"${live.name}" үнэ шинэчлэгдлээ: ${formatMnt(item.unitPrice)} → ${formatMnt(live.price)}.`,
      );
    }

    if (
      item.name !== live.name ||
      item.sku !== live.sku ||
      item.category !== live.category ||
      item.imageUrl !== resolvedImg ||
      item.garmentType !== live.garmentType ||
      item.motifType !== live.motifType ||
      item.color !== cleanColor
    ) {
      changed = true;
    }

    nextItems.push({
      productId: live.id,
      sku: live.sku,
      name: live.name,
      category: live.category,
      size: item.size,
      color: cleanColor,
      unitPrice: live.price,
      quantity: nextQty,
      imageUrl: resolvedImg,
      garmentType: live.garmentType,
      motifType: live.motifType,
    });
  }

  return {
    items: nextItems,
    changed,
    notices,
    blockedItemKeys,
  };
}

export interface CheckoutTotals {
  subtotal: number;
  discountAmount: number;
  discountedSubtotal: number;
  shippingFee: number;
  total: number;
  freeShippingRemaining: number;
}

export function calculateCheckoutTotals(
  subtotal: number,
  discountAmount: number,
  config: Pick<StoreConfig, 'freeShippingThreshold' | 'flatShippingFee'>,
): CheckoutTotals {
  const safeSubtotal = Math.max(0, Math.round(subtotal));
  const safeDiscount = Math.min(safeSubtotal, Math.max(0, Math.round(discountAmount)));
  const discountedSubtotal = Math.max(0, safeSubtotal - safeDiscount);
  const shippingFee =
    discountedSubtotal === 0 || discountedSubtotal >= config.freeShippingThreshold
      ? 0
      : Math.max(0, Math.round(config.flatShippingFee));
  const total = discountedSubtotal + shippingFee;
  const freeShippingRemaining = Math.max(0, config.freeShippingThreshold - discountedSubtotal);
  return {
    subtotal: safeSubtotal,
    discountAmount: safeDiscount,
    discountedSubtotal,
    shippingFee,
    total,
    freeShippingRemaining,
  };
}

export interface MongolianAddressParts {
  region: string;
  subdivision: string;
  unit: string;
  building: string;
  apartment: string;
  extraNote?: string;
}

export function formatShippingAddress(parts: MongolianAddressParts): string {
  const segments = [
    parts.region.trim(),
    parts.subdivision.trim(),
    parts.unit.trim(),
    parts.building.trim() ? `${parts.building.trim()} байр` : '',
    parts.apartment.trim() ? `${parts.apartment.trim()} тоот` : '',
    parts.extraNote?.trim() || '',
  ].filter(Boolean);
  return segments.join(', ').slice(0, 300);
}

export function buildItemsSummary(items: OrderItem[]): string[] {
  return items.slice(0, 15).map((item) => {
    const cleanColor = item.color?.trim();
    const spec = cleanColor ? `${cleanColor} / ${item.size}` : item.size;
    const line = `${item.quantity}x ${item.name} (${spec})`;
    return line.slice(0, 140);
  });
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportOrdersToCsv(orders: Order[]): string {
  const headers = [
    'Order Number',
    'Status',
    'Created At',
    'Updated At',
    'Customer Name',
    'Customer Email',
    'Customer Phone',
    'Instagram',
    'City',
    'Postal Code',
    'Shipping Address',
    'Items Count',
    'Items Summary',
    'Subtotal (MNT)',
    'Discount (MNT)',
    'Bundles',
    'Shipping Fee (MNT)',
    'Total / Transfer Ref',
  ];

  const rows = orders.map((order) => [
    order.orderNumber,
    order.status,
    new Date(order.createdAtMs).toISOString(),
    new Date(order.updatedAtMs).toISOString(),
    order.customerName,
    order.customerEmail,
    order.customerPhone,
    order.instagramUsername ? `@${order.instagramUsername}` : '',
    order.city,
    order.postalCode,
    order.shippingAddress,
    order.itemsCount,
    buildItemsSummary(order.items).join(' | '),
    order.subtotal,
    order.discountAmount ?? 0,
    order.appliedBundles?.map((b) => (b.count > 1 ? `${b.count}x ${b.name}` : b.name)).join(' | ') ?? '',
    order.shippingFee,
    `${order.total} MNT | ${order.senderBankName} / ${order.senderAccountName} / ${order.bankTransferRef}`,
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export type AnalyticsDateRange = 'today' | '7d' | '30d' | 'month' | 'all';

export interface PeriodDelta {
  current: number;
  previous: number;
  percentDelta: number | null;
}

export interface RevenueBucket {
  label: string;
  revenue: number;
  orders: number;
}

export interface ProductPerformanceRow {
  productId: string;
  name: string;
  sku: string;
  category: string;
  units: number;
  revenue: number;
}

export interface CategoryBreakdownRow {
  category: string;
  units: number;
  revenue: number;
  sharePercent: number;
}

export interface SizeDemandRow {
  size: string;
  orderedUnits: number;
  currentStock: number;
}

export interface LowStockAlertRow {
  productId: string;
  productName: string;
  sku: string;
  size: string;
  stock: number;
}

export interface AdminAnalyticsSummary {
  grossRevenue: PeriodDelta;
  verifiedRevenue: PeriodDelta;
  pendingRevenue: number;
  averageOrderValue: PeriodDelta;
  nonCancelledOrders: PeriodDelta;
  countsByStatus: Record<OrderStatus, number>;
  verificationRate: number;
  fulfillmentRate: number;
  cancellationRate: number;
  revenueBuckets: RevenueBucket[];
  topProducts: ProductPerformanceRow[];
  categoryBreakdown: CategoryBreakdownRow[];
  sizeDemand: SizeDemandRow[];
  lowStockAlerts: LowStockAlertRow[];
}

function getRangeBounds(range: AnalyticsDateRange, nowMs: number): {
  startMs: number;
  endMs: number;
  prevStartMs: number | null;
  prevEndMs: number | null;
} {
  const now = new Date(nowMs);
  if (range === 'all') {
    return { startMs: 0, endMs: nowMs + 1, prevStartMs: null, prevEndMs: null };
  }
  if (range === 'today') {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const dayMs = 24 * 60 * 60 * 1000;
    return {
      startMs: startOfToday,
      endMs: nowMs + 1,
      prevStartMs: startOfToday - dayMs,
      prevEndMs: startOfToday,
    };
  }
  if (range === 'month') {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
    return {
      startMs: startOfMonth,
      endMs: nowMs + 1,
      prevStartMs: startOfPrevMonth,
      prevEndMs: startOfMonth,
    };
  }
  const days = range === '7d' ? 7 : 30;
  const spanMs = days * 24 * 60 * 60 * 1000;
  return {
    startMs: nowMs - spanMs,
    endMs: nowMs + 1,
    prevStartMs: nowMs - spanMs * 2,
    prevEndMs: nowMs - spanMs,
  };
}

function computeDelta(current: number, previous: number, hasPrev: boolean): PeriodDelta {
  if (!hasPrev) {
    return { current, previous: 0, percentDelta: null };
  }
  if (previous === 0) {
    return { current, previous, percentDelta: current > 0 ? 100 : 0 };
  }
  return {
    current,
    previous,
    percentDelta: Math.round(((current - previous) / previous) * 1000) / 10,
  };
}

export function computeAdminAnalytics(
  orders: Order[],
  products: Product[],
  range: AnalyticsDateRange,
  nowMs = Date.now(),
): AdminAnalyticsSummary {
  const bounds = getRangeBounds(range, nowMs);
  const currentOrders = orders.filter(
    (o) => o.createdAtMs >= bounds.startMs && o.createdAtMs < bounds.endMs,
  );
  const prevOrders =
    bounds.prevStartMs !== null && bounds.prevEndMs !== null
      ? orders.filter(
          (o) => o.createdAtMs >= bounds.prevStartMs! && o.createdAtMs < bounds.prevEndMs!,
        )
      : [];

  const summarize = (list: Order[]) => {
    const active = list.filter((o) => o.status !== 'cancelled');
    const gross = active.reduce((s, o) => s + o.total, 0);
    const verified = active
      .filter((o) => o.status === 'verified' || o.status === 'shipped')
      .reduce((s, o) => s + o.total, 0);
    const pending = active
      .filter((o) => o.status === 'pending_verification')
      .reduce((s, o) => s + o.total, 0);
    const aov = active.length > 0 ? Math.round(gross / active.length) : 0;
    return { gross, verified, pending, aov, activeCount: active.length };
  };

  const curr = summarize(currentOrders);
  const prev = summarize(prevOrders);
  const hasPrev = bounds.prevStartMs !== null;

  const countsByStatus: Record<OrderStatus, number> = {
    pending_verification: 0,
    verified: 0,
    shipped: 0,
    cancelled: 0,
  };
  for (const o of currentOrders) {
    countsByStatus[o.status] = (countsByStatus[o.status] ?? 0) + 1;
  }

  const totalOrderCount = currentOrders.length;
  const verifiedOrShippedCount = countsByStatus.verified + countsByStatus.shipped;
  const verificationRate =
    totalOrderCount > 0 ? Math.round((verifiedOrShippedCount / totalOrderCount) * 1000) / 10 : 0;
  const fulfillmentRate =
    verifiedOrShippedCount > 0
      ? Math.round((countsByStatus.shipped / verifiedOrShippedCount) * 1000) / 10
      : 0;
  const cancellationRate =
    totalOrderCount > 0 ? Math.round((countsByStatus.cancelled / totalOrderCount) * 1000) / 10 : 0;

  // Trend buckets
  const activeOrders = currentOrders.filter((o) => o.status !== 'cancelled');
  const bucketMap = new Map<string, { revenue: number; orders: number }>();
  const bucketCount = range === 'today' ? 6 : range === '7d' ? 7 : range === '30d' ? 10 : 8;

  if (range === '7d') {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(nowMs - i * 86400000);
      const key = `${d.getMonth() + 1}/${d.getDate()}`;
      bucketMap.set(key, { revenue: 0, orders: 0 });
    }
    for (const o of activeOrders) {
      const d = new Date(o.createdAtMs);
      const key = `${d.getMonth() + 1}/${d.getDate()}`;
      const existing = bucketMap.get(key);
      if (existing) {
        existing.revenue += o.total;
        existing.orders += 1;
      }
    }
  } else {
    const minTs =
      range === 'all' && activeOrders.length > 0
        ? Math.min(...activeOrders.map((o) => o.createdAtMs))
        : bounds.startMs;
    const span = Math.max(1, nowMs - minTs);
    const step = span / bucketCount;
    for (let i = 0; i < bucketCount; i++) {
      const bStart = minTs + i * step;
      const d = new Date(bStart);
      const label =
        range === 'today'
          ? `${String(d.getHours()).padStart(2, '0')}:00`
          : `${d.getMonth() + 1}/${d.getDate()}`;
      const uniqueLabel = bucketMap.has(label) ? `${label} (${i + 1})` : label;
      bucketMap.set(uniqueLabel, { revenue: 0, orders: 0 });
    }
    const keys = Array.from(bucketMap.keys());
    for (const o of activeOrders) {
      const idx = Math.min(
        bucketCount - 1,
        Math.max(0, Math.floor((o.createdAtMs - minTs) / step)),
      );
      const bucket = bucketMap.get(keys[idx]);
      if (bucket) {
        bucket.revenue += o.total;
        bucket.orders += 1;
      }
    }
  }

  const revenueBuckets: RevenueBucket[] = Array.from(bucketMap.entries()).map(([label, v]) => ({
    label,
    revenue: v.revenue,
    orders: v.orders,
  }));

  // Product & Category & Size breakdown
  const prodMap = new Map<string, ProductPerformanceRow>();
  const catMap = new Map<string, { units: number; revenue: number }>();
  const sizeOrderedMap = new Map<string, number>();

  for (const o of activeOrders) {
    for (const item of o.items) {
      const lineRev = item.unitPrice * item.quantity;
      const pEntry = prodMap.get(item.productId) ?? {
        productId: item.productId,
        name: item.name,
        sku: item.sku,
        category: item.category,
        units: 0,
        revenue: 0,
      };
      pEntry.units += item.quantity;
      pEntry.revenue += lineRev;
      prodMap.set(item.productId, pEntry);

      const cEntry = catMap.get(item.category) ?? { units: 0, revenue: 0 };
      cEntry.units += item.quantity;
      cEntry.revenue += lineRev;
      catMap.set(item.category, cEntry);

      sizeOrderedMap.set(item.size, (sizeOrderedMap.get(item.size) ?? 0) + item.quantity);
    }
  }

  const topProducts = Array.from(prodMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  const totalCatRev = Array.from(catMap.values()).reduce((s, c) => s + c.revenue, 0);
  const categoryBreakdown: CategoryBreakdownRow[] = Array.from(catMap.entries())
    .map(([category, v]) => ({
      category,
      units: v.units,
      revenue: v.revenue,
      sharePercent: totalCatRev > 0 ? Math.round((v.revenue / totalCatRev) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // Size stock aggregation & Low-stock alerts (<= 3)
  const sizeStockMap = new Map<string, number>();
  const lowStockAlerts: LowStockAlertRow[] = [];

  for (const p of products) {
    if (!p.active || p.unlimitedStock) continue;
    for (const sz of p.sizes) {
      const qty = getSizeStock(p, sz);
      sizeStockMap.set(sz, (sizeStockMap.get(sz) ?? 0) + qty);
      if (qty <= 3) {
        lowStockAlerts.push({
          productId: p.id,
          productName: p.name,
          sku: p.sku,
          size: sz,
          stock: qty,
        });
      }
    }
  }

  const allSizes = Array.from(new Set([...sizeOrderedMap.keys(), ...sizeStockMap.keys()]));
  const sizeOrderRank = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'OS'];
  allSizes.sort((a, b) => {
    const ia = sizeOrderRank.indexOf(a);
    const ib = sizeOrderRank.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });

  const sizeDemand: SizeDemandRow[] = allSizes.map((size) => ({
    size,
    orderedUnits: sizeOrderedMap.get(size) ?? 0,
    currentStock: sizeStockMap.get(size) ?? 0,
  }));

  lowStockAlerts.sort((a, b) => a.stock - b.stock || a.productName.localeCompare(b.productName));

  return {
    grossRevenue: computeDelta(curr.gross, prev.gross, hasPrev),
    verifiedRevenue: computeDelta(curr.verified, prev.verified, hasPrev),
    pendingRevenue: curr.pending,
    averageOrderValue: computeDelta(curr.aov, prev.aov, hasPrev),
    nonCancelledOrders: computeDelta(curr.activeCount, prev.activeCount, hasPrev),
    countsByStatus,
    verificationRate,
    fulfillmentRate,
    cancellationRate,
    revenueBuckets,
    topProducts,
    categoryBreakdown,
    sizeDemand,
    lowStockAlerts,
  };
}

export interface ProductProfitRow {
  productId: string;
  name: string;
  sku: string;
  category: string;
  unitsSold: number;
  sellingPrice: number;
  costPrice: number;
  hasCost: boolean;
  unitProfit: number;
  revenue: number;
  cost: number;
  profit: number;
  marginPercent: number;
  currentStock: number;
  inventoryValue: number;
  inventoryCost: number;
  inventoryProfit: number;
  active: boolean;
  unlimitedStock?: boolean;
}

export interface OrderProfitRow {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  createdAtMs: number;
  itemsCount: number;
  subtotal: number;
  discount: number;
  netRevenue: number;
  cost: number;
  profit: number;
  marginPercent: number;
  hasMissingCost: boolean;
}

export interface AdminProfitSummary {
  merchandiseRevenue: number;
  totalDiscounts: number;
  netRevenue: number;
  totalCost: number;
  netProfit: number;
  verifiedProfit: number;
  pendingProfit: number;
  marginPercent: number;
  totalUnitsSold: number;
  nonCancelledOrdersCount: number;
  missingCostProductIds: string[];
  missingCostOrderItemCount: number;
  inventoryValue: number;
  inventoryCost: number;
  projectedInventoryProfit: number;
  productRows: ProductProfitRow[];
  orderRows: OrderProfitRow[];
}

export function computeAdminProfitSummary(
  orders: Order[],
  products: Product[],
  productCosts: Record<string, number>,
  range: AnalyticsDateRange,
  nowMs = Date.now(),
): AdminProfitSummary {
  const bounds = getRangeBounds(range, nowMs);
  const activeOrders = orders.filter(
    (o) => o.status !== 'cancelled' && o.createdAtMs >= bounds.startMs && o.createdAtMs < bounds.endMs,
  );

  const hasCostFor = (pid: string) =>
    Object.prototype.hasOwnProperty.call(productCosts, pid) &&
    Number.isFinite(productCosts[pid]) &&
    productCosts[pid] >= 0;

  const getCostFor = (pid: string) => (hasCostFor(pid) ? Math.round(productCosts[pid]) : 0);

  // Track sold metrics per productId
  const soldByProduct = new Map<
    string,
    {
      productId: string;
      name: string;
      sku: string;
      category: string;
      unitsSold: number;
      revenue: number;
      cost: number;
      lastUnitPrice: number;
    }
  >();

  let merchandiseRevenue = 0;
  let totalDiscounts = 0;
  let totalCost = 0;
  let verifiedProfit = 0;
  let pendingProfit = 0;
  let totalUnitsSold = 0;
  let missingCostOrderItemCount = 0;
  const missingCostIds = new Set<string>();
  const orderRows: OrderProfitRow[] = [];

  for (const order of activeOrders) {
    const discount = Math.max(0, Math.round(order.discountAmount ?? 0));
    const orderNetRevenue = Math.max(0, Math.round(order.subtotal - discount));
    let orderCost = 0;
    let orderHasMissingCost = false;

    for (const item of order.items) {
      const hasCost = hasCostFor(item.productId);
      const unitCost = getCostFor(item.productId);
      const lineRev = Math.round(item.unitPrice * item.quantity);
      const lineCost = Math.round(unitCost * item.quantity);

      orderCost += lineCost;
      totalUnitsSold += item.quantity;

      if (!hasCost) {
        orderHasMissingCost = true;
        missingCostOrderItemCount += 1;
        missingCostIds.add(item.productId);
      }

      const prev = soldByProduct.get(item.productId);
      if (prev) {
        prev.unitsSold += item.quantity;
        prev.revenue += lineRev;
        prev.cost += lineCost;
        prev.lastUnitPrice = item.unitPrice;
      } else {
        soldByProduct.set(item.productId, {
          productId: item.productId,
          name: item.name,
          sku: item.sku,
          category: item.category,
          unitsSold: item.quantity,
          revenue: lineRev,
          cost: lineCost,
          lastUnitPrice: item.unitPrice,
        });
      }
    }

    const orderProfit = orderNetRevenue - orderCost;
    const orderMargin =
      orderNetRevenue > 0 ? Math.round((orderProfit / orderNetRevenue) * 1000) / 10 : 0;

    merchandiseRevenue += Math.round(order.subtotal);
    totalDiscounts += discount;
    totalCost += orderCost;

    if (order.status === 'verified' || order.status === 'shipped') {
      verifiedProfit += orderProfit;
    } else if (order.status === 'pending_verification') {
      pendingProfit += orderProfit;
    }

    orderRows.push({
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      createdAtMs: order.createdAtMs,
      itemsCount: order.itemsCount,
      subtotal: Math.round(order.subtotal),
      discount,
      netRevenue: orderNetRevenue,
      cost: orderCost,
      profit: orderProfit,
      marginPercent: orderMargin,
      hasMissingCost: orderHasMissingCost,
    });
  }

  orderRows.sort((a, b) => b.createdAtMs - a.createdAtMs);

  const netRevenue = Math.max(0, merchandiseRevenue - totalDiscounts);
  const netProfit = netRevenue - totalCost;
  const marginPercent = netRevenue > 0 ? Math.round((netProfit / netRevenue) * 1000) / 10 : 0;

  let inventoryValue = 0;
  let inventoryCost = 0;
  const productRows: ProductProfitRow[] = [];
  const seenProductIds = new Set<string>();

  for (const p of products) {
    seenProductIds.add(p.id);
    const hasCost = hasCostFor(p.id);
    const costPrice = getCostFor(p.id);
    const sold = soldByProduct.get(p.id);
    const currentStock = p.active && !p.unlimitedStock ? Math.max(0, p.stock) : 0;

    if (p.active && !hasCost) {
      missingCostIds.add(p.id);
    }

    const invVal = p.unlimitedStock ? 0 : Math.round(p.price * currentStock);
    const invCost = p.unlimitedStock ? 0 : Math.round(costPrice * currentStock);
    const invProfit = invVal - invCost;

    if (p.active && !p.unlimitedStock) {
      inventoryValue += invVal;
      inventoryCost += invCost;
    }

    const soldRev = sold?.revenue ?? 0;
    const soldCost = sold?.cost ?? 0;
    const soldProfit = soldRev - soldCost;
    const unitProfit = Math.round(p.price) - costPrice;
    const prodMargin =
      soldRev > 0
        ? Math.round((soldProfit / soldRev) * 1000) / 10
        : p.price > 0
          ? Math.round((unitProfit / p.price) * 1000) / 10
          : 0;

    productRows.push({
      productId: p.id,
      name: p.name,
      sku: p.sku,
      category: p.category,
      unitsSold: sold?.unitsSold ?? 0,
      sellingPrice: Math.round(p.price),
      costPrice,
      hasCost,
      unitProfit,
      revenue: soldRev,
      cost: soldCost,
      profit: soldProfit,
      marginPercent: prodMargin,
      currentStock,
      inventoryValue: invVal,
      inventoryCost: invCost,
      inventoryProfit: invProfit,
      active: p.active,
      unlimitedStock: Boolean(p.unlimitedStock),
    });
  }

  // Include any sold items whose products were later deleted from catalog
  for (const sold of soldByProduct.values()) {
    if (seenProductIds.has(sold.productId)) continue;
    const hasCost = hasCostFor(sold.productId);
    const costPrice = getCostFor(sold.productId);
    const profit = sold.revenue - sold.cost;
    const margin = sold.revenue > 0 ? Math.round((profit / sold.revenue) * 1000) / 10 : 0;
    productRows.push({
      productId: sold.productId,
      name: sold.name,
      sku: sold.sku,
      category: sold.category,
      unitsSold: sold.unitsSold,
      sellingPrice: Math.round(sold.lastUnitPrice),
      costPrice,
      hasCost,
      unitProfit: Math.round(sold.lastUnitPrice) - costPrice,
      revenue: sold.revenue,
      cost: sold.cost,
      profit,
      marginPercent: margin,
      currentStock: 0,
      inventoryValue: 0,
      inventoryCost: 0,
      inventoryProfit: 0,
      active: false,
    });
  }

  productRows.sort((a, b) => b.profit - a.profit || b.inventoryProfit - a.inventoryProfit);

  return {
    merchandiseRevenue,
    totalDiscounts,
    netRevenue,
    totalCost,
    netProfit,
    verifiedProfit,
    pendingProfit,
    marginPercent,
    totalUnitsSold,
    nonCancelledOrdersCount: activeOrders.length,
    missingCostProductIds: Array.from(missingCostIds),
    missingCostOrderItemCount,
    inventoryValue,
    inventoryCost,
    projectedInventoryProfit: inventoryValue - inventoryCost,
    productRows,
    orderRows,
  };
}

