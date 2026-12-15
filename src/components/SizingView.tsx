import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMnt } from '../utils/commerce';
import { calculateRecommendedSize } from '../utils/sizing';
import { GarmentVisual } from './GarmentVisual';

type ChartTab = 'tops' | 'tees' | 'bottoms' | 'accessories';

export function SizingView() {
  const { products, storeConfig, sizingTargetProductId, addToCart } = useStore();
  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const [selectedProductId, setSelectedProductId] = useState<string>(
    () => sizingTargetProductId || activeProducts[0]?.id || '',
  );
  const [heightInput, setHeightInput] = useState<string>('176');
  const [weightInput, setWeightInput] = useState<string>('72');
  const [quantity, setQuantity] = useState<number>(1);
  const [chartTab, setChartTab] = useState<ChartTab>('tops');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (sizingTargetProductId && activeProducts.some((p) => p.id === sizingTargetProductId)) {
      setSelectedProductId(sizingTargetProductId);
    } else if (!activeProducts.some((p) => p.id === selectedProductId) && activeProducts[0]) {
      setSelectedProductId(activeProducts[0].id);
    }
  }, [sizingTargetProductId, activeProducts, selectedProductId]);

  const targetProduct = useMemo(
    () => activeProducts.find((p) => p.id === selectedProductId) || activeProducts[0],
    [activeProducts, selectedProductId],
  );

  const heightCm = Number(heightInput);
  const weightKg = Number(weightInput);

  const recommendation = useMemo(() => {
    if (!targetProduct) return null;
    if (!heightInput.trim() || !weightInput.trim() || !Number.isFinite(heightCm) || !Number.isFinite(weightKg)) {
      return null;
    }
    return calculateRecommendedSize(heightCm, weightKg, targetProduct, storeConfig.sizeCharts);
  }, [targetProduct, heightInput, weightInput, heightCm, weightKg, storeConfig.sizeCharts]);

  useEffect(() => {
    setQuantity(1);
    setFeedback(null);
    if (recommendation) {
      setChartTab(recommendation.chartType);
    }
  }, [selectedProductId, recommendation?.recommendedSize]);

  const handleDirectAdd = () => {
    if (!targetProduct || !recommendation || recommendation.outOfRange) return;
    const res = addToCart(targetProduct, recommendation.recommendedSize, quantity);
    if (!res.ok) {
      setFeedback(res.message || 'Сагсанд нэмж чадсангүй.');
    } else {
      setFeedback(res.message || `${targetProduct.name} (${recommendation.recommendedSize}) сагсанд нэмэгдлээ.`);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="pb-6 border-b border-[#DCDAD3]">
        <p className="text-xs font-mono text-[#5E5C56] mb-1">
          Vesquex Fit System · Height & Weight Calibration
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#121211]">
          Sizing Calculator & Guide
        </h1>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Calculator Form (Height cm & Weight kg ONLY) */}
        <section className="lg:col-span-5 bg-[#FFFFFF] border border-[#DCDAD3] p-6 sm:p-8 flex flex-col gap-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#121211]">
              Calculate Your Fit
            </h2>
            <p className="mt-1 text-xs text-[#5E5C56]">
              Enter your height (cm) and weight (kg) to match against our Ulaanbaatar garment specs.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="sizing-product" className="text-xs font-semibold text-[#121211]">
              Garment
            </label>
            <select
              id="sizing-product"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full px-3 py-2.5 bg-[#F7F6F3] border border-[#DCDAD3] text-sm text-[#121211] focus:outline-none focus:border-[#121211]"
            >
              {activeProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.category}) — {formatMnt(p.price)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="sizing-height" className="text-xs font-semibold text-[#121211]">
                Height (cm)
              </label>
              <input
                id="sizing-height"
                type="number"
                inputMode="numeric"
                min={100}
                max={240}
                value={heightInput}
                onChange={(e) => setHeightInput(e.target.value)}
                placeholder="176"
                className="w-full px-3 py-2.5 bg-[#F7F6F3] border border-[#DCDAD3] font-mono text-sm tabular-nums text-[#121211] focus:outline-none focus:border-[#121211]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="sizing-weight" className="text-xs font-semibold text-[#121211]">
                Weight (kg)
              </label>
              <input
                id="sizing-weight"
                type="number"
                inputMode="numeric"
                min={30}
                max={200}
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                placeholder="72"
                className="w-full px-3 py-2.5 bg-[#F7F6F3] border border-[#DCDAD3] font-mono text-sm tabular-nums text-[#121211] focus:outline-none focus:border-[#121211]"
              />
            </div>
          </div>

          {/* Recommendation Result */}
          {targetProduct && recommendation && (
            <div
              className="mt-1 pt-5 border-t border-[#DCDAD3] flex flex-col gap-4"
              aria-live="polite"
            >
              <div className="flex items-center gap-4">
                <div className="w-20 aspect-[4/3] bg-[#EAE8E1] border border-[#DCDAD3] overflow-hidden shrink-0">
                  <GarmentVisual
                    imageUrl={targetProduct.imageUrl}
                    name={targetProduct.name}
                    sku={targetProduct.sku}
                    garmentType={targetProduct.garmentType}
                    motifType={targetProduct.motifType}
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-mono text-[#5E5C56]">
                    Recommended Size · {recommendation.chartType}
                  </p>
                  <p
                    className={`font-display text-3xl font-bold mt-0.5 ${
                      recommendation.outOfRange ? 'text-[#B8292F]' : 'text-[#121211]'
                    }`}
                  >
                    {recommendation.recommendedSize}
                  </p>
                  <p className="text-xs text-[#5E5C56] truncate">{targetProduct.name}</p>
                </div>
              </div>

              <p className="text-xs text-[#4A4843] leading-relaxed">{recommendation.note}</p>

              {recommendation.outOfRange ? (
                <div className="p-3.5 bg-[#EFECE6] border border-[#DCDAD3] text-xs text-[#121211]">
                  <p className="font-semibold">Захиалгаар (Custom Studio Order)</p>
                  <p className="mt-1 text-[#5E5C56]">
                    Таны биеийн харьцаа стандарт хэмжээний хязгаараас зөрж байгаа тул{' '}
                    {storeConfig.siteContent.instagramHandle || '@vesquex.ub'} хуудсаар холбогдож
                    тусгай хэмжээгээр захиалаарай.
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="inline-flex items-center border border-[#DCDAD3] bg-[#F7F6F3]">
                    <button
                      type="button"
                      aria-label="Decrease sizing quantity"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="p-2.5 text-[#121211] hover:bg-[#EAE8E1] disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-9 text-center font-mono text-sm tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase sizing quantity"
                      disabled={quantity >= Math.max(1, recommendation.availableStock)}
                      onClick={() =>
                        setQuantity((q) => Math.min(Math.max(1, recommendation.availableStock), q + 1))
                      }
                      className="p-2.5 text-[#121211] hover:bg-[#EAE8E1] disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={recommendation.availableStock <= 0}
                    onClick={handleDirectAdd}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#121211] text-[#F7F6F3] text-xs font-semibold hover:bg-[#2A2A27] disabled:bg-[#A6A39B] disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {recommendation.availableStock > 0
                        ? `Add ${recommendation.recommendedSize} to Bag`
                        : 'Out of Stock'}
                    </span>
                  </button>
                </div>
              )}

              {feedback && <p className="text-xs font-medium text-[#121211]">{feedback}</p>}
            </div>
          )}
        </section>

        {/* Right: Reference Size Charts */}
        <section className="lg:col-span-7 bg-[#FFFFFF] border border-[#DCDAD3] p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#DCDAD3]">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#121211]">
                Studio Measurement Charts
              </h2>
              <p className="text-xs text-[#5E5C56] mt-0.5">
                Flat-lay garment measurements in centimeters (±1.5 cm tolerance).
              </p>
            </div>

            <div className="flex items-center gap-1 bg-[#F7F6F3] p-1 border border-[#DCDAD3]" role="tablist">
              {(['tops', 'tees', 'bottoms', 'accessories'] as ChartTab[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={chartTab === tab}
                  onClick={() => setChartTab(tab)}
                  className={`px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    chartTab === tab
                      ? 'bg-[#121211] text-[#F7F6F3]'
                      : 'text-[#5E5C56] hover:text-[#121211]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            {chartTab === 'accessories' ? (
              <div className="py-4 flex flex-col gap-2">
                <p className="text-sm font-semibold text-[#121211]">
                  {storeConfig.sizeCharts.accessorySizeLabel}
                </p>
                <p className="font-mono text-xs text-[#5E5C56]">
                  {storeConfig.sizeCharts.accessoryRange}
                </p>
                <p className="text-sm text-[#4A4843] leading-relaxed">
                  {storeConfig.sizeCharts.accessoryNote}
                </p>
              </div>
            ) : chartTab === 'bottoms' ? (
              <table className="w-full text-left border-collapse text-xs sm:text-sm font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-[#DCDAD3] text-[#5E5C56] font-sans text-xs">
                    <th className="py-2.5 pr-3">Size</th>
                    <th className="py-2.5 pr-3">Height (cm)</th>
                    <th className="py-2.5 pr-3">Weight (kg)</th>
                    <th className="py-2.5 pr-3">Waist (cm)</th>
                    <th className="py-2.5 pr-3">Length (cm)</th>
                    <th className="py-2.5">Thigh (cm)</th>
                  </tr>
                </thead>
                <tbody>
                  {storeConfig.sizeCharts.bottoms.map((row) => (
                    <tr
                      key={row.size}
                      className={`border-b border-[#EAE8E1] ${
                        recommendation?.recommendedSize === row.size &&
                        recommendation.chartType === 'bottoms'
                          ? 'bg-[#EFECE6] font-semibold'
                          : ''
                      }`}
                    >
                      <td className="py-3 pr-3 font-semibold text-[#121211]">{row.size}</td>
                      <td className="py-3 pr-3">{row.heightRange}</td>
                      <td className="py-3 pr-3">{row.weightRange}</td>
                      <td className="py-3 pr-3">{row.waistCm}</td>
                      <td className="py-3 pr-3">{row.lengthCm}</td>
                      <td className="py-3">{row.thighCm}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left border-collapse text-xs sm:text-sm font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-[#DCDAD3] text-[#5E5C56] font-sans text-xs">
                    <th className="py-2.5 pr-3">Size</th>
                    <th className="py-2.5 pr-3">Height (cm)</th>
                    <th className="py-2.5 pr-3">Weight (kg)</th>
                    <th className="py-2.5 pr-3">Chest</th>
                    <th className="py-2.5 pr-3">Shoulder</th>
                    <th className="py-2.5 pr-3">Length</th>
                    <th className="py-2.5">Sleeve</th>
                  </tr>
                </thead>
                <tbody>
                  {(chartTab === 'tees'
                    ? storeConfig.sizeCharts.tees
                    : storeConfig.sizeCharts.tops
                  ).map((row) => (
                    <tr
                      key={row.size}
                      className={`border-b border-[#EAE8E1] ${
                        recommendation?.recommendedSize === row.size &&
                        recommendation.chartType === chartTab
                          ? 'bg-[#EFECE6] font-semibold'
                          : ''
                      }`}
                    >
                      <td className="py-3 pr-3 font-semibold text-[#121211]">{row.size}</td>
                      <td className="py-3 pr-3">{row.heightRange}</td>
                      <td className="py-3 pr-3">{row.weightRange}</td>
                      <td className="py-3 pr-3">{row.chestCm}</td>
                      <td className="py-3 pr-3">{row.shoulderCm}</td>
                      <td className="py-3 pr-3">{row.lengthCm}</td>
                      <td className="py-3">{row.sleeveCm}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
