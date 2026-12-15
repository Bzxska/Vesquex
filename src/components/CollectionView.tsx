import React, { useMemo, useState } from 'react';
import { LayoutGrid, Rows3, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getSizeStock } from '../utils/commerce';
import { tx } from '../utils/i18n';
import { ProductCard } from './ProductCard';
import { SpaceBackdrop } from './SpaceBackdrop';

type SortOption = 'featured' | 'price_asc' | 'price_desc';

export function CollectionView() {
  const {
    lang,
    products,
    storeConfig,
    setSelectedProduct,
    collectionCategory,
    setCollectionCategory,
  } = useStore();
  const [selectedSize, setSelectedSize] = useState<string>('ALL');
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [gridCols, setGridCols] = useState<3 | 4>(3);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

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

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeProducts.filter((p) => {
      if (collectionCategory !== 'ALL' && p.category !== collectionCategory) {
        return false;
      }
      if (selectedSize !== 'ALL' && getSizeStock(p, selectedSize) <= 0) {
        return false;
      }
      if (inStockOnly && p.stock <= 0) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.fabricSpec.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      return (a.displayOrder ?? 999) - (b.displayOrder ?? 999) || a.name.localeCompare(b.name);
    });
  }, [activeProducts, collectionCategory, selectedSize, inStockOnly, searchQuery, sortBy]);

  const resetAllFilters = () => {
    setCollectionCategory('ALL');
    setSelectedSize('ALL');
    setInStockOnly(false);
    setSearchQuery('');
  };

  return (
    <div className="flex flex-col">
      {/* BAND 1 (BLACK): Y2K Space Header Banner */}
      <section className="relative overflow-hidden y2k-space-bg">
        <SpaceBackdrop variant="dark" className="opacity-70" />

        <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 pt-10 pb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#9D9FAA] uppercase tracking-wider mb-1.5">
              {tx(
                lang,
                `Vesquex Архив · ${filteredProducts.length} загвар`,
                `Vesquex Archive · ${filteredProducts.length} styles`,
              )}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#FFFFFF]">
              {tx(lang, 'Бүх загвар', 'Collection')}
            </h1>
          </div>

          {/* Search, Sort & Density Controls */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative min-w-[240px]">
              <Search
                className="w-4 h-4 text-[#8F91A0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tx(lang, 'Нэр, код, материалаар хайх...', 'Search name, SKU, fabric...')}
                aria-label={tx(lang, 'Загвар хайх', 'Search products')}
                className="w-full pl-9 pr-8 py-2 bg-white/[0.06] border border-white/15 text-sm text-[#FFFFFF] placeholder:text-[#8F91A0] focus:outline-none focus:border-[#FFFFFF]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={tx(lang, 'Хайлт цэвэрлэх', 'Clear search')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8F91A0] hover:text-[#FFFFFF] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              aria-label={tx(lang, 'Эрэмбэлэх', 'Sort products')}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-3 py-2 bg-[#0B0C12] border border-white/15 text-sm text-[#FFFFFF] focus:outline-none focus:border-[#FFFFFF] cursor-pointer"
            >
              <option value="featured">{tx(lang, 'Онцлох дараалал', 'Featured Order')}</option>
              <option value="price_asc">{tx(lang, 'Үнэ: Багаас их рүү', 'Price: Low to High')}</option>
              <option value="price_desc">{tx(lang, 'Үнэ: Ихээс бага руу', 'Price: High to Low')}</option>
            </select>

            <div
              className="hidden lg:inline-flex items-center border border-white/15 bg-white/[0.04]"
              role="group"
              aria-label={tx(lang, 'Хүснэгтийн нягтрал', 'Grid density')}
            >
              <button
                type="button"
                onClick={() => setGridCols(3)}
                aria-label={tx(lang, '3 баганатай харах', '3-column grid')}
                aria-pressed={gridCols === 3}
                className={`p-2 transition-colors cursor-pointer ${
                  gridCols === 3
                    ? 'y2k-chrome-btn'
                    : 'text-[#9D9FAA] hover:text-[#FFFFFF]'
                }`}
              >
                <Rows3 className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setGridCols(4)}
                aria-label={tx(lang, '4 баганатай харах', '4-column grid')}
                aria-pressed={gridCols === 4}
                className={`p-2 transition-colors cursor-pointer ${
                  gridCols === 4
                    ? 'y2k-chrome-btn'
                    : 'text-[#9D9FAA] hover:text-[#FFFFFF]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Atmospheric Transition Gradient: Space Black -> Pure White */}
      <div className="h-10 sm:h-14 w-full y2k-black-to-white" aria-hidden="true" />

      {/* BAND 2 (WHITE + SPACE OBJECTS): Crisp White Filter Toolbar & Garment Grid */}
      <section className="relative overflow-hidden w-full y2k-white-band">
        <SpaceBackdrop variant="light" className="opacity-65" />
        <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 pt-4 pb-14">
          {/* Multi-Axis Filter Toolbar (Category + Size + Stock) */}
          <div className="py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#DEDFE7]">
            <div
              className="flex items-center gap-1.5 overflow-x-auto"
              role="tablist"
              aria-label={tx(lang, 'Ангиллаар шүүх', 'Filter by category')}
            >
              <button
                type="button"
                role="tab"
                aria-selected={collectionCategory === 'ALL'}
                onClick={() => setCollectionCategory('ALL')}
                className={`px-3.5 py-2 text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  collectionCategory === 'ALL'
                    ? 'y2k-obsidian-btn border-[#050507] font-bold'
                    : 'bg-white text-[#525461] border-[#D8DAE3] hover:border-[#050507] hover:text-[#050507]'
                }`}
              >
                {tx(lang, 'Бүгд', 'All')} ({activeProducts.length})
              </button>
              {storeConfig.categories.map((cat) => {
                const count = activeProducts.filter((p) => p.category === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={collectionCategory === cat.id}
                    onClick={() => setCollectionCategory(cat.id)}
                    className={`px-3.5 py-2 text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                      collectionCategory === cat.id
                        ? 'y2k-obsidian-btn border-[#050507] font-bold'
                        : 'bg-white text-[#525461] border-[#D8DAE3] hover:border-[#050507] hover:text-[#050507]'
                    }`}
                  >
                    {cat.label} ({count})
                  </button>
                );
              })}
            </div>

            {/* Size & Stock Quick Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono text-[#6A6C7A] uppercase mr-1">
                {tx(lang, 'Хэмжээ', 'Size')}:
              </span>
              <button
                type="button"
                onClick={() => setSelectedSize('ALL')}
                className={`px-2.5 py-1.5 text-[11px] font-mono border cursor-pointer transition-colors ${
                  selectedSize === 'ALL'
                    ? 'y2k-obsidian-btn border-[#050507] font-bold'
                    : 'border-[#D8DAE3] text-[#525461] bg-white hover:border-[#050507] hover:text-[#050507]'
                }`}
              >
                {tx(lang, 'БҮГД', 'ALL')}
              </button>
              {availableSizes.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSize((prev) => (prev === sz ? 'ALL' : sz))}
                  className={`px-2.5 py-1.5 text-[11px] font-mono border cursor-pointer transition-colors ${
                    selectedSize === sz
                      ? 'y2k-obsidian-btn border-[#050507] font-bold'
                      : 'border-[#D8DAE3] text-[#525461] bg-white hover:border-[#050507] hover:text-[#050507]'
                  }`}
                >
                  {sz}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setInStockOnly((v) => !v)}
                aria-pressed={inStockOnly}
                className={`ml-2 px-3 py-1.5 text-[11px] font-mono border cursor-pointer transition-colors ${
                  inStockOnly
                    ? 'border-[#047857] text-[#047857] bg-[#ECFDF5] font-semibold'
                    : 'border-[#D8DAE3] text-[#525461] bg-white hover:border-[#050507] hover:text-[#050507]'
                }`}
              >
                {tx(lang, 'Бэлэн байгаа', 'In Stock Only')}
              </button>
            </div>
          </div>

          {/* Product Grid or Empty State */}
          {filteredProducts.length === 0 ? (
            <div className="mt-8 py-16 text-center border border-[#DEDFE7] bg-white">
              <p className="text-base font-semibold text-[#050507]">
                {tx(
                  lang,
                  'Сонгосон шүүлтүүрт тохирох загвар олдсонгүй.',
                  'No garments match the active filters.',
                )}
              </p>
              <p className="mt-1 text-sm text-[#5C5E6B]">
                {tx(
                  lang,
                  'Хайлтын үг, хэмжээ эсвэл ангиллын шүүлтүүрээ цэвэрлээд дахин үзнэ үү.',
                  'Try clearing your search, size, or category filter.',
                )}
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-4 px-5 py-2.5 y2k-obsidian-btn text-xs font-bold cursor-pointer"
              >
                {tx(lang, 'Шүүлтүүр цэвэрлэх', 'Reset All Filters')}
              </button>
            </div>
          ) : (
            <div
              className={`mt-8 grid grid-cols-1 sm:grid-cols-2 ${
                gridCols === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
              } gap-x-6 gap-y-10`}
            >
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onSelect={setSelectedProduct}
                  surface="light"
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Atmospheric Transition Gradient: Pure White -> Space Black */}
      <div className="h-12 sm:h-16 w-full y2k-white-to-black" aria-hidden="true" />
    </div>
  );
}
