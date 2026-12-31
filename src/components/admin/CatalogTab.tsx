import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowUp, Calendar, Check, Plus, RefreshCw, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  deleteProductAdmin,
  deleteProductCostAdmin,
  fetchProductMediaCached,
  mergeProductWithMedia,
  saveProductAdmin,
  saveProductCostAdmin,
  saveStoreConfigAdmin,
  updateProductFlagsAdmin,
} from '../../lib/firestoreService';
import { deleteProductImageByUrl, uploadProductImageToStorage } from '../../lib/storageService';
import type {
  BottomSizeRow,
  CustomSizeChart,
  Product,
  ProductColorVariant,
  TopSizeRow,
} from '../../types/vesquex';
import { formatMnt, getProductColorOptions, sanitizeDocId } from '../../utils/commerce';
import { recompressDataUrlImage } from '../../utils/imageProcessing';
import { normalizeCustomSizeChartData } from '../../utils/sizing';
import { formatLocalizedDateTime, tx } from '../../utils/i18n';
import { GarmentVisual } from '../GarmentVisual';
import { renderCategoryLabel } from '../CategoryLabel';

function toDatetimeLocal(ms: number | undefined): string {
  if (!ms || !Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function createBlankProduct(nextOrder: number, defaultCategory: string): Product {
  return {
    id: '',
    name: '',
    sku: '',
    category: defaultCategory || 'Hoodies',
    price: 0,
    description: '',
    fabricSpec: '',
    motifType: 'spike',
    garmentType: 'hoodie',
    sizes: [],
    colors: [],
    sizeStock: {},
    stock: 0,
    active: true,
    featured: false,
    displayOrder: nextOrder,
    dropTag: '',
    imageUrl: '',
    galleryUrls: [],
  };
}

export function CatalogTab() {
  const {
    lang,
    nowMs,
    products,
    hasMoreProducts,
    loadingMoreProducts,
    loadMoreProducts,
    refreshCatalog,
    productCosts,
    usingSeedFallback,
    storeConfig,
    canEditAdmin,
  } = useStore();
  const [editing, setEditing] = useState<Product | null>(null);
  const [priceDraft, setPriceDraft] = useState('');
  const [costPriceDraft, setCostPriceDraft] = useState('');
  const [sizesInput, setSizesInput] = useState('');
  const [removeBg, setRemoveBg] = useState(false);
  const [useCustomChart, setUseCustomChart] = useState(false);
  const [primaryUploadPct, setPrimaryUploadPct] = useState<number | null>(null);
  const [hoverUploadPct, setHoverUploadPct] = useState<number | null>(null);
  const [variantUploadIdx, setVariantUploadIdx] = useState<number | null>(null);
  const [pendingDeleteUrls, setPendingDeleteUrls] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [loadingExternalMedia, setLoadingExternalMedia] = useState(false);
  const [optimizingPhotos, setOptimizingPhotos] = useState(false);
  const [refreshingCatalog, setRefreshingCatalog] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [modalFeedback, setModalFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const editorSessionRef = useRef(0);

  // Category CRUD state
  const [newCatLabel, setNewCatLabel] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatLabel, setEditingCatLabel] = useState('');

  const getCategoryLabel = (catId: string) =>
    storeConfig.categories.find((c) => c.id === catId)?.label ?? catId;

  const openEditor = (p: Product | null) => {
    const sessionId = ++editorSessionRef.current;
    const target = p
      ? {
          ...p,
          colors: p.colors ? p.colors.map((c) => ({ ...c })) : [],
          sizeStock: p.sizeStock ? { ...p.sizeStock } : undefined,
          galleryUrls: p.galleryUrls ? [...p.galleryUrls] : [],
          customSizeChart: p.customSizeChart
            ? (() => {
                const normalized =
                  p.customSizeChart.mode === 'custom'
                    ? normalizeCustomSizeChartData(
                        p.customSizeChart.columns,
                        p.customSizeChart.rows,
                      )
                    : undefined;
                return {
                  ...p.customSizeChart,
                  columns: normalized
                    ? [...normalized.columns]
                    : p.customSizeChart.columns
                      ? [...p.customSizeChart.columns]
                      : undefined,
                  rows: normalized
                    ? normalized.rows.map((r) => ({ ...r, values: [...r.values] }))
                    : p.customSizeChart.rows
                      ? p.customSizeChart.rows.map((r) => ({ ...r, values: [...r.values] }))
                      : undefined,
                  tops: p.customSizeChart.tops?.map((r) => ({ ...r })),
                  bottoms: p.customSizeChart.bottoms?.map((r) => ({ ...r })),
                };
              })()
            : undefined,
        }
      : createBlankProduct(
          products.length + 1,
          storeConfig.categories[0]?.id || 'Hoodies',
        );
    setEditing(target);
    setPriceDraft(p ? String(p.price) : '');
    setCostPriceDraft(
      target.id && Object.prototype.hasOwnProperty.call(productCosts, target.id)
        ? String(productCosts[target.id])
        : '',
    );
    setSizesInput(target.sizes.join(', '));
    setUseCustomChart(Boolean(target.customSizeChart));
    setPrimaryUploadPct(null);
    setHoverUploadPct(null);
    setVariantUploadIdx(null);
    setPendingDeleteUrls([]);
    setModalFeedback(null);
    setFeedback(null);

    if (p && p.hasExternalMedia) {
      setLoadingExternalMedia(true);
      void fetchProductMediaCached(p.id, p.updatedAtMs)
        .then((media) => {
          if (editorSessionRef.current !== sessionId || !media) return;
          setEditing((prev) => (prev && prev.id === p.id ? mergeProductWithMedia(prev, media) : prev));
        })
        .finally(() => {
          if (editorSessionRef.current === sessionId) {
            setLoadingExternalMedia(false);
          }
        });
    } else {
      setLoadingExternalMedia(false);
    }
  };

  const handleSizesInputChange = (val: string) => {
    setSizesInput(val);
    if (!editing) return;
    const nextSizes = val
      .split(',')
      .map((s) => s.trim().slice(0, 16))
      .filter(Boolean)
      .slice(0, 10);
    const nextSizeStock: Record<string, number> = {};
    for (const sz of nextSizes) {
      nextSizeStock[sz] = editing.sizeStock?.[sz] ?? 0;
    }
    setEditing({ ...editing, sizes: nextSizes, sizeStock: nextSizeStock });
  };

  const handlePrimaryImageUpload = async (file: File | undefined) => {
    if (!file || !editing) return;
    const productIdHint = editing.id || sanitizeDocId(editing.name || 'product');
    setPrimaryUploadPct(10);
    setModalFeedback(null);
    try {
      const prevUrl = editing.imageUrl;
      const result = await uploadProductImageToStorage(file, productIdHint, {
        removeBackground: removeBg,
        maxCharsFallback: 48000,
        maxDimensionFallback: 720,
        lang,
        onProgress: (pct) => setPrimaryUploadPct(pct),
      });
      if (prevUrl && prevUrl !== result.url) {
        setPendingDeleteUrls((prev) => [...prev, prevUrl]);
      }
      setEditing((prev) => (prev ? { ...prev, imageUrl: result.url } : prev));
      setModalFeedback({
        type: 'success',
        text: tx(lang, 'Үндсэн зураг амжилттай байршлаа.', 'Primary image uploaded successfully.'),
      });
    } catch (err: unknown) {
      setModalFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : tx(lang, 'Зураг байршуулахад алдаа гарлаа.', 'Image upload failed.'),
      });
    } finally {
      setPrimaryUploadPct(null);
    }
  };

  const handleHoverImageUpload = async (file: File | undefined) => {
    if (!file || !editing) return;
    const productIdHint = editing.id || sanitizeDocId(editing.name || 'product');
    setHoverUploadPct(10);
    setModalFeedback(null);
    try {
      const prevUrl = editing.hoverImageUrl;
      const result = await uploadProductImageToStorage(file, productIdHint, {
        removeBackground: removeBg,
        maxCharsFallback: 42000,
        maxDimensionFallback: 680,
        lang,
        onProgress: (pct) => setHoverUploadPct(pct),
      });
      if (prevUrl && prevUrl !== result.url) {
        setPendingDeleteUrls((prev) => [...prev, prevUrl]);
      }
      setEditing((prev) => (prev ? { ...prev, hoverImageUrl: result.url } : prev));
      setModalFeedback({
        type: 'success',
        text: tx(lang, 'Hover зураг амжилттай байршлаа.', 'Hover image uploaded successfully.'),
      });
    } catch (err: unknown) {
      setModalFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : tx(lang, 'Зураг байршуулахад алдаа гарлаа.', 'Upload failed.'),
      });
    } finally {
      setHoverUploadPct(null);
    }
  };

  const handleVariantImageUpload = async (variantIdx: number, file: File | undefined) => {
    if (!file || !editing) return;
    const productIdHint = editing.id || sanitizeDocId(editing.name || 'product');
    setVariantUploadIdx(variantIdx);
    setModalFeedback(null);
    try {
      const result = await uploadProductImageToStorage(file, productIdHint, {
        removeBackground: removeBg,
        maxCharsFallback: 36000,
        maxDimensionFallback: 600,
        lang,
      });
      setEditing((prev) => {
        if (!prev || !prev.colors) return prev;
        const next = prev.colors.map((c, i) =>
          i === variantIdx ? { ...c, imageUrl: result.url } : c,
        );
        return { ...prev, colors: next };
      });
      setModalFeedback({
        type: 'success',
        text: tx(lang, 'Өнгөний зураг амжилттай байршлаа.', 'Color variant photo uploaded successfully.'),
      });
    } catch (err: unknown) {
      setModalFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : tx(lang, 'Өнгөний зураг байршуулахад алдаа гарлаа.', 'Variant image upload failed.'),
      });
    } finally {
      setVariantUploadIdx(null);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditAdmin || !editing) return;
    const cleanName = editing.name.trim();
    const existingSku = (editing.sku ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const cleanSku =
      existingSku.length >= 2
        ? existingSku
        : `VSQ-${Date.now().toString(36).toUpperCase().slice(-6)}${Math.random().toString(36).toUpperCase().slice(2, 4)}`;
    const cleanFabric = editing.fabricSpec.trim();

    if (cleanName.length < 2) {
      setModalFeedback({
        type: 'error',
        text: tx(
          lang,
          'Бүтээгдэхүүний нэрийг дор хаяж 2 тэмдэгтээр оруулна уу.',
          'Please enter a product name (at least 2 characters).',
        ),
      });
      return;
    }
    if (cleanFabric.length < 2) {
      setModalFeedback({
        type: 'error',
        text: tx(
          lang,
          'Даавууны үзүүлэлтийг дор хаяж 2 тэмдэгтээр оруулна уу.',
          'Please enter a fabric specification (at least 2 characters).',
        ),
      });
      return;
    }
    const parsedPrice = priceDraft.trim() === '' ? NaN : Number(priceDraft);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setModalFeedback({
        type: 'error',
        text: tx(lang, 'Зарах үнэ 0 эсвэл түүнээс дээш тоо байх ёстой.', 'Selling price must be 0 or greater.'),
      });
      return;
    }

    if (editing.sizes.length === 0) {
      setModalFeedback({
        type: 'error',
        text: tx(
          lang,
          'Дор хаяж 1 хэмжээ оруулна уу (таслалаар тусгаарлаж бичнэ).',
          'Please enter at least 1 size (comma-separated).',
        ),
      });
      return;
    }

    if (loadingExternalMedia) return;

    // Primary photo lives on /products/{id}; hover + gallery + color photos live on /productMedia/{id} (1 MiB doc limit each)
    const primarySize = editing.imageUrl?.length ?? 0;
    const externalMediaSize =
      (editing.hoverImageUrl?.length ?? 0) +
      (editing.galleryUrls ?? []).reduce((sum, u) => sum + (u?.length ?? 0), 0) +
      (editing.colors ?? []).reduce((sum, c) => sum + (c.imageUrl?.length ?? 0), 0);
    if (primarySize > 450000 || externalMediaSize > 880000) {
      setModalFeedback({
        type: 'error',
        text: tx(
          lang,
          'Оруулсан зургуудын нийт хэмжээ хэт том байна. Зарим өнгөний зургийг хасах эсвэл гадаад URL ашиглана уу.',
          'Total uploaded image size exceeds database document limit. Remove some color photos or use image URLs.',
        ),
      });
      return;
    }

    setSaving(true);
    setModalFeedback(null);
    setFeedback(null);
    try {
      const payload: Omit<Product, 'createdAtMs' | 'updatedAtMs'> = {
        ...editing,
        name: cleanName,
        sku: cleanSku,
        price: parsedPrice,
        fabricSpec: cleanFabric,
        id: editing.id || sanitizeDocId(`${cleanSku}-${cleanName}`),
        customSizeChart: useCustomChart ? editing.customSizeChart : undefined,
      };
      const savedId = await saveProductAdmin(payload, usingSeedFallback);
      const trimmedCost = costPriceDraft.trim();
      if (trimmedCost !== '') {
        const parsedCost = Number(trimmedCost);
        if (Number.isFinite(parsedCost) && parsedCost >= 0) {
          await saveProductCostAdmin(savedId, Math.round(parsedCost));
        }
      }
      if (pendingDeleteUrls.length > 0) {
        const keepUrls = new Set(
          [
            payload.imageUrl,
            payload.hoverImageUrl,
            ...(payload.colors ?? []).map((c) => c.imageUrl),
          ].filter(Boolean),
        );
        const toDelete = pendingDeleteUrls.filter((u) => !keepUrls.has(u));
        await Promise.all(toDelete.map((u) => deleteProductImageByUrl(u)));
      }
      setPendingDeleteUrls([]);
      setEditing(null);
      setCostPriceDraft('');
      setModalFeedback(null);
      setFeedback(
        tx(lang, `"${payload.name}" бүтээгдэхүүн хадгалагдлаа.`, `Saved product "${payload.name}".`),
      );
    } catch (err: unknown) {
      setModalFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : tx(lang, 'Бүтээгдэхүүн хадгалахад алдаа гарлаа.', 'Failed to save product.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggle = async (product: Product, field: 'active' | 'featured') => {
    if (!canEditAdmin) return;
    try {
      if (usingSeedFallback) {
        await saveProductAdmin(
          { ...product, [field]: !product[field] },
          usingSeedFallback,
        );
      } else {
        await updateProductFlagsAdmin(product, { [field]: !product[field] });
      }
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Төлөв солиход алдаа гарлаа.', 'Toggle failed.'),
      );
    }
  };

  const handleReorderProduct = async (index: number, dir: -1 | 1) => {
    if (!canEditAdmin) return;
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= products.length) return;
    const a = products[index];
    const b = products[swapIdx];
    try {
      if (usingSeedFallback) {
        await saveProductAdmin({ ...a, displayOrder: swapIdx + 1 }, usingSeedFallback);
        await saveProductAdmin({ ...b, displayOrder: index + 1 }, false);
      } else {
        await updateProductFlagsAdmin(a, { displayOrder: swapIdx + 1 });
        await updateProductFlagsAdmin(b, { displayOrder: index + 1 });
      }
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Дараалал солиход алдаа гарлаа.', 'Reorder failed.'),
      );
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!canEditAdmin) return;
    if (products.length <= 1) {
      setFeedback(
        tx(
          lang,
          'Сүүлийн бүтээгдэхүүнийг устгах боломжгүй. Устгахын тулд дор хаяж 2 бүтээгдэхүүн байх ёстой.',
          'Cannot delete the last product. You must have at least 2 products to delete one.',
        ),
      );
      return;
    }
    try {
      await deleteProductAdmin(product.id, usingSeedFallback);
      await deleteProductCostAdmin(product.id);
      const urlsToRemove = [product.imageUrl, ...(product.galleryUrls ?? [])].filter(Boolean);
      await Promise.all(urlsToRemove.map((u) => deleteProductImageByUrl(u)));
      setFeedback(tx(lang, `"${product.name}" устгагдлаа.`, `Removed "${product.name}".`));
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Устгахад алдаа гарлаа.', 'Delete failed.'),
      );
    }
  };

  // Category CRUD (max 20)
  const handleAddCategory = async () => {
    if (!canEditAdmin) return;
    const label = newCatLabel.trim().slice(0, 60);
    if (!label) return;
    if (storeConfig.categories.length >= 20) {
      setFeedback(
        tx(lang, 'Хамгийн ихдээ 20 ангилал нэмэх боломжтой.', 'Maximum 20 categories allowed.'),
      );
      return;
    }
    const match = label.match(/\(([^)]+)\)/);
    const rawId = match ? match[1] : label;
    const baseId = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 36) || `cat-${Date.now()}`;
    let uniqueId = baseId;
    let counter = 2;
    while (storeConfig.categories.some((c) => c.id.toLowerCase() === uniqueId.toLowerCase())) {
      uniqueId = `${baseId}-${counter++}`;
    }
    try {
      await saveStoreConfigAdmin({
        ...storeConfig,
        categories: [...storeConfig.categories, { id: uniqueId, label }],
      });
      setNewCatLabel('');
      setFeedback(tx(lang, `"${label}" ангилал нэмэгдлээ.`, `Category "${label}" added.`));
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Ангилал нэмж чадсангүй.', 'Could not add category.'),
      );
    }
  };

  const handleSaveEditCategory = async (id: string) => {
    if (!canEditAdmin) return;
    const label = editingCatLabel.trim().slice(0, 60);
    if (!label) return;
    const nextCategories = storeConfig.categories.map((c) =>
      c.id === id ? { ...c, label } : c
    );
    try {
      await saveStoreConfigAdmin({
        ...storeConfig,
        categories: nextCategories,
      });
      setEditingCatId(null);
      setEditingCatLabel('');
      setFeedback(tx(lang, `Ангилал шинэчлэгдлээ.`, `Category updated.`));
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Ангилал шинэчилж чадсангүй.', 'Could not update category.'),
      );
    }
  };

  const handleMoveCategory = async (idx: number, dir: -1 | 1) => {
    if (!canEditAdmin) return;
    const next = [...storeConfig.categories];
    const swap = idx + dir;
    if (swap < 0 || swap >= next.length) return;
    [next[idx], next[swap]] = [next[swap], next[idx]];
    await saveStoreConfigAdmin({ ...storeConfig, categories: next });
  };

  const handleRemoveCategory = async (id: string) => {
    if (!canEditAdmin) return;
    if (storeConfig.categories.length <= 1) {
      setFeedback(
        tx(
          lang,
          'Сүүлийн ангиллыг устгах боломжгүй. Устгахын тулд дор хаяж 2 ангилал байх ёстой.',
          'Cannot delete the last category. You must have at least 2 categories to delete one.',
        ),
      );
      return;
    }
    await saveStoreConfigAdmin({
      ...storeConfig,
      categories: storeConfig.categories.filter((c) => c.id !== id),
    });
  };

  const productHasInlineExtraMedia = (p: Product) =>
    Boolean(
      p.hoverImageUrl ||
        (p.galleryUrls && p.galleryUrls.length > 0) ||
        (p.colors ?? []).some((c) => Boolean(c.imageUrl)),
    );

  const oversizedPhotoProductsCount = products.filter((p) => {
    const primaryBig = Boolean(p.imageUrl?.startsWith('data:image/') && p.imageUrl.length > 55000);
    return primaryBig || productHasInlineExtraMedia(p);
  }).length;

  const handleRefreshCatalog = async () => {
    if (refreshingCatalog) return;
    setRefreshingCatalog(true);
    try {
      await refreshCatalog(true);
      setFeedback(tx(lang, 'Каталогийг серверээс шинэчиллээ.', 'Refreshed catalog from server.'));
    } finally {
      setRefreshingCatalog(false);
    }
  };

  const handleOptimizeAllPhotos = async () => {
    if (!canEditAdmin || optimizingPhotos) return;
    setOptimizingPhotos(true);
    setFeedback(null);
    let updatedCount = 0;
    let savedListBytes = 0;
    try {
      for (const product of products) {
        const hasLegacyInlineMedia = productHasInlineExtraMedia(product);
        const primaryBig = Boolean(
          product.imageUrl?.startsWith('data:image/') && product.imageUrl.length > 55000,
        );
        if (!primaryBig && !hasLegacyInlineMedia) continue;

        let nextImageUrl = product.imageUrl;
        let nextHoverUrl = product.hoverImageUrl;
        let nextColors = product.colors;
        let nextGallery = product.galleryUrls;

        // If product already had external media plus an oversized primary photo, hydrate it first so saveProductAdmin preserves it
        if (product.hasExternalMedia && !hasLegacyInlineMedia) {
          const existingMedia = await fetchProductMediaCached(product.id, product.updatedAtMs);
          if (existingMedia) {
            const hydrated = mergeProductWithMedia(product, existingMedia);
            nextHoverUrl = hydrated.hoverImageUrl;
            nextColors = hydrated.colors;
            nextGallery = hydrated.galleryUrls;
          }
        }

        if (nextImageUrl?.startsWith('data:image/') && nextImageUrl.length > 55000) {
          const compact = await recompressDataUrlImage(nextImageUrl, {
            maxChars: 48000,
            maxDimension: 720,
            lang,
          });
          if (compact.length < nextImageUrl.length) {
            savedListBytes += nextImageUrl.length - compact.length;
            nextImageUrl = compact;
          }
        }

        if (hasLegacyInlineMedia) {
          savedListBytes +=
            (product.hoverImageUrl?.length ?? 0) +
            (product.galleryUrls ?? []).reduce((sum, u) => sum + u.length, 0) +
            (product.colors ?? []).reduce((sum, c) => sum + (c.imageUrl?.length ?? 0), 0);
        }

        if (nextHoverUrl?.startsWith('data:image/') && nextHoverUrl.length > 48000) {
          const compact = await recompressDataUrlImage(nextHoverUrl, {
            maxChars: 42000,
            maxDimension: 680,
            lang,
          });
          if (compact.length < nextHoverUrl.length) {
            nextHoverUrl = compact;
          }
        }

        if (nextColors && nextColors.length > 0) {
          const updatedVariants: ProductColorVariant[] = [];
          for (const variant of nextColors) {
            if (variant.imageUrl?.startsWith('data:image/') && variant.imageUrl.length > 42000) {
              const compact = await recompressDataUrlImage(variant.imageUrl, {
                maxChars: 36000,
                maxDimension: 600,
                lang,
              });
              if (compact.length < variant.imageUrl.length) {
                updatedVariants.push({ ...variant, imageUrl: compact });
                continue;
              }
            }
            updatedVariants.push(variant);
          }
          nextColors = updatedVariants;
        }

        if (nextGallery && nextGallery.length > 0) {
          const updatedGallery: string[] = [];
          for (const url of nextGallery) {
            if (url.startsWith('data:image/') && url.length > 42000) {
              const compact = await recompressDataUrlImage(url, {
                maxChars: 36000,
                maxDimension: 600,
                lang,
              });
              if (compact.length < url.length) {
                updatedGallery.push(compact);
                continue;
              }
            }
            updatedGallery.push(url);
          }
          nextGallery = updatedGallery;
        }

        await saveProductAdmin(
          {
            ...product,
            imageUrl: nextImageUrl,
            hoverImageUrl: nextHoverUrl,
            colors: nextColors,
            galleryUrls: nextGallery,
          },
          usingSeedFallback,
        );
        updatedCount += 1;
      }

      const savedKb = Math.round(savedListBytes / 1024);
      setFeedback(
        updatedCount > 0
          ? tx(
              lang,
              `${updatedCount} бүтээгдэхүүний зургийг оновчилж, нэмэлт зургуудыг тусдаа санд шилжүүлснээр каталог ачаалалтаас ~${savedKb} KB хэмнэлээ.`,
              `Optimized ${updatedCount} product(s) and moved extra photos to lazy storage, saving ~${savedKb} KB per catalog load.`,
            )
          : tx(lang, 'Бүх бүтээгдэхүүний зураг аль хэдийн оновчлогдсон байна.', 'All product photos are already optimized.'),
      );
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Зураг оновчлох үед алдаа гарлаа.', 'Photo optimization failed.'),
      );
    } finally {
      setOptimizingPhotos(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#FFFFFF]">
            {tx(lang, 'Каталог & Үлдэгдэл', 'Catalog & Stock')}
          </h2>
          <p className="text-xs text-[#9D9FAA]">
            {tx(
              lang,
              `${products.length} бүтээгдэхүүн Vesquex өгөгдлийн сантай холбоотой (кэш + хэмнэлттэй уншилт идэвхтэй).`,
              `${products.length} product(s) connected to Vesquex database (cached quota-saver active).`,
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRefreshCatalog()}
            disabled={refreshingCatalog}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0B0B10] border border-white/20 text-[#E5E7F0] hover:border-white/50 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingCatalog ? 'animate-spin' : ''}`} />
            <span>{tx(lang, 'Шинэчлэх', 'Refresh')}</span>
          </button>
          {canEditAdmin && oversizedPhotoProductsCount > 0 && (
            <button
              type="button"
              onClick={() => void handleOptimizeAllPhotos()}
              disabled={optimizingPhotos}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1B0D12] border border-[#FF4D5A]/55 text-[#FFD6DC] hover:bg-[#2A1018] hover:border-[#FF4D5A] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FF4D5A]" />
              <span>
                {optimizingPhotos
                  ? tx(lang, 'Оновчилж байна...', 'Optimizing...')
                  : tx(
                      lang,
                      `Зураг оновчлох (${oversizedPhotoProductsCount})`,
                      `Optimize Photos (${oversizedPhotoProductsCount})`,
                    )}
              </span>
            </button>
          )}
          {canEditAdmin && (
            <button
              type="button"
              onClick={() => openEditor(null)}
              className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{tx(lang, 'Шинэ бүтээгдэхүүн', 'New Product')}</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="p-3 bg-white/[0.06] border border-white/20 text-xs font-medium text-[#FFFFFF]">
          {feedback}
        </div>
      )}

      {/* Product Table */}
      <div className="y2k-space-panel border border-white/15 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#232330] bg-[#09090D] text-[#6B6C7A]">
              <th className="py-2.5 px-3">{tx(lang, 'Дараалал', 'Order')}</th>
              <th className="py-2.5 px-3">{tx(lang, 'Бүтээгдэхүүн', 'Product')}</th>
              <th className="py-2.5 px-3">{tx(lang, 'Ангилал', 'Category')}</th>
              <th className="py-2.5 px-3 text-right">{tx(lang, 'Үнэ / Ашиг', 'Price / Profit')}</th>
              <th className="py-2.5 px-3 text-right">{tx(lang, 'Үлдэгдэл', 'Stock')}</th>
              <th className="py-2.5 px-3">{tx(lang, 'Төлөв', 'Flags')}</th>
              <th className="py-2.5 px-4 text-right">{tx(lang, 'Үйлдэл', 'Actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#181822]">
            {products.map((p, idx) => (
              <tr key={p.id} className="hover:bg-[#13131B] transition-colors">
                <td className="py-2.5 px-3 text-[#9899A6]">
                  <div className="inline-flex items-center gap-1">
                    {canEditAdmin && (
                      <button
                        type="button"
                        aria-label={tx(lang, `${p.name}-г дээш зөөх`, `Move ${p.name} up`)}
                        onClick={() => void handleReorderProduct(idx, -1)}
                        className="p-1 hover:bg-[#1C1C26] hover:text-[#F2F3F7] cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                    )}
                    <span className="font-mono w-5 text-center">{p.displayOrder ?? idx + 1}</span>
                    {canEditAdmin && (
                      <button
                        type="button"
                        aria-label={tx(lang, `${p.name}-г доош зөөх`, `Move ${p.name} down`)}
                        onClick={() => void handleReorderProduct(idx, 1)}
                        className="p-1 hover:bg-[#1C1C26] hover:text-[#F2F3F7] cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </td>
                <td className="py-2.5 px-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 aspect-[4/3] bg-white border border-white/25 overflow-hidden shrink-0">
                      <GarmentVisual
                        imageUrl={p.imageUrl}
                        name={p.name}
                        sku={p.sku}
                        garmentType={p.garmentType}
                        motifType={p.motifType}
                        compact
                      />
                    </div>
                    <div>
                      <div className="font-semibold text-[#F2F3F7]">{p.name}</div>
                      {(() => {
                        const swatchList = getProductColorOptions(p);
                        if (!p.brand && swatchList.length === 0) return null;
                        return (
                          <div className="font-mono text-[11px] text-[#6B6C7A] flex items-center gap-2 mt-0.5">
                            {p.brand && <span>{p.brand}</span>}
                            {swatchList.length > 0 && (
                              <span
                                className="inline-flex items-center gap-1"
                                title={swatchList.map((c) => c.name).join(', ')}
                              >
                                {swatchList.slice(0, 6).map((c) => (
                                  <span
                                    key={c.name}
                                    className="w-2.5 h-2.5 rounded-full border border-white/30"
                                    style={{ backgroundColor: c.hex }}
                                  />
                                ))}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </td>
                <td className="py-2.5 px-3 text-[#9899A6]">{renderCategoryLabel(getCategoryLabel(p.category))}</td>
                <td className="py-2.5 px-3 font-mono text-right tabular-nums">
                  <div className="text-[#F2F3F7]">{formatMnt(p.price)}</div>
                  {Object.prototype.hasOwnProperty.call(productCosts, p.id) ? (() => {
                    const cost = productCosts[p.id];
                    const profit = Math.round(p.price) - cost;
                    const margin = p.price > 0 ? Math.round((profit / p.price) * 1000) / 10 : 0;
                    return (
                      <div className="text-[10px] mt-0.5 flex flex-col items-end gap-0.5">
                        <span className="text-[#7D7F8E]">
                          {tx(lang, 'Өртөг', 'Cost')}: {formatMnt(cost)}
                        </span>
                        <span className={profit >= 0 ? 'text-[#34D399]' : 'text-[#FF4D5E]'}>
                          {profit >= 0 ? '+' : ''}
                          {formatMnt(profit)} ({margin}%)
                        </span>
                      </div>
                    );
                  })() : (
                    <div className="text-[10px] mt-0.5 text-[#FBBF24]/80">
                      {tx(lang, 'Өртөггүй', 'No cost set')}
                    </div>
                  )}
                </td>
                <td className="py-2.5 px-3 font-mono text-right text-[#F2F3F7] tabular-nums">
                  {p.unlimitedStock ? (
                    <span
                      title={tx(lang, 'Үлдэгдэл тоогүй (хязгааргүй)', 'No stock number (unlimited)')}
                      className="text-[#9D9FAA]"
                    >
                      ∞
                    </span>
                  ) : (
                    <span className="inline-flex flex-col items-end leading-tight">
                      <span>{p.stock}</span>
                      {p.allowPreorder && (
                        <span
                          title={tx(
                            lang,
                            'Дуусахаар урьдчилсан захиалга авна',
                            'Accepts pre-orders when stock hits 0',
                          )}
                          className="text-[10px] text-[#FF8A95]"
                        >
                          PO
                        </span>
                      )}
                    </span>
                  )}
                </td>
                <td className="py-2.5 px-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!canEditAdmin}
                      onClick={() => canEditAdmin && void handleQuickToggle(p, 'active')}
                      className={`px-2 py-0.5 text-[11px] font-mono border ${
                        canEditAdmin ? 'cursor-pointer' : 'cursor-default'
                      } ${
                        p.active
                          ? 'border-[#1F4A33] bg-[#0E1A14] text-[#34D399]'
                          : 'border-[#232330] text-[#6B6C7A]'
                      }`}
                    >
                      {p.active ? tx(lang, 'Идэвхтэй', 'Active') : tx(lang, 'Нуугдсан', 'Hidden')}
                    </button>
                    <button
                      type="button"
                      disabled={!canEditAdmin}
                      onClick={() => canEditAdmin && void handleQuickToggle(p, 'featured')}
                      title={tx(lang, 'Нүүр хуудасны оддын сүлжээнд харуулах', 'Show in home stars preview')}
                      className={`px-2 py-0.5 text-[11px] font-mono border ${
                        canEditAdmin ? 'cursor-pointer' : 'cursor-default'
                      } ${
                        p.featured
                          ? 'y2k-chrome-btn border-[#FF4D5A] font-semibold'
                          : 'border-white/15 text-[#7D7F8E]'
                      }`}
                    >
                      {p.featured
                        ? tx(lang, '★ Оддын сүлжээ', '★ Stars')
                        : tx(lang, '☆ Оддын сүлжээ', '☆ Stars')}
                    </button>
                    {p.active && p.publishAtMs && p.publishAtMs > nowMs && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono border border-[#FBBF24]/45 bg-[#20190B] text-[#FBBF24]">
                        <Calendar className="w-2.5 h-2.5" />
                        {tx(lang, 'Төлөвлөгдсөн', 'Scheduled')} · {formatLocalizedDateTime(p.publishAtMs, lang)}
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-2.5 px-4 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditor(p)}
                      className="px-2.5 py-1 border border-white/20 bg-white/[0.04] text-[#FFFFFF] hover:border-[#FFFFFF] cursor-pointer"
                    >
                      {canEditAdmin ? tx(lang, 'Засах', 'Edit') : tx(lang, 'Харах', 'View')}
                    </button>
                    {canEditAdmin && (
                      <button
                        type="button"
                        disabled={products.length <= 1}
                        onClick={() => void handleDeleteProduct(p)}
                        title={
                          products.length <= 1
                            ? tx(
                                lang,
                                'Сүүлийн бүтээгдэхүүнийг устгах боломжгүй (дор хаяж 2 байж устгана)',
                                'Cannot delete the last product (need at least 2)',
                              )
                            : tx(lang, `${p.name}-г устгах`, `Delete ${p.name}`)
                        }
                        aria-label={tx(lang, `${p.name}-г устгах`, `Delete ${p.name}`)}
                        className={`p-1 ${
                          products.length <= 1
                            ? 'text-[#555766] cursor-not-allowed opacity-50'
                            : 'text-[#FF6B78] hover:bg-[#1D0E12] cursor-pointer'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {hasMoreProducts && (
        <div className="flex items-center justify-center">
          <button
            type="button"
            disabled={loadingMoreProducts}
            onClick={() => void loadMoreProducts()}
            className="px-5 py-2.5 border border-white/20 bg-white/[0.04] text-xs font-semibold text-[#FFFFFF] hover:border-[#FFFFFF] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loadingMoreProducts
              ? tx(lang, 'Нэмэлт бүтээгдэхүүн ачаалж байна...', 'Loading more products...')
              : tx(lang, 'Цааш нь нэмэлт бүтээгдэхүүн татах', 'Load More Products')}
          </button>
        </div>
      )}

      {/* Category CRUD */}
      <div className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#FFFFFF]">
            {tx(lang, 'Дэлгүүрийн ангиллууд', 'Store Categories')} ({storeConfig.categories.length}/20)
          </h3>
        </div>
        {canEditAdmin && (
          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={newCatLabel}
              onChange={(e) => setNewCatLabel(e.target.value)}
              placeholder={tx(lang, 'Шинэ ангиллын нэр', 'New category label')}
              className="flex-1 px-3 py-2 bg-[#040407] border border-white/15 text-xs text-[#FFFFFF] placeholder:text-[#686A78] focus:outline-none focus:border-[#FFFFFF]"
            />
            <button
              type="button"
              onClick={() => void handleAddCategory()}
              className="y2k-chamfer y2k-chrome-btn px-4 py-2 text-xs font-bold cursor-pointer"
            >
              {tx(lang, 'Нэмэх', 'Add')}
            </button>
          </div>
        )}
        <div className="flex flex-col divide-y divide-[#181822] border border-[#1E1E29]">
          {storeConfig.categories.map((cat, idx) => (
            <div key={cat.id} className="px-3 py-2 flex items-center justify-between text-xs bg-[#09090D]">
              {editingCatId === cat.id ? (
                <div className="flex items-center gap-2 flex-1 mr-2">
                  <input
                    type="text"
                    value={editingCatLabel}
                    onChange={(e) => setEditingCatLabel(e.target.value)}
                    className="flex-1 px-2.5 py-1 bg-[#040407] border border-white/25 text-xs text-[#FFFFFF] focus:outline-none focus:border-[#FFFFFF]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveEditCategory(cat.id)}
                    className="px-2.5 py-1 bg-white text-black font-semibold text-[11px] cursor-pointer"
                  >
                    {tx(lang, 'Хадгалах', 'Save')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(null);
                      setEditingCatLabel('');
                    }}
                    className="px-2 py-1 text-[#9899A6] hover:text-[#FFFFFF] cursor-pointer text-[11px]"
                  >
                    {tx(lang, 'Болих', 'Cancel')}
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <strong className="text-[#F2F3F7]">{renderCategoryLabel(cat.label)}</strong>
                </div>
              )}

              {canEditAdmin && editingCatId !== cat.id && (
                <div className="flex items-center gap-1 text-[#9899A6]">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(cat.id);
                      setEditingCatLabel(cat.label);
                    }}
                    className="px-2 py-1 border border-white/15 bg-white/[0.04] text-[#FFFFFF] hover:border-white/40 cursor-pointer text-[11px]"
                  >
                    {tx(lang, 'Засах', 'Edit')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleMoveCategory(idx, -1)}
                    className="p-1 hover:bg-[#1C1C26] hover:text-[#F2F3F7] cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleMoveCategory(idx, 1)}
                    className="p-1 hover:bg-[#1C1C26] hover:text-[#F2F3F7] cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={storeConfig.categories.length <= 1}
                    title={
                      storeConfig.categories.length <= 1
                        ? tx(
                            lang,
                            'Сүүлийн ангиллыг устгах боломжгүй (дор хаяж 2 байж устгана)',
                            'Cannot delete the last category (need at least 2)',
                          )
                        : tx(lang, 'Ангилал устгах', 'Delete category')
                    }
                    onClick={() => void handleRemoveCategory(cat.id)}
                    className={`p-1 ${
                      storeConfig.categories.length <= 1
                        ? 'text-[#555766] cursor-not-allowed opacity-50'
                        : 'text-[#FF4D5E] hover:bg-[#1D0E12] cursor-pointer'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Product Editor Modal (rendered in document.body portal above all nav layers) */}
      {editing &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#070709]/85 backdrop-blur-sm p-2 sm:p-6 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={tx(lang, 'Бүтээгдэхүүн засах', 'Product Editor')}
          >
            <form
              noValidate
              onSubmit={(e) => {
                if (!canEditAdmin) {
                  e.preventDefault();
                  return;
                }
                void handleSaveProduct(e);
              }}
              className="relative bg-[#0E0E14] border border-[#232330] w-full max-w-3xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 flex flex-col gap-4 text-xs text-[#F2F3F7] shadow-2xl"
            >
            <div className="flex items-center justify-between pb-3 border-b border-[#1E1E29]">
              <h3 className="font-display text-xl font-bold text-[#F2F3F7]">
                {editing.id
                  ? `${canEditAdmin ? tx(lang, 'Засах', 'Edit') : tx(lang, 'Харах', 'View')}: ${editing.name}`
                  : tx(lang, 'Шинэ бүтээгдэхүүн үүсгэх', 'Create New Product')}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 text-[#9899A6] hover:bg-[#1C1C26] hover:text-[#F2F3F7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <fieldset disabled={!canEditAdmin} className="contents">
             <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="font-semibold text-[#9899A6]">{tx(lang, 'Нэр *', 'Name *')}</span>
                <input
                  type="text"
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-[#9899A6]">{tx(lang, 'Ангилал *', 'Category *')}</span>
                <select
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                >
                  {storeConfig.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-[#9899A6]">
                  {tx(lang, 'Брэнд (Заавал биш)', 'Brand (Optional)')}
                </span>
                <input
                  type="text"
                  maxLength={40}
                  value={editing.brand || ''}
                  onChange={(e) => setEditing({ ...editing, brand: e.target.value || undefined })}
                  placeholder=""
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-[#9899A6]">
                  {tx(lang, 'Зарах үнэ (₮) *', 'Selling Price (MNT) *')}
                </span>
                <input
                  type="number"
                  min={0}
                  max={50000000}
                  required
                  value={priceDraft}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setPriceDraft(raw);
                    setEditing({ ...editing, price: raw === '' ? 0 : Number(raw) });
                  }}
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-[#9899A6]">
                  {tx(lang, 'Өмнөх / Зураастай үнэ (₮)', 'Compare-at / Previous Price (₮)')}
                </span>
                <input
                  type="number"
                  min={0}
                  max={50000000}
                  placeholder=""
                  value={editing.compareAtPrice ?? ''}
                  onChange={(e) => {
                    const val = e.target.value === '' ? undefined : Number(e.target.value);
                    setEditing({ ...editing, compareAtPrice: val });
                  }}
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-[#9899A6] flex items-center justify-between gap-2">
                  <span>{tx(lang, 'Өртөг үнэ (₮) — Зөвхөн админ', 'Cost Price (MNT) — Admin only')}</span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={50000000}
                  placeholder=""
                  value={costPriceDraft}
                  onChange={(e) => setCostPriceDraft(e.target.value)}
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#34D399]"
                />
              </label>
              <div className="sm:col-span-2 px-3 py-2.5 bg-[#070709] border border-white/10 flex flex-wrap items-center justify-between gap-2">
                {(() => {
                  const hasCost = costPriceDraft.trim() !== '' && Number.isFinite(Number(costPriceDraft));
                  if (!hasCost) {
                    return (
                      <span className="text-[11px] text-[#FBBF24]">
                        {tx(
                          lang,
                          'Өртөг үнэ оруулснаар нэгжийн ашиг болон маржин автоматаар бодогдоно. Энэ дүн хэрэглэгчдэд харагдахгүй.',
                          'Enter a cost price to automatically calculate unit profit and margin. Strictly hidden from customers.',
                        )}
                      </span>
                    );
                  }
                  const costNum = Math.max(0, Math.round(Number(costPriceDraft)));
                  const sellNum = Math.max(0, Math.round(editing.price || 0));
                  const unitProfit = sellNum - costNum;
                  const marginPct = sellNum > 0 ? Math.round((unitProfit / sellNum) * 1000) / 10 : 0;
                  return (
                    <>
                      <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono tabular-nums">
                        <span className="text-[#9899A6]">
                          {tx(lang, 'Зарах', 'Sell')}:{' '}
                          <strong className="text-[#F2F3F7]">{formatMnt(sellNum)}</strong>
                        </span>
                        <span className="text-[#9899A6]">−</span>
                        <span className="text-[#9899A6]">
                          {tx(lang, 'Өртөг', 'Cost')}:{' '}
                          <strong className="text-[#F2F3F7]">{formatMnt(costNum)}</strong>
                        </span>
                        <span className="text-[#9899A6]">=</span>
                        <span className={unitProfit >= 0 ? 'text-[#34D399]' : 'text-[#FF4D5E]'}>
                          {tx(lang, 'Ашиг / ш', 'Profit / unit')}:{' '}
                          <strong>
                            {unitProfit >= 0 ? '+' : ''}
                            {formatMnt(unitProfit)}
                          </strong>
                        </span>
                      </div>
                      <span
                        className={`text-[11px] font-mono font-semibold tabular-nums px-2 py-0.5 border ${
                          unitProfit >= 0
                            ? 'border-[#1F4A33] bg-[#0E1A14] text-[#34D399]'
                            : 'border-[#52222A] bg-[#1D0E12] text-[#FF4D5E]'
                        }`}
                      >
                        {tx(lang, 'Маржин', 'Margin')}: {marginPct}%
                      </span>
                    </>
                  );
                })()}
              </div>
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="font-semibold text-[#9899A6]">
                  {tx(lang, 'Даавууны үзүүлэлт *', 'Fabric Spec *')}
                </span>
                <input
                  type="text"
                  required
                  value={editing.fabricSpec}
                  onChange={(e) => setEditing({ ...editing, fabricSpec: e.target.value })}
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-semibold text-[#9899A6]">{tx(lang, 'Тайлбар (Заавал биш)', 'Description (Optional)')}</span>
              <textarea
                rows={3}
                maxLength={600}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
              />
            </label>

            {/* Scheduled Drop Release Timestamp */}
            <div className="p-4 bg-[#09090D] border border-[#232330] flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#F2F3F7]">
                  <Calendar className="w-3.5 h-3.5 text-[#FF6B74]" />
                  <span>{tx(lang, 'Төлөвлөсөн нээлтийн цаг (Сонголттой)', 'Scheduled Drop Release (Optional)')}</span>
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {Number.isFinite(Date.parse(storeConfig.siteContent.dropBannerTargetIso || '')) && (
                    <button
                      type="button"
                      onClick={() => {
                        const bannerMs = Date.parse(storeConfig.siteContent.dropBannerTargetIso || '');
                        if (Number.isFinite(bannerMs)) {
                          setEditing({ ...editing, publishAtMs: bannerMs });
                        }
                      }}
                      className="px-2.5 py-1 border border-white/20 bg-white/[0.04] font-mono text-[11px] text-[#FFFFFF] hover:border-[#FF4D5A] cursor-pointer"
                    >
                      {tx(lang, 'Дроп тоолууртай тааруулах', 'Sync Drop Banner')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, publishAtMs: undefined })}
                    className="px-2.5 py-1 border border-white/15 text-[11px] text-[#9D9FAA] hover:text-[#FFFFFF] cursor-pointer"
                  >
                    {tx(lang, 'Одоо нийтлэх', 'Clear Schedule')}
                  </button>
                </div>
              </div>
              <input
                type="datetime-local"
                value={toDatetimeLocal(editing.publishAtMs)}
                onChange={(e) => {
                  if (!e.target.value) {
                    setEditing({ ...editing, publishAtMs: undefined });
                    return;
                  }
                  const ms = Date.parse(e.target.value);
                  setEditing({ ...editing, publishAtMs: Number.isFinite(ms) ? ms : undefined });
                }}
                className="w-full sm:w-72 px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
              />
              <p className="text-[11px] text-[#9D9FAA]">
                {editing.publishAtMs && editing.publishAtMs > nowMs
                  ? tx(
                      lang,
                      `Энэ загвар ${formatLocalizedDateTime(editing.publishAtMs, lang)} хүртэл дэлгүүрт харагдахгүй бөгөөд захиалах боломжгүй байна.`,
                      `Hidden from customers and checkout until ${formatLocalizedDateTime(editing.publishAtMs, lang)}.`,
                    )
                  : tx(
                      lang,
                      'Хоосон үлдээвэл "Идэвхтэй" төлөвтэй үед дэлгүүрт шууд харагдана.',
                      'Leave blank to publish immediately whenever Active is enabled.',
                    )}
              </p>
            </div>

            {/* Sizes & Per-Size Stock */}
            <div className="p-4 bg-[#09090D] border border-[#232330] flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#F2F3F7]">
                  {tx(
                    lang,
                    'Хэмжээнүүд (таслалаар тусгаарлах, дээд нь 10)',
                    'Sizes (comma-separated, max 10)',
                  )}
                </span>
                <label className="inline-flex items-center gap-2 text-[11px] text-[#C8CAD6] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.unlimitedStock)}
                    onChange={(e) =>
                      setEditing({ ...editing, unlimitedStock: e.target.checked })
                    }
                    className="accent-[#34D399]"
                  />
                  <span>
                    {tx(
                      lang,
                      'Тоо заахгүй (үлдэгдэл тоо харуулахгүй)',
                      'No stock number (unlimited)',
                    )}
                  </span>
                </label>
              </div>
              <input
                type="text"
                value={sizesInput}
                onChange={(e) => handleSizesInputChange(e.target.value)}
                className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
              />
              {editing.unlimitedStock ? (
                <p className="text-[11px] text-[#34D399] bg-[#0E1A14] border border-[#1F4A33] px-3 py-2">
                  {tx(
                    lang,
                    'Хэрэглэгчдэд үлдэгдлийн тоо харагдахгүй бөгөөд зөвхөн "Бэлэн" гэж гарна. Захиалга өгөхөд үлдэгдэл хасагдахгүй.',
                    'No stock count is shown to customers—sizes simply display as "In Stock" and orders will not deduct inventory.',
                  )}
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {editing.sizes.map((sz) => (
                      <label key={sz} className="flex flex-col gap-1">
                        <span className="font-mono text-[11px] text-[#9899A6]">
                          {tx(lang, 'Үлдэгдэл', 'Stock')} ({sz})
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={100000}
                          value={editing.sizeStock?.[sz] ?? 0}
                          onChange={(e) => {
                            const next = {
                              ...(editing.sizeStock ?? {}),
                              [sz]: Math.max(0, Number(e.target.value)),
                            };
                            setEditing({ ...editing, sizeStock: next });
                          }}
                          className="px-2.5 py-1.5 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
                        />
                      </label>
                    ))}
                  </div>
                  <label className="inline-flex items-start gap-2 text-[11px] text-[#C8CAD6] cursor-pointer select-none pt-1 border-t border-white/10">
                    <input
                      type="checkbox"
                      checked={Boolean(editing.allowPreorder)}
                      onChange={(e) =>
                        setEditing({ ...editing, allowPreorder: e.target.checked })
                      }
                      className="mt-0.5 accent-[#FF4D5A]"
                    />
                    <span className="flex flex-col gap-0.5">
                      <span className="font-medium text-[#F2F3F7]">
                        {tx(
                          lang,
                          'Дуусахаар урьдчилсан захиалга авах',
                          'Allow pre-order when out of stock',
                        )}
                      </span>
                      <span className="text-[#8E90A0]">
                        {tx(
                          lang,
                          'Бэлэн үлдэгдэл 0 хүртэл хасагдаад, түүнээс хойш автоматаар урьдчилсан захиалга авна.',
                          'Orders deduct on-hand stock down to 0, then automatically accept pre-orders.',
                        )}
                      </span>
                    </span>
                  </label>
                </div>
              )}
            </div>

            {/* Color Variants */}
            <div className="p-4 bg-[#09090D] border border-[#232330] flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#F2F3F7]">
                    {tx(lang, 'Өнгөний сонголтууд (Нэмэлт өнгөнүүд)', 'Color Variants (Extra Colors)')} ({editing.colors?.length ?? 0}/12)
                  </span>
                  <p className="text-[11px] text-[#7D7F8E]">
                    {tx(
                      lang,
                      'Эдгээр нь нэмэлт өнгөний сонголтууд юм. Тус бүр дээр өнгөний нэр болон код бичнэ.',
                      'These are extra color options. Specify the color name and code for each.',
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={(editing.colors?.length ?? 0) >= 12}
                  onClick={() => {
                    const next: ProductColorVariant[] = [
                      ...(editing.colors ?? []),
                      { name: '', hex: '#0E0E12' },
                    ];
                    setEditing({ ...editing, colors: next });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 border border-white/20 bg-white/[0.04] text-[11px] text-[#FFFFFF] hover:border-[#FF4D5A] disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>{tx(lang, 'Өнгө нэмэх', 'Add Color')}</span>
                </button>
              </div>

              {(editing.colors?.length ?? 0) > 0 && (
                <div className="flex flex-col gap-3">
                  {editing.colors!.map((variant, idx) => {
                    const isDataUrl = Boolean(variant.imageUrl?.startsWith('data:'));
                    const isUploadingThis = variantUploadIdx === idx;
                    return (
                      <div
                        key={idx}
                        className="flex flex-col gap-2 border-t border-white/10 pt-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <div className="sm:col-span-6 flex items-center gap-2">
                            <input
                              type="color"
                              aria-label={tx(lang, 'Өнгө сонгогч', 'Color picker')}
                              value={/^#[0-9a-fA-F]{6}$/.test(variant.hex) ? variant.hex : '#0E0E12'}
                              onChange={(e) => {
                                const next = editing.colors!.map((c, i) =>
                                  i === idx ? { ...c, hex: e.target.value } : c,
                                );
                                setEditing({ ...editing, colors: next });
                              }}
                              className="w-8 h-8 bg-transparent border border-white/20 cursor-pointer shrink-0 p-0"
                            />
                            <input
                              type="text"
                              maxLength={32}
                              value={variant.name}
                              onChange={(e) => {
                                const next = editing.colors!.map((c, i) =>
                                  i === idx ? { ...c, name: e.target.value } : c,
                                );
                                setEditing({ ...editing, colors: next });
                              }}
                              placeholder={tx(lang, 'Өнгөний нэр', 'Color name')}
                              className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                            />
                          </div>
                          <input
                            type="text"
                            maxLength={9}
                            value={variant.hex}
                            onChange={(e) => {
                              const next = editing.colors!.map((c, i) =>
                                i === idx ? { ...c, hex: e.target.value } : c,
                              );
                              setEditing({ ...editing, colors: next });
                            }}
                            placeholder=""
                            className="sm:col-span-4 px-2.5 py-1.5 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
                          />
                          <div className="sm:col-span-2 flex justify-end">
                            <button
                              type="button"
                              aria-label={tx(lang, 'Өнгө устгах', 'Remove color')}
                              onClick={() => {
                                const next = editing.colors!.filter((_, i) => i !== idx);
                                setEditing({ ...editing, colors: next });
                              }}
                              className="p-1.5 text-[#FF6B78] hover:bg-[#1D0E12] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {variant.imageUrl && (
                            <div className="relative w-10 h-10 bg-white border border-white/25 shrink-0">
                              <img
                                src={variant.imageUrl}
                                alt={variant.name || ''}
                                className="w-full h-full object-contain"
                              />
                              <button
                                type="button"
                                title={tx(lang, 'Зураг арилгах', 'Remove photo')}
                                onClick={() => {
                                  const next = editing.colors!.map((c, i) =>
                                    i === idx ? { ...c, imageUrl: undefined } : c,
                                  );
                                  setEditing({ ...editing, colors: next });
                                }}
                                className="absolute -top-1.5 -right-1.5 bg-[#FF4D5E] text-[#040407] p-0.5 cursor-pointer"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          )}
                          <input
                            type="text"
                            value={isDataUrl ? '' : (variant.imageUrl || '')}
                            onChange={(e) => {
                              const next = editing.colors!.map((c, i) =>
                                i === idx ? { ...c, imageUrl: e.target.value || undefined } : c,
                              );
                              setEditing({ ...editing, colors: next });
                            }}
                            placeholder={
                              isDataUrl
                                ? tx(lang, 'Зураг оруулсан (өөр URL хуулах эсвэл дахин байршуулж болно)', 'Photo uploaded (paste URL or upload to replace)')
                                : tx(lang, 'Өнгөний зураг — Заавал биш (URL эсвэл файл)', 'Color photo — Optional (URL or upload)')
                            }
                            className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#070709] border border-[#232330] text-[#F2F3F7] placeholder:text-[#5B5C6B] focus:outline-none focus:border-[#FFFFFF]"
                          />
                          <label
                            title={tx(lang, 'Өнгөний зураг байршуулах', 'Upload color photo')}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-white/20 bg-white/[0.04] text-[#FFFFFF] hover:border-[#FF4D5A] shrink-0 ${
                              isUploadingThis ? 'opacity-60 cursor-wait' : 'cursor-pointer'
                            }`}
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span className="text-[11px]">
                              {isUploadingThis
                                ? tx(lang, 'Оруулж байна...', 'Uploading...')
                                : tx(lang, 'Зураг', 'Upload')}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={isUploadingThis}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                void handleVariantImageUpload(idx, file);
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Product Imagery: Main Photo + Single Optional Hover Photo */}
            <div className="p-4 bg-[#09090D] border border-[#232330] flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#F2F3F7]">
                  {tx(lang, 'Бүтээгдэхүүний үндсэн зураг болон үндсэн өнгө', 'Main Product Photo & Primary Color')}
                </span>
                <label className="inline-flex items-center gap-1.5 text-[#9D9FAA] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={removeBg}
                    onChange={(e) => setRemoveBg(e.target.checked)}
                    className="w-4 h-4 accent-[#FFFFFF] cursor-pointer"
                  />
                  <span>{tx(lang, 'Захаас нь арын дэвсгэр арилгах', 'Remove edge background')}</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <div className="sm:col-span-6 flex items-center gap-2">
                  <input
                    type="color"
                    aria-label={tx(lang, 'Үндсэн өнгө сонгогч', 'Main color picker')}
                    value={/^#[0-9a-fA-F]{6}$/.test(editing.colorHex || '') ? editing.colorHex! : '#0E0E12'}
                    onChange={(e) => setEditing({ ...editing, colorHex: e.target.value })}
                    className="w-8 h-8 bg-transparent border border-white/20 cursor-pointer shrink-0 p-0"
                  />
                  <input
                    type="text"
                    maxLength={32}
                    value={editing.colorName || ''}
                    onChange={(e) => setEditing({ ...editing, colorName: e.target.value })}
                    placeholder={tx(lang, 'Үндсэн өнгөний нэр', 'Main color name')}
                    className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                  />
                </div>
                <input
                  type="text"
                  maxLength={9}
                  value={editing.colorHex || ''}
                  onChange={(e) => setEditing({ ...editing, colorHex: e.target.value })}
                  placeholder=""
                  className="sm:col-span-6 px-2.5 py-1.5 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
                />
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                {editing.imageUrl && (
                  <div className="relative w-16 h-12 bg-white border border-white/25 shrink-0">
                    <img
                      src={editing.imageUrl}
                      alt={editing.name || ''}
                      className="w-full h-full object-contain"
                    />
                    <button
                      type="button"
                      title={tx(lang, 'Үндсэн зураг арилгах', 'Remove main photo')}
                      onClick={() => {
                        if (editing.imageUrl) {
                          setPendingDeleteUrls((prev) => [...prev, editing.imageUrl!]);
                        }
                        setEditing({ ...editing, imageUrl: '' });
                      }}
                      className="absolute -top-1.5 -right-1.5 bg-[#FF4D5E] text-[#040407] p-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
                <input
                  type="text"
                  value={editing.imageUrl?.startsWith('data:') ? '' : (editing.imageUrl || '')}
                  onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                  placeholder={
                    editing.imageUrl?.startsWith('data:')
                      ? tx(lang, 'Үндсэн зураг оруулсан (өөр URL хуулах эсвэл дахин байршуулж болно)', 'Main photo uploaded (paste URL or upload to replace)')
                      : tx(lang, 'Үндсэн зургийн URL хуулах эсвэл файл оруулах...', 'Paste primary image URL or upload file...')
                  }
                  className="flex-1 min-w-0 px-3 py-2 bg-[#040407] border border-white/15 text-[#FFFFFF] placeholder:text-[#686A78] focus:outline-none focus:border-[#FFFFFF]"
                />
                <label
                  className={`y2k-chamfer y2k-chrome-btn inline-flex items-center justify-center gap-1.5 px-3.5 py-2 font-bold shrink-0 ${
                    primaryUploadPct !== null ? 'opacity-60 cursor-wait' : 'cursor-pointer'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {primaryUploadPct !== null
                      ? `${tx(lang, 'Байршуулж байна', 'Uploading')} ${primaryUploadPct}%`
                      : tx(lang, 'Зураг оруулах', 'Upload Image')}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={primaryUploadPct !== null}
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      void handlePrimaryImageUpload(file);
                    }}
                  />
                </label>
              </div>

              {/* Optional Product Hover Image (Single, Not Required) */}
              <div className="flex flex-col gap-1.5 pt-3 border-t border-white/10">
                <span className="text-xs text-[#9D9FAA]">
                  {tx(lang, 'Хулгана аваачихад гарах зураг (Заавал биш — зөвхөн 1 зураг)', 'Hover Photo (Optional — single image shown on card hover)')}
                </span>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  {editing.hoverImageUrl && (
                    <div className="relative w-16 h-12 bg-white border border-white/25 shrink-0">
                      <img
                        src={editing.hoverImageUrl}
                        alt=""
                        className="w-full h-full object-contain"
                      />
                      <button
                        type="button"
                        title={tx(lang, 'Hover зураг арилгах', 'Remove hover photo')}
                        onClick={() => {
                          if (editing.hoverImageUrl) {
                            setPendingDeleteUrls((prev) => [...prev, editing.hoverImageUrl!]);
                          }
                          setEditing({ ...editing, hoverImageUrl: undefined });
                        }}
                        className="absolute -top-1.5 -right-1.5 bg-[#FF4D5E] text-[#040407] p-0.5 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <input
                    type="text"
                    value={editing.hoverImageUrl?.startsWith('data:') ? '' : (editing.hoverImageUrl || '')}
                    onChange={(e) => setEditing({ ...editing, hoverImageUrl: e.target.value || undefined })}
                    placeholder={
                      editing.hoverImageUrl?.startsWith('data:')
                        ? tx(lang, 'Hover зураг оруулсан (өөр URL хуулах эсвэл дахин байршуулж болно)', 'Hover photo uploaded (paste URL or upload to replace)')
                        : tx(lang, 'Hover зургийн URL эсвэл файл оруулах (Заавал биш)...', 'Paste hover image URL or upload file (Optional)...')
                    }
                    className="flex-1 min-w-0 px-3 py-2 bg-[#040407] border border-white/15 text-[#FFFFFF] placeholder:text-[#686A78] focus:outline-none focus:border-[#FFFFFF]"
                  />
                  <label
                    className={`y2k-chamfer y2k-chrome-btn inline-flex items-center justify-center gap-1.5 px-3.5 py-2 font-bold shrink-0 ${
                      hoverUploadPct !== null ? 'opacity-60 cursor-wait' : 'cursor-pointer'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {hoverUploadPct !== null
                        ? `${tx(lang, 'Байршуулж байна', 'Uploading')} ${hoverUploadPct}%`
                        : tx(lang, 'Hover зураг оруулах', 'Upload Hover Image')}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={hoverUploadPct !== null}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void handleHoverImageUpload(file);
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Optional Per-Product Custom Size Chart */}
            <div className="p-4 bg-[#06060A] border border-white/15 flex flex-col gap-3">
              <label className="flex items-center gap-2.5 font-semibold text-[#FFFFFF] cursor-pointer select-none py-1">
                <input
                  type="checkbox"
                  checked={useCustomChart}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setUseCustomChart(checked);
                    if (checked && !editing.customSizeChart) {
                      const defaultChart: CustomSizeChart = {
                        mode:
                          editing.garmentType === 'cargo'
                            ? 'bottoms'
                            : editing.garmentType === 'cap' || editing.garmentType === 'beanie'
                              ? 'accessories'
                              : 'tops',
                        columns: [],
                        rows: [],
                        tops: [],
                        bottoms: [],
                        accessorySizeLabel: '',
                        accessoryRange: '',
                        accessoryNote: '',
                      };
                      setEditing({ ...editing, customSizeChart: defaultChart });
                    }
                  }}
                  className="w-4 h-4 shrink-0 accent-[#FFFFFF] cursor-pointer"
                />
                <span>
                  {tx(
                    lang,
                    'Энэ бүтээгдэхүүнд тусгай хэмжээний хүснэгт ашиглах',
                    'Override with custom size chart for this item',
                  )}
                </span>
              </label>

              {useCustomChart && editing.customSizeChart && (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <select
                      value={editing.customSizeChart.mode}
                      onChange={(e) => {
                        const nextMode = e.target.value as CustomSizeChart['mode'];
                        const cur = editing.customSizeChart!;
                        const nextChart: CustomSizeChart = {
                          ...cur,
                          mode: nextMode,
                        };
                        if (nextMode === 'custom') {
                          if (!nextChart.columns || nextChart.columns.length === 0) {
                            nextChart.columns = [];
                          }
                          if (!nextChart.rows || nextChart.rows.length === 0) {
                            nextChart.rows = [];
                          }
                        }
                        setEditing({
                          ...editing,
                          customSizeChart: nextChart,
                        });
                      }}
                      className="w-60 px-2.5 py-1.5 bg-[#040407] border border-white/15 text-[#FFFFFF]"
                    >
                      <option value="custom">{tx(lang, 'Чөлөөт хүснэгт (Дурын багана)', 'Custom Table (Any Columns)')}</option>
                      <option value="tops">{tx(lang, 'Дээд хувцас', 'Tops')}</option>
                      <option value="bottoms">{tx(lang, 'Өмд', 'Bottoms')}</option>
                      <option value="accessories">{tx(lang, 'Малгай & Хэрэгсэл', 'Accessories')}</option>
                    </select>

                    {editing.customSizeChart.mode === 'custom' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const cols = [...(editing.customSizeChart!.columns ?? []), tx(lang, 'Багана', 'Column')];
                            const rows = (editing.customSizeChart!.rows ?? []).map((r) => ({
                              ...r,
                              values: [...r.values, ''],
                            }));
                            setEditing({
                              ...editing,
                              customSizeChart: { ...editing.customSizeChart!, columns: cols, rows },
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-white/20 bg-white/[0.04] text-[11px] text-[#FFFFFF] hover:border-[#FF4D5A] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{tx(lang, 'Багана нэмэх', 'Add Column')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const colCount = (editing.customSizeChart!.columns ?? []).length;
                            const rows = [
                              ...(editing.customSizeChart!.rows ?? []),
                              { size: '', heightRange: '', weightRange: '', values: Array(colCount).fill('') },
                            ];
                            setEditing({
                              ...editing,
                              customSizeChart: { ...editing.customSizeChart!, rows },
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-white/20 bg-white/[0.04] text-[11px] text-[#FFFFFF] hover:border-[#FF4D5A] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{tx(lang, 'Мөр нэмэх', 'Add Row')}</span>
                        </button>
                      </div>
                    )}

                    {editing.customSizeChart.mode === 'bottoms' && (
                      <button
                        type="button"
                        onClick={() => {
                          const newRow: BottomSizeRow = {
                            size: '',
                            heightRange: '',
                            weightRange: '',
                            waistCm: '',
                            lengthCm: '',
                            thighCm: '',
                          };
                          setEditing({
                            ...editing,
                            customSizeChart: {
                              ...editing.customSizeChart!,
                              bottoms: [...(editing.customSizeChart!.bottoms ?? []), newRow],
                            },
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-white/20 bg-white/[0.04] text-[11px] text-[#FFFFFF] hover:border-[#FF4D5A] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{tx(lang, 'Мөр нэмэх', 'Add Row')}</span>
                      </button>
                    )}

                    {editing.customSizeChart.mode === 'tops' && (
                      <button
                        type="button"
                        onClick={() => {
                          const newRow: TopSizeRow = {
                            size: '',
                            heightRange: '',
                            weightRange: '',
                            chestCm: '',
                            shoulderCm: '',
                            lengthCm: '',
                            sleeveCm: '',
                          };
                          setEditing({
                            ...editing,
                            customSizeChart: {
                              ...editing.customSizeChart!,
                              tops: [...(editing.customSizeChart!.tops ?? []), newRow],
                            },
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-white/20 bg-white/[0.04] text-[11px] text-[#FFFFFF] hover:border-[#FF4D5A] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{tx(lang, 'Мөр нэмэх', 'Add Row')}</span>
                      </button>
                    )}
                  </div>

                  {editing.customSizeChart.mode === 'custom' ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[11px] font-mono">
                        <thead>
                          <tr className="border-b border-white/15 text-[#9D9FAA] font-sans">
                            <th className="py-1 pr-1">{tx(lang, 'Хэмжээ', 'Size')}</th>
                            <th className="py-1 pr-1">{tx(lang, 'Өндөр', 'Height')}</th>
                            <th className="py-1 pr-1">{tx(lang, 'Жин', 'Weight')}</th>
                            {(editing.customSizeChart.columns ?? []).map((col, cIdx) => (
                              <th key={cIdx} className="py-1 pr-1">
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    value={col}
                                    onChange={(e) => {
                                      const cols = (editing.customSizeChart!.columns ?? []).map((c, i) =>
                                        i === cIdx ? e.target.value : c,
                                      );
                                      setEditing({
                                        ...editing,
                                        customSizeChart: { ...editing.customSizeChart!, columns: cols },
                                      });
                                    }}
                                    className="w-24 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]"
                                  />
                                  {(editing.customSizeChart!.columns ?? []).length > 0 && (
                                    <button
                                      type="button"
                                      title={tx(lang, 'Багана устгах', 'Delete column')}
                                      onClick={() => {
                                        const cols = (editing.customSizeChart!.columns ?? []).filter((_, i) => i !== cIdx);
                                        const rows = (editing.customSizeChart!.rows ?? []).map((r) => ({
                                          ...r,
                                          values: r.values.filter((_, i) => i !== cIdx),
                                        }));
                                        setEditing({
                                          ...editing,
                                          customSizeChart: { ...editing.customSizeChart!, columns: cols, rows },
                                        });
                                      }}
                                      className="p-0.5 text-[#FF6B78] hover:bg-[#1D0E12] cursor-pointer"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </th>
                            ))}
                            <th className="py-1" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10">
                          {(editing.customSizeChart.rows ?? []).map((row, rIdx) => {
                            const updateRowField = (field: 'size' | 'heightRange' | 'weightRange', val: string) => {
                              const rows = (editing.customSizeChart!.rows ?? []).map((r, i) =>
                                i === rIdx ? { ...r, [field]: val } : r,
                              );
                              setEditing({
                                ...editing,
                                customSizeChart: { ...editing.customSizeChart!, rows },
                              });
                            };
                            return (
                              <tr key={rIdx}>
                                <td className="py-1 pr-1">
                                  <input
                                    value={row.size}
                                    onChange={(e) => updateRowField('size', e.target.value)}
                                    className="w-14 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]"
                                  />
                                </td>
                                <td className="py-1 pr-1">
                                  <input
                                    value={row.heightRange ?? ''}
                                    onChange={(e) => updateRowField('heightRange', e.target.value)}
                                    className="w-20 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]"
                                    placeholder=""
                                  />
                                </td>
                                <td className="py-1 pr-1">
                                  <input
                                    value={row.weightRange ?? ''}
                                    onChange={(e) => updateRowField('weightRange', e.target.value)}
                                    className="w-16 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]"
                                    placeholder=""
                                  />
                                </td>
                                {(editing.customSizeChart!.columns ?? []).map((_, cIdx) => (
                                  <td key={cIdx} className="py-1 pr-1">
                                    <input
                                      value={row.values[cIdx] ?? ''}
                                      onChange={(e) => {
                                        const rows = (editing.customSizeChart!.rows ?? []).map((r, i) => {
                                          if (i !== rIdx) return r;
                                          const vals = [...r.values];
                                          vals[cIdx] = e.target.value;
                                          return { ...r, values: vals };
                                        });
                                        setEditing({
                                          ...editing,
                                          customSizeChart: { ...editing.customSizeChart!, rows },
                                        });
                                      }}
                                      className="w-24 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]"
                                    />
                                  </td>
                                ))}
                                <td className="py-1 text-right">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const rows = (editing.customSizeChart!.rows ?? []).filter((_, i) => i !== rIdx);
                                      setEditing({
                                        ...editing,
                                        customSizeChart: { ...editing.customSizeChart!, rows },
                                      });
                                    }}
                                    className="p-1 text-[#FF6B78] hover:bg-[#1D0E12] cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : editing.customSizeChart.mode === 'accessories' ? (
                    <div className="flex flex-col gap-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editing.customSizeChart.accessorySizeLabel || ''}
                          onChange={(e) =>
                            setEditing({
                              ...editing,
                              customSizeChart: {
                                ...editing.customSizeChart!,
                                accessorySizeLabel: e.target.value,
                              },
                            })
                          }
                          placeholder={tx(lang, 'Хэмжээний тэмдэг (≤60)', 'Size label (≤60)')}
                          className="px-2.5 py-1.5 bg-[#040407] border border-white/15 text-[#FFFFFF]"
                        />
                        <input
                          type="text"
                          value={editing.customSizeChart.accessoryRange || ''}
                          onChange={(e) =>
                            setEditing({
                              ...editing,
                              customSizeChart: {
                                ...editing.customSizeChart!,
                                accessoryRange: e.target.value,
                              },
                            })
                          }
                          placeholder={tx(lang, 'Хүрээ (≤60)', 'Range (≤60)')}
                          className="px-2.5 py-1.5 bg-[#040407] border border-white/15 text-[#FFFFFF]"
                        />
                      </div>
                      <input
                        type="text"
                        value={editing.customSizeChart.accessoryNote || ''}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            customSizeChart: {
                              ...editing.customSizeChart!,
                              accessoryNote: e.target.value,
                            },
                          })
                        }
                        placeholder={tx(lang, 'Нэмэлт тайлбар', 'Sizing note')}
                        className="px-2.5 py-1.5 bg-[#040407] border border-white/15 text-[#FFFFFF]"
                      />
                    </div>
                  ) : editing.customSizeChart.mode === 'bottoms' ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[11px] font-mono">
                        <thead>
                          <tr className="border-b border-white/15 text-[#9D9FAA] font-sans">
                            <th className="py-1 pr-1">{tx(lang, 'Хэмжээ', 'Size')}</th>
                            <th className="py-1 pr-1">{tx(lang, 'Өндөр', 'Height')}</th>
                            <th className="py-1 pr-1">{tx(lang, 'Жин', 'Weight')}</th>
                            <th className="py-1 pr-1">{tx(lang, 'Бэлхүүс', 'Waist')}</th>
                            <th className="py-1 pr-1">{tx(lang, 'Урт', 'Length')}</th>
                            <th className="py-1 pr-1">{tx(lang, 'Гуя', 'Thigh')}</th>
                            <th className="py-1" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10">
                          {(editing.customSizeChart.bottoms ?? []).map((row, idx) => {
                            const updateRow = (field: keyof BottomSizeRow, val: string) => {
                              const next = (editing.customSizeChart!.bottoms ?? []).map((r, i) =>
                                i === idx ? { ...r, [field]: val } : r,
                              );
                              setEditing({
                                ...editing,
                                customSizeChart: { ...editing.customSizeChart!, bottoms: next },
                              });
                            };
                            return (
                              <tr key={idx}>
                                <td className="py-1 pr-1"><input value={row.size} onChange={(e) => updateRow('size', e.target.value)} className="w-12 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]" /></td>
                                <td className="py-1 pr-1"><input value={row.heightRange} onChange={(e) => updateRow('heightRange', e.target.value)} className="w-20 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]" /></td>
                                <td className="py-1 pr-1"><input value={row.weightRange} onChange={(e) => updateRow('weightRange', e.target.value)} className="w-16 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]" /></td>
                                <td className="py-1 pr-1"><input value={row.waistCm} onChange={(e) => updateRow('waistCm', e.target.value)} className="w-16 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]" /></td>
                                <td className="py-1 pr-1"><input value={row.lengthCm} onChange={(e) => updateRow('lengthCm', e.target.value)} className="w-14 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]" /></td>
                                <td className="py-1 pr-1"><input value={row.thighCm} onChange={(e) => updateRow('thighCm', e.target.value)} className="w-14 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]" /></td>
                                <td className="py-1 text-right">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = (editing.customSizeChart!.bottoms ?? []).filter((_, i) => i !== idx);
                                      setEditing({
                                        ...editing,
                                        customSizeChart: { ...editing.customSizeChart!, bottoms: next },
                                      });
                                    }}
                                    className="p-1 text-[#FF6B78] hover:bg-[#1D0E12] cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[11px] font-mono">
                        <thead>
                          <tr className="border-b border-white/15 text-[#9D9FAA] font-sans">
                            <th className="py-1 pr-1">{tx(lang, 'Хэмжээ', 'Size')}</th>
                            <th className="py-1 pr-1">{tx(lang, 'Өндөр', 'Height')}</th>
                            <th className="py-1 pr-1">{tx(lang, 'Жин', 'Weight')}</th>
                            <th className="py-1 pr-1">{tx(lang, 'Цээж', 'Chest')}</th>
                            <th className="py-1 pr-1">{tx(lang, 'Мөр', 'Shoulder')}</th>
                            <th className="py-1 pr-1">{tx(lang, 'Урт', 'Length')}</th>
                            <th className="py-1 pr-1">{tx(lang, 'Ханцуй', 'Sleeve')}</th>
                            <th className="py-1" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10">
                          {(editing.customSizeChart.tops ?? []).map((row, idx) => {
                            const updateRow = (field: keyof TopSizeRow, val: string) => {
                              const next = (editing.customSizeChart!.tops ?? []).map((r, i) =>
                                i === idx ? { ...r, [field]: val } : r,
                              );
                              setEditing({
                                ...editing,
                                customSizeChart: { ...editing.customSizeChart!, tops: next },
                              });
                            };
                            return (
                              <tr key={idx}>
                                <td className="py-1 pr-1"><input value={row.size} onChange={(e) => updateRow('size', e.target.value)} className="w-11 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]" /></td>
                                <td className="py-1 pr-1"><input value={row.heightRange} onChange={(e) => updateRow('heightRange', e.target.value)} className="w-20 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]" /></td>
                                <td className="py-1 pr-1"><input value={row.weightRange} onChange={(e) => updateRow('weightRange', e.target.value)} className="w-16 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]" /></td>
                                <td className="py-1 pr-1"><input value={row.chestCm} onChange={(e) => updateRow('chestCm', e.target.value)} className="w-14 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]" /></td>
                                <td className="py-1 pr-1"><input value={row.shoulderCm} onChange={(e) => updateRow('shoulderCm', e.target.value)} className="w-14 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]" /></td>
                                <td className="py-1 pr-1"><input value={row.lengthCm} onChange={(e) => updateRow('lengthCm', e.target.value)} className="w-14 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]" /></td>
                                <td className="py-1 pr-1"><input value={row.sleeveCm} onChange={(e) => updateRow('sleeveCm', e.target.value)} className="w-14 px-1.5 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF]" /></td>
                                <td className="py-1 text-right">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = (editing.customSizeChart!.tops ?? []).filter((_, i) => i !== idx);
                                      setEditing({
                                        ...editing,
                                        customSizeChart: { ...editing.customSizeChart!, tops: next },
                                      });
                                    }}
                                    className="p-1 text-[#FF6B78] hover:bg-[#1D0E12] cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[#F2F3F7] cursor-pointer select-none py-1">
              <input
                type="checkbox"
                checked={Boolean(editing.featured)}
                onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                className="w-4 h-4 shrink-0 accent-[#FF4D5A] cursor-pointer"
              />
              <span>
                {tx(
                  lang,
                  '★ Нүүр хуудасны оддын сүлжээнд (Stars Preview) харуулах',
                  '★ Show on Home Stars Preview constellation',
                )}
              </span>
            </label>

            {modalFeedback && (
              <div
                role="alert"
                className={`p-3 border text-xs font-medium flex items-center gap-2 ${
                  modalFeedback.type === 'error'
                    ? 'bg-[#1D0E12] border-[#FF4D5E]/50 text-[#FF8A95]'
                    : 'bg-[#0E1A14] border-[#34D399]/50 text-[#34D399]'
                }`}
              >
                {modalFeedback.type === 'success' && <Check className="w-3.5 h-3.5 shrink-0" />}
                <span>{modalFeedback.text}</span>
              </div>
            )}

            </fieldset>

            <div className="flex items-center justify-end gap-2 pt-2 pb-1">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 border border-white/20 bg-white/[0.04] text-[#9D9FAA] hover:text-[#FFFFFF] cursor-pointer"
              >
                {canEditAdmin ? tx(lang, 'Болих', 'Cancel') : tx(lang, 'Хаах', 'Close')}
              </button>
              {canEditAdmin && (
                <button
                  type="submit"
                  disabled={
                    saving ||
                    loadingExternalMedia ||
                    primaryUploadPct !== null ||
                    hoverUploadPct !== null ||
                    variantUploadIdx !== null
                  }
                  className="y2k-chamfer y2k-chrome-btn px-5 py-2 font-bold transition-all disabled:opacity-50 cursor-pointer"
                >
                  {loadingExternalMedia
                    ? tx(lang, 'Зураг ачаалж байна...', 'Loading photos...')
                    : saving
                      ? tx(lang, 'Хадгалж байна...', 'Saving...')
                      : tx(lang, 'Бүтээгдэхүүн хадгалах', 'Save Product')}
                </button>
              )}
            </div>
            </form>
          </div>,
          document.body,
        )}
    </div>
  );
}
