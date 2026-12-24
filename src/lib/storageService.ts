import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import { isFirebaseConfigured, storage } from './firebase';
import type { AppLanguage } from '../types/vesquex';
import { sanitizeDocId } from '../utils/commerce';
import { compressProductImageFile, compressProductImageToBlob } from '../utils/imageProcessing';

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
}

export async function uploadProductImageToStorage(
  file: File,
  productIdHint: string,
  options: ProductImageUploadOptions = {},
): Promise<ProductImageUploadResult> {
  const lang = options.lang ?? 'mn';
  const maxCharsFallback = options.maxCharsFallback ?? 125000;
  const maxDimensionFallback = options.maxDimensionFallback ?? 880;

  if (isFirebaseConfigured) {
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
      const storageRef = ref(storage, path);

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
          reject(new Error('Storage upload timed out'));
        }, 6500);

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
      return { url, path };
    } catch {
      // Fall back to compressed inline Data URL below so uploads never fail when Storage bucket isn't enabled
    }
  }

  options.onProgress?.(55);
  const dataUrl = await compressProductImageFile(file, {
    maxChars: maxCharsFallback,
    maxDimension: maxDimensionFallback,
    removeBackground: options.removeBackground,
    bgTolerance: options.bgTolerance,
    lang,
  });
  options.onProgress?.(100);
  return { url: dataUrl, path: '' };
}

export async function deleteProductImageByUrl(url: string | undefined): Promise<void> {
  if (!url || !isFirebaseConfigured) return;
  const isStorageUrl =
    url.includes('firebasestorage.googleapis.com') || url.includes('.firebasestorage.app');
  if (!isStorageUrl) return;
  try {
    const fileRef = ref(storage, url);
    await deleteObject(fileRef);
  } catch {
    // Best-effort cleanup so failed deletes never block product edits
  }
}
