import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMnt, isProductLive } from '../utils/commerce';
import { tx } from '../utils/i18n';
import { calculateRecommendedSize } from '../utils/sizing';
import { GarmentVisual } from './GarmentVisual';
import { SpaceBackdrop } from './SpaceBackdrop';

type ChartKind = 'tops' | 'tees' | 'bottoms' | 'accessories';

export function SizingView() {
  const { lang, nowMs, products, storeConfig, sizingTargetProductId, addToCart } = useStore();
  const activeProducts = useMemo(
    () => products.filter((p) => isProductLive(p, nowMs)),
    [products, nowMs],
  );

  const [selectedProductId, setSelectedProductId] = useState<string>(
    () => sizingTargetProductId || activeProducts[0]?.id || '',
  );
  const [heightInput, setHeightInput] = useState<string>('176');
  const [weightInput, setWeightInput] = useState<string>('72');
  const [quantity, setQuantity] = useState<number>(1);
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
    return calculateRecommendedSize(heightCm, weightKg, targetProduct, storeConfig.sizeCharts, lang);
  }, [targetProduct, heightInput, weightInput, heightCm, weightKg, storeConfig.sizeCharts, lang]);

  useEffect(() => {
    setQuantity(1);
    setFeedback(null);
  }, [selectedProductId, recommendation?.recommendedSize]);

  const handleDirectAdd = () => {
    if (!targetProduct || !recommendation || recommendation.outOfRange) return;
    const res = addToCart(targetProduct, recommendation.recommendedSize, quantity);
    if (!res.ok) {
      setFeedback(res.message || tx(lang, 'Сагсанд нэмж чадсангүй.', 'Could not add item to bag.'));
    } else {
      setFeedback(
        res.message ||
          tx(
            lang,
            `${targetProduct.name} (${recommendation.recommendedSize}) сагсанд нэмэгдлээ.`,
            `Added ${targetProduct.name} (${recommendation.recommendedSize}) to bag.`,
          ),
      );
    }
  };

  const chartLabelMap: Record<ChartKind, string> = {
    tops: tx(lang, 'Дээд хувцас', 'Tops'),
    tees: tx(lang, 'Футболк', 'Tees'),
    bottoms: tx(lang, 'Өмд', 'Bottoms'),
    accessories: tx(lang, 'Малгай & Хэрэгсэл', 'Accessories'),
  };

  return (
    <div className="flex flex-col">
      {/* BAND 1 (BLACK): Y2K Space Header */}
      <section className="relative overflow-hidden y2k-space-bg">
        <SpaceBackdrop variant="dark" className="opacity-70" />
        <div className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 pt-10 pb-8 text-center">
          <p className="text-xs font-mono text-[#9D9FAA] uppercase tracking-wider mb-1.5">
            {tx(
              lang,
              'Vesquex Тооцоолуур · Өндөр ба Жингийн Тохиргоо',
              'Vesquex Calculator · Height & Weight Spec',
            )}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#FFFFFF]">
            {tx(lang, 'Хэмжээний тооцоолуур', 'Sizing Calculator')}
          </h1>
        </div>
      </section>

      {/* Atmospheric Transition Gradient: Space Black -> Crisp White */}
      <div className="h-10 sm:h-14 w-full y2k-black-to-white" aria-hidden="true" />

      {/* BAND 2 (WHITE + SPACE OBJECTS): Crisp White Fit Calculator */}
      <section className="relative overflow-hidden w-full y2k-white-band">
        <SpaceBackdrop variant="light" className="opacity-65" />
        <div className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
          {/* Fit Calculator Card */}
          <div className="bg-white border border-[#DEDFE7] shadow-[0_14px_38px_-24px_rgba(5,5,7,0.22)] p-6 sm:p-8 flex flex-col gap-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#050507]">
                {tx(lang, 'Таарах хэмжээгээ олох', 'Find Your Studio Fit')}
              </h2>
              <p className="mt-1 text-xs text-[#5C5E6B]">
                {tx(
                  lang,
                  'Улаанбаатарын студийн эсгүүрийн хүснэгтээр шалгахын тулд өндөр (см) болон жингээ (кг) оруулна уу.',
                  'Enter height (cm) and weight (kg) to match against Ulaanbaatar studio pattern blocks.',
                )}
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="sizing-product" className="text-xs font-semibold text-[#050507]">
                {tx(lang, 'Загвар сонгох', 'Select Garment')}
              </label>
              <select
                id="sizing-product"
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#F7F8FA] border border-[#D4D6E0] text-sm text-[#050507] focus:outline-none focus:border-[#050507]"
              >
                {activeProducts.map((p) => {
                  const catLabel =
                    storeConfig.categories.find((c) => c.id === p.category)?.label ?? p.category;
                  return (
                    <option key={p.id} value={p.id}>
                      {p.name} ({catLabel}) — {formatMnt(p.price)}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="sizing-height" className="text-xs font-semibold text-[#050507]">
                  {tx(lang, 'Өндөр (см)', 'Height (cm)')}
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
                  className="w-full px-3 py-2.5 bg-[#F7F8FA] border border-[#D4D6E0] font-mono text-sm tabular-nums text-[#050507] focus:outline-none focus:border-[#050507]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="sizing-weight" className="text-xs font-semibold text-[#050507]">
                  {tx(lang, 'Жин (кг)', 'Weight (kg)')}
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
                  className="w-full px-3 py-2.5 bg-[#F7F8FA] border border-[#D4D6E0] font-mono text-sm tabular-nums text-[#050507] focus:outline-none focus:border-[#050507]"
                />
              </div>
            </div>

            {targetProduct && recommendation && (
              <div
                className="mt-1 pt-5 border-t border-[#E4E5ED] flex flex-col gap-4"
                aria-live="polite"
              >
                <div className="flex items-center gap-4">
                  <div className="w-20 aspect-[4/3] bg-white border border-[#D4D6E0] overflow-hidden shrink-0">
                    <GarmentVisual
                      imageUrl={targetProduct.imageUrl}
                      name={targetProduct.name}
                      sku={targetProduct.sku}
                      garmentType={targetProduct.garmentType}
                      motifType={targetProduct.motifType}
                      compact
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-[#5C5E6B]">
                      {tx(lang, 'Санал болгох хэмжээ', 'Recommended Size')} · {chartLabelMap[recommendation.chartType]}
                    </p>
                    <p
                      className={`font-display text-3xl font-extrabold mt-0.5 ${
                        recommendation.outOfRange ? 'text-[#B91C1C]' : 'text-[#050507]'
                      }`}
                    >
                      {recommendation.recommendedSize}
                    </p>
                    <p className="text-xs text-[#5C5E6B] truncate">{targetProduct.name}</p>
                  </div>
                </div>

                <p className="text-xs text-[#3C3E4A] leading-relaxed">{recommendation.note}</p>

                {recommendation.outOfRange ? (
                  <div className="p-3.5 bg-[#F5F6FA] border border-[#D4D6E0] text-xs text-[#050507]">
                    <p className="font-semibold text-[#050507]">
                      {tx(lang, 'Захиалгаар урлах', 'Custom Studio Tailoring')}
                    </p>
                    <p className="mt-1 text-[#5C5E6B]">
                      {tx(
                        lang,
                        `Таны биеийн харьцаа стандарт хэмжээний хязгаараас зөрж байгаа тул ${storeConfig.siteContent.instagramHandle || '@vesquex.ub'} хуудсаар холбогдож тусгай хэмжээгээр захиалаарай.`,
                        `Your proportions fall outside standard cut tolerances. Message ${storeConfig.siteContent.instagramHandle || '@vesquex.ub'} for custom studio sizing.`,
                      )}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="inline-flex items-center border border-[#D4D6E0] bg-[#F7F8FA]">
                      <button
                        type="button"
                        aria-label={tx(lang, 'Тоо ширхэг хасах', 'Decrease quantity')}
                        disabled={quantity <= 1}
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="p-2.5 text-[#050507] hover:bg-[#EAEBF2] disabled:opacity-40 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center font-mono text-sm tabular-nums text-[#050507]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={tx(lang, 'Тоо ширхэг нэмэх', 'Increase quantity')}
                        disabled={quantity >= Math.max(1, recommendation.availableStock)}
                        onClick={() =>
                          setQuantity((q) => Math.min(Math.max(1, recommendation.availableStock), q + 1))
                        }
                        className="p-2.5 text-[#050507] hover:bg-[#EAEBF2] disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={recommendation.availableStock <= 0}
                      onClick={handleDirectAdd}
                      className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 y2k-obsidian-btn text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {recommendation.availableStock > 0
                          ? tx(
                              lang,
                              `Сагсанд ${recommendation.recommendedSize} нэмэх`,
                              `Add ${recommendation.recommendedSize} to Bag`,
                            )
                          : tx(lang, 'Дууссан', 'Sold Out')}
                      </span>
                    </button>
                  </div>
                )}

                {feedback && <p className="text-xs font-semibold text-[#D91E36]">{feedback}</p>}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Atmospheric Transition Gradient: Pure White -> Space Black */}
      <div className="h-12 sm:h-16 w-full y2k-white-to-black" aria-hidden="true" />
    </div>
  );
}
