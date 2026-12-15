import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, isFirebaseConfigured } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';
import { BOOTSTRAPPED_ADMINS, DEFAULT_STORE_CONFIG, SEED_PRODUCTS } from '../data/seedData';
import type {
  AdminRecord,
  AppLanguage,
  Order,
  OrderItem,
  OrderStatus,
  OrderStatusLookup,
  Product,
  StoreConfig,
} from '../types/vesquex';
import {
  buildItemsSummary,
  buildOrderLookupId,
  deriveProductStock,
  generateOrderId,
  generateOrderNumber,
  getSizeStock,
  normalizePhone,
  sanitizeDocId,
} from '../utils/commerce';

export function timestampToMs(val: unknown): number {
  if (!val) return Date.now();
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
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

  const rawStock = Number(data.stock ?? 0);
  const product: Product = {
    id,
    name: String(data.name ?? ''),
    sku: String(data.sku ?? ''),
    category: String(data.category ?? 'Outerwear'),
    price: Math.max(0, Math.round(Number(data.price ?? 0))),
    description: String(data.description ?? ''),
    fabricSpec: String(data.fabricSpec ?? ''),
    motifType: data.motifType ?? 'spike',
    garmentType: data.garmentType ?? 'hoodie',
    sizes,
    sizeStock,
    stock: deriveProductStock({ sizes, stock: rawStock, sizeStock }),
    active: Boolean(data.active ?? true),
    featured: typeof data.featured === 'boolean' ? data.featured : undefined,
    displayOrder: typeof data.displayOrder === 'number' ? data.displayOrder : 999,
    dropTag: typeof data.dropTag === 'string' ? data.dropTag : undefined,
    imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
    galleryUrls: Array.isArray(data.galleryUrls)
      ? data.galleryUrls.map(String).slice(0, 4)
      : undefined,
    customSizeChart: data.customSizeChart ?? undefined,
    createdAtMs: data.createdAt ? timestampToMs(data.createdAt) : undefined,
    updatedAtMs: data.updatedAt ? timestampToMs(data.updatedAt) : undefined,
  };
  return product;
}

