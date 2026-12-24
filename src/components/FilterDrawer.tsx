import React, { useEffect, useMemo } from 'react';
import { Check, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AddedWindowFilter, DiscountFilter, PriceFilter } from '../types/vesquex';
import {
  formatMnt,
  getDiscountPercent,
  getSizeStock,
  isProductLive,
  isProductSoldOut,
} from '../utils/commerce';
import { tx } from '../utils/i18n';
import { renderCategoryLabel } from './CategoryLabel';

const DAY_MS = 24 * 60 * 60 * 1000;

export function FilterDrawer() {
  const {
    lang,
    nowMs,
    route,
    navigate,
    products,
    storeConfig,
    isFilterDrawerOpen,
    setFilterDrawerOpen,
    collectionCategory,
    setCollectionCategory,
    priceFilter,
    setPriceFilter,
    addedFilter,
    setAddedFilter,
    discountFilter,
    setDiscountFilter,
    selectedSize,
    setSelectedSize,
    selectedBrand,
    setSelectedBrand,
    inStockOnly,
    setInStockOnly,
    activeFilterCount,
    resetCollectionFilters,
  } = useStore();

  useEffect(() => {
    if (!isFilterDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFilterDrawerOpen, setFilterDrawerOpen]);

  const activeProducts = useMemo(
    () => products.filter((p) => isProductLive(p, nowMs)),
    [products, nowMs],
  );

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    for (const p of activeProducts) {
      for (const sz of p.sizes) set.add(sz);
    }
    const order = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'OS'];
    return Array.from(set).sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [activeProducts]);

  const activePromos = useMemo(
    () =>
      storeConfig.promoCodes.filter((promo) => {
        if (!promo.active) return false;
        if (typeof promo.startsAtMs === 'number' && nowMs < promo.startsAtMs) return false;
        if (typeof promo.expiresAtMs === 'number' && nowMs > promo.expiresAtMs) return false;
        if (
          typeof promo.maxUses === 'number' &&
          promo.maxUses > 0 &&
          (promo.usedCount ?? 0) >= promo.maxUses
        ) {
          return false;
        }
        return true;
      }),
    [storeConfig.promoCodes, nowMs],
  );

  const availableBrands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of activeProducts) {
      const b = p.brand?.trim();
      if (b) {
        counts.set(b, (counts.get(b) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [activeProducts]);

  const hasSaleItems = useMemo(
    () => activeProducts.some((p) => getDiscountPercent(p.price, p.compareAtPrice) !== null),
    [activeProducts],
  );

  const matchCount = useMemo(() => {
    return activeProducts.filter((p) => {
      if (collectionCategory !== 'ALL' && p.category !== collectionCategory) return false;
      if (selectedBrand !== 'ALL' && (p.brand?.trim() || '') !== selectedBrand) return false;
      if (selectedSize !== 'ALL' && getSizeStock(p, selectedSize) <= 0) return false;
      if (inStockOnly && isProductSoldOut(p)) return false;
      if (priceFilter === 'under_150' && p.price > 150000) return false;
      if (priceFilter === '150_300' && (p.price <= 150000 || p.price > 300000)) return false;
      if (priceFilter === 'over_300' && p.price <= 300000) return false;
      if (addedFilter !== 'all') {
        const addedMs = p.publishAtMs ?? p.createdAtMs ?? 0;
        if (addedMs <= 0) return false;
        const ageMs = nowMs - addedMs;
        if (addedFilter === '7d' && ageMs > 7 * DAY_MS) return false;
        if (addedFilter === '30d' && ageMs > 30 * DAY_MS) return false;
        if (addedFilter === 'older' && ageMs <= 30 * DAY_MS) return false;
      }
      if (discountFilter === 'eligible') {
        const hasDirectSale = getDiscountPercent(p.price, p.compareAtPrice) !== null;
        const matchesPromo = activePromos.some(
          (promo) => !promo.minSubtotal || p.price >= promo.minSubtotal,
        );
        if (!hasDirectSale && !matchesPromo) {
          return false;
        }
      } else if (discountFilter.startsWith('promo:')) {
        const code = discountFilter.slice(6);
        const promo = activePromos.find((c) => c.code === code);
        if (!promo || (promo.minSubtotal && p.price < promo.minSubtotal)) return false;
      }
      return true;
    }).length;
  }, [
    activeProducts,
    collectionCategory,
    selectedBrand,
    selectedSize,
    inStockOnly,
    priceFilter,
    addedFilter,
    discountFilter,
    activePromos,
    nowMs,
  ]);

  const applyAndClose = () => {
    setFilterDrawerOpen(false);
    if (route !== '/collection') {
      navigate('/collection');
    }
  };

  const priceOptions: { value: PriceFilter; label: string }[] = [
    { value: 'all', label: tx(lang, 'Бүх үнэ', 'All Prices') },
    { value: 'under_150', label: tx(lang, '150,000₮ хүртэл', 'Up to 150,000₮') },
    { value: '150_300', label: tx(lang, '150,000₮ – 300,000₮', '150,000₮ – 300,000₮') },
    { value: 'over_300', label: tx(lang, '300,000₮-с дээш', 'Above 300,000₮') },
  ];

  const addedOptions: { value: AddedWindowFilter; label: string }[] = [
    { value: 'all', label: tx(lang, 'Бүх хугацаа', 'Any Time') },
    { value: '7d', label: tx(lang, 'Сүүлийн 7 хоног', 'Last 7 Days') },
    { value: '30d', label: tx(lang, 'Сүүлийн 30 хоног', 'Last 30 Days') },
    { value: 'older', label: tx(lang, 'Өмнөх архив (30+ хоног)', 'Archive (30+ Days)') },
  ];

  const discountOptions: { value: DiscountFilter; label: string }[] = [
    { value: 'all', label: tx(lang, 'Бүх загвар', 'All Items') },
    ...(hasSaleItems || activePromos.length > 0
      ? [
          {
            value: 'eligible' as DiscountFilter,
            label: tx(lang, 'Хямдралтай бүгд', 'On Sale & Discounted'),
          },
        ]
      : []),
    ...activePromos.map((promo) => {
      const discountText =
        promo.type === 'percent' ? `-${promo.value}%` : `-${formatMnt(promo.value)}`;
      const minText = promo.minSubtotal ? ` · ≥${formatMnt(promo.minSubtotal)}` : '';
      return {
        value: `promo:${promo.code}` as DiscountFilter,
        label: `${promo.code} (${discountText}${minText})`,
      };
    }),
  ];

  return (
    <div
      aria-hidden={!isFilterDrawerOpen}
      className={`fixed inset-0 z-50 flex justify-start transition-opacity duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isFilterDrawerOpen
          ? 'opacity-100 pointer-events-auto bg-[#040406]/78 backdrop-blur-[2px]'
          : 'opacity-0 pointer-events-none bg-transparent'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={tx(lang, 'Ангилал ба шүүлтүүр', 'Categories & Filters')}
      onClick={(e) => {
        if (e.target === e.currentTarget) setFilterDrawerOpen(false);
      }}
    >
      <aside
        className={`w-[88vw] max-w-sm y2k-space-panel h-full flex flex-col border-r border-white/15 text-[#F5F6FA] shadow-[20px_0_50px_rgba(0,0,0,0.75)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform ${
          isFilterDrawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 bg-[#07070B]/95 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-[#FF4D5A]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#FFFFFF]">
                {tx(lang, 'Ангилал ба Шүүлтүүр', 'Categories & Filters')}
              </h2>
              <p className="text-[11px] font-mono text-[#9D9FAA] tabular-nums">
                {tx(lang, `${matchCount} загвар тохирч байна`, `${matchCount} matching garments`)}
              </p>
            </div>
          </div>
          <button
            type="button"
            tabIndex={isFilterDrawerOpen ? 0 : -1}
            onClick={() => setFilterDrawerOpen(false)}
            aria-label={tx(lang, 'Шүүлтүүр хаах', 'Close filters')}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#F5F6FA] hover:bg-white/10 border border-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Filter Sections */}
        <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col gap-6">
          {/* 1. Clothing Type / Categories */}
          <section className="flex flex-col gap-2">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9D9FAA]">
              {tx(lang, '01. Хувцасны төрөл', '01. Clothing Type')}
            </p>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                tabIndex={isFilterDrawerOpen ? 0 : -1}
                onClick={() => setCollectionCategory('ALL')}
                className={`w-full min-h-[40px] px-3.5 py-2 border flex items-center justify-between text-xs transition-colors cursor-pointer ${
                  collectionCategory === 'ALL'
                    ? 'border-[#FF4D5A] bg-white/[0.08] text-[#FFFFFF] font-semibold'
                    : 'border-white/12 bg-[#06060A] text-[#C5C7D3] hover:border-white/30 hover:text-[#FFFFFF]'
                }`}
              >
                <span>{tx(lang, 'Бүх хувцас', 'All Clothing')}</span>
                <span className="font-mono text-[11px] text-[#9D9FAA] tabular-nums">
                  {String(activeProducts.length).padStart(2, '0')}
                </span>
              </button>
              {storeConfig.categories.map((cat) => {
                const count = activeProducts.filter((p) => p.category === cat.id).length;
                const active = collectionCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    tabIndex={isFilterDrawerOpen ? 0 : -1}
                    onClick={() => setCollectionCategory(active ? 'ALL' : cat.id)}
                    className={`w-full min-h-[40px] px-3.5 py-2 border flex items-center justify-between text-xs transition-colors cursor-pointer ${
                      active
                        ? 'border-[#FF4D5A] bg-white/[0.08] text-[#FFFFFF] font-semibold'
                        : 'border-white/12 bg-[#06060A] text-[#C5C7D3] hover:border-white/30 hover:text-[#FFFFFF]'
                    }`}
                  >
                    <span>{renderCategoryLabel(cat.label)}</span>
                    <span className="font-mono text-[11px] text-[#9D9FAA] tabular-nums">
                      {String(count).padStart(2, '0')}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Brand Filter */}
          {availableBrands.length > 0 && (
            <section className="flex flex-col gap-2">
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9D9FAA]">
                {tx(lang, 'Брэнд', 'Brand')}
              </p>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  tabIndex={isFilterDrawerOpen ? 0 : -1}
                  onClick={() => setSelectedBrand('ALL')}
                  className={`w-full min-h-[38px] px-3.5 py-2 border flex items-center justify-between text-xs transition-colors cursor-pointer ${
                    selectedBrand === 'ALL'
                      ? 'border-[#FF4D5A] bg-white/[0.08] text-[#FFFFFF] font-semibold'
                      : 'border-white/12 bg-[#06060A] text-[#C5C7D3] hover:border-white/30 hover:text-[#FFFFFF]'
                  }`}
                >
                  <span>{tx(lang, 'Бүх брэнд', 'All Brands')}</span>
                  {selectedBrand === 'ALL' && (
                    <Check className="w-3.5 h-3.5 text-[#FF4D5A]" aria-hidden="true" />
                  )}
                </button>
                {availableBrands.map((b) => {
                  const active = selectedBrand === b.name;
                  return (
                    <button
                      key={b.name}
                      type="button"
                      tabIndex={isFilterDrawerOpen ? 0 : -1}
                      onClick={() => setSelectedBrand(active ? 'ALL' : b.name)}
                      className={`w-full min-h-[38px] px-3.5 py-2 border flex items-center justify-between text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border-[#FF4D5A] bg-white/[0.08] text-[#FFFFFF] font-semibold'
                          : 'border-white/12 bg-[#06060A] text-[#C5C7D3] hover:border-white/30 hover:text-[#FFFFFF]'
                      }`}
                    >
                      <span className="truncate">{b.name}</span>
                      <span className="font-mono text-[11px] text-[#9D9FAA] tabular-nums">
                        {String(b.count).padStart(2, '0')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 2. Price */}
          <section className="flex flex-col gap-2">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9D9FAA]">
              {tx(lang, '02. Үнийн хязгаар', '02. Price')}
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {priceOptions.map((opt) => {
                const active = priceFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    tabIndex={isFilterDrawerOpen ? 0 : -1}
                    onClick={() => setPriceFilter(opt.value)}
                    className={`w-full min-h-[38px] px-3.5 py-2 border flex items-center justify-between text-xs transition-colors cursor-pointer ${
                      active
                        ? 'border-[#FF4D5A] bg-white/[0.08] text-[#FFFFFF] font-semibold'
                        : 'border-white/12 bg-[#06060A] text-[#C5C7D3] hover:border-white/30 hover:text-[#FFFFFF]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {active && <Check className="w-3.5 h-3.5 text-[#FF4D5A]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Added Date */}
          <section className="flex flex-col gap-2">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9D9FAA]">
              {tx(lang, '03. Нэмэгдсэн хугацаа', '03. Added Date')}
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {addedOptions.map((opt) => {
                const active = addedFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    tabIndex={isFilterDrawerOpen ? 0 : -1}
                    onClick={() => setAddedFilter(opt.value)}
                    className={`w-full min-h-[38px] px-3.5 py-2 border flex items-center justify-between text-xs transition-colors cursor-pointer ${
                      active
                        ? 'border-[#FF4D5A] bg-white/[0.08] text-[#FFFFFF] font-semibold'
                        : 'border-white/12 bg-[#06060A] text-[#C5C7D3] hover:border-white/30 hover:text-[#FFFFFF]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {active && <Check className="w-3.5 h-3.5 text-[#FF4D5A]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Discounts & Promos */}
          <section className="flex flex-col gap-2">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9D9FAA]">
              {tx(lang, '04. Хямдрал ба Урамшуулал', '04. Discounts')}
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {discountOptions.map((opt) => {
                const active = discountFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    tabIndex={isFilterDrawerOpen ? 0 : -1}
                    onClick={() => setDiscountFilter(opt.value)}
                    className={`w-full min-h-[38px] px-3.5 py-2 border flex items-center justify-between text-xs transition-colors cursor-pointer ${
                      active
                        ? 'border-[#FF4D5A] bg-white/[0.08] text-[#FFFFFF] font-semibold'
                        : 'border-white/12 bg-[#06060A] text-[#C5C7D3] hover:border-white/30 hover:text-[#FFFFFF]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {active && <Check className="w-3.5 h-3.5 text-[#FF4D5A]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 5. Size & Stock */}
          <section className="flex flex-col gap-2.5">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9D9FAA]">
              {tx(lang, '05. Хэмжээ ба Үлдэгдэл', '05. Size & Stock')}
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                tabIndex={isFilterDrawerOpen ? 0 : -1}
                onClick={() => setSelectedSize('ALL')}
                className={`px-3 py-1.5 text-xs font-mono border cursor-pointer transition-colors ${
                  selectedSize === 'ALL'
                    ? 'y2k-chrome-btn border-white font-bold'
                    : 'border-white/15 bg-[#06060A] text-[#C5C7D3] hover:border-white/35 hover:text-[#FFFFFF]'
                }`}
              >
                {tx(lang, 'БҮГД', 'ALL')}
              </button>
              {availableSizes.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  tabIndex={isFilterDrawerOpen ? 0 : -1}
                  onClick={() => setSelectedSize(selectedSize === sz ? 'ALL' : sz)}
                  className={`px-3 py-1.5 text-xs font-mono border cursor-pointer transition-colors ${
                    selectedSize === sz
                      ? 'y2k-chrome-btn border-white font-bold'
                      : 'border-white/15 bg-[#06060A] text-[#C5C7D3] hover:border-white/35 hover:text-[#FFFFFF]'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>

            <button
              type="button"
              tabIndex={isFilterDrawerOpen ? 0 : -1}
              aria-pressed={inStockOnly}
              onClick={() => setInStockOnly((v) => !v)}
              className={`w-full min-h-[40px] px-3.5 py-2 border flex items-center justify-between text-xs transition-colors cursor-pointer ${
                inStockOnly
                  ? 'border-[#10B981] bg-[#10B981]/15 text-[#6EE7B7] font-semibold'
                  : 'border-white/12 bg-[#06060A] text-[#C5C7D3] hover:border-white/30 hover:text-[#FFFFFF]'
              }`}
            >
              <span>{tx(lang, 'Зөвхөн бэлэн байгаа', 'In Stock Only')}</span>
              {inStockOnly && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
            </button>
          </section>
        </div>

        {/* Drawer Footer */}
        <div className="px-5 py-4 bg-[#07070B]/95 border-t border-white/12 flex items-center gap-2.5">
          {activeFilterCount > 0 && (
            <button
              type="button"
              tabIndex={isFilterDrawerOpen ? 0 : -1}
              onClick={resetCollectionFilters}
              className="min-h-[44px] px-3.5 py-2 border border-white/20 bg-white/[0.04] text-xs font-medium text-[#D5D7E2] hover:border-[#FF4D5A] hover:text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{tx(lang, 'Цэвэрлэх', 'Reset')}</span>
            </button>
          )}
          <button
            type="button"
            tabIndex={isFilterDrawerOpen ? 0 : -1}
            onClick={applyAndClose}
            className="flex-1 min-h-[44px] y2k-chamfer y2k-chrome-btn px-4 py-2.5 text-xs font-bold cursor-pointer"
          >
            {route === '/collection'
              ? tx(lang, `Үзэх (${matchCount})`, `Show Garments (${matchCount})`)
              : tx(lang, `Загварууд үзэх (${matchCount})`, `Explore Collection (${matchCount})`)}
          </button>
        </div>
      </aside>
    </div>
  );
}
