import React, { useEffect, useMemo, useState } from 'react';
import { Package, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { fetchProductMediaCached, mergeProductWithMedia } from '../lib/firestoreService';
import type { ProductMedia } from '../types/vesquex';
import {
  formatMnt,
  getBundlePricing,
  getOrderableSizeLimit,
  getProductColorOptions,
  getSizeStock,
  isSizePreorder,
  resolveProductColorImage,
} from '../utils/commerce';
import { localizeSeedText, tx } from '../utils/i18n';
import { GarmentVisual } from './GarmentVisual';

interface ItemSelection {
  size: string;
  color: string;
}

export function BundleDetailModal() {
  const {
    lang,
    nowMs,
    selectedBundle,
    setSelectedBundle,
    products,
    addBundleToCart,
  } = useStore();

  const pricing = useMemo(
    () => (selectedBundle ? getBundlePricing(selectedBundle, products, nowMs) : null),
    [selectedBundle, products, nowMs],
  );

  const [selections, setSelections] = useState<Record<string, ItemSelection>>({});
  const [mediaMap, setMediaMap] = useState<Record<string, ProductMedia | null>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaFetchKey = useMemo(
    () =>
      pricing
        ? pricing.products
            .filter((p) => p.hasExternalMedia)
            .map((p) => `${p.id}:${p.updatedAtMs ?? 0}`)
            .join('|')
        : '',
    [pricing],
  );

  useEffect(() => {
    if (!pricing || !mediaFetchKey) return;
    const toLoad = pricing.products.filter((p) => p.hasExternalMedia);
    if (toLoad.length === 0) return;
    let cancelled = false;
    void Promise.all(
      toLoad.map(async (prod) => {
        const media = await fetchProductMediaCached(prod.id, prod.updatedAtMs);
        return [prod.id, media] as const;
      }),
    ).then((entries) => {
      if (cancelled) return;
      setMediaMap((prev) => {
        const next = { ...prev };
        for (const [id, media] of entries) {
          next[id] = media;
        }
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [mediaFetchKey]);

  useEffect(() => {
    if (!selectedBundle || !pricing) return;
    const initial: Record<string, ItemSelection> = {};
    for (const prod of pricing.products) {
      const colors = getProductColorOptions(prod);
      const firstAvailableSize =
        prod.sizes.find((sz) => getOrderableSizeLimit(prod, sz) > 0) ?? prod.sizes[0] ?? '';
      initial[prod.id] = {
        size: firstAvailableSize,
        color: colors[0]?.name ?? '',
      };
    }
    setSelections(initial);
    setErrorMsg(null);
  }, [selectedBundle?.id, pricing?.products.length]);

  useEffect(() => {
    if (!selectedBundle) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedBundle(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedBundle, setSelectedBundle]);

  if (!selectedBundle || !pricing) return null;

  const canAddAll =
    pricing.valid &&
    !pricing.hasSoldOutProduct &&
    pricing.products.every((prod) => {
      const sel = selections[prod.id];
      return sel?.size && getOrderableSizeLimit(prod, sel.size) > 0;
    });

  const handleConfirm = () => {
    setErrorMsg(null);
    const payload = pricing.products.map((prod) => {
      const sel = selections[prod.id];
      return {
        product: prod,
        size: sel?.size ?? '',
        color: sel?.color || undefined,
      };
    });
    const res = addBundleToCart(payload);
    if (!res.ok) {
      setErrorMsg(
        res.message ||
          tx(
            lang,
            'Бүх барааны боломжтой хэмжээг сонгоно уу.',
            'Please choose an available size for every item in the bundle.',
          ),
      );
      return;
    }
    setSelectedBundle(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040406]/82 backdrop-blur-[3px] p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={selectedBundle.name}
      onClick={(e) => {
        if (e.target === e.currentTarget) setSelectedBundle(null);
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col y2k-space-panel border border-white/15 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-start justify-between gap-4 bg-[#07070C]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[#FF6B74] font-mono text-[11px] uppercase tracking-widest mb-1">
              <Package className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {tx(lang, 'Багц санал', 'Bundle Package')} · -{pricing.discountPercent}%
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#FFFFFF] leading-tight">
              {selectedBundle.name}
            </h2>
            {selectedBundle.description && (
              <p className="mt-1 text-xs text-[#9D9FAA] leading-relaxed">
                {selectedBundle.description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSelectedBundle(null)}
            aria-label={tx(lang, 'Хаах', 'Close bundle dialog')}
            className="p-2 text-[#F5F6FA] hover:bg-white/10 border border-white/15 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Item Pickers */}
        <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-white/10">
          {pricing.products.map((rawProd) => {
            const prod = mergeProductWithMedia(rawProd, mediaMap[rawProd.id] ?? null);
            const pName = localizeSeedText(prod.name, lang);
            const colors = getProductColorOptions(prod);
            const sel = selections[prod.id] ?? { size: '', color: '' };
            const activeImage =
              resolveProductColorImage(prod, sel.color || undefined) || prod.imageUrl;
            const onHand = sel.size ? getSizeStock(prod, sel.size) : 0;
            const isPreorder = sel.size ? isSizePreorder(prod, sel.size) : false;

            return (
              <div key={prod.id} className="py-4 flex flex-col sm:flex-row gap-4">
                <div className="w-24 sm:w-28 aspect-[4/3] bg-white border border-white/25 overflow-hidden shrink-0">
                  <GarmentVisual
                    imageUrl={activeImage}
                    name={pName}
                    sku={prod.sku}
                    garmentType={prod.garmentType}
                    motifType={prod.motifType}
                    compact
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#FFFFFF] leading-snug">
                        {pName}
                      </p>
                      <p className="font-mono text-[11px] text-[#8E90A0]">
                        {formatMnt(prod.price)}
                      </p>
                    </div>
                    {sel.size && (
                      <span
                        className={`font-mono text-[10px] px-2 py-0.5 border shrink-0 ${
                          isPreorder
                            ? 'border-[#D91E36]/50 bg-[#1B0C10] text-[#FF8A95]'
                            : prod.unlimitedStock
                              ? 'border-white/15 bg-white/[0.04] text-[#C8CAD6]'
                              : onHand > 0
                                ? 'border-[#1F4A33] bg-[#0E1A14] text-[#34D399]'
                                : 'border-[#FF4D5E]/50 bg-[#1C0F12] text-[#FF8590]'
                        }`}
                      >
                        {prod.unlimitedStock
                          ? tx(lang, 'Урьдчилсан / Бэлэн', 'Available')
                          : onHand > 0
                            ? tx(lang, `${onHand} бэлэн`, `${onHand} in stock`)
                            : isPreorder
                              ? tx(lang, 'Урьдчилсан захиалга', 'Pre-order')
                              : tx(lang, 'Дууссан', 'Sold out')}
                      </span>
                    )}
                  </div>

                  {/* Color Selector */}
                  {colors.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-[#8E90A0] font-mono mr-1">
                        {tx(lang, 'Өнгө', 'Color')}:
                      </span>
                      {colors.map((c) => {
                        const active = sel.color === c.name;
                        return (
                          <button
                            key={c.name}
                            type="button"
                            onClick={() =>
                              setSelections((prev) => ({
                                ...prev,
                                [prod.id]: { ...sel, color: c.name },
                              }))
                            }
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] border cursor-pointer transition-colors ${
                              active
                                ? 'border-[#FFFFFF] bg-white/12 text-[#FFFFFF] font-semibold'
                                : 'border-white/15 bg-transparent text-[#A2A4B2] hover:border-white/40'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white/30"
                              style={{ backgroundColor: c.hex }}
                            />
                            <span>{c.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Size Selector */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#8E90A0] font-mono mr-1">
                      {tx(lang, 'Хэмжээ', 'Size')}:
                    </span>
                    {prod.sizes.map((sz) => {
                      const orderable = getOrderableSizeLimit(prod, sz) > 0;
                      const preorderSz = isSizePreorder(prod, sz);
                      const active = sel.size === sz;
                      return (
                        <button
                          key={sz}
                          type="button"
                          disabled={!orderable}
                          onClick={() =>
                            setSelections((prev) => ({
                              ...prev,
                              [prod.id]: { ...sel, size: sz },
                            }))
                          }
                          className={`min-w-[40px] px-2.5 py-1.5 font-mono text-xs border transition-colors ${
                            !orderable
                              ? 'border-white/10 text-[#4F5160] line-through cursor-not-allowed'
                              : active
                                ? 'y2k-chrome-btn font-bold border-white cursor-pointer'
                                : preorderSz
                                  ? 'border-[#D91E36]/45 text-[#FF99A2] hover:border-[#FF6B74] cursor-pointer'
                                  : 'border-white/20 text-[#F2F3F7] hover:border-white cursor-pointer'
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/12 bg-[#06060A] flex flex-col gap-3">
          {errorMsg && (
            <p className="text-xs text-[#FF8590] bg-[#1C0F12] border border-[#FF4D5E]/40 px-3 py-2">
              {errorMsg}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="font-mono tabular-nums">
              <div className="flex items-baseline gap-2.5">
                <span className="text-lg font-bold text-[#FFFFFF]">
                  {formatMnt(pricing.bundlePrice)}
                </span>
                <span className="text-xs text-[#7D7F8E] line-through">
                  {formatMnt(pricing.retailTotal)}
                </span>
              </div>
              <p className="text-[11px] text-[#34D399]">
                {tx(lang, 'Багцын хэмнэлт', 'Bundle savings')}: {formatMnt(pricing.savings)}
              </p>
            </div>

            <button
              type="button"
              disabled={!canAddAll}
              onClick={handleConfirm}
              className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-2 px-6 py-3 text-xs font-bold uppercase tracking-wider disabled:opacity-40 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>{tx(lang, 'Багцыг сагсанд нэмэх', 'Add Bundle to Bag')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