export function mapOrderDoc(id: string, data: DocumentData): Order {
  return {
    id,
    orderNumber: String(data.orderNumber ?? ''),
    userId: String(data.userId ?? 'guest'),
    customerName: String(data.customerName ?? ''),
    customerEmail: String(data.customerEmail ?? ''),
    customerPhone: String(data.customerPhone ?? ''),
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
    adminNotes: typeof data.adminNotes === 'string' ? data.adminNotes : undefined,
    verifiedBy: typeof data.verifiedBy === 'string' ? data.verifiedBy : undefined,
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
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
    categories: mappedCategories,
    promoCodes: Array.isArray(data.promoCodes)
      ? data.promoCodes
      : DEFAULT_STORE_CONFIG.promoCodes,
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
    textOffsets: data.textOffsets,
    textStyles: data.textStyles,
    customTexts: data.customTexts,
    updatedAtMs: data.updatedAt ? timestampToMs(data.updatedAt) : undefined,
  };
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  const email = (user.email ?? '').toLowerCase();
  if (BOOTSTRAPPED_ADMINS.includes(email)) {
    return true;
  }
  if (!isFirebaseConfigured) return false;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export interface CreateOrderInput {
  user: User | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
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
  lang?: AppLanguage;
}

export async function createBankTransferOrder(input: CreateOrderInput): Promise<Order> {
  const lang = input.lang ?? 'mn';
  // 1. Re-verify live stock for every cart line before writing
  for (const item of input.items) {
    let liveProduct = input.liveProducts.find((p) => p.id === item.productId);
    if (isFirebaseConfigured) {
      try {
        const snap = await getDoc(doc(db, 'products', item.productId));
        if (snap.exists()) {
          liveProduct = mapProductDoc(snap.id, snap.data());
        }
      } catch {
        // Fallback to live snapshot state if single read fails
      }
    }
    if (!liveProduct || !liveProduct.active) {
      throw new Error(
        lang === 'en'
          ? `"${item.name}" is currently unavailable.`
          : `"${item.name}" бүтээгдэхүүн одоогоор борлуулалтанд байхгүй байна.`,
      );
    }
    const available = getSizeStock(liveProduct, item.size);
    if (item.quantity > available) {
      throw new Error(
        lang === 'en'
          ? `Only ${available} unit(s) remain for "${item.name}" (${item.size}).`
          : `"${item.name}" (${item.size}) хэмжээнээс зөвхөн ${available} ширхэг үлдсэн байна.`,
      );
    }
  }

  const nowMs = Date.now();
  const orderId = generateOrderId(nowMs);
  const orderNumber = generateOrderNumber(new Date(nowMs));
  const cleanPhone = normalizePhone(input.customerPhone);
  const cleanName = input.customerName.trim().slice(0, 100);
  const userId = input.user && input.user.emailVerified ? input.user.uid : 'guest';
  const itemsCount = input.items.reduce((sum, i) => sum + i.quantity, 0);
  const bankTransferRef = (
    input.bankTransferRef?.trim() || `${cleanName} ${cleanPhone}`
  ).slice(0, 80);

  const sanitizedItems: OrderItem[] = input.items.slice(0, 15).map((item) => ({
    productId: item.productId,
    sku: item.sku,
    name: item.name.slice(0, 120),
    category: item.category,
    size: item.size.slice(0, 16),
    unitPrice: Math.round(item.unitPrice),
    quantity: Math.floor(item.quantity),
  }));

  // Strict Firestore /orders/{orderId} payload (no verifiedBy, no adminNotes, no stockDeducted)
  const orderDocPayload: Record<string, unknown> = {
    orderNumber,
    userId,
    customerName: cleanName,
    customerEmail: input.customerEmail.trim().slice(0, 150),
    customerPhone: cleanPhone,
    shippingAddress: input.shippingAddress.trim().slice(0, 300),
    city: input.city.trim().slice(0, 80),
    postalCode: (input.postalCode?.trim() || '00000').slice(0, 24),
    items: sanitizedItems,
    itemsCount,
    subtotal: Math.round(input.subtotal),
    shippingFee: Math.round(input.shippingFee),
    total: Math.round(input.total),
    paymentMethod: 'bank_transfer',
    bankTransferRef,
    senderBankName: input.senderBankName.trim().slice(0, 100),
    senderAccountName: input.senderAccountName.trim().slice(0, 100),
    status: 'pending_verification',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.discountAmount && input.discountAmount > 0) {
    orderDocPayload.discountAmount = Math.round(input.discountAmount);
  }
  if (input.promoCode && input.promoCode.trim()) {
    orderDocPayload.promoCode = input.promoCode.trim().toUpperCase().slice(0, 32);
  }
  if (input.transferNote && input.transferNote.trim()) {
    orderDocPayload.transferNote = input.transferNote.trim().slice(0, 300);
  }

  if (isFirebaseConfigured) {
    try {
      await setDoc(doc(db, 'orders', orderId), orderDocPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    }

    // Non-fatal zero-PII lookup doc write to /orderStatus/{lookupId}
    try {
      const lookupId = await buildOrderLookupId(orderNumber, cleanPhone);
      await setDoc(doc(db, 'orderStatus', lookupId), {
        orderNumber,
        status: 'pending_verification',
        itemsCount,
        itemsSummary: buildItemsSummary(sanitizedItems),
        total: Math.round(input.total),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal by design so checkout never fails if lookup sync encounters an issue
    }
  }

  return {
    id: orderId,
    orderNumber,
    userId,
    customerName: cleanName,
    customerEmail: input.customerEmail.trim().slice(0, 150),
    customerPhone: cleanPhone,
    shippingAddress: input.shippingAddress.trim().slice(0, 300),
    city: input.city.trim().slice(0, 80),
    postalCode: (input.postalCode?.trim() || '00000').slice(0, 24),
    items: sanitizedItems,
    itemsCount,
    subtotal: Math.round(input.subtotal),
    shippingFee: Math.round(input.shippingFee),
    total: Math.round(input.total),
    paymentMethod: 'bank_transfer',
    bankTransferRef,
    senderBankName: input.senderBankName.trim().slice(0, 100),
    senderAccountName: input.senderAccountName.trim().slice(0, 100),
    status: 'pending_verification',
    discountAmount:
      input.discountAmount && input.discountAmount > 0
        ? Math.round(input.discountAmount)
        : undefined,
    promoCode: input.promoCode?.trim() ? input.promoCode.trim().toUpperCase().slice(0, 32) : undefined,
    transferNote: input.transferNote?.trim() ? input.transferNote.trim().slice(0, 300) : undefined,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  };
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
          orderNumber: String(d.orderNumber ?? ''),
          status: (d.status as OrderStatus) ?? 'pending_verification',
          itemsCount: Number(d.itemsCount ?? 0),
          itemsSummary: Array.isArray(d.itemsSummary) ? d.itemsSummary.map(String) : [],
          total: Number(d.total ?? 0),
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
      orderNumber: localMatch.orderNumber,
      status: localMatch.status,
      itemsCount: localMatch.itemsCount,
      itemsSummary: buildItemsSummary(localMatch.items),
      total: localMatch.total,
      createdAtMs: localMatch.createdAtMs,
      updatedAtMs: localMatch.updatedAtMs,
    };
  }
  return null;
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
      const nextShouldBeDeducted = nextStatus === 'verified' || nextStatus === 'shipped';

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
          const nextSizeStock: Record<string, number> = { ...(currentProduct.sizeStock ?? {}) };
          let hadSizeStock = Object.keys(nextSizeStock).length > 0;

          if (!hadSizeStock) {
            for (const sz of currentProduct.sizes) {
              nextSizeStock[sz] = Math.floor(currentProduct.stock / Math.max(1, currentProduct.sizes.length));
            }
            hadSizeStock = true;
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

  // Non-fatal upsert to /orderStatus/{lookupId} (backfills older orders automatically)
  if (syncedOrder) {
    const order = syncedOrder as Order;
    try {
      const lookupId = await buildOrderLookupId(order.orderNumber, order.customerPhone);
      const statusRef = doc(db, 'orderStatus', lookupId);
      const existing = await getDoc(statusRef);
      if (existing.exists()) {
        await updateDoc(statusRef, {
          status: nextStatus,
          itemsCount: order.itemsCount,
          itemsSummary: buildItemsSummary(order.items),
          total: order.total,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(statusRef, {
          orderNumber: order.orderNumber,
          status: nextStatus,
          itemsCount: order.itemsCount,
          itemsSummary: buildItemsSummary(order.items),
          total: order.total,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-fatal sync
    }
  }

  return { stockAction };
}

export async function deleteOrderAdmin(orderId: string): Promise<void> {
  const orderRef = doc(db, 'orders', orderId);
  let orderNumber = '';
  let customerPhone = '';

  try {
    const snap = await getDoc(orderRef);
    if (snap.exists()) {
      const data = snap.data();
      orderNumber = String(data.orderNumber ?? '');
      customerPhone = String(data.customerPhone ?? '');
    }
  } catch {
    // Proceed with deletion
  }

  try {
    await deleteDoc(orderRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `orders/${orderId}`);
  }

  if (orderNumber && customerPhone) {
    try {
      const lookupId = await buildOrderLookupId(orderNumber, customerPhone);
      await deleteDoc(doc(db, 'orderStatus', lookupId));
    } catch {
      // Best-effort cleanup
    }
  }
}

function buildProductWriteFields(
  product: Omit<Product, 'createdAtMs' | 'updatedAtMs'>,
  isCreate: boolean,
): Record<string, unknown> {
  const cleanSizes = product.sizes.map((s) => s.trim().slice(0, 16)).filter(Boolean).slice(0, 10);
  const cleanSizeStock: Record<string, number> = {};
  if (product.sizeStock) {
    for (const sz of cleanSizes) {
      const raw = Number(product.sizeStock[sz] ?? 0);
      cleanSizeStock[sz] = Math.min(100000, Math.max(0, Math.floor(Number.isFinite(raw) ? raw : 0)));
    }
  }
  const hasSizeStock = Object.keys(cleanSizeStock).length > 0;
  const computedStock = hasSizeStock
    ? deriveProductStock({ sizes: cleanSizes, stock: product.stock, sizeStock: cleanSizeStock })
    : Math.min(100000, Math.max(0, Math.floor(product.stock)));

  const payload: Record<string, unknown> = {
    name: product.name.trim().slice(0, 120),
    sku: product.sku.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40),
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

  setOrDelete('sizeStock', hasSizeStock ? cleanSizeStock : undefined);
  setOrDelete('featured', typeof product.featured === 'boolean' ? product.featured : undefined);
  setOrDelete(
    'displayOrder',
    typeof product.displayOrder === 'number'
      ? Math.min(10000, Math.max(0, Math.floor(product.displayOrder)))
      : undefined,
  );
  setOrDelete('dropTag', product.dropTag?.trim() ? product.dropTag.trim().slice(0, 40) : undefined);
  setOrDelete('imageUrl', product.imageUrl?.trim() ? product.imageUrl.trim().slice(0, 450000) : undefined);
  setOrDelete(
    'galleryUrls',
    product.galleryUrls && product.galleryUrls.filter(Boolean).length > 0
      ? product.galleryUrls.filter(Boolean).slice(0, 4).map((u) => u.slice(0, 450000))
      : undefined,
  );
  setOrDelete('customSizeChart', product.customSizeChart ?? undefined);

  return payload;
}

async function ensureSeedPersistedBeforeMutation(excludeId?: string): Promise<void> {
  const existingSnap = await getDocs(collection(db, 'products'));
  if (!existingSnap.empty) return;
  const batch = writeBatch(db);
  for (const seed of SEED_PRODUCTS) {
    const docId = sanitizeDocId(seed.id);
    if (excludeId && docId === excludeId) continue;
    batch.set(doc(db, 'products', docId), buildProductWriteFields(seed, true));
  }
  await batch.commit();
}

export async function saveProductAdmin(
  product: Omit<Product, 'createdAtMs' | 'updatedAtMs'>,
  isEditingSeedFallback = false,
): Promise<string> {
  const docId = sanitizeDocId(product.id || product.sku || product.name);
  if (isEditingSeedFallback) {
    await ensureSeedPersistedBeforeMutation(docId);
  }
  const ref = doc(db, 'products', docId);
  const existing = await getDoc(ref);
  try {
    if (existing.exists()) {
      await updateDoc(ref, buildProductWriteFields(product, false));
    } else {
      await setDoc(ref, buildProductWriteFields(product, true));
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existing.exists() ? OperationType.UPDATE : OperationType.CREATE,
      `products/${docId}`,
    );
  }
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
}

export async function seedDefaultCatalogAdmin(): Promise<number> {
  const batch = writeBatch(db);
  for (const seed of SEED_PRODUCTS) {
    const docId = sanitizeDocId(seed.id);
    batch.set(doc(db, 'products', docId), buildProductWriteFields(seed, true));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
  return SEED_PRODUCTS.length;
}

export async function saveStoreConfigAdmin(config: StoreConfig): Promise<void> {
  const ref = doc(db, 'storeConfig', 'main');
  const existingSnap = await getDoc(ref);
  const existingData = existingSnap.exists() ? existingSnap.data() : {};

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
      return clean;
    }),
    sizeCharts: config.sizeCharts,
    siteContent: cleanSiteContent,
    updatedAt: serverTimestamp(),
  };

  // Preserve existing legacy optional fields intact
  if (existingData.textOffsets !== undefined) payload.textOffsets = existingData.textOffsets;
  if (existingData.textStyles !== undefined) payload.textStyles = existingData.textStyles;
  if (existingData.customTexts !== undefined) payload.customTexts = existingData.customTexts;

  try {
    if (existingSnap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existingSnap.exists() ? OperationType.UPDATE : OperationType.CREATE,
      'storeConfig/main',
    );
  }
}

export async function addAdminUser(
  uid: string,
  email: string,
  role: 'admin' | 'owner',
): Promise<void> {
  const cleanUid = sanitizeDocId(uid);
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      email: email.trim().toLowerCase().slice(0, 150),
      role,
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${cleanUid}`);
  }
}

export async function removeAdminUser(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
  }
}

export function mapAdminDoc(uid: string, data: DocumentData): AdminRecord {
  return {
    uid,
    email: String(data.email ?? ''),
    role: data.role === 'owner' ? 'owner' : 'admin',
    addedAtMs: data.addedAt ? timestampToMs(data.addedAt) : undefined,
  };
}
