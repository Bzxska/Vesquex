import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Ruler, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMnt, getSizeStock } from '../utils/commerce';
import { resolveChartModeForProduct } from '../utils/sizing';
import { GarmentVisual, MotifGlyph } from './GarmentVisual';

export function ProductDetailModal() {
  const {
    selectedProduct,
    setSelectedProduct,
    cart,
    addToCart,
    openSizingForProduct,
    storeConfig,
  } = useStore();

  const [selectedSize, setSelectedSize] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [activeImageIdx, setActiveImageIdx] = useState<number>(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showChart, setShowChart] = useState<boolean>(false);

  const gallery = useMemo(() => {
    if (!selectedProduct) return [];
    const list: string[] = [];
    if (selectedProduct.imageUrl) list.push(selectedProduct.imageUrl);
    if (selectedProduct.galleryUrls) {
      for (const u of selectedProduct.galleryUrls) {
        if (u && !list.includes(u)) list.push(u);
      }
    }
    return list;
  }, [selectedProduct]);

  useEffect(() => {
    if (!selectedProduct) return;
    const firstInStock =
      selectedProduct.sizes.find((sz) => getSizeStock(selectedProduct, sz) > 0) ||
      selectedProduct.sizes[0] ||
      'OS';
    setSelectedSize(firstInStock);
    setQuantity(1);
    setActiveImageIdx(0);
    setFeedback(null);
    setShowChart(false);
  }, [selectedProduct]);

  useEffect(() => {
    if (!selectedProduct) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedProduct(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedProduct, setSelectedProduct]);

  if (!selectedProduct) return null;

  const sizeStock = getSizeStock(selectedProduct, selectedSize);
  const alreadyInCart =
    cart.find((c) => c.productId === selectedProduct.id && c.size === selectedSize)?.quantity ?? 0;
  const remainingAddable = Math.max(0, sizeStock - alreadyInCart);

  const chartMode = resolveChartModeForProduct(selectedProduct);
  const topRows =
    selectedProduct.customSizeChart?.tops?.length
      ? selectedProduct.customSizeChart.tops
      : chartMode === 'tees'
        ? storeConfig.sizeCharts.tees
        : storeConfig.sizeCharts.tops;
  const bottomRows =
    selectedProduct.customSizeChart?.bottoms?.length
      ? selectedProduct.customSizeChart.bottoms
      : storeConfig.sizeCharts.bottoms;

  const handleAdd = () => {
    if (remainingAddable <= 0) {
      setFeedback(
        sizeStock <= 0
          ? 'Энэ хэмжээ дууссан байна.'
          : `Энэ хэмжээний боломжит бүх үлдэгдэл (${sizeStock}) таны сагсанд орсон байна.`,
      );
      return;
    }
    const clampedQty = Math.min(remainingAddable, Math.max(1, quantity));
    const res = addToCart(selectedProduct, selectedSize, clampedQty);
    if (!res.ok) {
      setFeedback(res.message || 'Сагсанд нэмж чадсангүй.');
      return;
    }
    setSelectedProduct(null);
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
          aria-label="Close product details"
          className="absolute top-4 right-4 z-20 p-2 bg-[#040407] border border-white/20 text-[#F5F6FA] hover:border-[#FFFFFF] hover:text-[#FFFFFF] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Gallery */}
          <div className="lg:col-span-7 bg-[#06060A] border-b lg:border-b-0 lg:border-r border-white/10 p-4 sm:p-6 flex flex-col gap-4">
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#09090E] border border-white/15">
              <GarmentVisual
                imageUrl={gallery[activeImageIdx]}
                name={selectedProduct.name}
                sku={selectedProduct.sku}
                garmentType={selectedProduct.garmentType}
                motifType={selectedProduct.motifType}
                className="w-full h-full"
              />
            </div>

            {gallery.length > 1 && (
              <div className="flex items-center gap-2.5 overflow-x-auto">
                {gallery.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`w-20 aspect-[4/3] overflow-hidden border shrink-0 cursor-pointer transition-all ${
                      activeImageIdx === idx
                        ? 'border-[#FF4D5A]'
                        : 'border-white/15 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={url}
                      alt={`${selectedProduct.name} angle ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col gap-5">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#9D9FAA]">
                <span>{selectedProduct.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{selectedProduct.sku}</span>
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

              <p className="mt-2 font-mono text-xl font-semibold text-[#FFFFFF] tabular-nums">
                {formatMnt(selectedProduct.price)}
              </p>
            </div>

            <p className="text-sm text-[#C8CAD6] leading-relaxed">
              {selectedProduct.description}
            </p>

            <div className="py-3 border-y border-white/10 flex flex-col gap-2 text-xs">
              <div className="flex items-start justify-between gap-4">
                <span className="text-[#9D9FAA] whitespace-nowrap shrink-0">Fabric Spec</span>
                <span className="text-[#FFFFFF] font-medium text-right">
                  {selectedProduct.fabricSpec}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#9D9FAA] whitespace-nowrap shrink-0">Archive Motif</span>
                <span className="inline-flex items-center gap-1.5 text-[#FFFFFF] font-mono capitalize">
                  <MotifGlyph motifType={selectedProduct.motifType} className="w-3.5 h-3.5 text-[#FFFFFF]" />
                  {selectedProduct.motifType}
                </span>
              </div>
            </div>

            {/* Size Selector */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#FFFFFF]">
                  Select Size
                  {selectedSize && (
                    <span className="ml-2 font-normal text-[#9D9FAA]">
                      ({sizeStock > 0 ? `${sizeStock} in stock` : 'Out of stock'})
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => openSizingForProduct(selectedProduct.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#FF6B74] hover:text-[#FFFFFF] hover:underline cursor-pointer"
                >
                  <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Calculate My Size</span>
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {selectedProduct.sizes.map((sz) => {
                  const st = getSizeStock(selectedProduct, sz);
                  const isOos = st <= 0;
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
                            : 'border-white/15 bg-[#06060A] text-[#F5F6FA] hover:border-[#FF4D5A] cursor-pointer'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity Stepper + Add to Bag */}
            <div className="flex items-center gap-3 pt-1">
              <div className="inline-flex items-center border border-[#232330] bg-[#070709]">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1}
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
                  aria-label="Increase quantity"
                  disabled={quantity >= Math.max(1, remainingAddable)}
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, remainingAddable), q + 1))}
                  className="p-3 text-[#F2F3F7] hover:bg-[#161620] disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={sizeStock <= 0 || remainingAddable <= 0}
                onClick={handleAdd}
                className="y2k-chamfer y2k-chrome-btn flex-1 py-3 px-5 text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                {sizeStock <= 0
                  ? 'Sold Out'
                  : remainingAddable <= 0
                    ? 'Max Stock in Bag'
                    : `Add to Bag · ${formatMnt(selectedProduct.price * quantity)}`}
              </button>
            </div>

            {feedback && (
              <p className="text-xs text-[#FF6B78] font-medium" role="alert">
                {feedback}
              </p>
            )}

            {/* Toggleable Measurement Spec Table */}
            <div className="pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowChart((v) => !v)}
                aria-expanded={showChart}
                className="w-full flex items-center justify-between text-xs font-medium text-[#9D9FAA] hover:text-[#FFFFFF] cursor-pointer py-1"
              >
                <span>Garment Measurements ({chartMode})</span>
                <span className="font-mono text-[#FFFFFF]">{showChart ? 'Hide' : 'Show'}</span>
              </button>

              {showChart && (
                <div className="mt-2 overflow-x-auto">
                  {chartMode === 'accessories' ? (
                    <p className="text-xs text-[#9899A6] leading-relaxed">
                      {selectedProduct.customSizeChart?.accessorySizeLabel ||
                        storeConfig.sizeCharts.accessorySizeLabel}{' '}
                      —{' '}
                      {selectedProduct.customSizeChart?.accessoryRange ||
                        storeConfig.sizeCharts.accessoryRange}
                    </p>
                  ) : chartMode === 'bottoms' ? (
                    <table className="w-full text-[11px] font-mono tabular-nums border-collapse text-[#C8C9D4]">
                      <thead>
                        <tr className="border-b border-[#232330] text-[#9899A6] text-left">
                          <th className="py-1.5 pr-2">Size</th>
                          <th className="py-1.5 pr-2">Waist</th>
                          <th className="py-1.5 pr-2">Length</th>
                          <th className="py-1.5">Thigh</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bottomRows.map((r) => (
                          <tr key={r.size} className="border-b border-[#1A1A24]">
                            <td className="py-1.5 pr-2 font-semibold text-[#F2F3F7]">{r.size}</td>
                            <td className="py-1.5 pr-2">{r.waistCm} cm</td>
                            <td className="py-1.5 pr-2">{r.lengthCm} cm</td>
                            <td className="py-1.5">{r.thighCm} cm</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <table className="w-full text-[11px] font-mono tabular-nums border-collapse text-[#C8C9D4]">
                      <thead>
                        <tr className="border-b border-[#232330] text-[#9899A6] text-left">
                          <th className="py-1.5 pr-2">Size</th>
                          <th className="py-1.5 pr-2">Chest</th>
                          <th className="py-1.5 pr-2">Shoulder</th>
                          <th className="py-1.5 pr-2">Length</th>
                          <th className="py-1.5">Sleeve</th>
                        </tr>
                      </thead>
                      <tbody>
                        {topRows.map((r) => (
                          <tr key={r.size} className="border-b border-[#1A1A24]">
                            <td className="py-1.5 pr-2 font-semibold text-[#F2F3F7]">{r.size}</td>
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
