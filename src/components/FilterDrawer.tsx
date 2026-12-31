import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  Star,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AddedWindowFilter, GarmentType, PriceFilter } from '../types/vesquex';
import { getDiscountPercent, getSizeStock, isProductLive, isProductSoldOut } from '../utils/commerce';
import { tx } from '../utils/i18n';
import { renderCategoryLabel } from './CategoryLabel';

const DAY_MS = 24 * 60 * 60 * 1000;

function inferGarmentType(categoryId: string, label: string, productsInCat: { garmentType: GarmentType }[]): GarmentType | 'all' {
  if (categoryId === 'ALL') return 'all';
  if (productsInCat.length > 0) return productsInCat[0].garmentType;
  const text = `${categoryId} ${label}`.toLowerCase();
  if (text.includes('hood') || text.includes('худи') || text.includes('малгайтай')) return 'hoodie';
  if (text.includes('tee') || text.includes('shirt') || text.includes('футболк') || text.includes('цамц')) return 'tee';
  if (text.includes('jack') || text.includes('coat') || text.includes('outer') || text.includes('куртка') || text.includes('хүрэм') || text.includes('гадуур')) return 'jacket';
  if (text.includes('cargo') || text.includes('pant') || text.includes('bottom') || text.includes('өмд') || text.includes('жинс')) return 'cargo';
  if (text.includes('beanie') || text.includes('ноосон')) return 'beanie';
  if (text.includes('cap') || text.includes('hat') || text.includes('малгай')) return 'cap';
  return 'tee';
}

