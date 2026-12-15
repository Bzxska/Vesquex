import React from 'react';
import type { Product } from '../types/vesquex';
import { formatMnt, getSizeStock } from '../utils/commerce';
import { GarmentVisual } from './GarmentVisual';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const inStockSizes = product.sizes.filter((sz) => getSizeStock(product, sz) > 0);
  const soldOut = product.stock <= 0 || inStockSizes.length === 0;

  return (
    <article className="group flex flex-col">
      <button
        type="button"
        onClick={() => onSelect(product)}
        aria-label={`View ${product.name}`}
        className="text-left flex flex-col w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B8292F]"
      >
        {/* 4:3 Uniform Studio Frame */}
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EAE8E1] border border-[#E2E0D8] transition-transform duration-200 ease-out group-hover:-translate-y-0.5">
          <GarmentVisual
            imageUrl={product.imageUrl}
            name={product.name}
            sku={product.sku}
            garmentType={product.garmentType}
            motifType={product.motifType}
            className="w-full h-full transition-transform duration-300 ease-out group-hover:scale-[1.02]"
          />
          {soldOut && (
            <div className="absolute inset-0 bg-[#F7F6F3]/65 flex items-center justify-center">
              <span className="font-mono text-xs tracking-wider text-[#121211] bg-[#F7F6F3] px-3 py-1 border border-[#DCDAD3]">
                Sold Out
              </span>
            </div>
          )}
        </div>

        {/* Clean Unboxed Metadata */}
        <div className="pt-3.5 flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2 text-xs text-[#5E5C56]">
            <span className="truncate">
              {product.category}
              {product.dropTag ? ` · ${product.dropTag}` : ''}
            </span>
            <span className="font-mono text-[11px] shrink-0">{product.sku}</span>
          </div>

          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-sans text-[15px] font-semibold text-[#121211] group-hover:text-[#B8292F] transition-colors truncate">
              {product.name}
            </h3>
            <span className="font-mono text-sm font-medium text-[#121211] tabular-nums shrink-0">
              {formatMnt(product.price)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs text-[#727069] pt-0.5">
            <span className="truncate">
              {inStockSizes.length > 0 ? `Sizes: ${inStockSizes.join(' / ')}` : 'Out of stock'}
            </span>
            {!soldOut && product.stock <= 3 && (
              <span className="text-[#B8292F] font-medium shrink-0">
                {product.stock} left
              </span>
            )}
          </div>
        </div>
      </button>
    </article>
  );
}
