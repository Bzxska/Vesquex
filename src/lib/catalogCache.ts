import type { Product, ProductMedia, StoreConfig } from '../types/vesquex';

const DB_NAME = 'vesquex_cache_v1';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

export const PRODUCTS_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes fallback if catalogVersion absent
export const PRODUCTS_VERSIONED_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours when catalogVersion matches
export const CONFIG_CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes (1 read unit version check after 2m)
export const PRODUCT_MEDIA_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours (invalidated by product updatedAtMs)

export interface CachedProductsPayload {
  products: Product[];
  hasMore: boolean;
  catalogVersion?: number;
  savedAt: number;
}

export interface CachedConfigPayload {
  config: StoreConfig;
  savedAt: number;
}

export interface CachedProductMediaPayload {
  media: ProductMedia;
  productUpdatedAtMs?: number;
  savedAt: number;
}

export type CatalogMutationEvent =
  | { type: 'product_saved'; product: Product; bumpedCatalogVersion?: boolean }
  | { type: 'product_deleted'; productId: string; bumpedCatalogVersion?: boolean }
  | { type: 'products_dirty' }
  | { type: 'cost_saved'; productId: string; costPrice: number }
  | { type: 'cost_deleted'; productId: string }
  | { type: 'config_saved'; config: StoreConfig };

const memoryStore = new Map<string, unknown>();
const listeners = new Set<(event: CatalogMutationEvent) => void>();
let broadcastChannel: BroadcastChannel | null = null;

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!broadcastChannel) {
    try {
      broadcastChannel = new BroadcastChannel('vesquex_catalog_sync_v1');
      broadcastChannel.onmessage = (ev: MessageEvent) => {
        const data = ev.data as CatalogMutationEvent | undefined;
        if (data && typeof data === 'object' && typeof data.type === 'string') {
          for (const fn of listeners) {
            try {
              fn(data);
            } catch {
              // Ignore listener errors
            }
          }
        }
      };
    } catch {
      broadcastChannel = null;
    }
  }
  return broadcastChannel;
}

export function subscribeCatalogMutations(
  fn: (event: CatalogMutationEvent) => void,
): () => void {
  getBroadcastChannel();
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function emitCatalogMutation(event: CatalogMutationEvent): void {
  for (const fn of listeners) {
    try {
      fn(event);
    } catch {
      // Ignore listener errors
    }
  }
  try {
    getBroadcastChannel()?.postMessage(event);
  } catch {
    // Ignore cross-tab postMessage errors in restricted iframes
  }
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        const timer = window.setTimeout(() => resolve(null), 1500);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => {
          window.clearTimeout(timer);
          resolve(req.result);
        };
        req.onerror = () => {
          window.clearTimeout(timer);
          resolve(null);
        };
        req.onblocked = () => {
          window.clearTimeout(timer);
          resolve(null);
        };
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

async function idbGet<T>(key: string): Promise<T | null> {
  if (memoryStore.has(key)) {
    return memoryStore.get(key) as T;
  }
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise<T | null>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        const val = (req.result as T | undefined) ?? null;
        if (val !== null) memoryStore.set(key, val);
        resolve(val);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  memoryStore.set(key, value);
  const db = await openCacheDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbDelete(key: string): Promise<void> {
  memoryStore.delete(key);
  const db = await openCacheDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function readCachedProducts(): Promise<CachedProductsPayload | null> {
  const payload = await idbGet<CachedProductsPayload>('products_page_1');
  if (!payload || !Array.isArray(payload.products) || typeof payload.savedAt !== 'number') {
    return null;
  }
  return payload;
}

export async function writeCachedProducts(
  products: Product[],
  hasMore: boolean,
  catalogVersion?: number,
): Promise<void> {
  await idbSet<CachedProductsPayload>('products_page_1', {
    products,
    hasMore,
    catalogVersion,
    savedAt: Date.now(),
  });
}

export async function clearCachedProducts(): Promise<void> {
  await idbDelete('products_page_1');
}

export async function readCachedStoreConfig(): Promise<CachedConfigPayload | null> {
  const payload = await idbGet<CachedConfigPayload>('store_config_main');
  if (!payload || !payload.config || typeof payload.savedAt !== 'number') {
    return null;
  }
  return payload;
}

export async function writeCachedStoreConfig(config: StoreConfig): Promise<void> {
  await idbSet<CachedConfigPayload>('store_config_main', {
    config,
    savedAt: Date.now(),
  });
}

export async function clearCachedStoreConfig(): Promise<void> {
  await idbDelete('store_config_main');
}

export async function readCachedProductMedia(
  productId: string,
): Promise<CachedProductMediaPayload | null> {
  if (!productId) return null;
  const payload = await idbGet<CachedProductMediaPayload>(`product_media_${productId}`);
  if (!payload || !payload.media || typeof payload.savedAt !== 'number') {
    return null;
  }
  return payload;
}

export async function writeCachedProductMedia(
  productId: string,
  media: ProductMedia,
  productUpdatedAtMs?: number,
): Promise<void> {
  if (!productId) return;
  await idbSet<CachedProductMediaPayload>(`product_media_${productId}`, {
    media,
    productUpdatedAtMs,
    savedAt: Date.now(),
  });
}

export async function deleteCachedProductMedia(productId: string): Promise<void> {
  if (!productId) return;
  await idbDelete(`product_media_${productId}`);
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err) return false;
  const code =
    typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    code === 'resource-exhausted' ||
    lower.includes('resource-exhausted') ||
    lower.includes('quota exceeded') ||
    lower.includes('quota limit exceeded')
  );
}
