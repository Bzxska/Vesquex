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
  lang?: AppLanguage;
  onProgress?: (percent: number) => void;
}

export interface ProductImageUploadResult {
  url: string;
  path: string;
}

function formatStorageError(err: unknown, lang: AppLanguage): Error {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const msg = err instanceof Error ? err.message : String(err);

  if (code === 'storage/unauthorized' || code === 'storage/unauthenticated') {
    return new Error(
      lang === 'en'
        ? 'Firebase Storage permission denied. Ensure Firebase Storage is enabled and storage.rules are deployed in Firebase Console.'
        : 'Firebase Storage зөвшөөрөлгүй байна. Firebase Console дээр Storage-г идэвхжүүлж storage.rules-г байршуулна уу.',
    );
  }
  if (
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    msg.toLowerCase().includes('bucket')
  ) {
    return new Error(
      lang === 'en'
        ? 'Firebase Storage bucket not initialized yet. Activate Storage in Firebase Console for this project.'
        : 'Firebase Storage bucket идэвхжээгүй байна. Firebase Console дээр Storage цэс рүү орж идэвхжүүлнэ уу.',
    );
  }
  return new Error(
    lang === 'en'
      ? `Image upload failed (${code || 'error'}): ${msg}`
      : `Зураг байршуулж чадсангүй (${code || 'алдаа'}): ${msg}`,
  );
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
        ? 'Firebase is not configured for cloud image uploads.'
        : 'Зураг байршуулах Firebase тохиргоо идэвхгүй байна.',
    );
  }

  const { blob, contentType, extension } = await compressProductImageToBlob(file, {
    maxBytes: 600 * 1024,
    maxDimension: 1400,
    removeBackground: options.removeBackground,
    bgTolerance: options.bgTolerance,
    lang,
  });

  const folder = sanitizeDocId(productIdHint || 'draft');
  const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `products/${folder}/${uniqueSuffix}.${extension}`;
  const storageRef = ref(storage, path);

  try {
    await new Promise<void>((resolve, reject) => {
      const task = uploadBytesResumable(storageRef, blob, {
        contentType,
        cacheControl: 'public,max-age=31536000,immutable',
      });
      task.on(
        'state_changed',
        (snapshot) => {
          if (snapshot.totalBytes > 0) {
            const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
            options.onProgress?.(pct);
          }
        },
        (err) => reject(err),
        () => {
          options.onProgress?.(100);
          resolve();
        },
      );
    });

    const url = await getDownloadURL(storageRef);
    return { url, path };
  } catch (error) {
    throw formatStorageError(error, lang);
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
