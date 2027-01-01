import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Package, Plus, Ruler, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { fetchProductMediaCached, mergeProductWithMedia } from '../lib/firestoreService';
import type { ProductMedia } from '../types/vesquex';
import {
  formatMnt,
  getBundlePricing,
  getDiscountPercent,
  getOrderableSizeLimit,
  getProductColorOptions,
  getSizeStock,
  isProductLive,
  isSizePreorder,
} from '../utils/commerce';
import { formatLocalizedDateTime, tx } from '../utils/i18n';
import { renderCategoryLabel } from './CategoryLabel';
import { getEffectiveSizeChartData } from '../utils/sizing';
import { GarmentVisual, MotifGlyph } from './GarmentVisual';

export function ProductDetailModal() {
  const {
    lang,
    nowMs,
    selectedProduct,
    selectedProductColor,
    setSelectedProduct,
    setSelectedBundle,
    products,
    cart,
    addToCart,
    openSizingForProduct,
    storeConfig,
  } = useStore();

  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [activeImageIdx, setActiveImageIdx] = useState<number>(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showChart, setShowChart] = useState<boolean>(true);
  const [externalMedia, setExternalMedia] = useState<ProductMedia | null>(null);
  const [loadingMedia, setLoadingMedia] = useState<boolean>(false);

  // Lazy-load hover, gallery, and color variant photos ONLY when a customer opens this product
  useEffect(() => {
    setExternalMedia(null);
    if (!selectedProduct || !selectedProduct.hasExternalMedia) {
      setLoadingMedia(false);
      return;
    }
    let cancelled = false;
    setLoadingMedia(true);
    void fetchProductMediaCached(selectedProduct.id, selectedProduct.updatedAtMs)
      .then((media) => {
        if (!cancelled) {
          setExternalMedia(media);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMedia(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedProduct?.id, selectedProduct?.hasExternalMedia, selectedProduct?.updatedAtMs]);

  const activeProduct = useMemo(
    () => (selectedProduct ? mergeProductWithMedia(selectedProduct, externalMedia) : null),
    [selectedProduct, externalMedia],
  );

  const matchingBundles = useMemo(() => {
    if (!selectedProduct) return [];
    return (storeConfig.bundles ?? [])
      .filter((b) => b.active && b.productIds.includes(selectedProduct.id))
      .map((bundle) => ({
        bundle,
        pricing: getBundlePricing(bundle, products, nowMs),
      }))
      .filter((entry) => entry.pricing.valid);
  }, [selectedProduct, storeConfig.bundles, products, nowMs]);

  const gallery = useMemo(() => {
    if (!activeProduct) return [];
    const list: string[] = [];
    if (activeProduct.imageUrl) list.push(activeProduct.imageUrl);
    if (activeProduct.galleryUrls) {
      for (const u of activeProduct.galleryUrls) {
        if (u && !list.includes(u)) list.push(u);
      }
    }
    if (activeProduct.hoverImageUrl && !list.includes(activeProduct.hoverImageUrl)) {
      list.push(activeProduct.hoverImageUrl);
    }
    if (activeProduct.colors) {
      for (const c of activeProduct.colors) {
        if (c.imageUrl && !list.includes(c.imageUrl)) list.push(c.imageUrl);
      }
    }
    return list;
  }, [activeProduct]);

  const colorOptions = useMemo(
    () => (activeProduct ? getProductColorOptions(activeProduct) : []),
    [activeProduct],
  );

  // Reset form selections only when switching to a different product or initial color
  useEffect(() => {
    if (!selectedProduct) return;
    const firstInStock =
      selectedProduct.sizes.find((sz) => getSizeStock(selectedProduct, sz) > 0) ||
      selectedProduct.sizes[0] ||
      'OS';
    setSelectedSize(firstInStock);
    const initialOptions = getProductColorOptions(selectedProduct);
    const matchingColor = initialOptions.find((c) => c.name === selectedProductColor);
    const initialColor = matchingColor?.name || initialOptions[0]?.name || '';
    setSelectedColor(initialColor);
    setQuantity(1);
    setActiveImageIdx(0);
    setFeedback(null);
    setShowChart(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProduct?.id, selectedProductColor]);

  // If an initial color was requested (or media just finished loading), focus that color's image
  useEffect(() => {
    if (!selectedProductColor) return;
    const matchingColor = colorOptions.find((c) => c.name === selectedProductColor);
    if (matchingColor?.imageUrl) {
      const idx = gallery.indexOf(matchingColor.imageUrl);
      if (idx >= 0) setActiveImageIdx(idx);
    }
  }, [selectedProductColor, colorOptions, gallery]);

  useEffect(() => {
    if (!selectedProduct) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedProduct(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedProduct, setSelectedProduct]);

  if (!selectedProduct || !activeProduct) return null;

  const isLive = isProductLive(activeProduct, nowMs);
  const sizeStock = getSizeStock(activeProduct, selectedSize);
  const orderableLimit = getOrderableSizeLimit(activeProduct, selectedSize);
  const isSelectedSizePreorder = isSizePreorder(activeProduct, selectedSize);
  const alreadyInCart = cart
    .filter((c) => c.productId === activeProduct.id && c.size === selectedSize)
    .reduce((sum, c) => sum + c.quantity, 0);
  const remainingAddable = Math.max(0, orderableLimit - alreadyInCart);

  const chartData = getEffectiveSizeChartData(activeProduct, storeConfig.sizeCharts);

  const handleSelectColor = (colorName: string, variantImg?: string) => {
    setSelectedColor(colorName);
    setFeedback(null);
    if (variantImg) {
      const idx = gallery.indexOf(variantImg);
      setActiveImageIdx(idx >= 0 ? idx : 0);
    } else {
      setActiveImageIdx(0);
    }
  };

  const handleAdd = () => {
    if (!isLive) {
      setFeedback(
        activeProduct.publishAtMs && activeProduct.publishAtMs > nowMs
          ? tx(
              lang,
              `Энэ загвар ${formatLocalizedDateTime(activeProduct.publishAtMs, lang)} цагт нээгдэнэ.`,
              `This item drops on ${formatLocalizedDateTime(activeProduct.publishAtMs, lang)}.`,
            )
          : tx(lang, 'Энэ загвар одоогоор захиалах боломжгүй байна.', 'This item is currently unavailable.'),
      );
      return;
    }
    if (remainingAddable <= 0) {
      setFeedback(
        orderableLimit <= 0
          ? tx(lang, 'Энэ хэмжээ дууссан байна.', 'Selected size is out of stock.')
          : activeProduct.unlimitedStock || activeProduct.allowPreorder
            ? tx(lang, 'Энэ хэмжээг нэмж чадсангүй.', 'Could not add more of this size.')
            : tx(
                lang,
                `Энэ хэмжээний боломжит бүх үлдэгдэл (${sizeStock}) таны сагсанд орсон байна.`,
                `All available stock (${sizeStock}) for this size is already in your bag.`,
              ),
      );
      return;
    }
    const clampedQty = Math.min(remainingAddable, Math.max(1, quantity));
    const res = addToCart(
      activeProduct,
      selectedSize,
      clampedQty,
      selectedColor || undefined,
    );
    if (!res.ok) {
      setFeedback(res.message || tx(lang, 'Сагсанд нэмж чадсангүй.', 'Could not add item to bag.'));
      return;
    }
    setSelectedProduct(null);
  };

  const categoryLabel =
    storeConfig.categories.find((c) => c.id === activeProduct.category)?.label ??
    activeProduct.category;

  const motifLabelMap: Record<string, string> = {
    spike: tx(lang, 'Од', 'Spike'),
    chain: tx(lang, 'Гинж', 'Chain'),
    fluid: tx(lang, 'Долгион', 'Fluid'),
    reticle: tx(lang, 'Хараа', 'Reticle'),
    orb: tx(lang, 'Бөмбөрцөг', 'Orb'),
    crest: tx(lang, 'Сүлд', 'Crest'),
  };

  const chartLabelMap: Record<string, string> = {
    tops: tx(lang, 'Дээд хувцас', 'Tops'),
    tees: tx(lang, 'Футболк', 'Tees'),
    bottoms: tx(lang, 'Өмд', 'Bottoms'),
    accessories: tx(lang, 'Малгай & Хэрэгсэл', 'Accessories'),
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040406]/80 backdrop-blur-sm p-0 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setSelectedProduct(null);
      }}
    >
      <div className="relative y2k-space-panel border border-white/15 w-full max-w-[1060px] max-h-[100dvh] sm:max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={() => setSelectedProduct(null)}
          aria-label={tx(lang, 'Бүтээгдэхүүний цонх хаах', 'Close product modal')}
          className="absolute top-4 right-4 z-20 p-2 bg-[#040407] border border-white/20 text-[#F5F6FA] hover:border-[#FFFFFF] hover:text-[#FFFFFF] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Gallery */}
          <div className="lg:col-span-6 bg-[#06060A] border-b lg:border-b-0 lg:border-r border-white/10 p-4 sm:p-6 flex flex-col gap-4">
            {(() => {
              const activeVariant = colorOptions.find((c) => c.name === selectedColor);
              const currentUrl = gallery[activeImageIdx];
              const hoverUrl =
                activeProduct.hoverImageUrl || activeProduct.galleryUrls?.[0] || undefined;
              const showHoverOnMain =
                Boolean(hoverUrl && hoverUrl !== currentUrl) &&
                (!activeVariant?.imageUrl || currentUrl === activeVariant.imageUrl);
              const discountPct = getDiscountPercent(
                activeProduct.price,
                activeProduct.compareAtPrice,
              );
              return (
                <div className="relative group aspect-[4/3] w-full overflow-hidden bg-white border border-white/25">
                  <GarmentVisual
                    imageUrl={currentUrl}
                    secondaryImageUrl={showHoverOnMain ? hoverUrl : undefined}
                    name={selectedColor ? `${activeProduct.name} — ${selectedColor}` : activeProduct.name}
                    sku={activeProduct.sku}
                    garmentType={activeProduct.garmentType}
                    motifType={activeProduct.motifType}
                    priority
                    className="w-full h-full"
                  />
                  {discountPct !== null && (
                    <span
                      className="absolute top-2.5 left-2.5 z-20 bg-[#D91E36] text-[#FFFFFF] px-2 py-1 font-mono text-[11px] font-bold tracking-wider tabular-nums leading-none pointer-events-none"
                      aria-label={tx(lang, `${discountPct}% хямдрал`, `${discountPct}% off`)}
                    >
                      -{discountPct}%
                    </span>
                  )}
                </div>
              );
            })()}

            {(gallery.length > 1 || loadingMedia) && (
              <div className="flex items-center gap-2.5 overflow-x-auto">
                {gallery.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={tx(lang, `Зураг ${idx + 1} харах`, `View image ${idx + 1}`)}
                    className={`w-20 aspect-[4/3] overflow-hidden bg-white border shrink-0 cursor-pointer transition-all ${
                      activeImageIdx === idx
                        ? 'border-[#FF4D5A]'
                        : 'border-white/20 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <GarmentVisual
                      imageUrl={url}
                      name={tx(lang, `${activeProduct.name} зураг ${idx + 1}`, `${activeProduct.name} view ${idx + 1}`)}
                      sku={activeProduct.sku}
                      garmentType={activeProduct.garmentType}
                      motifType={activeProduct.motifType}
                      compact
                    />
                  </button>
                ))}
                {loadingMedia && (
                  <div
                    className="w-20 aspect-[4/3] border border-white/15 bg-white/[0.06] animate-pulse shrink-0"
                    aria-label={tx(lang, 'Нэмэлт зураг ачаалж байна', 'Loading extra photos')}
                  />
                )}
              </div>
            )}
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col gap-5">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#9D9FAA]">
                <span>{renderCategoryLabel(categoryLabel)}</span>
                {selectedProduct.brand && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#D4D6E0]">{selectedProduct.brand}</span>
                  </>
                )}
                {selectedProduct.dropTag && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#FF6B74] font-mono font-semibold">{selectedProduct.dropTag}</span>
                  </>
                )}
              </div>

              <h2
                id="pdp-title"
                className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#FFFFFF]"
              >
                {selectedProduct.name}
              </h2>

              {(() => {
                const discountPct = getDiscountPercent(
                  selectedProduct.price,
                  selectedProduct.compareAtPrice,
                );
                const savings =
                  discountPct !== null && selectedProduct.compareAtPrice
                    ? selectedProduct.compareAtPrice - selectedProduct.price
                    : 0;
                return (
                  <div className="mt-2 flex flex-col gap-1">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono text-xl sm:text-2xl font-semibold text-[#FFFFFF] tabular-nums">
                      {discountPct !== null && selectedProduct.compareAtPrice ? (
                        <>
                          <span className="text-[#FF6B74] font-bold">
                            {formatMnt(selectedProduct.price)}
                          </span>
                          <span className="text-base line-through text-[#8E90A0]">
                            {formatMnt(selectedProduct.compareAtPrice)}
                          </span>
                        </>
                      ) : (
                        <span>{formatMnt(selectedProduct.price)}</span>
                      )}
                    </div>
                    {discountPct !== null && savings > 0 && (
                      <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[#9D9FAA]">
                        <span className="font-semibold text-[#FF6B74]">-{discountPct}%</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {tx(
                            lang,
                            `${formatMnt(savings)} хэмнэнэ`,
                            `Save ${formatMnt(savings)}`,
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <p className="text-sm text-[#C8CAD6] leading-relaxed">
              {selectedProduct.description}
            </p>

            <div className="py-3 border-y border-white/10 flex flex-col gap-2 text-xs">
              <div className="flex items-start justify-between gap-4">
                <span className="text-[#9D9FAA] whitespace-nowrap shrink-0">
                  {tx(lang, 'Материалын үзүүлэлт', 'Fabric Spec')}
                </span>
                <span className="text-[#FFFFFF] font-medium text-right">
                  {selectedProduct.fabricSpec}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#9D9FAA] whitespace-nowrap shrink-0">
                  {tx(lang, 'Билгэдэл', 'Motif')}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#FFFFFF] font-mono">
                  <MotifGlyph motifType={selectedProduct.motifType} className="w-3.5 h-3.5 text-[#FFFFFF]" />
                  {motifLabelMap[selectedProduct.motifType] || selectedProduct.motifType}
                </span>
              </div>
            </div>

            {/* Matching Bundle Deals Callout */}
            {matchingBundles.length > 0 && (
              <div className="flex flex-col gap-2">
                {matchingBundles.map(({ bundle, pricing }) => (
                  <div
                    key={bundle.id}
                    className="bg-[#140A0E] border border-[#D91E36]/45 px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex items-start gap-2.5">
                      <Package className="w-4 h-4 text-[#FF6B74] shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#FFFFFF] truncate">
                          {bundle.name}
                        </p>
                        <p className="text-[11px] font-mono text-[#C8CAD6] tabular-nums">
                          {formatMnt(pricing.bundlePrice)}{' '}
                          <span className="line-through text-[#7D7F8E]">
                            {formatMnt(pricing.retailTotal)}
                          </span>{' '}
                          <span className="text-[#34D399]">
                            · {tx(lang, 'Хэмнэлт', 'Save')} {formatMnt(pricing.savings)}
                          </span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={pricing.hasSoldOutProduct}
                      onClick={() => {
                        setSelectedProduct(null);
                        setSelectedBundle(bundle);
                      }}
                      className="px-2.5 py-1.5 bg-[#D91E36] hover:bg-[#FF3349] text-white font-mono text-[10px] font-bold uppercase tracking-wider shrink-0 disabled:opacity-40 cursor-pointer transition-colors"
                    >
                      {pricing.hasSoldOutProduct
                        ? tx(lang, 'Дууссан', 'Sold Out')
                        : tx(lang, 'Багц үзэх', 'View Bundle')}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Color Swatch Selector */}
            {colorOptions.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-[#FFFFFF] mb-2">
                  {tx(lang, 'Өнгө сонгох', 'Select Color')}:{' '}
                  <span className="font-normal text-[#9D9FAA]">
                    {selectedColor || colorOptions[0].name}
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  {colorOptions.map((color) => {
                    const active = selectedColor === color.name;
                    return (
                      <button
                        key={color.name}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectColor(color.name, color.imageUrl)}
                        className={`inline-flex items-center gap-2 pb-1 text-xs border-b-2 transition-colors cursor-pointer ${
                          active
                            ? 'border-[#FF4D5A] text-[#FFFFFF] font-semibold'
                            : 'border-transparent text-[#9D9FAA] hover:text-[#FFFFFF]'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-full border shrink-0 ${
                            active
                              ? 'border-white ring-1 ring-[#FF4D5A] ring-offset-1 ring-offset-[#07070B]'
                              : 'border-white/30'
                          }`}
                          style={{ backgroundColor: color.hex }}
                          aria-hidden="true"
                        />
                        <span>{color.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size Selector */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#FFFFFF]">
                  {tx(lang, 'Хэмжээ сонгох', 'Select Size')}
                  {selectedSize && (
                    <span className="ml-2 font-normal text-[#9D9FAA]">
                      (
                      {selectedProduct.unlimitedStock
                        ? tx(lang, 'Бэлэн', 'In stock')
                        : sizeStock > 0
                          ? tx(lang, `${sizeStock} ш бэлэн`, `${sizeStock} in stock`)
                          : selectedProduct.allowPreorder
                            ? tx(lang, 'Урьдчилсан захиалга', 'Pre-order')
                            : tx(lang, 'Дууссан', 'Sold Out')}
                      )
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => openSizingForProduct(selectedProduct.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#FF6B74] hover:text-[#FFFFFF] hover:underline cursor-pointer"
                >
                  <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tx(lang, 'Хэмжээ тооцоолох', 'Calculate Fit')}</span>
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {selectedProduct.sizes.map((sz) => {
                  const st = getSizeStock(selectedProduct, sz);
                  const isPreorderSz = isSizePreorder(selectedProduct, sz);
                  const isOos = st <= 0 && !isPreorderSz;
                  const active = selectedSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      disabled={isOos}
                      onClick={() => {
                        setSelectedSize(sz);
                        setQuantity(1);
                        setFeedback(null);
                      }}
                      className={`py-2.5 text-xs font-mono font-semibold border transition-colors ${
                        isOos
                          ? 'border-white/10 bg-[#06060A] text-[#555766] line-through cursor-not-allowed'
                          : active
                            ? 'y2k-chrome-btn border-[#FFFFFF] cursor-pointer'
                            : isPreorderSz
                              ? 'border-white/15 border-dashed bg-[#06060A] text-[#C8CAD6] hover:border-[#FF4D5A] cursor-pointer'
                              : 'border-white/15 bg-[#06060A] text-[#F5F6FA] hover:border-[#FF4D5A] cursor-pointer'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
              {activeProduct.allowPreorder && !activeProduct.unlimitedStock && sizeStock > 0 && quantity > sizeStock && (
                <p className="mt-2 text-[11px] text-[#9D9FAA]">
                  {tx(
                    lang,
                    `${sizeStock} ш бэлэн, үлдсэн ${quantity - sizeStock} ш нь урьдчилсан захиалгаар орно.`,
                    `${sizeStock} in stock; remaining ${quantity - sizeStock} will be pre-ordered.`,
                  )}
                </p>
              )}
            </div>

            {!isLive && (
              <div className="p-3 bg-[#1D0E12] border border-[#FF4D5A]/40 text-xs text-[#FF8A95]">
                {selectedProduct.publishAtMs && selectedProduct.publishAtMs > nowMs
                  ? tx(
                      lang,
                      `Товлосон нээлт: ${formatLocalizedDateTime(selectedProduct.publishAtMs, lang)}`,
                      `Scheduled release: ${formatLocalizedDateTime(selectedProduct.publishAtMs, lang)}`,
                    )
                  : tx(lang, 'Энэ загвар түр хаагдсан байна.', 'This item is currently unavailable.')}
              </div>
            )}

            {/* Quantity Stepper + Add to Bag */}
            <div className="flex items-center gap-3 pt-1">
              <div className="inline-flex items-center border border-[#232330] bg-[#070709]">
                <button
                  type="button"
                  aria-label={tx(lang, 'Тоо ширхэг хасах', 'Decrease quantity')}
                  disabled={!isLive || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-3 text-[#F2F3F7] hover:bg-[#161620] disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center font-mono text-sm tabular-nums text-[#F2F3F7]">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label={tx(lang, 'Тоо ширхэг нэмэх', 'Increase quantity')}
                  disabled={!isLive || quantity >= Math.max(1, remainingAddable)}
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, remainingAddable), q + 1))}
                  className="p-3 text-[#F2F3F7] hover:bg-[#161620] disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={!isLive || orderableLimit <= 0 || remainingAddable <= 0}
                onClick={handleAdd}
                className="y2k-chamfer y2k-chrome-btn flex-1 py-3 px-5 text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                {!isLive
                  ? tx(lang, 'Нээлт хүлээгдэж байна', 'Drop Scheduled')
                  : orderableLimit <= 0
                    ? tx(lang, 'Дууссан', 'Sold Out')
                    : remainingAddable <= 0
                      ? tx(lang, 'Боломжит үлдэгдэл сагсанд орсон', 'Max Stock in Bag')
                      : isSelectedSizePreorder
                        ? `${tx(lang, 'Урьдчилсан захиалга', 'Pre-order')} · ${formatMnt(selectedProduct.price * quantity)}`
                        : `${tx(lang, 'Сагсанд хийх', 'Add to Bag')} · ${formatMnt(selectedProduct.price * quantity)}`}
              </button>
            </div>

            {feedback && (
              <p className="text-xs text-[#FF6B78] font-medium" role="alert">
                {feedback}
              </p>
            )}

            {/* Per-Garment Measurement Spec Table (visible by default) */}
            <div className="pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowChart((v) => !v)}
                aria-expanded={showChart}
                className="w-full flex items-center justify-between text-xs font-medium text-[#9D9FAA] hover:text-[#FFFFFF] cursor-pointer py-1"
              >
                <span>
                  {tx(lang, 'Хэмжээний хүснэгт', 'Size Table')} ({chartLabelMap[chartData.mode] || chartData.mode})
                </span>
                <span className="font-mono text-[#FFFFFF]">
                  {showChart ? tx(lang, 'Нуух', 'Hide') : tx(lang, 'Харах', 'Show')}
                </span>
              </button>

              {showChart && (
                <div className="mt-2 overflow-x-auto">
                  {chartData.mode === 'accessories' ? (
                    <div className="flex flex-col gap-1 text-xs text-[#9899A6] leading-relaxed">
                      <p>
                        <strong className="text-[#FFFFFF]">{chartData.accessorySizeLabel}</strong> —{' '}
                        {chartData.accessoryRange}
                      </p>
                      {chartData.accessoryNote && <p>{chartData.accessoryNote}</p>}
                    </div>
                  ) : chartData.mode === 'custom' ? (
                    <table className="w-full text-[11px] font-mono tabular-nums border-collapse text-[#C8C9D4]">
                      <thead>
                        <tr className="border-b border-[#232330] text-[#9899A6] text-left font-sans">
                          <th className="py-1.5 pr-2">{tx(lang, 'Хэмжээ', 'Size')}</th>
                          <th className="py-1.5 pr-2">{tx(lang, 'Өндөр', 'Height')}</th>
                          <th className="py-1.5 pr-2">{tx(lang, 'Жин', 'Weight')}</th>
                          {(chartData.customColumns ?? []).map((col, idx) => (
                            <th key={idx} className="py-1.5 pr-2">{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(chartData.customRows ?? []).map((r, i) => (
                          <tr
                            key={i}
                            className={`border-b border-[#1A1A24] ${
                              selectedSize === r.size ? 'bg-white/[0.06] text-[#FFFFFF]' : ''
                            }`}
                          >
                            <td className="py-1.5 pr-2 font-semibold text-[#F2F3F7]">{r.size}</td>
                            <td className="py-1.5 pr-2">{r.heightRange}</td>
                            <td className="py-1.5 pr-2">{r.weightRange}</td>
                            {(r.values ?? []).map((val, vIdx) => (
                              <td key={vIdx} className="py-1.5 pr-2">{val}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : chartData.mode === 'bottoms' ? (
                    <table className="w-full text-[11px] font-mono tabular-nums border-collapse text-[#C8C9D4]">
                      <thead>
                        <tr className="border-b border-[#232330] text-[#9899A6] text-left font-sans">
                          <th className="py-1.5 pr-2">{tx(lang, 'Хэмжээ', 'Size')}</th>
                          <th className="py-1.5 pr-2">{tx(lang, 'Өндөр', 'Height')}</th>
                          <th className="py-1.5 pr-2">{tx(lang, 'Жин', 'Weight')}</th>
                          <th className="py-1.5 pr-2">{tx(lang, 'Бэлхүүс', 'Waist')}</th>
                          <th className="py-1.5 pr-2">{tx(lang, 'Урт', 'Length')}</th>
                          <th className="py-1.5">{tx(lang, 'Гуя', 'Thigh')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chartData.bottomRows.map((r) => (
                          <tr
                            key={r.size}
                            className={`border-b border-[#1A1A24] ${
                              selectedSize === r.size ? 'bg-white/[0.06] text-[#FFFFFF]' : ''
                            }`}
                          >
                            <td className="py-1.5 pr-2 font-semibold text-[#F2F3F7]">{r.size}</td>
                            <td className="py-1.5 pr-2">{r.heightRange}</td>
                            <td className="py-1.5 pr-2">{r.weightRange}</td>
                            <td className="py-1.5 pr-2">{r.waistCm}</td>
                            <td className="py-1.5 pr-2">{r.lengthCm}</td>
                            <td className="py-1.5">{r.thighCm}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <table className="w-full text-[11px] font-mono tabular-nums border-collapse text-[#C8C9D4]">
                      <thead>
                        <tr className="border-b border-[#232330] text-[#9899A6] text-left font-sans">
                          <th className="py-1.5 pr-2">{tx(lang, 'Хэмжээ', 'Size')}</th>
                          <th className="py-1.5 pr-2">{tx(lang, 'Өндөр', 'Height')}</th>
                          <th className="py-1.5 pr-2">{tx(lang, 'Жин', 'Weight')}</th>
                          <th className="py-1.5 pr-2">{tx(lang, 'Цээж', 'Chest')}</th>
                          <th className="py-1.5 pr-2">{tx(lang, 'Мөр', 'Shoulder')}</th>
                          <th className="py-1.5 pr-2">{tx(lang, 'Урт', 'Length')}</th>
                          <th className="py-1.5">{tx(lang, 'Ханцуй', 'Sleeve')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chartData.topRows.map((r) => (
                          <tr
                            key={r.size}
                            className={`border-b border-[#1A1A24] ${
                              selectedSize === r.size ? 'bg-white/[0.06] text-[#FFFFFF]' : ''
                            }`}
                          >
                            <td className="py-1.5 pr-2 font-semibold text-[#F2F3F7]">{r.size}</td>
                            <td className="py-1.5 pr-2">{r.heightRange}</td>
                            <td className="py-1.5 pr-2">{r.weightRange}</td>
                            <td className="py-1.5 pr-2">{r.chestCm}</td>
                            <td className="py-1.5 pr-2">{r.shoulderCm}</td>
                            <td className="py-1.5 pr-2">{r.lengthCm}</td>
                            <td className="py-1.5">{r.sleeveCm}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

