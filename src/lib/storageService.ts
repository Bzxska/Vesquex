import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import { isFirebaseConfigured, storage } from './firebase';
import type { AppLanguage } from '../types/vesquex';
import { sanitizeDocId } from '../utils/commerce';
import { compressProductImageToBlob } from '../utils/imageProcessing';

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

function formatStorageUploadError(err: unknown, lang: AppLanguage): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
  const msg = err instanceof Error ? err.message : '';

  if (msg === 'STORAGE_TIMEOUT' || code === 'storage/retry-limit-exceeded') {
    return lang === 'en'
      ? 'Image upload timed out. Check your internet connection or paste a direct image URL.'
      : 'Зураг байршуулах хугацаа дууслаа. Интернэт холболтоо шалгах эсвэл зургийн URL оруулна уу.';
  }
  if (code === 'storage/unauthorized' || code === 'storage/unauthenticated') {
    return lang === 'en'
      ? 'Upload permission denied by Firebase Storage rules. Make sure you are signed in as a verified admin.'
      : 'Firebase Storage зөвшөөрөл татгалзлаа. Баталгаажсан админ эрхээр нэвтэрсэн эсэхээ шалгана уу.';
  }
  if (code === 'storage/bucket-not-found' || code === 'storage/project-not-found') {
    return lang === 'en'
      ? 'Firebase Storage bucket is not enabled yet. Enable Storage in Firebase Console or paste a direct image URL.'
      : 'Firebase Storage идэвхжээгүй байна. Firebase Console дээр Storage-г идэвхжүүлэх эсвэл зургийн URL оруулна уу.';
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

export async function uploadProductImageToStorage(
  file: File,
  productIdHint: string,
  options: ProductImageUploadOptions = {},
): Promise<ProductImageUploadResult> {
  const lang = options.lang ?? 'mn';

  if (!isFirebaseConfigured) {
    throw new Error(
      lang === 'en'
        ? 'Firebase Storage is not configured. Paste a direct image URL instead.'
        : 'Firebase Storage тохируулагдаагүй байна. Зургийн шууд URL оруулна уу.',
    );
  }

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
        reject(new Error('STORAGE_TIMEOUT'));
      }, 30000);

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
  } catch (err) {
    throw new Error(formatStorageUploadError(err, lang));
  }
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