function GarmentSilhouetteIcon({ type, className = 'w-6 h-6' }: { type: GarmentType | 'all'; className?: string }) {
  const stroke = 'currentColor';
  switch (type) {
    case 'all':
      return (
        <svg viewBox="0 0 28 28" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="4" y="4" width="8.5" height="8.5" rx="1" />
          <rect x="15.5" y="4" width="8.5" height="8.5" rx="1" />
          <rect x="4" y="15.5" width="8.5" height="8.5" rx="1" />
          <path d="M19.75 15.5l4.25 4.25-4.25 4.25-4.25-4.25z" />
        </svg>
      );
    case 'hoodie':
      return (
        <svg viewBox="0 0 28 28" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M10.5 6.5C11.5 4.5 16.5 4.5 17.5 6.5L22 9.5l2.5 5.5-3 1.5-2-3.5V23H8.5V13l-2 3.5-3-1.5L6 9.5l4.5-3z" />
          <path d="M11 6.8C12 8.8 16 8.8 17 6.8" />
          <path d="M12.5 9v3M15.5 9v3" />
        </svg>
      );
    case 'tee':
      return (
        <svg viewBox="0 0 28 28" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M10.5 6L6 8.5 3.5 13l3.5 1.8 1.5-2.5V23h11V12.3l1.5 2.5L24.5 13 22 8.5 17.5 6c-.8 1.8-6.2 1.8-7 0z" />
        </svg>
      );
    case 'jacket':
      return (
        <svg viewBox="0 0 28 28" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M10.5 5.5L6 8.5 3.5 15l3 1.3 2-3.8V23h11V12.5l2 3.8 3-1.3L22 8.5l-4.5-3h-7z" />
          <path d="M14 5.5V23" />
          <path d="M10.5 5.5L14 9l3.5-3.5" />
        </svg>
      );
    case 'cargo':
      return (
        <svg viewBox="0 0 28 28" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M8 5h12l1.5 18h-5.3L14 12.5 11.8 23H6.5L8 5z" />
          <path d="M7.5 12h3.2M17.3 12h3.2" />
          <path d="M8 8.5h12" />
        </svg>
      );
    case 'cap':
      return (
        <svg viewBox="0 0 28 28" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M5.5 17.5C5.5 11 9.5 7 14.5 7s8.5 4 8.5 10.5" />
          <path d="M5.5 17.5h17.5c1.5 0 2.5.8 2 1.8-.4.9-2 1.2-5 1.2H5.5v-3z" />
          <path d="M14 7v10.5" />
        </svg>
      );
    case 'beanie':
      return (
        <svg viewBox="0 0 28 28" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M7 16.5C7 10.5 10 7 14 7s7 3.5 7 9.5" />
          <rect x="6" y="16.5" width="16" height="4.5" rx="1.5" />
          <path d="M11 7.6v8.9M17 7.6v8.9" />
          <circle cx="14" cy="5.2" r="1.2" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 28 28" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M14 4l8 5v10l-8 5-8-5V9l8-5z" />
        </svg>
      );
  }
}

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
    selectedSize,
    selectedBrand,
    setSelectedBrand,
    inStockOnly,
    bestSellerOnly,
    setBestSellerOnly,
    resetCollectionFilters,
  } = useStore();

  const [brandQuery, setBrandQuery] = useState('');
  const [showBrandSearch, setShowBrandSearch] = useState(false);
  const categoryRailRef = useRef<HTMLDivElement | null>(null);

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

  // Respect any external size/stock/discount filter set elsewhere
  const baseProducts = useMemo(
    () =>
      activeProducts.filter((p) => {
        if (selectedSize !== 'ALL' && getSizeStock(p, selectedSize) <= 0) return false;
        if (inStockOnly && isProductSoldOut(p)) return false;
        if (discountFilter === 'eligible') {
          const hasDirectSale = getDiscountPercent(p.price, p.compareAtPrice) !== null;
          const matchesPromo = activePromos.some(
            (promo) => !promo.minSubtotal || p.price >= promo.minSubtotal,
          );
          if (!hasDirectSale && !matchesPromo) return false;
        } else if (discountFilter.startsWith('promo:')) {
          const code = discountFilter.slice(6);
          const promo = activePromos.find((c) => c.code === code);
          if (!promo || (promo.minSubtotal && p.price < promo.minSubtotal)) return false;
        }
        return true;
      }),
    [activeProducts, selectedSize, inStockOnly, discountFilter, activePromos],
  );

  const categoryTiles = useMemo(() => {
    const items = storeConfig.categories.map((cat) => {
      const catProds = baseProducts.filter((p) => p.category === cat.id);
      return {
        id: cat.id,
        label: cat.label,
        count: catProds.length,
        garmentType: inferGarmentType(cat.id, cat.label, catProds),
      };
    });
    return [
      {
        id: 'ALL',
        label: tx(lang, 'Бүгд', 'All'),
        count: baseProducts.length,
        garmentType: 'all' as const,
      },
      ...items,
    ];
  }, [storeConfig.categories, baseProducts, lang]);

  const availableBrands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of baseProducts) {
      if (collectionCategory !== 'ALL' && p.category !== collectionCategory) continue;
      const b = p.brand?.trim();
      if (b) counts.set(b, (counts.get(b) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [baseProducts, collectionCategory]);

  const filteredBrands = useMemo(() => {
    const q = brandQuery.trim().toLowerCase();
    if (!q) return availableBrands;
    return availableBrands.filter((b) => b.name.toLowerCase().includes(q));
  }, [availableBrands, brandQuery]);

  const bestSellerCount = useMemo(
    () =>
      baseProducts.filter(
        (p) =>
          (collectionCategory === 'ALL' || p.category === collectionCategory) &&
          Boolean(p.featured),
      ).length,
    [baseProducts, collectionCategory],
  );

  const matchCount = useMemo(() => {
    return baseProducts.filter((p) => {
      if (collectionCategory !== 'ALL' && p.category !== collectionCategory) return false;
      if (selectedBrand !== 'ALL' && (p.brand?.trim() || '') !== selectedBrand) return false;
      if (bestSellerOnly && !p.featured) return false;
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
      return true;
    }).length;
  }, [baseProducts, collectionCategory, selectedBrand, bestSellerOnly, priceFilter, addedFilter, nowMs]);

  const localFilterCount =
    (collectionCategory !== 'ALL' ? 1 : 0) +
    (selectedBrand !== 'ALL' ? 1 : 0) +
    (bestSellerOnly ? 1 : 0) +
    (priceFilter !== 'all' ? 1 : 0) +
    (addedFilter !== 'all' ? 1 : 0);

  const resetLocalFilters = () => {
    setCollectionCategory('ALL');
    setSelectedBrand('ALL');
    setBestSellerOnly(false);
    setPriceFilter('all');
    setAddedFilter('all');
    setBrandQuery('');
    setShowBrandSearch(false);
    if (localFilterCount === 0) resetCollectionFilters();
  };

  const applyAndClose = () => {
    setFilterDrawerOpen(false);
    if (route !== '/collection') navigate('/collection');
  };

  const scrollCategories = (dir: -1 | 1) => {
    const el = categoryRailRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 210, behavior: 'smooth' });
  };

  const priceOptions: { value: PriceFilter; label: string }[] = [
    { value: 'all', label: tx(lang, 'Бүгд', 'All') },
    { value: 'under_150', label: '≤150k' },
    { value: '150_300', label: '150–300k' },
    { value: 'over_300', label: '300k+' },
  ];

  const addedOptions: { value: AddedWindowFilter; label: string }[] = [
    { value: 'all', label: tx(lang, 'Бүгд', 'All') },
    { value: '7d', label: tx(lang, '7 хоног', '7d') },
    { value: '30d', label: tx(lang, '30 хоног', '30d') },
    { value: 'older', label: tx(lang, 'Архив', '30d+') },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#040407]/52 backdrop-blur-[2px] vsq-backdrop-enter flex items-start justify-end pt-[68px] sm:pt-[76px] pr-3 sm:pr-5 pl-3 pb-4"
      role="dialog"
      aria-modal="true"
      aria-label={tx(lang, 'Шүүлтүүр', 'Filters')}
      onClick={(e) => {
        if (e.target === e.currentTarget) setFilterDrawerOpen(false);
      }}
    >
      {/* Floating Velvet-Crimson & Smoked-Obsidian Atelier Garment Tag */}
      <aside className="relative w-full max-w-[408px] max-h-full flex flex-col overflow-hidden vsq-tag-cut bg-gradient-to-br from-[#1A0810]/96 via-[#09070D]/97 to-[#1E0A12]/96 backdrop-blur-2xl text-[#F5F6FA] border border-white/20 shadow-[0_32px_88px_-16px_rgba(0,0,0,0.88),0_0_0_1px_rgba(255,77,90,0.18)] vsq-drawer-enter-right">
        {/* Top Tag Accent Edge */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-[#D91E36] via-[#FF6B74] to-[#E5E7F0] shrink-0"
        />

        {/* Header */}
        <div className="px-4 pt-3 pb-2.5 bg-gradient-to-r from-[#2A0B17]/80 via-[#120A11]/75 to-[#0B0910]/80 flex items-center justify-between gap-2 border-b border-white/[0.12]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-full border-[1.5px] border-[#D8DCE8]/75 bg-[#050508] shrink-0"
            />
            <h2 className="font-display text-sm font-bold tracking-tight text-[#FFFFFF] whitespace-nowrap">
              {tx(lang, 'Шүүлтүүр', 'Filter')}
            </h2>
            <div className="flex items-baseline gap-0.5 font-mono tabular-nums whitespace-nowrap pl-1">
              <span className="text-sm font-bold text-[#FF5A67]">{matchCount}</span>
              <span className="text-[11px] text-[#9D9FAA]">/{baseProducts.length}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Compact Header Best-Seller Stamp Toggle */}
            <button
              type="button"
              role="switch"
              aria-checked={bestSellerOnly}
              onClick={() => setBestSellerOnly((v) => !v)}
              className={`h-8 px-2.5 inline-flex items-center gap-1.5 text-[11px] font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                bestSellerOnly
                  ? 'y2k-crimson-btn border-[#FF8A95]'
                  : 'bg-white/[0.06] border-white/22 text-[#F2F3F7] hover:border-[#FF5A67] hover:text-[#FFFFFF]'
              }`}
            >
              <Star
                className="w-3 h-3 shrink-0"
                fill={bestSellerOnly ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
              <span>{tx(lang, 'Шилдэг', 'Best Seller')}</span>
              <span
                className={`font-mono text-[10px] tabular-nums ${
                  bestSellerOnly ? 'text-white/90' : 'text-[#A2A4B2]'
                }`}
              >
                {bestSellerCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFilterDrawerOpen(false)}
              aria-label={tx(lang, 'Шүүлтүүр хаах', 'Close filters')}
              className="w-8 h-8 flex items-center justify-center text-[#C8CAD6] hover:text-[#FFFFFF] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body — Zero Long Scroll, Crisp Editorial Rhythm */}
        <div className="px-4 py-3 flex flex-col gap-3 overflow-y-auto">
          {/* 1. Illustrated Clothing Type Strip (horizontal scroll — never inflates height) */}
          <section className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#C8CAD6] tracking-wide">
                {tx(lang, 'Хувцасны төрөл', 'Clothing Type')}
              </span>
              {categoryTiles.length > 4 && (
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => scrollCategories(-1)}
                    aria-label={tx(lang, 'Зүүн тийш гүйлгэх', 'Scroll categories left')}
                    className="w-6 h-6 flex items-center justify-center text-[#B4B6C4] hover:text-[#FFFFFF] hover:bg-white/10 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollCategories(1)}
                    aria-label={tx(lang, 'Баруун тийш гүйлгэх', 'Scroll categories right')}
                    className="w-6 h-6 flex items-center justify-center text-[#B4B6C4] hover:text-[#FFFFFF] hover:bg-white/10 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div
              ref={categoryRailRef}
              className="flex items-stretch gap-2 overflow-x-auto vsq-no-scrollbar pb-0.5 snap-x"
            >
              {categoryTiles.map((tile) => {
                const active = collectionCategory === tile.id;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setCollectionCategory(active && tile.id !== 'ALL' ? 'ALL' : tile.id)
                    }
                    className={`snap-start shrink-0 w-[82px] px-2 py-2.5 flex flex-col items-center justify-between gap-1.5 border transition-all duration-150 cursor-pointer group ${
                      active
                        ? 'y2k-chrome-btn border-[#FFFFFF] text-[#050507] -translate-y-0.5 shadow-[0_10px_22px_-10px_rgba(255,77,90,0.55)]'
                        : 'bg-white/[0.05] border-white/12 text-[#E5E7F0] hover:border-[#FF5A67]/70 hover:bg-[#FF4D5A]/[0.1]'
                    }`}
                  >
                    <GarmentSilhouetteIcon
                      type={tile.garmentType}
                      className={`w-6 h-6 transition-transform duration-150 group-hover:scale-105 ${
                        active ? 'text-[#050507]' : 'text-[#F0F1F7]'
                      }`}
                    />
                    <div className="w-full text-center flex flex-col items-center leading-tight">
                      <span className="text-[11px] font-semibold truncate max-w-full">
                        {renderCategoryLabel(tile.label)}
                      </span>
                      <span
                        className={`font-mono text-[10px] font-semibold tabular-nums ${
                          active ? 'text-[#D91E36]' : 'text-[#9D9FAA]'
                        }`}
                      >
                        {String(tile.count).padStart(2, '0')}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Ultra-Clean Inline Editorial Dials (Price & Added Date — no top chart) */}
          <div className="flex flex-col divide-y divide-white/[0.11] border-y border-white/[0.11]">
            {/* Price Row */}
            <div className="py-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#B4B6C4] w-[58px] shrink-0">
                {tx(lang, 'Үнэ', 'Price')}
              </span>
              <div className="flex-1 flex items-center justify-between gap-1">
                {priceOptions.map((opt) => {
                  const active = priceFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPriceFilter(opt.value)}
                      className={`relative px-1.5 py-1 font-mono text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'text-[#FF6B74] font-bold'
                          : 'text-[#D5D7E2] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {opt.label}
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-1.5 right-1.5 -bottom-0.5 h-[2px] bg-[#FF4D5A]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Added Date Row */}
            <div className="py-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#B4B6C4] w-[58px] shrink-0">
                {tx(lang, 'Огноо', 'Added')}
              </span>
              <div className="flex-1 flex items-center justify-between gap-1">
                {addedOptions.map((opt) => {
                  const active = addedFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setAddedFilter(opt.value)}
                      className={`relative px-1.5 py-1 font-mono text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'text-[#FF6B74] font-bold'
                          : 'text-[#D5D7E2] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {opt.label}
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-1.5 right-1.5 -bottom-0.5 h-[2px] bg-[#FF4D5A]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3. Brands Horizontal Stamp Rail */}
          <section className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[11px] font-semibold text-[#C8CAD6]">
                  {tx(lang, 'Брэнд', 'Brands')}
                </span>
                {availableBrands.length > 0 && (
                  <span className="font-mono text-[10px] text-[#9D9FAA] tabular-nums">
                    {availableBrands.length}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {selectedBrand !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setSelectedBrand('ALL')}
                    className="font-mono text-[10px] text-[#FF6B74] hover:text-[#FFFFFF] underline underline-offset-2 cursor-pointer"
                  >
                    {tx(lang, 'Бүгд', 'All')}
                  </button>
                )}
                {availableBrands.length > 6 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBrandSearch((v) => !v);
                      if (showBrandSearch) setBrandQuery('');
                    }}
                    aria-label={tx(lang, 'Брэнд хайх', 'Toggle brand search')}
                    className="w-6 h-6 flex items-center justify-center text-[#B4B6C4] hover:text-[#FFFFFF] cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {showBrandSearch && availableBrands.length > 6 && (
              <input
                type="search"
                value={brandQuery}
                onChange={(e) => setBrandQuery(e.target.value)}
                placeholder={tx(lang, 'Брэнд хайх...', 'Find brand...')}
                aria-label={tx(lang, 'Брэнд хайх', 'Find brand')}
                className="w-full px-2.5 py-1 bg-white/[0.06] border border-white/18 text-[11px] text-[#FFFFFF] placeholder:text-[#8E90A0] focus:outline-none focus:border-[#FF4D5A]"
              />
            )}

            {availableBrands.length === 0 ? (
              <p className="text-[11px] text-[#8E90A0]">
                {tx(lang, 'Одоогоор брэнд бүртгэгдээгүй байна.', 'No brands assigned yet.')}
              </p>
            ) : (
              <div className="flex items-center gap-1.5 overflow-x-auto vsq-no-scrollbar pb-0.5">
                {filteredBrands.map((b) => {
                  const active = selectedBrand === b.name;
                  return (
                    <button
                      key={b.name}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedBrand(active ? 'ALL' : b.name)}
                      className={`shrink-0 px-2.5 py-1 border text-[11px] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#D91E36] border-[#FF6B74] text-[#FFFFFF] font-semibold'
                          : 'bg-white/[0.05] border-white/15 text-[#E5E7F0] hover:border-white/45 hover:text-[#FFFFFF]'
                      }`}
                    >
                      <span className="max-w-[140px] truncate">{b.name}</span>
                      <span
                        className={`font-mono text-[10px] tabular-nums ${
                          active ? 'text-white/90' : 'text-[#9D9FAA]'
                        }`}
                      >
                        {b.count}
                      </span>
                    </button>
                  );
                })}
                {filteredBrands.length === 0 && (
                  <span className="text-[11px] text-[#8E90A0]">
                    {tx(lang, 'Брэнд олдсонгүй', 'No matches')}
                  </span>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Perforated Boutique Ticket-Stub Footer */}
        <div className="px-4 py-2.5 border-t border-dashed border-white/24 bg-gradient-to-r from-[#16070D] via-[#0B080D] to-[#1D0911] flex items-center justify-between gap-3">
          {localFilterCount > 0 ? (
            <button
              type="button"
              onClick={resetLocalFilters}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C8CAD6] hover:text-[#FF6B74] underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>{tx(lang, 'Цэвэрлэх', 'Reset')}</span>
            </button>
          ) : (
            <span className="text-[11px] font-mono text-[#8E90A0] whitespace-nowrap">
              {tx(lang, 'Бүх шүүлтүүр', 'Ready')}
            </span>
          )}

          <button
            type="button"
            onClick={applyAndClose}
            className="min-w-[152px] min-h-[36px] y2k-chamfer y2k-crimson-btn px-5 py-2 text-xs font-bold tracking-wide transition-all cursor-pointer tabular-nums"
          >
            {tx(lang, `Загвар үзэх · ${matchCount}`, `View ${matchCount} Items`)}
          </button>
        </div>
      </aside>
    </div>
  );
}
