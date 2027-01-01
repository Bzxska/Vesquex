import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  GalleryHorizontalEnd,
  Grid3X3,
  LayoutDashboard,
  Package,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/vesquex';
import {
  formatMnt,
  getBundlePricing,
  getDiscountPercent,
  getSizeStock,
  isProductLive,
  isProductSoldOut,
} from '../utils/commerce';
import { localizeSeedText, tx } from '../utils/i18n';
import { renderCategoryLabel } from './CategoryLabel';
import { AtelierWhiteBackdrop } from './AtelierWhiteBackdrop';
import { EditableText } from './EditableText';
import { GarmentVisual, MotifGlyph } from './GarmentVisual';
import { SpaceBackdrop } from './SpaceBackdrop';

type SortOption = 'best_selling' | 'price_asc' | 'price_desc';
type CollectionLayoutMode = 'mosaic' | 'rack' | 'sheet';

const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE_SIZE = 30;

interface MosaicRecipe {
  aspectClass: string;
  weight: number;
  archetype: 'scrim' | 'specimen' | 'offset';
  nudgeClass: string;
  chamfer: boolean;
}

const MOSAIC_RECIPES: MosaicRecipe[] = [
  {
    aspectClass: 'aspect-[4/5]',
    weight: 1.25,
    archetype: 'scrim',
    nudgeClass: '',
    chamfer: true,
  },
  {
    aspectClass: 'aspect-square',
    weight: 1.0,
    archetype: 'specimen',
    nudgeClass: 'lg:translate-x-0.5',
    chamfer: false,
  },
  {
    aspectClass: 'aspect-[5/4]',
    weight: 0.88,
    archetype: 'offset',
    nudgeClass: 'lg:-translate-x-0.5',
    chamfer: false,
  },
  {
    aspectClass: 'aspect-[6/7]',
    weight: 1.18,
    archetype: 'scrim',
    nudgeClass: '',
    chamfer: true,
  },
  {
    aspectClass: 'aspect-[11/10]',
    weight: 0.94,
    archetype: 'specimen',
    nudgeClass: 'lg:translate-x-1',
    chamfer: false,
  },
  {
    aspectClass: 'aspect-[4/5]',
    weight: 1.22,
    archetype: 'offset',
    nudgeClass: 'lg:-translate-x-1',
    chamfer: false,
  },
  {
    aspectClass: 'aspect-square',
    weight: 1.0,
    archetype: 'scrim',
    nudgeClass: '',
    chamfer: false,
  },
  {
    aspectClass: 'aspect-[5/4]',
    weight: 0.9,
    archetype: 'specimen',
    nudgeClass: '',
    chamfer: false,
  },
];

const COLUMN_TOP_OFFSETS = [
  'pt-0',
  'pt-5 sm:pt-9',
  'pt-2 sm:pt-3',
  'pt-7 sm:pt-12',
  'pt-3 sm:pt-6',
  'pt-9 sm:pt-14',
];

const COLUMN_INITIAL_WEIGHTS = [0, 0.32, 0.12, 0.42, 0.2, 0.48];

const RACK_DROP_HEIGHTS = [
  'h-4 sm:h-5',
  'h-10 sm:h-14',
  'h-7 sm:h-9',
  'h-12 sm:h-16',
  'h-5 sm:h-8',
  'h-9 sm:h-12',
];

const MOSAIC_GRID_CLASSES: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
  6: 'grid-cols-6',
};

