import {
  deleteObject,
  getDownloadURL,
  getStorage,
  ref,
  uploadBytesResumable,
  type FirebaseStorage,
} from 'firebase/storage';
import { app, firebaseConfig, isFirebaseConfigured } from './firebase';
import type { AppLanguage } from '../types/vesquex';
import { sanitizeDocId } from '../utils/commerce';
import { compressProductImageFile, compressProductImageToBlob } from '../utils/imageProcessing';

let cachedStorage: FirebaseStorage | null = null;
function getStorageInstance(): FirebaseStorage {
  if (!cachedStorage) {
    cachedStorage = firebaseConfig.storageBucket
      ? getStorage(app, `gs://${firebaseConfig.storageBucket.replace(/^gs:\/\//, '')}`)
      : getStorage(app);
  }
  return cachedStorage;
}

export interface ProductImageUploadOptions {
  removeBackground?: boolean;
  bgTolerance?: number;
  maxCharsFallback?: number;
  maxDimensionFallback?: number;
  lang?: AppLanguage;
  onProgress?: (percent: number) => void;
}

export interface ProductImageUploadResult {
  url: string;
  path: string;
  usedInlineFallback?: boolean;
}

function getStorageErrorCode(err: unknown): string {
  return err && typeof err === 'object' && 'code' in err
    ? String((err as { code?: unknown }).code ?? '')
    : '';
}

function shouldFallbackInline(err: unknown): boolean {
  const code = getStorageErrorCode(err);
  const msg = err instanceof Error ? err.message : '';
  return (
    code === 'storage/unknown' ||
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    code === 'storage/retry-limit-exceeded' ||
    msg === 'STORAGE_TIMEOUT'
  );
}

function formatStorageUploadError(err: unknown, lang: AppLanguage): string {
  const code = getStorageErrorCode(err);
  const msg = err instanceof Error ? err.message : '';

  if (code === 'storage/unauthorized' || code === 'storage/unauthenticated') {
    return lang === 'en'
      ? 'Upload permission denied by Firebase Storage rules. Make sure you are signed in as a verified admin.'
      : 'Firebase Storage зөвшөөрөл татгалзлаа. Баталгаажсан админ эрхээр нэвтэрсэн эсэхээ шалгана уу.';
  }
  if (code === 'storage/quota-exceeded') {
    return lang === 'en'
      ? 'Firebase Storage quota exceeded. Please check your Storage usage in Firebase Console.'
      : 'Firebase Storage-н хязгаар дүүрсэн байна. Firebase Console дээрх хэрэглээгээ шалгана уу.';
  }
  return lang === 'en'
    ? `Image upload failed${msg ? `: ${msg}` : '.'}`
    : `Зураг байршуулж чадсангүй${msg ? `: ${msg}` : '.'}`;
}

const USE_FIREBASE_STORAGE =
  String(
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_ENABLE_FIREBASE_STORAGE ?? '',
  ).toLowerCase() === 'true';

// Tracks whether Storage returned bucket-not-found/unknown in this session to avoid repeated wait delays.
let sessionStorageUnavailable = false;

export async function uploadProductImageToStorage(
  file: File,
  productIdHint: string,
  options: ProductImageUploadOptions = {},
): Promise<ProductImageUploadResult> {
  const lang = options.lang ?? 'mn';
  const maxCharsFallback = options.maxCharsFallback ?? 125000;
  const maxDimensionFallback = options.maxDimensionFallback ?? 880;

  if (USE_FIREBASE_STORAGE && isFirebaseConfigured && !sessionStorageUnavailable) {
    try {
      const { blob, contentType, extension } = await compressProductImageToBlob(file, {
        maxBytes: 450 * 1024,
        maxDimension: 1200,
        removeBackground: options.removeBackground,
        bgTolerance: options.bgTolerance,
        lang,
      });

      const folder = sanitizeDocId(productIdHint || 'draft');
      const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const path = `products/${folder}/${uniqueSuffix}.${extension}`;
      const storageRef = ref(getStorageInstance(), path);

      await new Promise<void>((resolve, reject) => {
        const task = uploadBytesResumable(storageRef, blob, {
          contentType,
          cacheControl: 'public,max-age=31536000,immutable',
        });
        const timeoutId = window.setTimeout(() => {
          try {
            task.cancel();
          } catch {
            // Ignore cancel error
          }
          reject(new Error('STORAGE_TIMEOUT'));
        }, 8000);

        task.on(
          'state_changed',
          (snapshot) => {
            if (snapshot.totalBytes > 0) {
              const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
              options.onProgress?.(pct);
            }
          },
          (err) => {
            window.clearTimeout(timeoutId);
            reject(err);
          },
          () => {
            window.clearTimeout(timeoutId);
            options.onProgress?.(100);
            resolve();
          },
        );
      });

      const url = await getDownloadURL(storageRef);
      return { url, path, usedInlineFallback: false };
    } catch (err) {
      if (!shouldFallbackInline(err)) {
        throw new Error(formatStorageUploadError(err, lang));
      }
      const code = getStorageErrorCode(err);
      if (
        code === 'storage/unknown' ||
        code === 'storage/bucket-not-found' ||
        code === 'storage/project-not-found'
      ) {
        sessionStorageUnavailable = true;
      }
    }
  }

  options.onProgress?.(45);
  const dataUrl = await compressProductImageFile(file, {
    maxChars: maxCharsFallback,
    maxDimension: maxDimensionFallback,
    removeBackground: options.removeBackground,
    bgTolerance: options.bgTolerance,
    lang,
  });
  options.onProgress?.(100);
  return { url: dataUrl, path: '', usedInlineFallback: true };
}

export async function deleteProductImageByUrl(url: string | undefined): Promise<void> {
  if (!url || !isFirebaseConfigured) return;
  const isStorageUrl =
    url.includes('firebasestorage.googleapis.com') || url.includes('.firebasestorage.app');
  if (!isStorageUrl) return;
  try {
    const fileRef = ref(getStorageInstance(), url);
    await deleteObject(fileRef);
  } catch {
    // Best-effort cleanup so failed deletes never block product edits
  }
}
