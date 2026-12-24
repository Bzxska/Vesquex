import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Calendar, Plus, Trash2, Upload, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  deleteProductAdmin,
  deleteProductCostAdmin,
  saveProductAdmin,
  saveProductCostAdmin,
  saveStoreConfigAdmin,
} from '../../lib/firestoreService';
import { deleteProductImageByUrl, uploadProductImageToStorage } from '../../lib/storageService';
import type {
  AppLanguage,
  BottomSizeRow,
  CustomSizeChart,
  Product,
  ProductColorVariant,
  TopSizeRow,
} from '../../types/vesquex';
import { formatMnt, sanitizeDocId } from '../../utils/commerce';
import { formatLocalizedDateTime, tx } from '../../utils/i18n';
import { GarmentVisual } from '../GarmentVisual';
import { renderCategoryLabel } from '../CategoryLabel';

function toDatetimeLocal(ms: number | undefined): string {
  if (!ms || !Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function createBlankProduct(
  nextOrder: number,
  defaultCategory: string,
  lang: AppLanguage,
): Product {
  return {
    id: '',
    name: '',
    sku: 'VSQ-NEW-001',
    category: defaultCategory || 'Hoodies',
    price: 180000,
    description: '',
    fabricSpec: tx(
      lang,
      '100% Самнасан хүнд хөвөн · 460 GSM',
      '100% Combed Heavy Cotton · 460 GSM',
    ),
    motifType: 'spike',
    garmentType: 'hoodie',
    sizes: ['S', 'M', 'L', 'XL'],
    colors: [],
    sizeStock: { S: 5, M: 5, L: 5, XL: 5 },
    stock: 20,
    active: true,
    featured: false,
    displayOrder: nextOrder,
    dropTag: '',
    imageUrl: '',
    galleryUrls: [],
  };
}

export function CatalogTab() {
  const { lang, nowMs, products, productCosts, usingSeedFallback, storeConfig } = useStore();
  const [editing, setEditing] = useState<Product | null>(null);
  const [costPriceDraft, setCostPriceDraft] = useState('');
  const [sizesInput, setSizesInput] = useState('S, M, L, XL');
  const [removeBg, setRemoveBg] = useState(false);
  const [galleryUrlDraft, setGalleryUrlDraft] = useState('');
  const [useCustomChart, setUseCustomChart] = useState(false);
  const [primaryUploadPct, setPrimaryUploadPct] = useState<number | null>(null);
  const [hoverUploadPct, setHoverUploadPct] = useState<number | null>(null);
  const [galleryUploadPct, setGalleryUploadPct] = useState<number | null>(null);
  const [variantUploadKey, setVariantUploadKey] = useState<string | null>(null);
  const [pendingDeleteUrls, setPendingDeleteUrls] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Category CRUD state
  const [newCatLabel, setNewCatLabel] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatLabel, setEditingCatLabel] = useState('');



  const getCategoryLabel = (catId: string) =>
    storeConfig.categories.find((c) => c.id === catId)?.label ?? catId;

  const openEditor = (p: Product | null) => {
    const target = p
      ? {
          ...p,
          colors: p.colors ? p.colors.map((c) => ({ ...c })) : [],
          sizeStock: p.sizeStock ? { ...p.sizeStock } : undefined,
          galleryUrls: p.galleryUrls ? [...p.galleryUrls] : [],
          customSizeChart: p.customSizeChart
            ? {
                ...p.customSizeChart,
                tops: p.customSizeChart.tops?.map((r) => ({ ...r })),
                bottoms: p.customSizeChart.bottoms?.map((r) => ({ ...r })),
              }
            : undefined,
        }
      : createBlankProduct(
          products.length + 1,
          storeConfig.categories[0]?.id || 'Hoodies',
          lang,
        );
    setEditing(target);
    setCostPriceDraft(
      target.id && Object.prototype.hasOwnProperty.call(productCosts, target.id)
        ? String(productCosts[target.id])
        : '',
    );
    setSizesInput(target.sizes.join(', '));
    setUseCustomChart(Boolean(target.customSizeChart));
    setPrimaryUploadPct(null);
    setGalleryUploadPct(null);
    setPendingDeleteUrls([]);
    setFeedback(null);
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
    const productIdHint = editing.id || sanitizeDocId(`${editing.sku}-${editing.name}`);
    setPrimaryUploadPct(0);
    setFeedback(null);
    try {
      const prevUrl = editing.imageUrl;
      let url = '';
      try {
        const result = await uploadProductImageToStorage(file, productIdHint, {
          removeBackground: removeBg,
          lang,
          onProgress: (pct) => setPrimaryUploadPct(pct),
        });
        url = result.url;
      } catch {
        const reader = new FileReader();
        url = await new Promise<string>((resolve, reject) => {
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }
      if (prevUrl && prevUrl !== url) {
        setPendingDeleteUrls((prev) => [...prev, prevUrl]);
      }
      setEditing((prev) => (prev ? { ...prev, imageUrl: url } : prev));
      setFeedback(
        tx(
          lang,
          'Үндсэн зураг амжилттай байршлаа.',
          'Primary image uploaded successfully.',
        ),
      );
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Зураг байршуулахад алдаа гарлаа.', 'Image upload failed.'),
      );
    } finally {
      setPrimaryUploadPct(null);
    }
  };

  const handleHoverImageUpload = async (file: File | undefined) => {
    if (!file || !editing) return;
    const productIdHint = editing.id || sanitizeDocId(`${editing.sku}-${editing.name}`);
    setHoverUploadPct(0);
    setFeedback(null);
    try {
      let url = '';
      try {
        const result = await uploadProductImageToStorage(file, productIdHint, {
          removeBackground: removeBg,
          lang,
          onProgress: (pct) => setHoverUploadPct(pct),
        });
        url = result.url;
      } catch {
        const reader = new FileReader();
        url = await new Promise<string>((resolve, reject) => {
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }
      setEditing((prev) => (prev ? { ...prev, hoverImageUrl: url } : prev));
      setFeedback(
        tx(
          lang,
          'Hover зураг амжилттай байршлаа.',
          'Hover image uploaded successfully.',
        ),
      );
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Зураг байршуулахад алдаа гарлаа.', 'Upload failed.'),
      );
    } finally {
      setHoverUploadPct(null);
    }
  };

  const handleGalleryImageUpload = async (file: File | undefined) => {
    if (!file || !editing) return;
    const current = editing.galleryUrls ?? [];
    if (current.length >= 4) {
      setFeedback(
        tx(lang, 'Галерейд хамгийн ихдээ 4 зураг оруулна.', 'Maximum 4 gallery images allowed.'),
      );
      return;
    }
    const productIdHint = editing.id || sanitizeDocId(`${editing.sku}-${editing.name}`);
    setGalleryUploadPct(0);
    setFeedback(null);
    try {
      const result = await uploadProductImageToStorage(file, productIdHint, {
        removeBackground: removeBg,
        lang,
        onProgress: (pct) => setGalleryUploadPct(pct),
      });
      setEditing((prev) =>
        prev
          ? { ...prev, galleryUrls: [...(prev.galleryUrls ?? []), result.url].slice(0, 4) }
          : prev,
      );
      setFeedback(
        tx(
          lang,
          'Галерейн зураг Firebase Storage руу нэмэгдлээ.',
          'Gallery image uploaded to Firebase Storage.',
        ),
      );
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Галерей байршуулахад алдаа гарлаа.', 'Gallery upload failed.'),
      );
    } finally {
      setGalleryUploadPct(null);
    }
  };

  const handleVariantImageUpload = async (
    variantIdx: number,
    field: 'imageUrl' | 'hoverImageUrl',
    file: File | undefined,
  ) => {
    if (!file || !editing) return;
    const productIdHint = editing.id || sanitizeDocId(`${editing.sku}-${editing.name}`);
    const uploadKey = `${variantIdx}:${field}`;
    setVariantUploadKey(uploadKey);
    setFeedback(null);
    try {
      const result = await uploadProductImageToStorage(file, productIdHint, {
        removeBackground: removeBg,
        lang,
      });
      setEditing((prev) => {
        if (!prev || !prev.colors) return prev;
        const next = prev.colors.map((c, i) =>
          i === variantIdx ? { ...c, [field]: result.url } : c,
        );
        return { ...prev, colors: next };
      });
      setFeedback(
        field === 'hoverImageUrl'
          ? tx(lang, 'Өнгөний өмссөн / hover зураг байршлаа.', 'Variant worn/hover image uploaded.')
          : tx(lang, 'Өнгөний үндсэн зураг байршлаа.', 'Variant main image uploaded.'),
      );
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Өнгөний зураг байршуулахад алдаа гарлаа.', 'Variant image upload failed.'),
      );
    } finally {
      setVariantUploadKey(null);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (editing.name.trim().length < 2 || editing.sku.trim().length < 2) {
      setFeedback(
        tx(
          lang,
          'Бүтээгдэхүүний нэр болон SKU (A-Z0-9_-) заавал оруулна уу.',
          'Product name and SKU (A-Z0-9_-) are required.',
        ),
      );
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const payload: Omit<Product, 'createdAtMs' | 'updatedAtMs'> = {
        ...editing,
        id: editing.id || sanitizeDocId(`${editing.sku}-${editing.name}`),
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
        const toDelete = pendingDeleteUrls.filter(
          (u) => u !== payload.imageUrl && !(payload.galleryUrls ?? []).includes(u),
        );
        await Promise.all(toDelete.map((u) => deleteProductImageByUrl(u)));
      }
      setPendingDeleteUrls([]);
      setEditing(null);
      setCostPriceDraft('');
      setFeedback(
        tx(lang, `"${payload.name}" бүтээгдэхүүн хадгалагдлаа.`, `Saved product "${payload.name}".`),
      );
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Бүтээгдэхүүн хадгалахад алдаа гарлаа.', 'Failed to save product.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggle = async (product: Product, field: 'active' | 'featured') => {
    try {
      await saveProductAdmin(
        { ...product, [field]: !product[field] },
        usingSeedFallback,
      );
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Төлөв солиход алдаа гарлаа.', 'Toggle failed.'),
      );
    }
  };

  const handleReorderProduct = async (index: number, dir: -1 | 1) => {
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= products.length) return;
    const a = products[index];
    const b = products[swapIdx];
    try {
      await saveProductAdmin({ ...a, displayOrder: swapIdx + 1 }, usingSeedFallback);
      await saveProductAdmin({ ...b, displayOrder: index + 1 }, false);
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Дараалал солиход алдаа гарлаа.', 'Reorder failed.'),
      );
    }
  };

  const handleDeleteProduct = async (product: Product) => {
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
    const next = [...storeConfig.categories];
    const swap = idx + dir;
    if (swap < 0 || swap >= next.length) return;
    [next[idx], next[swap]] = [next[swap], next[idx]];
    await saveStoreConfigAdmin({ ...storeConfig, categories: next });
  };

  const handleRemoveCategory = async (id: string) => {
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
              `${products.length} бүтээгдэхүүн Vesquex өгөгдлийн сантай шууд холбоотой байна. (Сүүлийн 1 бүтээгдэхүүнийг устгах боломжгүй)`,
              `${products.length} product(s) synced live with Vesquex database. (At least 1 must remain)`,
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openEditor(null)}
            className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tx(lang, 'Шинэ бүтээгдэхүүн', 'New Product')}</span>
          </button>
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
                    <button
                      type="button"
                      aria-label={tx(lang, `${p.name}-г дээш зөөх`, `Move ${p.name} up`)}
                      onClick={() => void handleReorderProduct(idx, -1)}
                      className="p-1 hover:bg-[#1C1C26] hover:text-[#F2F3F7] cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <span className="font-mono w-5 text-center">{p.displayOrder ?? idx + 1}</span>
                    <button
                      type="button"
                      aria-label={tx(lang, `${p.name}-г доош зөөх`, `Move ${p.name} down`)}
                      onClick={() => void handleReorderProduct(idx, 1)}
                      className="p-1 hover:bg-[#1C1C26] hover:text-[#F2F3F7] cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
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
                      <div className="font-mono text-[11px] text-[#6B6C7A] flex items-center gap-2">
                        <span>{p.sku}</span>
                        {p.colors && p.colors.length > 0 && (
                          <span className="inline-flex items-center gap-1" title={p.colors.map((c) => c.name).join(', ')}>
                            {p.colors.slice(0, 5).map((c) => (
                              <span
                                key={c.name}
                                className="w-2.5 h-2.5 rounded-full border border-white/30"
                                style={{ backgroundColor: c.hex }}
                              />
                            ))}
                          </span>
                        )}
                      </div>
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
                    p.stock
                  )}
                </td>
                <td className="py-2.5 px-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleQuickToggle(p, 'active')}
                      className={`px-2 py-0.5 text-[11px] font-mono border cursor-pointer ${
                        p.active
                          ? 'border-[#1F4A33] bg-[#0E1A14] text-[#34D399]'
                          : 'border-[#232330] text-[#6B6C7A]'
                      }`}
                    >
                      {p.active ? tx(lang, 'Идэвхтэй', 'Active') : tx(lang, 'Нуугдсан', 'Hidden')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleQuickToggle(p, 'featured')}
                      title={tx(lang, 'Нүүр хуудасны оддын сүлжээнд харуулах', 'Show in home stars preview')}
                      className={`px-2 py-0.5 text-[11px] font-mono border cursor-pointer ${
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
                      {tx(lang, 'Засах', 'Edit')}
                    </button>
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
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Category CRUD */}
      <div className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#FFFFFF]">
            {tx(lang, 'Дэлгүүрийн ангиллууд', 'Store Categories')} ({storeConfig.categories.length}/20)
          </h3>
        </div>
        <div className="flex gap-2 max-w-md">
          <input
            type="text"
            value={newCatLabel}
            onChange={(e) => setNewCatLabel(e.target.value)}
            placeholder={tx(
              lang,
              'Шинэ ангиллын нэр (жишээ нь: Малгай (Hat))',
              'New category label (e.g. Hat (Малгай))',
            )}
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

              {editingCatId !== cat.id && (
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

      {/* Product Editor Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#070709]/85 backdrop-blur-sm p-0 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={tx(lang, 'Бүтээгдэхүүн засах', 'Product Editor')}
        >
          <form
            onSubmit={handleSaveProduct}
            className="bg-[#0E0E14] border border-[#232330] w-full max-w-3xl max-h-[92vh] overflow-y-auto p-6 flex flex-col gap-4 text-xs text-[#F2F3F7]"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1E1E29]">
              <h3 className="font-display text-xl font-bold text-[#F2F3F7]">
                {editing.id
                  ? `${tx(lang, 'Засах', 'Edit')}: ${editing.name}`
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
                <span className="font-semibold text-[#9899A6]">
                  {tx(lang, 'SKU код (A-Z0-9_-) *', 'SKU (A-Z0-9_-) *')}
                </span>
                <input
                  type="text"
                  required
                  value={editing.sku}
                  onChange={(e) => setEditing({ ...editing, sku: e.target.value.toUpperCase() })}
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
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
                  placeholder={tx(lang, 'Жишээ нь: Vesquex', 'e.g. Vesquex')}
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
                  value={editing.price}
                  onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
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
                  placeholder={tx(lang, 'Хямдралаас өмнөх үнэ', 'Previous higher price')}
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
                  placeholder={tx(lang, 'Жишээ нь: 120000', 'e.g. 120000')}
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
              <span className="font-semibold text-[#9899A6]">{tx(lang, 'Тайлбар *', 'Description *')}</span>
              <textarea
                rows={3}
                required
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
              )}
            </div>

            {/* Color Variants */}
            <div className="p-4 bg-[#09090D] border border-[#232330] flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#F2F3F7]">
                    {tx(lang, 'Өнгөний сонголтууд', 'Color Variants')} ({editing.colors?.length ?? 0}/12)
                  </span>
                  <p className="text-[11px] text-[#7D7F8E]">
                    {tx(
                      lang,
                      'Өнгө бүрт үндсэн зураг болон хулгана аваачихад харагдах өмссөн / hover зураг нэмж болно.',
                      'Add a main photo and an optional worn/hover photo for each color variant.',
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
                  {editing.colors!.map((variant, idx) => (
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
                            placeholder={tx(lang, 'Өнгөний нэр (жишээ: Хар)', 'Color name (e.g. Black)')}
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
                          placeholder="#0E0E12"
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

                      <div className="flex items-center gap-1.5">
                        {variant.imageUrl && (
                          <img
                            src={variant.imageUrl}
                            alt=""
                            className="w-8 h-8 object-contain bg-white border border-white/20 shrink-0"
                          />
                        )}
                        <input
                          type="text"
                          value={variant.imageUrl || ''}
                          onChange={(e) => {
                            const next = editing.colors!.map((c, i) =>
                              i === idx ? { ...c, imageUrl: e.target.value || undefined } : c,
                            );
                            setEditing({ ...editing, colors: next });
                          }}
                          placeholder={tx(lang, 'Өнгөний зураг (URL)', 'Color photo URL')}
                          className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#070709] border border-[#232330] text-[#F2F3F7] placeholder:text-[#5B5C6B] focus:outline-none focus:border-[#FFFFFF]"
                        />
                        <label
                          title={tx(lang, 'Өнгөний зураг байршуулах', 'Upload color photo')}
                          className="inline-flex items-center justify-center px-2 py-1.5 border border-white/20 bg-white/[0.04] text-[#FFFFFF] hover:border-[#FF4D5A] cursor-pointer shrink-0"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={variantUploadKey === `${idx}:imageUrl`}
                            onChange={(e) => {
                              void handleVariantImageUpload(idx, 'imageUrl', e.target.files?.[0]);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Image Upload (Compression + Flood-Fill BG Removal) + Gallery */}
            <div className="p-4 bg-[#09090D] border border-[#232330] flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#F2F3F7]">
                  {tx(lang, 'Бүтээгдэхүүний зураг', 'Product Imagery')}
                </span>
                <label className="inline-flex items-center gap-1.5 text-[#9D9FAA] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={removeBg}
                    onChange={(e) => setRemoveBg(e.target.checked)}
                    className="accent-[#FFFFFF]"
                  />
                  <span>{tx(lang, 'Захаас нь арын дэвсгэр арилгах', 'Remove edge background')}</span>
                </label>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={editing.imageUrl || ''}
                  onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                  placeholder={tx(
                    lang,
                    'Үндсэн зургийн URL хуулах эсвэл файл оруулах...',
                    'Paste primary image URL or upload file...',
                  )}
                  className="flex-1 px-3 py-2 bg-[#040407] border border-white/15 text-[#FFFFFF] placeholder:text-[#686A78] focus:outline-none focus:border-[#FFFFFF]"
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
                    onChange={(e) => void handlePrimaryImageUpload(e.target.files?.[0])}
                  />
                </label>
              </div>

              {/* Optional Product Hover Image */}
              <div className="flex flex-col gap-1.5 pt-2 border-t border-white/10">
                <span className="text-xs text-[#9D9FAA]">
                  {tx(lang, 'Хулгана аваачихад гарах зураг (Заавал биш)', 'Hover Image (Optional, shown on card hover)')}
                </span>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={editing.hoverImageUrl || ''}
                    onChange={(e) => setEditing({ ...editing, hoverImageUrl: e.target.value || undefined })}
                    placeholder={tx(
                      lang,
                      'Hover зургийн URL эсвэл файл оруулах...',
                      'Paste hover image URL or upload file...',
                    )}
                    className="flex-1 px-3 py-2 bg-[#040407] border border-white/15 text-[#FFFFFF] placeholder:text-[#686A78] focus:outline-none focus:border-[#FFFFFF]"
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
                      onChange={(e) => void handleHoverImageUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              {/* Gallery up to 4 */}
              <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
                <span className="text-[#9D9FAA]">
                  {tx(lang, 'Галерейн зургууд', 'Gallery Images')} ({editing.galleryUrls?.length ?? 0}/4)
                </span>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={galleryUrlDraft}
                    onChange={(e) => setGalleryUrlDraft(e.target.value)}
                    placeholder={tx(lang, 'Галерейн URL хуулах...', 'Paste gallery URL...')}
                    className="flex-1 px-3 py-1.5 bg-[#040407] border border-white/15 text-[#FFFFFF] placeholder:text-[#686A78] focus:outline-none focus:border-[#FFFFFF]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!galleryUrlDraft.trim() || (editing.galleryUrls?.length ?? 0) >= 4) return;
                      setEditing({
                        ...editing,
                        galleryUrls: [...(editing.galleryUrls ?? []), galleryUrlDraft.trim()],
                      });
                      setGalleryUrlDraft('');
                    }}
                    className="px-3 py-1.5 border border-white/20 bg-white/[0.04] text-[#FFFFFF] hover:border-[#FFFFFF] cursor-pointer"
                  >
                    {tx(lang, 'URL нэмэх', 'Add URL')}
                  </button>
                  <label
                    className={`inline-flex items-center justify-center gap-1 px-3 py-1.5 border border-white/30 text-[#FFFFFF] hover:bg-[#FFFFFF] hover:text-[#040407] transition-colors ${
                      galleryUploadPct !== null ? 'opacity-60 cursor-wait' : 'cursor-pointer'
                    }`}
                  >
                    <Upload className="w-3 h-3" />
                    <span>
                      {galleryUploadPct !== null
                        ? `${tx(lang, 'Байршуулж байна', 'Uploading')} ${galleryUploadPct}%`
                        : tx(lang, 'Галерей зураг', 'Gallery Upload')}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={galleryUploadPct !== null}
                      className="hidden"
                      onChange={(e) => void handleGalleryImageUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>
                {(editing.galleryUrls?.length ?? 0) > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {editing.galleryUrls?.map((url, idx) => (
                      <div key={idx} className="relative w-16 aspect-[4/3] border border-white/15">
                        <img src={url} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => {
                            setPendingDeleteUrls((prev) => [...prev, url]);
                            setEditing({
                              ...editing,
                              galleryUrls: editing.galleryUrls?.filter((_, i) => i !== idx),
                            });
                          }}
                          className="absolute -top-1.5 -right-1.5 bg-[#FF4D5E] text-[#040407] p-0.5 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Optional Per-Product Custom Size Chart */}
            <div className="p-4 bg-[#06060A] border border-white/15 flex flex-col gap-3">
              <label className="inline-flex items-center gap-2 font-semibold text-[#FFFFFF] cursor-pointer">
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
                        tops: (editing.garmentType === 'tee'
                          ? storeConfig.sizeCharts.tees
                          : storeConfig.sizeCharts.tops
                        ).map((r) => ({ ...r })),
                        bottoms: storeConfig.sizeCharts.bottoms.map((r) => ({ ...r })),
                        accessorySizeLabel: storeConfig.sizeCharts.accessorySizeLabel,
                        accessoryRange: storeConfig.sizeCharts.accessoryRange,
                        accessoryNote: storeConfig.sizeCharts.accessoryNote,
                      };
                      setEditing({ ...editing, customSizeChart: defaultChart });
                    }
                  }}
                  className="accent-[#FFFFFF]"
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
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          customSizeChart: {
                            ...editing.customSizeChart!,
                            mode: e.target.value as CustomSizeChart['mode'],
                          },
                        })
                      }
                      className="w-52 px-2.5 py-1.5 bg-[#040407] border border-white/15 text-[#FFFFFF]"
                    >
                      <option value="tops">{tx(lang, 'Дээд хувцас', 'Tops')}</option>
                      <option value="bottoms">{tx(lang, 'Өмд', 'Bottoms')}</option>
                      <option value="accessories">{tx(lang, 'Малгай & Хэрэгсэл', 'Accessories')}</option>
                    </select>

                    {editing.customSizeChart.mode === 'bottoms' && (
                      <button
                        type="button"
                        onClick={() => {
                          const newRow: BottomSizeRow = {
                            size: '',
                            heightRange: '165-175',
                            weightRange: '55-68',
                            waistCm: '78',
                            lengthCm: '102',
                            thighCm: '64',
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
                            heightRange: '165-175',
                            weightRange: '55-68',
                            chestCm: '118',
                            shoulderCm: '55',
                            lengthCm: '70',
                            sleeveCm: '60',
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

                  {editing.customSizeChart.mode === 'accessories' ? (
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

            <label className="flex items-center gap-2 text-xs text-[#F2F3F7] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={Boolean(editing.featured)}
                onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                className="accent-[#FF4D5A]"
              />
              <span>
                {tx(
                  lang,
                  '★ Нүүр хуудасны оддын сүлжээнд (Stars Preview) харуулах',
                  '★ Show on Home Stars Preview constellation',
                )}
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 border border-white/20 bg-white/[0.04] text-[#9D9FAA] hover:text-[#FFFFFF] cursor-pointer"
              >
                {tx(lang, 'Болих', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={saving || primaryUploadPct !== null || galleryUploadPct !== null}
                className="y2k-chamfer y2k-chrome-btn px-5 py-2 font-bold transition-all disabled:opacity-50 cursor-pointer"
              >
                {saving
                  ? tx(lang, 'Хадгалж байна...', 'Saving...')
                  : tx(lang, 'Бүтээгдэхүүн хадгалах', 'Save Product')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
