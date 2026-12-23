import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Calendar, Database, Plus, Trash2, Upload, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  deleteProductAdmin,
  saveProductAdmin,
  saveStoreConfigAdmin,
  seedDefaultCatalogAdmin,
} from '../../lib/firestoreService';
import { deleteProductImageByUrl, uploadProductImageToStorage } from '../../lib/storageService';
import type {
  AppLanguage,
  CustomSizeChart,
  GarmentType,
  MotifType,
  Product,
} from '../../types/vesquex';
import { formatMnt, sanitizeDocId } from '../../utils/commerce';
import { formatLocalizedDateTime, tx } from '../../utils/i18n';
import { GarmentVisual } from '../GarmentVisual';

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
  const { lang, nowMs, products, usingSeedFallback, storeConfig } = useStore();
  const [editing, setEditing] = useState<Product | null>(null);
  const [sizesInput, setSizesInput] = useState('S, M, L, XL');
  const [removeBg, setRemoveBg] = useState(false);
  const [galleryUrlDraft, setGalleryUrlDraft] = useState('');
  const [useCustomChart, setUseCustomChart] = useState(false);
  const [primaryUploadPct, setPrimaryUploadPct] = useState<number | null>(null);
  const [galleryUploadPct, setGalleryUploadPct] = useState<number | null>(null);
  const [pendingDeleteUrls, setPendingDeleteUrls] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Category CRUD state
  const [newCatLabel, setNewCatLabel] = useState('');

  const motifs: { value: MotifType; label: string }[] = [
    { value: 'spike', label: tx(lang, 'Өргөс / Соронз', 'Spiked Star') },
    { value: 'chain', label: tx(lang, 'Гинж', 'Chain Grid') },
    { value: 'fluid', label: tx(lang, 'Шингэн хром', 'Liquid Chrome') },
    { value: 'reticle', label: tx(lang, 'Онилох тор', 'Target Reticle') },
    { value: 'orb', label: tx(lang, 'Бөмбөрцөг', 'Orb Ring') },
    { value: 'crest', label: tx(lang, 'Сүлд тэмдэг', 'Tonal Crest') },
  ];

  const garments: { value: GarmentType; label: string }[] = [
    { value: 'hoodie', label: tx(lang, 'Хүди', 'Hoodie') },
    { value: 'tee', label: tx(lang, 'Футболк', 'Tee') },
    { value: 'jacket', label: tx(lang, 'Хүрэм', 'Shell / Jacket') },
    { value: 'cargo', label: tx(lang, 'Өмд', 'Cargo / Bottoms') },
    { value: 'cap', label: tx(lang, 'Саравчтай малгай', 'Cap') },
    { value: 'beanie', label: tx(lang, 'Ноосон малгай', 'Beanie') },
  ];

  const getCategoryLabel = (catId: string) =>
    storeConfig.categories.find((c) => c.id === catId)?.label ?? catId;

  const openEditor = (p: Product | null) => {
    const target = p
      ? {
          ...p,
          sizeStock: p.sizeStock ? { ...p.sizeStock } : undefined,
          galleryUrls: p.galleryUrls ? [...p.galleryUrls] : [],
          customSizeChart: p.customSizeChart ? { ...p.customSizeChart } : undefined,
        }
      : createBlankProduct(
          products.length + 1,
          storeConfig.categories[0]?.id || 'Hoodies',
          lang,
        );
    setEditing(target);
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
      const result = await uploadProductImageToStorage(file, productIdHint, {
        removeBackground: removeBg,
        lang,
        onProgress: (pct) => setPrimaryUploadPct(pct),
      });
      if (prevUrl && prevUrl !== result.url) {
        setPendingDeleteUrls((prev) => [...prev, prevUrl]);
      }
      setEditing((prev) => (prev ? { ...prev, imageUrl: result.url } : prev));
      setFeedback(
        tx(
          lang,
          'Үндсэн зураг Firebase Storage руу амжилттай байршлаа.',
          'Primary image uploaded to Firebase Storage.',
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
      await saveProductAdmin(payload, usingSeedFallback);
      if (pendingDeleteUrls.length > 0) {
        const toDelete = pendingDeleteUrls.filter(
          (u) => u !== payload.imageUrl && !(payload.galleryUrls ?? []).includes(u),
        );
        await Promise.all(toDelete.map((u) => deleteProductImageByUrl(u)));
      }
      setPendingDeleteUrls([]);
      setEditing(null);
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
    try {
      await deleteProductAdmin(product.id, usingSeedFallback);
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

  const handleSeedCatalog = async () => {
    setSaving(true);
    try {
      const count = await seedDefaultCatalogAdmin();
      setFeedback(
        tx(
          lang,
          `Үндсэн ${count} Vesquex бүтээгдэхүүнийг өгөгдлийн санд суулгалаа.`,
          `Seeded ${count} default Vesquex products to Firestore.`,
        ),
      );
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Өгөгдөл суулгахад алдаа гарлаа.', 'Seed failed.'),
      );
    } finally {
      setSaving(false);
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
    const baseId = label.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 36) || `cat-${Date.now()}`;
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

  const handleMoveCategory = async (idx: number, dir: -1 | 1) => {
    const next = [...storeConfig.categories];
    const swap = idx + dir;
    if (swap < 0 || swap >= next.length) return;
    [next[idx], next[swap]] = [next[swap], next[idx]];
    await saveStoreConfigAdmin({ ...storeConfig, categories: next });
  };

  const handleRemoveCategory = async (id: string) => {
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
            {usingSeedFallback
              ? tx(
                  lang,
                  'Firestore каталогт хадгалагдах хүртэл үндсэн загваруудыг харуулж байна.',
                  'Showing local seed defaults until saved to Firestore catalog.',
                )
              : tx(
                  lang,
                  `${products.length} бүтээгдэхүүн Vesquex өгөгдлийн сантай шууд холбоотой байна.`,
                  `${products.length} products synced live with Vesquex database.`,
                )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSeedCatalog()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-white/20 bg-white/[0.04] text-xs font-medium text-[#FFFFFF] hover:border-[#FFFFFF] transition-colors cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{tx(lang, 'Үндсэн каталог суулгах', 'Seed Catalog')}</span>
          </button>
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
              <th className="py-2.5 px-3 text-right">{tx(lang, 'Үнэ', 'Price')}</th>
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
                    <div className="w-12 aspect-[4/3] bg-[#09090D] border border-[#232330] overflow-hidden shrink-0">
                      <GarmentVisual
                        imageUrl={p.imageUrl}
                        name={p.name}
                        sku={p.sku}
                        garmentType={p.garmentType}
                        motifType={p.motifType}
                      />
                    </div>
                    <div>
                      <div className="font-semibold text-[#F2F3F7]">{p.name}</div>
                      <div className="font-mono text-[11px] text-[#6B6C7A]">{p.sku}</div>
                    </div>
                  </div>
                </td>
                <td className="py-2.5 px-3 text-[#9899A6]">{getCategoryLabel(p.category)}</td>
                <td className="py-2.5 px-3 font-mono text-right text-[#F2F3F7] tabular-nums">
                  {formatMnt(p.price)}
                </td>
                <td className="py-2.5 px-3 font-mono text-right text-[#F2F3F7] tabular-nums">
                  {p.stock}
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
                      className={`px-2 py-0.5 text-[11px] font-mono border cursor-pointer ${
                        p.featured
                          ? 'y2k-chrome-btn border-[#FF4D5A] font-semibold'
                          : 'border-white/15 text-[#7D7F8E]'
                      }`}
                    >
                      {tx(lang, 'Онцлох', 'Featured')}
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
                      onClick={() => void handleDeleteProduct(p)}
                      aria-label={tx(lang, `${p.name}-г устгах`, `Delete ${p.name}`)}
                      className="p-1 text-[#FF6B78] hover:bg-[#1D0E12] cursor-pointer"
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
              'Шинэ ангиллын нэр (жишээ нь: Сүлжмэл)',
              'New category label (e.g. Knitwear)',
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
              <span>
                <strong className="text-[#F2F3F7]">{cat.label}</strong>{' '}
                <span className="font-mono text-[#6B6C7A]">({cat.id})</span>
              </span>
              <div className="flex items-center gap-1 text-[#9899A6]">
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
                  onClick={() => void handleRemoveCategory(cat.id)}
                  className="p-1 text-[#FF4D5E] hover:bg-[#1D0E12] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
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
              <label className="flex flex-col gap-1">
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
                <span className="font-semibold text-[#9899A6]">{tx(lang, 'Нэр (Англи)', 'Name (English)')}</span>
                <input
                  type="text"
                  value={editing.nameEn || ''}
                  onChange={(e) => setEditing({ ...editing, nameEn: e.target.value })}
                  placeholder="Optional English name"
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
                <span className="font-semibold text-[#9899A6]">{tx(lang, 'Үнэ (₮) *', 'Price (MNT) *')}</span>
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
                  {tx(lang, 'Загварын төрөл', 'Garment Silhouette')}
                </span>
                <select
                  value={editing.garmentType}
                  onChange={(e) =>
                    setEditing({ ...editing, garmentType: e.target.value as GarmentType })
                  }
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                >
                  {garments.map((g) => (
                    <option key={g.value} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-[#9899A6]">
                  {tx(lang, 'Хээ / Бэлгэ тэмдэг', 'Graphic Motif')}
                </span>
                <select
                  value={editing.motifType}
                  onChange={(e) =>
                    setEditing({ ...editing, motifType: e.target.value as MotifType })
                  }
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                >
                  {motifs.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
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
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-[#9899A6]">
                  {tx(lang, 'Даавууны үзүүлэлт (Англи)', 'Fabric Spec (English)')}
                </span>
                <input
                  type="text"
                  value={editing.fabricSpecEn || ''}
                  onChange={(e) => setEditing({ ...editing, fabricSpecEn: e.target.value })}
                  placeholder="Optional English fabric spec"
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-[#9899A6]">
                  {tx(lang, 'Дроп шошго (Сонголттой)', 'Drop Tag (Optional)')}
                </span>
                <input
                  type="text"
                  maxLength={40}
                  value={editing.dropTag || ''}
                  onChange={(e) => setEditing({ ...editing, dropTag: e.target.value })}
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-[#9899A6]">
                  {tx(lang, 'Дроп шошго (Англи)', 'Drop Tag (English)')}
                </span>
                <input
                  type="text"
                  maxLength={40}
                  value={editing.dropTagEn || ''}
                  onChange={(e) => setEditing({ ...editing, dropTagEn: e.target.value })}
                  placeholder="Optional English drop tag"
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-[#9899A6]">{tx(lang, 'Тайлбар (Англи)', 'Description (English)')}</span>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={editing.descriptionEn || ''}
                  onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })}
                  placeholder="Optional English description"
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>
            </div>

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
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-[#F2F3F7]">
                  {tx(
                    lang,
                    'Хэмжээнүүд (таслалаар тусгаарлах, дээд нь 10)',
                    'Sizes (comma-separated, max 10)',
                  )}
                </span>
                <input
                  type="text"
                  value={sizesInput}
                  onChange={(e) => handleSizesInputChange(e.target.value)}
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>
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
                        tops: [...storeConfig.sizeCharts.tops],
                        bottoms: [...storeConfig.sizeCharts.bottoms],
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
                <div className="flex flex-col gap-2">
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
                  {editing.customSizeChart.mode === 'accessories' ? (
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
                  ) : (
                    <p className="text-[11px] text-[#9D9FAA]">
                      {tx(
                        lang,
                        'Ерөнхий загвараас хуулж авлаа. Хадгалах үед энэ бүтээгдэхүүний тусгай хүснэгтэд хадгалагдана.',
                        'Cloned from global chart defaults. Saves attached to this product record.',
                      )}
                    </p>
                  )}
                </div>
              )}
            </div>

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
