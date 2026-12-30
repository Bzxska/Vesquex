import type { AppLanguage } from '../types/vesquex';

export interface ImageCompressOptions {
  maxChars: number;
  removeBackground?: boolean;
  bgTolerance?: number;
  maxDimension?: number;
  lang?: AppLanguage;
}

function loadImageElement(src: string, lang: AppLanguage = 'mn'): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error(lang === 'en' ? 'Failed to load selected image.' : 'Зургийг уншиж чадсангүй.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File, lang: AppLanguage = 'mn'): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () =>
      reject(new Error(lang === 'en' ? 'Failed to read file.' : 'Файлыг унших явцад алдаа гарлаа.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Edge-seeded flood-fill background removal:
 * Samples the 4 image corners as background seed colors and runs BFS from all perimeter pixels,
 * setting connected pixels within Euclidean RGB tolerance to alpha = 0.
 */
function applyEdgeFloodFillBackgroundRemoval(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  tolerance = 36,
): void {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  const getPixel = (x: number, y: number): [number, number, number] => {
    const idx = (y * width + x) * 4;
    return [data[idx], data[idx + 1], data[idx + 2]];
  };

  const corners: [number, number, number][] = [
    getPixel(0, 0),
    getPixel(width - 1, 0),
    getPixel(0, height - 1),
    getPixel(width - 1, height - 1),
  ];

  const avgBg: [number, number, number] = [
    Math.round(corners.reduce((s, c) => s + c[0], 0) / 4),
    Math.round(corners.reduce((s, c) => s + c[1], 0) / 4),
    Math.round(corners.reduce((s, c) => s + c[2], 0) / 4),
  ];

  const tolSq = tolerance * tolerance * 3;
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const matchesBg = (idx4: number): boolean => {
    const dr = data[idx4] - avgBg[0];
    const dg = data[idx4 + 1] - avgBg[1];
    const db = data[idx4 + 2] - avgBg[2];
    return dr * dr + dg * dg + db * db <= tolSq;
  };

  const enqueue = (x: number, y: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const pos = y * width + x;
    if (visited[pos]) return;
    visited[pos] = 1;
    if (matchesBg(pos * 4)) {
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < width; x++) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    data[pos * 4 + 3] = 0;
    const x = pos % width;
    const y = (pos - x) / width;
    enqueue(x + 1, y);
    enqueue(x - 1, y);
    enqueue(x, y + 1);
    enqueue(x, y - 1);
  }

  ctx.putImageData(imageData, 0, 0);
}

/**
 * Compresses an uploaded image file to a Data URI strictly <= options.maxChars
 * (135,000 for primary image, 120,000 for gallery images).
 */
export async function compressProductImageFile(
  file: File,
  options: ImageCompressOptions,
): Promise<string> {
  const lang = options.lang ?? 'mn';
  const rawUrl = await readFileAsDataUrl(file, lang);
  const img = await loadImageElement(rawUrl, lang);

  const maxChars = options.maxChars;
  let targetDim = options.maxDimension ?? 900;
  const mimeCandidates = options.removeBackground
    ? ['image/webp', 'image/png']
    : ['image/webp', 'image/jpeg'];

  for (let pass = 0; pass < 6; pass++) {
    const scale = Math.min(1, targetDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error(
        lang === 'en' ? 'Canvas 2D context unavailable.' : 'Canvas 2D контекст үүсгэж чадсангүй.',
      );
    }

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    if (options.removeBackground) {
      applyEdgeFloodFillBackgroundRemoval(ctx, width, height, options.bgTolerance ?? 36);
    }

    for (const mime of mimeCandidates) {
      for (const quality of [0.84, 0.72, 0.6, 0.48, 0.36]) {
        const encoded = canvas.toDataURL(mime, quality);
        if (encoded.length <= maxChars) {
          return encoded;
        }
      }
    }

    targetDim = Math.round(targetDim * 0.75);
  }

  throw new Error(
    lang === 'en'
      ? `Unable to compress image under ${maxChars.toLocaleString()} characters.`
      : `Зургийг ${maxChars.toLocaleString()} тэмдэгтээс бага хэмжээтэй шахаж чадсангүй.`,
  );
}

/**
 * Re-compresses an existing data:image/... URI into a compact WebP/JPEG data URI
 * strictly <= maxChars to dramatically cut Firestore Enterprise 4 KiB read-unit consumption.
 */
export async function recompressDataUrlImage(
  dataUrl: string,
  options: { maxChars: number; maxDimension?: number; lang?: AppLanguage },
): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/') || dataUrl.length <= options.maxChars) {
    return dataUrl;
  }
  const lang = options.lang ?? 'mn';
  const img = await loadImageElement(dataUrl, lang);
  let targetDim = options.maxDimension ?? 720;
  const preserveAlpha = dataUrl.startsWith('data:image/png') || dataUrl.startsWith('data:image/webp');
  const mimeCandidates = preserveAlpha ? ['image/webp', 'image/jpeg'] : ['image/webp', 'image/jpeg'];

  for (let pass = 0; pass < 6; pass++) {
    const scale = Math.min(1, targetDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const mime of mimeCandidates) {
      for (const quality of [0.76, 0.66, 0.56, 0.46, 0.36]) {
        const encoded = canvas.toDataURL(mime, quality);
        if (encoded.length <= options.maxChars && encoded.length < dataUrl.length) {
          return encoded;
        }
      }
    }

    targetDim = Math.round(targetDim * 0.78);
  }

  return dataUrl;
}

export interface ImageBlobCompressOptions {
  maxBytes?: number;
  maxDimension?: number;
  removeBackground?: boolean;
  bgTolerance?: number;
  lang?: AppLanguage;
}

export interface CompressedImageBlobResult {
  blob: Blob;
  contentType: string;
  extension: string;
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), mime, quality);
  });
}

export async function compressProductImageToBlob(
  file: File,
  options: ImageBlobCompressOptions = {},
): Promise<CompressedImageBlobResult> {
  const lang = options.lang ?? 'mn';
  const rawUrl = await readFileAsDataUrl(file, lang);
  const img = await loadImageElement(rawUrl, lang);

  const maxBytes = options.maxBytes ?? 450 * 1024;
  let targetDim = options.maxDimension ?? 1400;
  const mimeCandidates = options.removeBackground
    ? ['image/webp', 'image/png']
    : ['image/webp', 'image/jpeg'];

  for (let pass = 0; pass < 5; pass++) {
    const scale = Math.min(1, targetDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error(
        lang === 'en' ? 'Canvas 2D context unavailable.' : 'Canvas 2D контекст үүсгэж чадсангүй.',
      );
    }

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    if (options.removeBackground) {
      applyEdgeFloodFillBackgroundRemoval(ctx, width, height, options.bgTolerance ?? 36);
    }

    for (const mime of mimeCandidates) {
      for (const quality of [0.88, 0.78, 0.68, 0.56]) {
        const blob = await canvasToBlob(canvas, mime, quality);
        if (blob && blob.size <= maxBytes) {
          const actualMime = blob.type || mime;
          const ext = actualMime.includes('webp')
            ? 'webp'
            : actualMime.includes('png')
              ? 'png'
              : 'jpg';
          return { blob, contentType: actualMime, extension: ext };
        }
      }
    }

    targetDim = Math.round(targetDim * 0.78);
  }

  throw new Error(
    lang === 'en'
      ? 'Unable to optimize image under upload size limit.'
      : 'Зургийг хадгалах хэмжээнд багтаан оновчилж чадсангүй.',
  );
}
