import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from './ProductCard';

type SortOption = 'featured' | 'price_asc' | 'price_desc';

export function CollectionView() {
  const { products, storeConfig, setSelectedProduct } = useStore();
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeProducts.filter((p) => {
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) {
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
  }, [activeProducts, selectedCategory, searchQuery, sortBy]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="pb-6 border-b border-[#DCDAD3] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#5E5C56] mb-1">
            Vesquex Catalog · {filteredProducts.length} Active Pieces
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#121211]">
            Full Collection
          </h1>
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative min-w-[240px]">
            <Search
              className="w-4 h-4 text-[#727069] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, SKU, fabric..."
              aria-label="Search collection"
              className="w-full pl-9 pr-8 py-2 bg-[#FFFFFF] border border-[#DCDAD3] text-sm text-[#121211] placeholder:text-[#8A877F] focus:outline-none focus:border-[#121211]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#727069] hover:text-[#121211] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="px-3 py-2 bg-[#FFFFFF] border border-[#DCDAD3] text-sm text-[#121211] focus:outline-none focus:border-[#121211] cursor-pointer"
          >
            <option value="featured">Curated Order</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="py-5 flex items-center gap-1.5 overflow-x-auto" role="tablist" aria-label="Filter by category">
        <button
          type="button"
          role="tab"
          aria-selected={selectedCategory === 'ALL'}
          onClick={() => setSelectedCategory('ALL')}
          className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            selectedCategory === 'ALL'
              ? 'bg-[#121211] text-[#F7F6F3]'
              : 'bg-[#ECEAE3] text-[#4A4843] hover:text-[#121211]'
          }`}
        >
          All ({activeProducts.length})
        </button>
        {storeConfig.categories.map((cat) => {
          const count = activeProducts.filter((p) => p.category === cat.id).length;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-[#121211] text-[#F7F6F3]'
                  : 'bg-[#ECEAE3] text-[#4A4843] hover:text-[#121211]'
              }`}
            >
              {cat.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Product Grid or Empty State */}
      {filteredProducts.length === 0 ? (
        <div className="py-16 text-center border border-[#DCDAD3] bg-[#FFFFFF]">
          <p className="text-base font-medium text-[#121211]">
            No garments match your current filter.
          </p>
          <p className="mt-1 text-sm text-[#5E5C56]">
            Try clearing your search term or selecting All categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('ALL');
              setSearchQuery('');
            }}
            className="mt-4 px-4 py-2 bg-[#121211] text-[#F7F6F3] text-xs font-medium hover:bg-[#2A2A27] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} onSelect={setSelectedProduct} />
          ))}
        </div>
      )}
    </div>
  );
}
