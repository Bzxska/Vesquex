import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMnt, isProductLive, resolveProductColorImage } from '../utils/commerce';
import { tx } from '../utils/i18n';
import { calculateRecommendedSize, getEffectiveSizeChartData } from '../utils/sizing';
import { EditableText } from './EditableText';
import { GarmentVisual } from './GarmentVisual';
import { SpaceBackdrop } from './SpaceBackdrop';

type ChartKind = 'tops' | 'tees' | 'bottoms' | 'accessories' | 'custom';

export function SizingView() {
  const { lang, nowMs, products, productsLoaded, storeConfig, sizingTargetProductId, addToCart } = useStore();
  const activeProducts = useMemo(
    () => products.filter((p) => isProductLive(p, nowMs)),
    [products, nowMs],
  );

  const [selectedProductId, setSelectedProductId] = useState<string>(
    () => sizingTargetProductId || activeProducts[0]?.id || '',
  );
  const [selectedColor, setSelectedColor] = useState<string>('');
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

  useEffect(() => {
    if (!targetProduct) {
      setSelectedColor('');
      return;
    }
    const colors = targetProduct.colors ?? [];
    setSelectedColor((prev) =>
      prev && colors.some((c) => c.name === prev) ? prev : colors[0]?.name || '',
    );
  }, [targetProduct]);

  const heightCm = Number(heightInput);
  const weightKg = Number(weightInput);

  const recommendation = useMemo(() => {
    if (!targetProduct) return null;
    if (!heightInput.trim() || !weightInput.trim() || !Number.isFinite(heightCm) || !Number.isFinite(weightKg)) {
      return null;
    }
    return calculateRecommendedSize(heightCm, weightKg, targetProduct, storeConfig.sizeCharts, lang);
  }, [targetProduct, heightInput, weightInput, heightCm, weightKg, storeConfig.sizeCharts, lang]);

  const chartData = useMemo(() => {
    if (!targetProduct) return null;
    return getEffectiveSizeChartData(targetProduct, storeConfig.sizeCharts);
  }, [targetProduct, storeConfig.sizeCharts]);

  const previewImageUrl = targetProduct
    ? resolveProductColorImage(targetProduct, selectedColor || undefined)
    : undefined;

  useEffect(() => {
    setQuantity(1);
    setFeedback(null);
  }, [selectedProductId, selectedColor, recommendation?.recommendedSize]);

  const handleDirectAdd = () => {
    if (!targetProduct || !recommendation || recommendation.outOfRange) return;
    const colorToAdd = selectedColor || undefined;
    const res = addToCart(targetProduct, recommendation.recommendedSize, quantity, colorToAdd);
    const labelSuffix = colorToAdd
      ? `${colorToAdd} / ${recommendation.recommendedSize}`
      : recommendation.recommendedSize;
    if (!res.ok) {
      setFeedback(res.message || tx(lang, 'Сагсанд нэмж чадсангүй.', 'Could not add item to bag.'));
    } else {
      setFeedback(
        res.message ||
          tx(
            lang,
            `${targetProduct.name} (${labelSuffix}) сагсанд нэмэгдлээ.`,
            `Added ${targetProduct.name} (${labelSuffix}) to bag.`,
          ),
      );
    }
  };

  const chartLabelMap: Record<ChartKind, string> = {
    tops: tx(lang, 'Дээд хувцас', 'Tops'),
    tees: tx(lang, 'Футболк', 'Tees'),
    bottoms: tx(lang, 'Өмд', 'Bottoms'),
    accessories: tx(lang, 'Малгай & Хэрэгсэл', 'Accessories'),
    custom: tx(lang, 'Дурын хүснэгт', 'Custom Table'),
  };

  const recommendedRowSize =
    recommendation && !recommendation.outOfRange ? recommendation.recommendedSize : null;

  return (
    <div className="flex flex-col">
      {/* BAND 1 (BLACK): Y2K Space Header */}
      <section className="relative overflow-hidden y2k-space-bg">
        <SpaceBackdrop variant="dark" className="opacity-70" />
        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 pt-10 pb-8 text-center">
          <p className="text-xs font-mono text-[#9D9FAA] uppercase tracking-wider mb-1.5">
            <EditableText
              k="sizingPageEyebrow"
              label={tx(lang, 'Хэмжээ: Дээд бичвэр', 'Sizing Eyebrow')}
              fallback={tx(
                lang,
                'Vesquex Тооцоолуур · Өндөр ба Жингийн Тохиргоо',
                'Vesquex Calculator · Height & Weight Spec',
              )}
            />
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#FFFFFF]">
            <EditableText
              k="sizingPageHeading"
              label={tx(lang, 'Хэмжээ: Үндсэн гарчиг', 'Sizing Heading')}
              fallback={tx(lang, 'Хэмжээний тооцоолуур', 'Sizing Calculator')}
            />
          </h1>
        </div>
      </section>

      {/* Atmospheric Transition Gradient: Space Black -> Crisp White & Blush */}
      <div className="h-12 sm:h-20 w-full y2k-black-to-white" aria-hidden="true" />

      {/* BAND 2 (WHITE + SPACE OBJECTS): Clean Unboxed Fit Calculator + Per-Garment Size Table */}
      <section className="relative overflow-hidden w-full y2k-white-band">
        <SpaceBackdrop variant="light" className="opacity-65" />
        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col gap-10">
          {/* Calculator Form */}
          <div className="flex flex-col gap-5">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#050507]">
                <EditableText
                  k="sizingCardTitle"
                  label={tx(lang, 'Тооцоолуурын гарчиг', 'Calculator Title')}
                  fallback={tx(lang, 'Таарах хэмжээгээ олох', 'Find Your Fit')}
                />
              </h2>
              <p className="mt-1 text-xs text-[#5C5E6B]">
                {tx(
                  lang,
                  'Загвар болон өнгөө сонгоод өндөр (см), жингээ (кг) оруулахад тухайн хувцасны хэмжээний хүснэгт дээр тохирох хэмжээ тодорч харагдана.',
                  'Choose a garment and color, then enter height (cm) and weight (kg) to highlight the best fit on its size table.',
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
              <div className="sm:col-span-6 flex flex-col gap-1.5">
                <label htmlFor="sizing-product" className="text-xs font-semibold text-[#050507]">
                  {tx(lang, 'Загвар сонгох', 'Select Garment')}
                </label>
                <select
                  id="sizing-product"
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  disabled={!productsLoaded && activeProducts.length === 0}
                  className="w-full px-3 py-2.5 bg-white/90 border border-[#D4D6E0] text-sm text-[#050507] focus:outline-none focus:border-[#050507] disabled:opacity-60"
                >
                  {!productsLoaded && activeProducts.length === 0 ? (
                    <option value="">
                      {tx(lang, 'Загварууд ачаалж байна...', 'Loading garments...')}
                    </option>
                  ) : (
                    activeProducts.map((p) => {
                      const catLabel =
                        storeConfig.categories.find((c) => c.id === p.category)?.label ?? p.category;
                      return (
                        <option key={p.id} value={p.id}>
                          {p.name} ({catLabel}) — {formatMnt(p.price)}
                        </option>
                      );
                    })
                  )}
                </select>
              </div>

              <div className="sm:col-span-3 flex flex-col gap-1.5">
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
                  className="w-full px-3 py-2.5 bg-white/90 border border-[#D4D6E0] font-mono text-sm tabular-nums text-[#050507] focus:outline-none focus:border-[#050507]"
                />
              </div>

              <div className="sm:col-span-3 flex flex-col gap-1.5">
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
                  className="w-full px-3 py-2.5 bg-white/90 border border-[#D4D6E0] font-mono text-sm tabular-nums text-[#050507] focus:outline-none focus:border-[#050507]"
                />
              </div>
            </div>

            {targetProduct && (targetProduct.colors?.length ?? 0) > 0 && (
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-[#050507]">
                  {tx(lang, 'Өнгө', 'Color')}:{' '}
                  <span className="font-normal text-[#5C5E6B]">
                    {selectedColor || targetProduct.colors?.[0]?.name}
                  </span>
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {targetProduct.colors!.map((color) => {
                    const active = selectedColor === color.name;
                    return (
                      <button
                        key={color.name}
                        type="button"
                        onClick={() => setSelectedColor(color.name)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-2 pb-1 text-xs transition-all cursor-pointer border-b-2 ${
                          active
                            ? 'border-[#D91E36] text-[#050507] font-semibold'
                            : 'border-transparent text-[#5C5E6B] hover:text-[#050507]'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-full border shrink-0 ${
                            active ? 'border-[#050507] ring-1 ring-[#D91E36] ring-offset-1' : 'border-[#B8BAC8]'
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

            {targetProduct && recommendation && (
              <div
                className="pt-5 border-t border-[#DEDFE7] flex flex-col sm:flex-row sm:items-center justify-between gap-5"
                aria-live="polite"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-20 aspect-[4/3] bg-white border border-[#D4D6E0] overflow-hidden shrink-0">
                    <GarmentVisual
                      imageUrl={previewImageUrl}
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
                      className={`font-display text-3xl font-extrabold leading-tight ${
                        recommendation.outOfRange ? 'text-[#B91C1C]' : 'text-[#050507]'
                      }`}
                    >
                      {recommendation.recommendedSize}
                    </p>
                    <p className="text-xs text-[#5C5E6B] truncate">
                      {targetProduct.name}
                      {selectedColor ? ` · ${selectedColor}` : ''}
                    </p>
                  </div>
                </div>

                {recommendation.outOfRange ? (
                  <div className="text-xs text-[#5C5E6B] max-w-xs">
                    <p className="font-semibold text-[#050507]">
                      {tx(lang, 'Захиалгаар урлах', 'Custom Sizing')}
                    </p>
                    <p className="mt-0.5">
                      {tx(
                        lang,
                        `${storeConfig.siteContent.instagramHandle || '@Vesquex'} хуудсаар холбогдож тусгай хэмжээ лавлаарай.`,
                        `Message ${storeConfig.siteContent.instagramHandle || '@Vesquex'} for custom sizing guidance.`,
                      )}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="inline-flex items-center border border-[#D4D6E0] bg-white/90">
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
                      className="inline-flex items-center justify-center gap-2 py-2.5 px-4 y2k-obsidian-btn text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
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
              </div>
            )}

            {recommendation && (
              <p className="text-xs text-[#3C3E4A] leading-relaxed">{recommendation.note}</p>
            )}

            {feedback && <p className="text-xs font-semibold text-[#D91E36]">{feedback}</p>}
          </div>

          {/* Per-Garment Full Size Measurement Table */}
          {targetProduct && chartData && (
            <div className="pt-8 border-t border-[#DEDFE7] flex flex-col gap-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#D91E36]">
                    {chartLabelMap[chartData.mode]}
                  </p>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#050507] mt-0.5">
                    {targetProduct.name} — {tx(lang, 'Хэмжээний хүснэгт', 'Size Table')}
                  </h3>
                </div>
                <span className="font-mono text-[11px] text-[#5C5E6B]">
                  {tx(lang, 'Хэмжилт: см / кг', 'Units: cm / kg')}
                </span>
              </div>

              {chartData.mode === 'accessories' ? (
                <div className="py-4 border-y border-[#DEDFE7] flex flex-col gap-1.5 text-sm text-[#050507]">
                  <p className="font-semibold">
                    {chartData.accessorySizeLabel} —{' '}
                    <span className="font-mono text-[#D91E36]">{chartData.accessoryRange}</span>
                  </p>
                  <p className="text-xs text-[#5C5E6B] leading-relaxed">{chartData.accessoryNote}</p>
                </div>
              ) : chartData.mode === 'custom' ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm font-mono tabular-nums">
                    <thead>
                      <tr className="border-b-2 border-[#050507] text-[#050507] font-sans text-xs">
                        <th className="py-2.5 pr-4">{tx(lang, 'Хэмжээ', 'Size')}</th>
                        <th className="py-2.5 pr-4">{tx(lang, 'Өндөр', 'Height')}</th>
                        <th className="py-2.5 pr-4">{tx(lang, 'Жин', 'Weight')}</th>
                        {(chartData.customColumns ?? []).map((col, idx) => (
                          <th key={idx} className="py-2.5 pr-4">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E5ED] text-[#3C3E4A]">
                      {(chartData.customRows ?? []).map((row, rIdx) => {
                        const isMatch = recommendedRowSize === row.size;
                        return (
                          <tr
                            key={rIdx}
                            className={
                              isMatch
                                ? 'bg-[#D91E36]/[0.08] text-[#050507] font-semibold'
                                : 'hover:bg-[#050507]/[0.02]'
                            }
                          >
                            <td className="py-3 pr-4">
                              <span className="inline-flex items-center gap-2">
                                {isMatch && (
                                  <span
                                    className="w-1.5 h-1.5 rounded-full bg-[#D91E36] shrink-0"
                                    aria-hidden="true"
                                  />
                                )}
                                <span className="font-bold text-[#050507]">{row.size}</span>
                                {isMatch && (
                                  <span className="font-sans text-[10px] uppercase tracking-wider text-[#D91E36]">
                                    {tx(lang, 'Тохирно', 'Best Fit')}
                                  </span>
                                )}
                              </span>
                            </td>
                            <td className="py-3 pr-4">{row.heightRange}</td>
                            <td className="py-3 pr-4">{row.weightRange}</td>
                            {(row.values ?? []).map((val, vIdx) => (
                              <td key={vIdx} className="py-3 pr-4">{val}</td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : chartData.mode === 'bottoms' ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm font-mono tabular-nums">
                    <thead>
                      <tr className="border-b-2 border-[#050507] text-[#050507] font-sans text-xs">
                        <th className="py-2.5 pr-4">{tx(lang, 'Хэмжээ', 'Size')}</th>
                        <th className="py-2.5 pr-4">{tx(lang, 'Өндөр', 'Height')}</th>
                        <th className="py-2.5 pr-4">{tx(lang, 'Жин', 'Weight')}</th>
                        <th className="py-2.5 pr-4">{tx(lang, 'Бэлхүүс', 'Waist')}</th>
                        <th className="py-2.5 pr-4">{tx(lang, 'Урт', 'Length')}</th>
                        <th className="py-2.5">{tx(lang, 'Гуя', 'Thigh')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E5ED] text-[#3C3E4A]">
                      {chartData.bottomRows.map((row) => {
                        const isMatch = recommendedRowSize === row.size;
                        return (
                          <tr
                            key={row.size}
                            className={
                              isMatch
                                ? 'bg-[#D91E36]/[0.08] text-[#050507] font-semibold'
                                : 'hover:bg-[#050507]/[0.02]'
                            }
                          >
                            <td className="py-3 pr-4">
                              <span className="inline-flex items-center gap-2">
                                {isMatch && (
                                  <span
                                    className="w-1.5 h-1.5 rounded-full bg-[#D91E36] shrink-0"
                                    aria-hidden="true"
                                  />
                                )}
                                <span className="font-bold text-[#050507]">{row.size}</span>
                                {isMatch && (
                                  <span className="font-sans text-[10px] uppercase tracking-wider text-[#D91E36]">
                                    {tx(lang, 'Тохирно', 'Best Fit')}
                                  </span>
                                )}
                              </span>
                            </td>
                            <td className="py-3 pr-4">{row.heightRange} см</td>
                            <td className="py-3 pr-4">{row.weightRange} кг</td>
                            <td className="py-3 pr-4">{row.waistCm} см</td>
                            <td className="py-3 pr-4">{row.lengthCm} см</td>
                            <td className="py-3">{row.thighCm} см</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm font-mono tabular-nums">
                    <thead>
                      <tr className="border-b-2 border-[#050507] text-[#050507] font-sans text-xs">
                        <th className="py-2.5 pr-4">{tx(lang, 'Хэмжээ', 'Size')}</th>
                        <th className="py-2.5 pr-4">{tx(lang, 'Өндөр', 'Height')}</th>
                        <th className="py-2.5 pr-4">{tx(lang, 'Жин', 'Weight')}</th>
                        <th className="py-2.5 pr-4">{tx(lang, 'Цээж', 'Chest')}</th>
                        <th className="py-2.5 pr-4">{tx(lang, 'Мөр', 'Shoulder')}</th>
                        <th className="py-2.5 pr-4">{tx(lang, 'Урт', 'Length')}</th>
                        <th className="py-2.5">{tx(lang, 'Ханцуй', 'Sleeve')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E5ED] text-[#3C3E4A]">
                      {chartData.topRows.map((row) => {
                        const isMatch = recommendedRowSize === row.size;
                        return (
                          <tr
                            key={row.size}
                            className={
                              isMatch
                                ? 'bg-[#D91E36]/[0.08] text-[#050507] font-semibold'
                                : 'hover:bg-[#050507]/[0.02]'
                            }
                          >
                            <td className="py-3 pr-4">
                              <span className="inline-flex items-center gap-2">
                                {isMatch && (
                                  <span
                                    className="w-1.5 h-1.5 rounded-full bg-[#D91E36] shrink-0"
                                    aria-hidden="true"
                                  />
                                )}
                                <span className="font-bold text-[#050507]">{row.size}</span>
                                {isMatch && (
                                  <span className="font-sans text-[10px] uppercase tracking-wider text-[#D91E36]">
                                    {tx(lang, 'Тохирно', 'Best Fit')}
                                  </span>
                                )}
                              </span>
                            </td>
                            <td className="py-3 pr-4">{row.heightRange} см</td>
                            <td className="py-3 pr-4">{row.weightRange} кг</td>
                            <td className="py-3 pr-4">{row.chestCm} см</td>
                            <td className="py-3 pr-4">{row.shoulderCm} см</td>
                            <td className="py-3 pr-4">{row.lengthCm} см</td>
                            <td className="py-3">{row.sleeveCm} см</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {targetProduct.colors && targetProduct.colors.length > 0 && (
                <p className="text-[11px] text-[#5C5E6B] pt-1">
                  {tx(
                    lang,
                    'Бүх өнгөний сонголтууд ижил хэмжээний эсгүүртэй.',
                    'All colorways share the same garment measurement spec.',
                  )}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Atmospheric Transition Gradient: Pure White -> Space Black */}
      <div className="h-14 sm:h-20 w-full y2k-white-to-black" aria-hidden="true" />
    </div>
  );
}

