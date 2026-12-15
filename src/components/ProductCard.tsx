import React from 'react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/vesquex';
import { formatMnt, getSizeStock } from '../utils/commerce';
import { tx } from '../utils/i18n';
import { GarmentVisual } from './GarmentVisual';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  surface?: 'light' | 'dark';
}

export function ProductCard({ product, onSelect, surface = 'dark' }: ProductCardProps) {
  const { storeConfig, lang } = useStore();
  const inStockSizes = product.sizes.filter((sz) => getSizeStock(product, sz) > 0);
  const soldOut = product.stock <= 0 || inStockSizes.length === 0;
  const secondaryImage = product.galleryUrls?.[0];
  const isLight = surface === 'light';
  const categoryLabel =
    storeConfig.categories.find((c) => c.id === product.category)?.label ?? product.category;

  return (
    <article className="group flex flex-col">
      <button
        type="button"
        onClick={() => onSelect(product)}
        aria-label={tx(lang, `${product.name} үзэх`, `View ${product.name}`)}
        className={`text-left flex flex-col w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 ${
          isLight ? 'focus-visible:outline-[#D91E36]' : 'focus-visible:outline-[#FF4D5A]'
        }`}
      >
        {/* 4:3 Dark Space Studio Frame */}
        <div
          className={`relative aspect-[4/3] w-full overflow-hidden bg-[#09090D] border transition-all duration-200 ease-out group-hover:-translate-y-0.5 ${
            isLight
              ? 'border-[#DCDEE7] group-hover:border-[#D91E36] shadow-[0_8px_24px_-16px_rgba(5,5,7,0.28)]'
              : 'border-white/15 group-hover:border-[#FF4D5A]'
          }`}
        >
          <GarmentVisual
            imageUrl={product.imageUrl}
            name={product.name}
            sku={product.sku}
            garmentType={product.garmentType}
            motifType={product.motifType}
            className="w-full h-full transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
          {secondaryImage && (
            <img
              src={secondaryImage}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
            />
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
              {categoryLabel}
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
            <span
              className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                isLight ? 'text-[#050507]' : 'text-[#FFFFFF]'
              }`}
            >
              {formatMnt(product.price)}
            </span>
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
            {!soldOut && product.stock <= 3 && (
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
    </article>
  );
}
