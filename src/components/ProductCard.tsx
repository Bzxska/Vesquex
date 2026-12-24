import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/vesquex';
import {
  formatMnt,
  getDiscountPercent,
  getSizeStock,
  isProductSoldOut,
  resolveProductColorHoverImage,
  resolveProductColorImage,
} from '../utils/commerce';
import { tx } from '../utils/i18n';
import { renderCategoryLabel } from './CategoryLabel';
import { GarmentVisual } from './GarmentVisual';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product, initialColor?: string) => void;
  surface?: 'light' | 'dark';
}

export function ProductCard({ product, onSelect, surface = 'dark' }: ProductCardProps) {
  const { storeConfig, lang } = useStore();
  const colors = product.colors ?? [];
  const defaultColor = colors[0]?.name || '';

  const [selectedColor, setSelectedColor] = useState<string>(defaultColor);
  const [hoveredColor, setHoveredColor] = useState<string | null>(null);

  const activeColor =
    hoveredColor ?? (colors.some((c) => c.name === selectedColor) ? selectedColor : defaultColor);

  const inStockSizes = product.sizes.filter((sz) => getSizeStock(product, sz) > 0);
  const soldOut = isProductSoldOut(product);
  const discountPct = getDiscountPercent(product.price, product.compareAtPrice);
  const primaryImage = resolveProductColorImage(product, activeColor || undefined);
  const secondaryImage = product.hoverImageUrl || resolveProductColorHoverImage(product, activeColor || undefined);
  const isLight = surface === 'light';
  const categoryLabel =
    storeConfig.categories.find((c) => c.id === product.category)?.label ?? product.category;

  const openProduct = () => {
    const chosen = colors.some((c) => c.name === selectedColor) ? selectedColor : defaultColor;
    onSelect(product, chosen || undefined);
  };

  return (
    <article className="flex flex-col">
      <button
        type="button"
        onClick={openProduct}
        aria-label={tx(lang, `${product.name} үзэх`, `View ${product.name}`)}
        className={`group text-left flex flex-col w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 ${
          isLight ? 'focus-visible:outline-[#D91E36]' : 'focus-visible:outline-[#FF4D5A]'
        }`}
      >
        {/* 4:3 Sculpted White Studio Frame */}
        <div
          className={`relative aspect-[4/3] w-full overflow-hidden bg-white border transition-all duration-200 ease-out group-hover:-translate-y-0.5 ${
            isLight
              ? 'border-[#DCDEE7] group-hover:border-[#D91E36] shadow-[0_8px_24px_-16px_rgba(5,5,7,0.28)]'
              : 'border-white/25 group-hover:border-[#FF4D5A]'
          }`}
        >
          <GarmentVisual
            imageUrl={primaryImage}
            secondaryImageUrl={secondaryImage && secondaryImage !== primaryImage ? secondaryImage : undefined}
            name={activeColor ? `${product.name} — ${activeColor}` : product.name}
            sku={product.sku}
            garmentType={product.garmentType}
            motifType={product.motifType}
          />
          {!soldOut && discountPct !== null && (
            <span
              className="absolute top-2 right-2 z-20 bg-[#D91E36] text-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider tabular-nums leading-none pointer-events-none"
              aria-label={tx(lang, `${discountPct}% хямдрал`, `${discountPct}% off`)}
            >
              -{discountPct}%
            </span>
          )}
          {soldOut && (
            <div className="absolute inset-0 bg-[#040407]/78 backdrop-blur-[1px] flex items-center justify-center">
              <span className="font-mono text-xs tracking-widest uppercase text-[#FFFFFF] bg-[#0B0B10] px-3 py-1 border border-[#FF4D5A]/55">
                {tx(lang, 'Дууссан', 'Sold Out')}
              </span>
            </div>
          )}
        </div>

        {/* Clean Unboxed Metadata */}
        <div className="pt-3.5 flex flex-col gap-1">
          <div
            className={`flex items-center justify-between gap-2 text-xs ${
              isLight ? 'text-[#5C5E6B]' : 'text-[#9D9FAA]'
            }`}
          >
            <span className="truncate">
              {renderCategoryLabel(categoryLabel)}
              {product.dropTag ? ` · ${product.dropTag}` : ''}
            </span>
            <span
              className={`font-mono text-[11px] shrink-0 ${
                isLight ? 'text-[#737584]' : 'text-[#7B7D8C]'
              }`}
            >
              {product.sku}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-3">
            <h3
              className={`font-sans text-[15px] font-semibold transition-colors truncate ${
                isLight
                  ? 'text-[#050507] group-hover:text-[#D91E36]'
                  : 'text-[#F5F6FA] group-hover:text-[#FF6B74]'
              }`}
            >
              {product.name}
            </h3>
            <div className="flex items-baseline gap-2 shrink-0">
              {discountPct !== null && product.compareAtPrice ? (
                <>
                  <span className={`font-mono text-sm font-bold tabular-nums ${isLight ? 'text-[#D91E36]' : 'text-[#FF6B74]'}`}>
                    {formatMnt(product.price)}
                  </span>
                  <span className={`font-mono text-xs tabular-nums line-through ${isLight ? 'text-[#737584]' : 'text-[#8E90A0]'}`}>
                    {formatMnt(product.compareAtPrice)}
                  </span>
                </>
              ) : (
                <span
                  className={`font-mono text-sm font-semibold tabular-nums ${
                    isLight ? 'text-[#050507]' : 'text-[#FFFFFF]'
                  }`}
                >
                  {formatMnt(product.price)}
                </span>
              )}
            </div>
          </div>

          <div
            className={`flex items-center justify-between gap-2 text-xs pt-0.5 ${
              isLight ? 'text-[#6A6C7A]' : 'text-[#7D7F8E]'
            }`}
          >
            <span className="truncate">
              {inStockSizes.length > 0
                ? `${tx(lang, 'Хэмжээ', 'Sizes')}: ${inStockSizes.join(' / ')}`
                : tx(lang, 'Үлдэгдэлгүй', 'Out of Stock')}
            </span>
            {!soldOut && !product.unlimitedStock && product.stock <= 3 && (
              <span
                className={`font-mono text-[11px] font-semibold shrink-0 ${
                  isLight ? 'text-[#D91E36]' : 'text-[#FF5A67]'
                }`}
              >
                {tx(lang, `${product.stock} ш үлдсэн`, `${product.stock} left`)}
              </span>
            )}
          </div>
        </div>
      </button>

      {/* Interactive Color Swatch Dots (hover to preview, click to select) */}
      {colors.length > 0 && (
        <div
          className="flex items-center gap-2 pt-2"
          role="group"
          aria-label={tx(lang, 'Өнгөний сонголтууд', 'Available colors')}
          onMouseLeave={() => setHoveredColor(null)}
        >
          {colors.slice(0, 6).map((c) => {
            const isActive = activeColor === c.name;
            return (
              <button
                key={c.name}
                type="button"
                aria-label={tx(lang, `${c.name} өнгө харах`, `Preview ${c.name}`)}
                aria-pressed={selectedColor === c.name}
                title={c.name}
                onMouseEnter={() => setHoveredColor(c.name)}
                onFocus={() => setHoveredColor(c.name)}
                onBlur={() => setHoveredColor(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedColor(c.name);
                }}
                className={`w-4 h-4 rounded-full border transition-all cursor-pointer shrink-0 ${
                  isActive
                    ? isLight
                      ? 'border-[#050507] ring-1 ring-[#D91E36] ring-offset-1 ring-offset-white scale-110'
                      : 'border-white ring-1 ring-[#FF4D5A] ring-offset-1 ring-offset-[#07070B] scale-110'
                    : isLight
                      ? 'border-[#050507]/30 hover:scale-105'
                      : 'border-white/35 hover:scale-105'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            );
          })}
          {colors.length > 6 && (
            <span className={`font-mono text-[10px] ${isLight ? 'text-[#6A6C7A]' : 'text-[#7D7F8E]'}`}>
              +{colors.length - 6}
            </span>
          )}
          {activeColor && (
            <span
              className={`ml-1 text-[11px] truncate ${
                isLight ? 'text-[#6A6C7A]' : 'text-[#9D9FAA]'
              }`}
            >
              {activeColor}
            </span>
          )}
        </div>
      )}
    </article>
  );
}