function useMosaicColumnCount(itemCount: number): number {
  const getCount = (w: number, count: number) => {
    if (w < 640) return 2;
    if (w < 1024) return count >= 12 ? 4 : 3;
    if (w < 1280) return count >= 10 ? 5 : 4;
    if (count >= 16) return 6;
    if (count >= 8) return 5;
    return 4;
  };

  const [cols, setCols] = useState<number>(() => {
    if (typeof window === 'undefined') return 4;
    return getCount(window.innerWidth, itemCount);
  });

  useEffect(() => {
    const update = () => setCols(getCount(window.innerWidth, itemCount));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [itemCount]);

  return cols;
}

function formatEditorialIndex(idx: number): string {
  return String(idx + 1).padStart(2, '0');
}

export function CollectionView() {
  const {
    lang,
    nowMs,
    products,
    productsLoaded,
    hasMoreProducts,
    loadingMoreProducts,
    loadMoreProducts,
    storeConfig,
    setSelectedProduct,
    setSelectedBundle,
    collectionCategory,
    priceFilter,
    addedFilter,
    selectedSize,
    selectedBrand,
    inStockOnly,
    bestSellerOnly,
    activeFilterCount,
    resetCollectionFilters,
    setFilterDrawerOpen,
  } = useStore();
  const [layoutMode, setLayoutMode] = useState<CollectionLayoutMode>('mosaic');
  const [sortBy, setSortBy] = useState<SortOption>('best_selling');
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_SIZE);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const rackRef = useRef<HTMLDivElement | null>(null);

  const activeProducts = useMemo(
    () => products.filter((p) => isProductLive(p, nowMs)),
    [products, nowMs],
  );

  const categoryLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of storeConfig.categories) {
      map.set(c.id, c.label);
    }
    return map;
  }, [storeConfig.categories]);

  const activeBundles = useMemo(
    () =>
      (storeConfig.bundles ?? [])
        .map((bundle) => ({
          bundle,
          pricing: getBundlePricing(bundle, products, nowMs),
        }))
        .filter((entry) => entry.pricing.valid),
    [storeConfig.bundles, products, nowMs],
  );

  const getProductAddedMs = (p: Product) => p.publishAtMs ?? p.createdAtMs ?? 0;

  const filteredProducts = useMemo(() => {
    const list = activeProducts.filter((p) => {
      if (collectionCategory !== 'ALL' && p.category !== collectionCategory) {
        return false;
      }
      if (selectedBrand !== 'ALL' && (p.brand?.trim() || '') !== selectedBrand) {
        return false;
      }
      if (selectedSize !== 'ALL' && getSizeStock(p, selectedSize) <= 0) {
        return false;
      }
      if (inStockOnly && isProductSoldOut(p)) {
        return false;
      }
      if (bestSellerOnly && !p.featured) {
        return false;
      }
      if (priceFilter === 'under_150' && p.price > 150000) {
        return false;
      }
      if (priceFilter === '150_300' && (p.price <= 150000 || p.price > 300000)) {
        return false;
      }
      if (priceFilter === 'over_300' && p.price <= 300000) {
        return false;
      }
      if (addedFilter !== 'all') {
        const addedMs = getProductAddedMs(p);
        if (addedMs <= 0) return false;
        const ageMs = nowMs - addedMs;
        if (addedFilter === '7d' && ageMs > 7 * DAY_MS) return false;
        if (addedFilter === '30d' && ageMs > 30 * DAY_MS) return false;
        if (addedFilter === 'older' && ageMs <= 30 * DAY_MS) return false;
      }
      return true;
    });

    const compareBestSellingDesc = (a: Product, b: Product) => {
      const aFeat = a.featured ? 1 : 0;
      const bFeat = b.featured ? 1 : 0;
      if (bFeat !== aFeat) return bFeat - aFeat;
      const orderDiff = (a.displayOrder ?? 999) - (b.displayOrder ?? 999);
      if (orderDiff !== 0) return orderDiff;
      return a.name.localeCompare(b.name);
    };

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      return compareBestSellingDesc(a, b);
    });
  }, [
    activeProducts,
    collectionCategory,
    selectedBrand,
    selectedSize,
    inStockOnly,
    bestSellerOnly,
    priceFilter,
    addedFilter,
    nowMs,
    sortBy,
  ]);

  // Reset pagination batch whenever filter criteria change
  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [
    collectionCategory,
    selectedBrand,
    selectedSize,
    inStockOnly,
    bestSellerOnly,
    priceFilter,
    addedFilter,
    sortBy,
  ]);

  // Show quick Back-to-Top action on long archives
  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 520);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleLimit),
    [filteredProducts, visibleLimit],
  );
  const hasMore = visibleProducts.length < filteredProducts.length;
  const remainingCount = filteredProducts.length - visibleProducts.length;

  const mosaicColCount = useMosaicColumnCount(visibleProducts.length);

  // Distribute items across staggered columns using shortest-column-first packing
  const mosaicColumns = useMemo(() => {
    const count = Math.max(2, mosaicColCount);
    const cols: { product: Product; index: number; recipe: MosaicRecipe }[][] = Array.from(
      { length: count },
      () => [],
    );
    const heights = COLUMN_INITIAL_WEIGHTS.slice(0, count);

    visibleProducts.forEach((product, index) => {
      const recipe = MOSAIC_RECIPES[index % MOSAIC_RECIPES.length];
      let targetCol = 0;
      for (let c = 1; c < count; c += 1) {
        if (heights[c] < heights[targetCol]) {
          targetCol = c;
        }
      }
      cols[targetCol].push({ product, index, recipe });
      heights[targetCol] += recipe.weight;
    });

    return cols;
  }, [visibleProducts, mosaicColCount]);

  // Split Studio Rack into dual parallel staggered tiers when catalog has > 8 pieces
  const useDoubleRack = visibleProducts.length > 8;
  const rackTiers = useMemo(() => {
    if (!useDoubleRack) {
      return [visibleProducts.map((product, index) => ({ product, index }))];
    }
    const upper: { product: Product; index: number }[] = [];
    const lower: { product: Product; index: number }[] = [];
    visibleProducts.forEach((product, index) => {
      if (index % 2 === 0) upper.push({ product, index });
      else lower.push({ product, index });
    });
    return [upper, lower];
  }, [visibleProducts, useDoubleRack]);

  const scrollRackBy = (dir: -1 | 1) => {
    const el = rackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(320, el.clientWidth * 0.65), behavior: 'smooth' });
  };

  const hasActiveFilters = activeFilterCount > 0;

  const activeFilterSummaryParts = useMemo(() => {
    const parts: string[] = [];
    if (collectionCategory !== 'ALL') {
      parts.push(categoryLabelMap.get(collectionCategory) ?? collectionCategory);
    }
    if (selectedBrand !== 'ALL') parts.push(selectedBrand);
    if (priceFilter === 'under_150') parts.push(tx(lang, '≤ 150,000₮', '≤ 150,000₮'));
    if (priceFilter === '150_300') parts.push('150,000₮ – 300,000₮');
    if (priceFilter === 'over_300') parts.push(tx(lang, '300,000₮+', '300,000₮+'));
    if (addedFilter === '7d') parts.push(tx(lang, '7 хоног', 'Last 7d'));
    if (addedFilter === '30d') parts.push(tx(lang, '30 хоног', 'Last 30d'));
    if (addedFilter === 'older') parts.push(tx(lang, 'Архив', 'Archive'));
    if (selectedSize !== 'ALL') parts.push(`${tx(lang, 'Хэмжээ', 'Size')}: ${selectedSize}`);
    if (inStockOnly) parts.push(tx(lang, 'Бэлэн байгаа', 'In Stock'));
    if (bestSellerOnly) parts.push(tx(lang, 'Шилдэг борлуулалт', 'Best Sellers'));
    return parts;
  }, [
    collectionCategory,
    selectedBrand,
    categoryLabelMap,
    priceFilter,
    addedFilter,
    selectedSize,
    inStockOnly,
    bestSellerOnly,
    lang,
  ]);

  const resetAllFilters = () => {
    resetCollectionFilters();
  };

  const renderRackTile = (product: Product, index: number) => {
    const inStockSizes = product.sizes.filter((sz) => getSizeStock(product, sz) > 0);
    const soldOut = isProductSoldOut(product);
    const discountPct = getDiscountPercent(product.price, product.compareAtPrice);
    const dropHeight = RACK_DROP_HEIGHTS[index % RACK_DROP_HEIGHTS.length];
    const cardWidth = index % 3 === 0 ? 'w-[195px] sm:w-[225px]' : 'w-[170px] sm:w-[195px]';
    const aspectClass = index % 2 === 0 ? 'aspect-[4/5]' : 'aspect-square';

    return (
      <article key={product.id} className={`snap-start shrink-0 flex flex-col items-center ${cardWidth}`}>
        <div className="flex flex-col items-center pointer-events-none" aria-hidden="true">
          <span className="w-3 h-3 border-2 border-[#050507] bg-white rotate-45 z-10" />
          <span className={`w-[1px] ${dropHeight} bg-[#050507]/45`} />
        </div>

        <button
          type="button"
          onClick={() => setSelectedProduct(product)}
          aria-label={tx(lang, `${product.name} үзэх`, `View ${product.name}`)}
          className="group w-full text-left flex flex-col bg-white border border-[#D8DAE3] hover:border-[#D91E36] p-1.5 shadow-[0_12px_26px_-18px_rgba(5,5,7,0.35)] transition-transform duration-200 hover:-translate-y-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D91E36]"
        >
          <div className={`relative w-full ${aspectClass} overflow-hidden bg-white`}>
            <GarmentVisual
              imageUrl={product.imageUrl}
              name={product.name}
              sku={product.sku}
              garmentType={product.garmentType}
              motifType={product.motifType}
              priority={index < 4}
            />
            <div className="absolute top-1.5 left-1.5 z-30 font-mono text-[10px] text-white bg-[#040407]/75 px-1.5 py-0.5">
              {formatEditorialIndex(index)}
            </div>
            {!soldOut && discountPct !== null && (
              <span
                className="absolute top-1.5 right-1.5 z-30 bg-[#D91E36] text-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider tabular-nums leading-none pointer-events-none"
                aria-label={tx(lang, `${discountPct}% хямдрал`, `${discountPct}% off`)}
              >
                -{discountPct}%
              </span>
            )}
            {soldOut && (
              <div className="absolute inset-0 bg-[#040407]/78 flex items-center justify-center">
                <span className="font-mono text-[10px] uppercase tracking-widest text-white bg-[#0B0B10] px-2 py-0.5 border border-[#FF4D5A]/60">
                  {tx(lang, 'Дууссан', 'Sold Out')}
                </span>
              </div>
            )}
          </div>

          <div className="pt-2 px-1 pb-0.5 flex flex-col gap-0.5">
            <span className="text-[10px] text-[#5C5E6B] truncate">
              {renderCategoryLabel(categoryLabelMap.get(product.category) ?? product.category)}
              {product.dropTag ? ` · ${product.dropTag}` : ''}
            </span>
            <h3 className="font-sans text-xs sm:text-[13px] font-semibold text-[#050507] group-hover:text-[#D91E36] truncate">
              {product.name}
            </h3>
            <div className="flex items-baseline justify-between gap-2 pt-0.5">
              <div className="flex items-baseline gap-1.5 min-w-0">
                {discountPct !== null && product.compareAtPrice ? (
                  <>
                    <span className="font-mono text-xs font-bold text-[#D91E36] tabular-nums shrink-0">
                      {formatMnt(product.price)}
                    </span>
                    <span className="font-mono text-[10px] text-[#737584] line-through tabular-nums truncate">
                      {formatMnt(product.compareAtPrice)}
                    </span>
                  </>
                ) : (
                  <span className="font-mono text-xs font-semibold text-[#050507] tabular-nums">
                    {formatMnt(product.price)}
                  </span>
                )}
              </div>
              <span className="font-mono text-[10px] text-[#6A6C7A] truncate shrink-0">
                {inStockSizes.join('/')}
              </span>
            </div>
          </div>
        </button>
      </article>
    );
  };

  return (
    <div className="flex flex-col">
      {/* BAND 1 (BLACK): Y2K Space Header Banner */}
      <section className="relative overflow-hidden y2k-space-bg">
        <SpaceBackdrop variant="dark" className="opacity-70" />

        <div className="relative z-10 max-w-[1600px] mx-auto px-4 sm:px-6 pt-9 pb-7 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#9D9FAA] uppercase tracking-wider mb-1.5 tabular-nums">
              <EditableText
                k="collectionEyebrow"
                label={tx(lang, 'Цуглуулга: Дээд бичвэр', 'Collection Eyebrow')}
                fallback={tx(lang, 'Vesquex Архив', 'Vesquex Archive')}
              />
              {productsLoaded ? ` · ${filteredProducts.length} ${tx(lang, 'загвар', 'styles')}` : ''}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#FFFFFF]">
              <EditableText
                k="collectionHeading"
                label={tx(lang, 'Цуглуулга: Гарчиг', 'Collection Heading')}
                fallback={tx(lang, 'Бүх загвар', 'Collection')}
              />
            </h1>
          </div>

          {/* Sort & Creative Layout Switcher */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <select
              aria-label={tx(lang, 'Эрэмбэлэх', 'Sort products')}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-3 py-2 bg-[#0B0C12] border border-white/15 text-sm text-[#FFFFFF] focus:outline-none focus:border-[#FFFFFF] cursor-pointer"
            >
              <option value="best_selling">
                {tx(lang, 'Шилдэг борлуулалт', 'Best Selling')}
              </option>
              <option value="price_asc">{tx(lang, 'Үнэ: Багаас их рүү', 'Price: Low to High')}</option>
              <option value="price_desc">{tx(lang, 'Үнэ: Ихээс бага руу', 'Price: High to Low')}</option>
            </select>

            <div
              className="inline-flex items-center border border-white/15 bg-white/[0.04] p-0.5 self-start sm:self-auto"
              role="group"
              aria-label={tx(lang, 'Харах горим', 'Collection layout mode')}
            >
              <button
                type="button"
                onClick={() => setLayoutMode('mosaic')}
                aria-pressed={layoutMode === 'mosaic'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  layoutMode === 'mosaic'
                    ? 'y2k-chrome-btn font-bold'
                    : 'text-[#9D9FAA] hover:text-[#FFFFFF]'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tx(lang, 'Өвөрмөц өрөлт', 'Freeform Wall')}</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('rack')}
                aria-pressed={layoutMode === 'rack'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  layoutMode === 'rack'
                    ? 'y2k-chrome-btn font-bold'
                    : 'text-[#9D9FAA] hover:text-[#FFFFFF]'
                }`}
              >
                <GalleryHorizontalEnd className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tx(lang, 'Өлгүүр', 'Studio Rack')}</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('sheet')}
                aria-pressed={layoutMode === 'sheet'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  layoutMode === 'sheet'
                    ? 'y2k-chrome-btn font-bold'
                    : 'text-[#9D9FAA] hover:text-[#FFFFFF]'
                }`}
              >
                <Grid3X3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tx(lang, 'Нягт жагсаалт', 'Contact Sheet')}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Atmospheric Transition Gradient: Space Black -> Pure White */}
      <div className="h-12 sm:h-20 w-full y2k-black-to-white" aria-hidden="true" />

      {/* BAND 2 (WHITE + ATELIER DRAFTING BACKDROP): Crisp White Filter Toolbar & Garment Showcase */}
      <section className="relative overflow-x-clip w-full y2k-white-band">
        <AtelierWhiteBackdrop />
        <div className="relative z-10 max-w-[1600px] mx-auto px-3 sm:px-6 pt-2 pb-16">
          {/* Compact Trigger Bar (Opens Floating Right Filter Card) */}
          <div className="py-3.5 lg:sticky lg:top-[56px] lg:z-30 lg:bg-white/85 lg:backdrop-blur-md flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE3E8]">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(true)}
                aria-label={tx(lang, 'Шүүлтүүр нээх', 'Open filters')}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 bg-white border border-[#D8DAE3] hover:border-[#050507] text-xs font-semibold text-[#050507] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4 text-[#D91E36]" aria-hidden="true" />
                <span>
                  <EditableText
                    k="collectionFilterBtnLabel"
                    label={tx(lang, 'Цуглуулга: Шүүлтүүр товч', 'Filter Button Label')}
                    fallback={tx(lang, 'Шүүлтүүр', 'Filters')}
                  />
                </span>
                {activeFilterCount > 0 && (
                  <span className="font-mono text-[11px] font-bold text-[#D91E36] tabular-nums">
                    ({activeFilterCount})
                  </span>
                )}
              </button>

              {activeFilterSummaryParts.length > 0 && (
                <span className="text-xs text-[#525461] font-mono">
                  {activeFilterSummaryParts.join(' · ')}
                </span>
              )}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 font-mono text-xs text-[#D91E36] hover:text-[#050507] underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tx(lang, 'Цэвэрлэх', 'Reset')}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs">
              {activeBundles.length > 0 && (
                <span className="hidden sm:inline font-mono text-[11px] text-[#525461]">
                  {tx(lang, 'Багц санал', 'Bundles')}:{' '}
                  <span className="font-semibold text-[#D91E36]">{activeBundles.length}</span>
                </span>
              )}
              <span className="font-mono text-[11px] text-[#6A6C7A] tabular-nums">
                {productsLoaded
                  ? tx(lang, `${filteredProducts.length} загвар`, `${filteredProducts.length} items`)
                  : tx(lang, 'Ачаалж байна...', 'Loading...')}
              </span>
            </div>
          </div>

          {/* Bundle Deals Showcase Strip */}
          {activeBundles.length > 0 && (
            <div className="mt-6">
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#D91E36]" aria-hidden="true" />
                  <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-wide text-[#050507]">
                    {tx(lang, 'Багц саналууд', 'Bundle Deals')}
                  </h2>
                </div>
                <span className="font-mono text-[11px] text-[#525461]">
                  {tx(
                    lang,
                    'Багцад орсон бүх барааг сагсанд хийхэд хямдрал автоматаар тооцогдоно',
                    'Discount auto-applies in bag when all bundle pieces are included',
                  )}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {activeBundles.map(({ bundle, pricing }) => (
                  <article
                    key={bundle.id}
                    className="bg-[#09090F] border border-[#2A1016] hover:border-[#D91E36] transition-colors p-4 flex flex-col justify-between gap-4 text-[#F5F6FA]"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-display text-sm sm:text-base font-bold text-[#FFFFFF] leading-tight">
                            {bundle.name}
                          </h3>
                          {bundle.description && (
                            <p className="mt-1 text-xs text-[#A2A4B2] leading-snug line-clamp-2">
                              {bundle.description}
                            </p>
                          )}
                        </div>
                        <span className="font-mono text-xs font-bold text-[#FF6B74] shrink-0 tabular-nums">
                          -{pricing.discountPercent}%
                        </span>
                      </div>

                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        {pricing.products.map((prod) => {
                          const pName = localizeSeedText(prod.name, lang);
                          return (
                            <div
                              key={prod.id}
                              title={pName}
                              className="w-14 aspect-[4/3] bg-white border border-white/20 overflow-hidden shrink-0"
                            >
                              <GarmentVisual
                                imageUrl={prod.imageUrl}
                                name={pName}
                                sku={prod.sku}
                                garmentType={prod.garmentType}
                                motifType={prod.motifType}
                                compact
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2 font-mono tabular-nums">
                          <span className="text-base font-bold text-[#FFFFFF]">
                            {formatMnt(pricing.bundlePrice)}
                          </span>
                          <span className="text-xs text-[#7D7F8E] line-through">
                            {formatMnt(pricing.retailTotal)}
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-[#34D399] tabular-nums">
                          {tx(lang, 'Хэмнэлт', 'Save')} {formatMnt(pricing.savings)}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={pricing.hasSoldOutProduct}
                        onClick={() => setSelectedBundle(bundle)}
                        className="y2k-chamfer y2k-chrome-btn px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {pricing.hasSoldOutProduct
                          ? tx(lang, 'Дууссан', 'Sold Out')
                          : tx(lang, 'Хэмжээ сонгох', 'Select Sizes')}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* Empty State or Selected Collection Architecture */}
          {!productsLoaded ? (
            <div
              className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4"
              aria-busy="true"
              aria-label={tx(lang, 'Загварууд ачаалж байна', 'Loading garments')}
            >
              {Array.from({ length: 10 }).map((_, idx) => (
                <div key={idx} className="flex flex-col gap-2 animate-pulse">
                  <div
                    className={`${idx % 2 === 0 ? 'aspect-[4/5]' : 'aspect-square'} w-full bg-[#ECEEF4] border border-[#E0E2EC]`}
                  />
                  <div className="h-3 w-2/3 bg-[#ECEEF4]" />
                  <div className="h-3 w-1/3 bg-[#ECEEF4]" />
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="mt-8 py-16 text-center border border-[#DEDFE7] bg-white">
              <p className="text-base font-semibold text-[#050507]">
                <EditableText
                  k="collectionEmptyTitle"
                  label={tx(lang, 'Хоосон үеийн гарчиг', 'Empty State Title')}
                  fallback={tx(
                    lang,
                    'Сонгосон шүүлтүүрт тохирох загвар олдсонгүй.',
                    'No garments match the active filters.',
                  )}
                />
              </p>
              <p className="mt-1 text-sm text-[#5C5E6B]">
                <EditableText
                  k="collectionEmptyBody"
                  label={tx(lang, 'Хоосон үеийн тайлбар', 'Empty State Body')}
                  multiline
                  fallback={tx(
                    lang,
                    'Сонгосон хэмжээ эсвэл ангиллын шүүлтүүрээ цэвэрлээд дахин үзнэ үү.',
                    'Try clearing your size or category filter.',
                  )}
                />
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-4 px-5 py-2.5 y2k-obsidian-btn text-xs font-bold cursor-pointer"
              >
                {tx(lang, 'Шүүлтүүр цэвэрлэх', 'Reset All Filters')}
              </button>
            </div>
          ) : layoutMode === 'mosaic' ? (
            /* MODE 1 (DEFAULT): High-Capacity Asymmetric Unaligned Freeform Mosaic Wall */
            <div
              className={`mt-6 grid ${
                MOSAIC_GRID_CLASSES[mosaicColCount] || 'grid-cols-4'
              } gap-2.5 sm:gap-4 items-start`}
            >
              {mosaicColumns.map((columnItems, colIdx) => (
                <div
                  key={colIdx}
                  className={`flex flex-col gap-4 sm:gap-5 ${
                    COLUMN_TOP_OFFSETS[colIdx % COLUMN_TOP_OFFSETS.length]
                  }`}
                >
                  {columnItems.map(({ product, index, recipe }) => {
                    const inStockSizes = product.sizes.filter((sz) => getSizeStock(product, sz) > 0);
                    const soldOut = isProductSoldOut(product);
                    const discountPct = getDiscountPercent(product.price, product.compareAtPrice);
                    const secondaryImage = product.hoverImageUrl || product.galleryUrls?.[0];
                    const categoryLabel = categoryLabelMap.get(product.category) ?? product.category;
                    const indexLabel = formatEditorialIndex(index);

                    if (recipe.archetype === 'scrim') {
                      return (
                        <article
                          key={product.id}
                          className={`group relative transition-transform duration-200 hover:-translate-y-1 ${recipe.nudgeClass}`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedProduct(product)}
                            aria-label={tx(lang, `${product.name} үзэх`, `View ${product.name}`)}
                            className={`relative block w-full text-left overflow-hidden bg-white border border-[#050507]/20 group-hover:border-[#D91E36] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D91E36] ${
                              recipe.chamfer ? 'y2k-chamfer' : ''
                            }`}
                          >
                            <div className={`relative w-full ${recipe.aspectClass} overflow-hidden bg-white`}>
                              <GarmentVisual
                                imageUrl={product.imageUrl}
                                secondaryImageUrl={secondaryImage}
                                name={product.name}
                                sku={product.sku}
                                garmentType={product.garmentType}
                                motifType={product.motifType}
                                priority={index < 4}
                              />

                              {/* Measured Scrim for Integrated Lookbook Overlay */}
                              <div className="absolute inset-0 z-20 bg-gradient-to-t from-[#040407]/95 via-[#040407]/45 via-40% to-transparent pointer-events-none" />

                              {/* Top Corner Index & Discount / Motif */}
                              <div className="absolute top-2 left-2 right-2 z-30 flex items-center justify-between text-[10px] font-mono text-white/95 pointer-events-none">
                                <span className="bg-[#040407]/80 px-1.5 py-0.5 tracking-wider tabular-nums">
                                  {indexLabel}
                                </span>
                                {!soldOut && discountPct !== null ? (
                                  <span
                                    className="bg-[#D91E36] text-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider tabular-nums leading-none"
                                    aria-label={tx(lang, `${discountPct}% хямдрал`, `${discountPct}% off`)}
                                  >
                                    -{discountPct}%
                                  </span>
                                ) : (
                                  <MotifGlyph motifType={product.motifType} className="w-3.5 h-3.5 text-[#050507]/70" />
                                )}
                              </div>

                              {soldOut && (
                                <div className="absolute inset-0 bg-[#040407]/75 flex items-center justify-center">
                                  <span className="font-mono text-[10px] tracking-widest uppercase text-[#FFFFFF] bg-[#0B0B10] px-2.5 py-1 border border-[#FF4D5A]/60">
                                    {tx(lang, 'Дууссан', 'Sold Out')}
                                  </span>
                                </div>
                              )}

                              {/* Bottom Integrated Title & Price */}
                              <div className="absolute inset-x-0 bottom-0 z-30 p-2.5 sm:p-3 flex flex-col gap-0.5 text-white">
                                <div className="flex items-center gap-1.5 text-[10px] text-white/80 truncate">
                                  <span>{categoryLabel}</span>
                                  {product.dropTag && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>{product.dropTag}</span>
                                    </>
                                  )}
                                </div>
                                <h3 className="font-sans text-xs sm:text-[14px] font-semibold leading-snug truncate group-hover:text-[#FF8590] transition-colors">
                                  {product.name}
                                </h3>
                                <div className="flex items-baseline justify-between gap-2 pt-0.5">
                                  <div className="flex items-baseline gap-1.5 min-w-0">
                                    {discountPct !== null && product.compareAtPrice ? (
                                      <>
                                        <span className="font-mono text-xs sm:text-[13px] font-bold text-[#FF6B74] tabular-nums shrink-0">
                                          {formatMnt(product.price)}
                                        </span>
                                        <span className="font-mono text-[10px] sm:text-[11px] text-white/60 line-through tabular-nums truncate">
                                          {formatMnt(product.compareAtPrice)}
                                        </span>
                                      </>
                                    ) : (
                                      <span className="font-mono text-xs sm:text-[13px] font-semibold tabular-nums">
                                        {formatMnt(product.price)}
                                      </span>
                                    )}
                                  </div>
                                  <span className="hidden sm:inline font-mono text-[10px] text-white/75 truncate shrink-0">
                                    {inStockSizes.join('/')}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </button>
                        </article>
                      );
                    }

                    const isOffset = recipe.archetype === 'offset';

                    return (
                      <article
                        key={product.id}
                        className={`group flex flex-col transition-transform duration-200 hover:-translate-y-1 ${recipe.nudgeClass}`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(product)}
                          aria-label={tx(lang, `${product.name} үзэх`, `View ${product.name}`)}
                          className="text-left flex flex-col w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D91E36]"
                        >
                          <div
                            className={`relative ${recipe.aspectClass} w-full overflow-hidden bg-white transition-all duration-200 ${
                              isOffset
                                ? 'border-2 border-[#050507] p-1 group-hover:border-[#D91E36]'
                                : 'border border-[#D8DAE3] group-hover:border-[#050507] shadow-[0_8px_20px_-16px_rgba(5,5,7,0.3)]'
                            }`}
                          >
                            <div className="relative w-full h-full overflow-hidden bg-white">
                              <GarmentVisual
                                imageUrl={product.imageUrl}
                                secondaryImageUrl={secondaryImage}
                                name={product.name}
                                sku={product.sku}
                                garmentType={product.garmentType}
                                motifType={product.motifType}
                                priority={index < 4}
                              />
                              <div className="absolute top-1.5 left-1.5 z-30 font-mono text-[10px] text-white/95 bg-[#040407]/75 px-1.5 py-0.5 pointer-events-none tabular-nums">
                                {indexLabel}
                              </div>
                              {!soldOut && discountPct !== null && (
                                <span
                                  className="absolute top-1.5 right-1.5 z-30 bg-[#D91E36] text-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider tabular-nums leading-none pointer-events-none"
                                  aria-label={tx(lang, `${discountPct}% хямдрал`, `${discountPct}% off`)}
                                >
                                  -{discountPct}%
                                </span>
                              )}
                              {soldOut && (
                                <div className="absolute inset-0 z-30 bg-[#040407]/78 flex items-center justify-center">
                                  <span className="font-mono text-[10px] tracking-widest uppercase text-[#FFFFFF] bg-[#0B0B10] px-2.5 py-1 border border-[#FF4D5A]/55">
                                    {tx(lang, 'Дууссан', 'Sold Out')}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Clean Unboxed Metadata */}
                          <div className="pt-2 flex flex-col gap-0.5">
                            <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] text-[#5C5E6B]">
                              <span className="truncate">
                                {categoryLabel}
                                {product.dropTag ? ` · ${product.dropTag}` : ''}
                              </span>
                            </div>

                            <div className="flex items-baseline justify-between gap-2">
                              <h3 className="font-sans text-xs sm:text-[13px] font-semibold text-[#050507] group-hover:text-[#D91E36] transition-colors truncate">
                                {product.name}
                              </h3>
                              <div className="flex items-baseline gap-1.5 shrink-0">
                                {discountPct !== null && product.compareAtPrice ? (
                                  <>
                                    <span className="font-mono text-xs sm:text-[13px] font-bold text-[#D91E36] tabular-nums">
                                      {formatMnt(product.price)}
                                    </span>
                                    <span className="font-mono text-[10px] sm:text-[11px] text-[#737584] line-through tabular-nums">
                                      {formatMnt(product.compareAtPrice)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-mono text-xs sm:text-[13px] font-semibold text-[#050507] tabular-nums">
                                    {formatMnt(product.price)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-[#6A6C7A]">
                              <span className="truncate">
                                {inStockSizes.length > 0
                                  ? inStockSizes.join(' / ')
                                  : product.allowPreorder
                                    ? tx(lang, 'Урьдчилсан захиалга', 'Pre-order')
                                    : tx(lang, 'Үлдэгдэлгүй', 'Out of Stock')}
                              </span>
                              {!soldOut && !product.unlimitedStock && product.stock > 0 && product.stock <= 3 && (
                                <span className="font-mono text-[10px] font-semibold text-[#D91E36] shrink-0">
                                  {tx(lang, `${product.stock} ш`, `${product.stock} left`)}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      </article>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : layoutMode === 'rack' ? (
            /* MODE 2: Single or Dual-Tier Studio Garment Rack */
            <div className="mt-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-[#525461]">
                  {tx(
                    lang,
                    'Өлгүүр дээрх хувцаснуудыг хажуу тийш гүйлгэж үзнэ үү',
                    'Glide horizontally along the studio rails to inspect suspended pieces',
                  )}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => scrollRackBy(-1)}
                    aria-label={tx(lang, 'Зүүн тийш гүйлгэх', 'Scroll rack left')}
                    className="p-2 border border-[#D8DAE3] bg-white text-[#050507] hover:border-[#050507] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollRackBy(1)}
                    aria-label={tx(lang, 'Баруун тийш гүйлгэх', 'Scroll rack right')}
                    className="p-2 border border-[#D8DAE3] bg-white text-[#050507] hover:border-[#050507] transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div
                ref={rackRef}
                className="relative overflow-x-auto pb-8 pt-2 snap-x snap-mandatory flex flex-col gap-8"
              >
                {rackTiers.map((tierItems, tierIdx) => (
                  <div
                    key={tierIdx}
                    className={`relative inline-flex items-start gap-4 sm:gap-5 min-w-full px-1 ${
                      tierIdx === 1 ? 'pl-12 sm:pl-20' : ''
                    }`}
                  >
                    {/* Horizontal Steel Garment Rail */}
                    <div
                      aria-hidden="true"
                      className="absolute left-0 right-0 top-1.5 h-[2px] bg-gradient-to-r from-[#050507]/20 via-[#050507] to-[#050507]/20"
                    />
                    {tierItems.map(({ product, index }) => renderRackTile(product, index))}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* MODE 3: Ultra-Dense Archive Contact Sheet */
            <div className="mt-6 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2 sm:gap-3">
              {visibleProducts.map((product, index) => {
                const soldOut = isProductSoldOut(product);
                const discountPct = getDiscountPercent(product.price, product.compareAtPrice);
                const secondaryImage = product.hoverImageUrl || product.galleryUrls?.[0];

                return (
                  <article key={product.id} className="group flex flex-col">
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(product)}
                      aria-label={tx(lang, `${product.name} үзэх`, `View ${product.name}`)}
                      className="text-left flex flex-col w-full bg-white border border-[#D8DAE3] hover:border-[#D91E36] p-1 sm:p-1.5 transition-all duration-150 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D91E36]"
                    >
                      <div className="relative aspect-square w-full overflow-hidden bg-white">
                        <GarmentVisual
                          imageUrl={product.imageUrl}
                          secondaryImageUrl={secondaryImage}
                          name={product.name}
                          sku={product.sku}
                          garmentType={product.garmentType}
                          motifType={product.motifType}
                          priority={index < 4}
                        />
                        <span className="absolute top-1 left-1 z-30 font-mono text-[9px] sm:text-[10px] text-white bg-[#040407]/75 px-1 py-0.5 tabular-nums">
                          {formatEditorialIndex(index)}
                        </span>
                        {!soldOut && discountPct !== null && (
                          <span
                            className="absolute top-1 right-1 z-30 bg-[#D91E36] text-[#FFFFFF] px-1 py-0.5 font-mono text-[9px] sm:text-[10px] font-bold tracking-wider tabular-nums leading-none pointer-events-none"
                            aria-label={tx(lang, `${discountPct}% хямдрал`, `${discountPct}% off`)}
                          >
                            -{discountPct}%
                          </span>
                        )}
                        {soldOut && (
                          <div className="absolute inset-0 z-30 bg-[#040407]/80 flex items-center justify-center">
                            <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-wider text-white bg-[#0B0B10] px-1.5 py-0.5 border border-[#FF4D5A]/60">
                              {tx(lang, 'Дууссан', 'Sold Out')}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="pt-1.5 px-0.5 pb-0.5 flex flex-col gap-0.5">
                        <h3 className="font-sans text-[11px] sm:text-xs font-semibold text-[#050507] group-hover:text-[#D91E36] truncate">
                          {product.name}
                        </h3>
                        <div className="flex items-baseline justify-between gap-1">
                          <div className="flex items-baseline gap-1 min-w-0">
                            {discountPct !== null && product.compareAtPrice ? (
                              <>
                                <span className="font-mono text-[11px] sm:text-xs font-bold text-[#D91E36] tabular-nums shrink-0">
                                  {formatMnt(product.price)}
                                </span>
                                <span className="font-mono text-[9px] sm:text-[10px] text-[#737584] line-through tabular-nums truncate">
                                  {formatMnt(product.compareAtPrice)}
                                </span>
                              </>
                            ) : (
                              <span className="font-mono text-[11px] sm:text-xs font-semibold text-[#050507] tabular-nums">
                                {formatMnt(product.price)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  </article>
                );
              })}
            </div>
          )}

          {/* Progressive Batch Controls for Large Inventories */}
          {((filteredProducts.length > 0 && (hasMore || visibleProducts.length > PAGE_SIZE)) || hasMoreProducts) && (
            <div className="mt-10 pt-6 border-t border-[#DEDFE7] flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-xs font-mono text-[#525461] tabular-nums">
                {tx(
                  lang,
                  `Нийт ${filteredProducts.length}${hasMoreProducts ? '+' : ''} загвараас ${visibleProducts.length}-г харуулж байна`,
                  `Showing ${visibleProducts.length} of ${filteredProducts.length}${hasMoreProducts ? '+' : ''} garments`,
                )}
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                {hasMore && (
                  <>
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                      className="y2k-chamfer y2k-obsidian-btn px-5 py-2.5 text-xs font-bold cursor-pointer"
                    >
                      {tx(
                        lang,
                        `Дахин ${Math.min(PAGE_SIZE, remainingCount)} загвар нэмж үзэх`,
                        `Load ${Math.min(PAGE_SIZE, remainingCount)} More`,
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisibleLimit(filteredProducts.length)}
                      className="px-4 py-2.5 border border-[#D8DAE3] bg-white text-xs font-semibold text-[#050507] hover:border-[#050507] cursor-pointer"
                    >
                      {tx(
                        lang,
                        `Бүгдийг харуулах (${filteredProducts.length})`,
                        `Show All (${filteredProducts.length})`,
                      )}
                    </button>
                  </>
                )}
                {hasMoreProducts && (
                  <button
                    type="button"
                    disabled={loadingMoreProducts}
                    onClick={() => void loadMoreProducts()}
                    className="px-4 py-2.5 border border-[#050507] bg-white text-xs font-semibold text-[#050507] hover:bg-[#050507] hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {loadingMoreProducts
                      ? tx(lang, 'Өгөгдлийн сангаас ачаалж байна...', 'Loading more...')
                      : tx(lang, 'Өмнөх / нэмэлт загварууд татах', 'Load More from Database')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Floating Quick-Return Button on Long Scroll */}
        {showScrollTop && (
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label={tx(lang, 'Дээш буцах', 'Back to top')}
            className="fixed bottom-[68px] md:bottom-5 right-4 md:right-5 z-30 y2k-chamfer y2k-obsidian-btn p-3 shadow-[0_12px_28px_rgba(0,0,0,0.45)] border border-white/20 hover:border-[#FF4D5A] transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer"
          >
            <ArrowUp className="w-4 h-4 text-[#FFFFFF]" aria-hidden="true" />
          </button>
        )}
      </section>

      {/* Atmospheric Transition Gradient: Pure White -> Space Black */}
      <div className="h-14 sm:h-20 w-full y2k-white-to-black" aria-hidden="true" />
    </div>
  );
}
