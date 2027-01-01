import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/vesquex';
import { formatMnt, getDiscountPercent, getSizeStock, isProductSoldOut } from '../utils/commerce';
import { tx } from '../utils/i18n';
import { GarmentVisual } from './GarmentVisual';
import { SpaceBackdrop } from './SpaceBackdrop';

interface ConstellationShowcaseProps {
  products: Product[];
  onSelect: (product: Product) => void;
}

interface StarPoint {
  x: number;
  y: number;
}

interface StarEdge {
  from: number;
  to: number;
  primary?: boolean;
}

type StarSizeTier = 'big' | 'medium' | 'small';

interface DesktopStarSlot {
  xPct: number;
  y: number;
  width: number;
  tier: StarSizeTier;
}

const DESKTOP_SLOTS_COMPACT: DesktopStarSlot[] = [
  { xPct: 13, y: 24, width: 280, tier: 'big' },
  { xPct: 42, y: 152, width: 174, tier: 'small' },
  { xPct: 68, y: 18, width: 224, tier: 'medium' },
  { xPct: 90, y: 194, width: 174, tier: 'small' },
  { xPct: 26, y: 416, width: 224, tier: 'medium' },
  { xPct: 72, y: 452, width: 280, tier: 'big' },
];

const DESKTOP_SLOTS_EXTENDED: DesktopStarSlot[] = [
  { xPct: 13, y: 24, width: 280, tier: 'big' },
  { xPct: 42, y: 152, width: 174, tier: 'small' },
  { xPct: 68, y: 18, width: 224, tier: 'medium' },
  { xPct: 90, y: 194, width: 174, tier: 'small' },
  { xPct: 21, y: 416, width: 224, tier: 'medium' },
  { xPct: 54, y: 420, width: 280, tier: 'big' },
  { xPct: 87, y: 472, width: 174, tier: 'small' },
  { xPct: 15, y: 756, width: 174, tier: 'small' },
  { xPct: 75, y: 780, width: 280, tier: 'big' },
];

const MOBILE_SCATTER_LAYOUT = [
  'self-start w-[88%] sm:w-[68%]',
  'self-end w-[70%] sm:w-[50%]',
  'self-center ml-[8%] w-[80%] sm:w-[58%]',
  'self-start ml-[4%] w-[68%] sm:w-[48%]',
  'self-end mr-[4%] w-[82%] sm:w-[62%]',
  'self-center w-[90%] sm:w-[70%]',
  'self-start w-[72%] sm:w-[52%]',
  'self-end w-[84%] sm:w-[64%]',
  'self-center mr-[8%] w-[76%] sm:w-[56%]',
];

const CELESTIAL_CODES = [
  'α · 01',
  'β · 02',
  'γ · 03',
  'δ · 04',
  'ε · 05',
  'ζ · 06',
  'η · 07',
  'θ · 08',
  'ι · 09',
];

const TIER_ESTIMATED_HEIGHT: Record<StarSizeTier, number> = {
  big: 325,
  medium: 278,
  small: 234,
};

export const ConstellationShowcase = React.memo(function ConstellationShowcase({
  products,
  onSelect,
}: ConstellationShowcaseProps) {
  const { lang } = useStore();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const desktopStarRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const mobileStarRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [points, setPoints] = useState<StarPoint[]>([]);
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({ w: 1440, h: 820 });
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const slots = products.length <= 6 ? DESKTOP_SLOTS_COMPACT : DESKTOP_SLOTS_EXTENDED;

  const desktopSkyHeight = useMemo(() => {
    if (products.length === 0) return 320;
    let maxBottom = 0;
    for (let i = 0; i < products.length; i += 1) {
      const slot = slots[i % slots.length];
      const bottom = slot.y + TIER_ESTIMATED_HEIGHT[slot.tier];
      if (bottom > maxBottom) maxBottom = bottom;
    }
    return Math.max(400, maxBottom + 56);
  }, [products.length, slots]);

  const measureStars = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const cRect = container.getBoundingClientRect();
    const nextPoints: StarPoint[] = [];

    for (let i = 0; i < products.length; i += 1) {
      const dEl = desktopStarRefs.current[i];
      const mEl = mobileStarRefs.current[i];
      const dRect = dEl ? dEl.getBoundingClientRect() : null;
      const mRect = mEl ? mEl.getBoundingClientRect() : null;
      const activeRect =
        dRect && dRect.width > 0 && dRect.height > 0
          ? dRect
          : mRect && mRect.width > 0 && mRect.height > 0
            ? mRect
            : null;
      if (!activeRect) continue;

      nextPoints.push({
        x: activeRect.left - cRect.left + activeRect.width / 2,
        y: activeRect.top - cRect.top + activeRect.height / 2,
      });
    }

    setCanvasSize({ w: cRect.width, h: cRect.height });
    setPoints(nextPoints);
  }, [products.length]);

  useLayoutEffect(() => {
    measureStars();
    const container = containerRef.current;
    if (!container) return;

    const ro = new ResizeObserver(() => {
      measureStars();
    });
    ro.observe(container);
    window.addEventListener('resize', measureStars);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measureStars);
    };
  }, [measureStars, products]);

  // Astronomical constellation network linking nearby stars across the horizontal field
  const edges = useMemo<StarEdge[]>(() => {
    const n = products.length;
    if (n <= 1) return [];
    const list: StarEdge[] = [];
    const seen = new Set<string>();
    const pushEdge = (a: number, b: number, primary = false) => {
      if (a < 0 || b < 0 || a >= n || b >= n || a === b) return;
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (seen.has(key)) return;
      seen.add(key);
      list.push({ from: a, to: b, primary });
    };

    for (let i = 0; i < n - 1; i += 1) {
      pushEdge(i, i + 1, true);
    }
    if (n >= 4) {
      pushEdge(0, 4, false);
      pushEdge(1, 4, false);
    }
    if (n >= 5) {
      pushEdge(2, 5, false);
      pushEdge(3, 5, false);
    }
    if (n >= 7) {
      pushEdge(4, 7, false);
      pushEdge(5, 8 < n ? 8 : 6, false);
    }
    return list;
  }, [products.length]);

  const connectedIndices = useMemo(() => {
    const set = new Set<number>();
    if (hoveredIndex === null) return set;
    set.add(hoveredIndex);
    for (const e of edges) {
      if (e.from === hoveredIndex) set.add(e.to);
      if (e.to === hoveredIndex) set.add(e.from);
    }
    return set;
  }, [hoveredIndex, edges]);

  const renderCardContent = (
    product: Product,
    index: number,
    isHovered: boolean,
    isConnected: boolean,
    tier: StarSizeTier,
    mode: 'desktop' | 'mobile',
  ) => {
    const inStockSizes = product.sizes.filter((sz) => getSizeStock(product, sz) > 0);
    const soldOut = isProductSoldOut(product);
    const discountPct = getDiscountPercent(product.price, product.compareAtPrice);
    const secondaryImage = product.hoverImageUrl || product.galleryUrls?.[0];
    const celestialCode = CELESTIAL_CODES[index % CELESTIAL_CODES.length];
    const isSmall = tier === 'small';

    return (
      <>
        {/* Star Node Anchor Header (constellation line attachment point) */}
        <div className="flex items-center justify-center gap-2 mb-2">
          <span
            ref={(el) => {
              if (mode === 'desktop') {
                desktopStarRefs.current[index] = el;
              } else {
                mobileStarRefs.current[index] = el;
              }
            }}
            aria-hidden="true"
            className={`relative w-6 h-6 inline-flex items-center justify-center rounded-full border transition-all duration-200 ${
              isHovered
                ? 'bg-[#FF4D5A] border-[#FFFFFF] text-[#FFFFFF] scale-115 shadow-[0_0_20px_rgba(255,77,90,0.9)]'
                : isConnected
                  ? 'bg-[#210D13] border-[#FF4D5A] text-[#FF6B74]'
                  : 'bg-[#08060A] border-white/50 text-[#FFFFFF]'
            }`}
          >
            <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="currentColor">
              <path d="M8 0.5L9.3 6.7L15.5 8L9.3 9.3L8 15.5L6.7 9.3L0.5 8L6.7 6.7L8 0.5Z" />
            </svg>
          </span>

          <span className={`font-mono text-[10px] tracking-wider ${isHovered ? 'text-[#FF6B74] font-semibold' : 'text-[#D5D7E2]'}`}>
            {celestialCode}
          </span>
        </div>

        {/* Garment Card */}
        <button
          type="button"
          onClick={() => onSelect(product)}
          onFocus={() => setHoveredIndex(index)}
          onBlur={() => setHoveredIndex((cur) => (cur === index ? null : cur))}
          aria-label={tx(lang, `${product.name} дэлгэрэнгүй үзэх`, `Inspect ${product.name}`)}
          className={`group text-center flex flex-col w-full y2k-space-panel border ${
            isSmall ? 'p-2' : 'p-2.5'
          } transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF4D5A] ${
            isHovered
              ? 'border-[#FF4D5A] -translate-y-1 shadow-[0_18px_42px_-14px_rgba(255,77,90,0.5)]'
              : isConnected
                ? 'border-white/55'
                : 'border-white/18 hover:border-[#FF4D5A]'
          }`}
        >
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-white border border-white/25">
            <GarmentVisual
              imageUrl={product.imageUrl}
              secondaryImageUrl={secondaryImage}
              name={product.name}
              sku={product.sku}
              garmentType={product.garmentType}
              motifType={product.motifType}
              priority={index < 3}
            />
            {!soldOut && discountPct !== null && (
              <span
                className="absolute top-1.5 right-1.5 z-20 bg-[#D91E36] text-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider tabular-nums leading-none pointer-events-none"
                aria-label={tx(lang, `${discountPct}% хямдрал`, `${discountPct}% off`)}
              >
                -{discountPct}%
              </span>
            )}
            {soldOut && (
              <div className="absolute inset-0 bg-[#030305]/80 backdrop-blur-[1px] flex items-center justify-center">
                <span className="font-mono text-[11px] tracking-widest uppercase text-[#FFFFFF] bg-[#0B080D] px-2.5 py-1 border border-[#FF4D5A]/60">
                  {tx(lang, 'Дууссан', 'Sold Out')}
                </span>
              </div>
            )}
          </div>

          <div className={`${isSmall ? 'pt-2' : 'pt-2.5'} flex flex-col items-center gap-0.5`}>
            <h3
              className={`font-sans font-semibold text-[#FFFFFF] group-hover:text-[#FF6B74] transition-colors truncate w-full ${
                isSmall ? 'text-xs' : tier === 'big' ? 'text-[15px]' : 'text-sm'
              }`}
            >
              {product.name}
            </h3>

            <div className="flex flex-wrap items-baseline justify-center gap-x-1.5 gap-y-0.5 text-xs">
              {discountPct !== null && product.compareAtPrice ? (
                <>
                  <span className="font-mono font-bold tabular-nums text-[#FF6B74]">
                    {formatMnt(product.price)}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums line-through text-[#8E90A0]">
                    {formatMnt(product.compareAtPrice)}
                  </span>
                </>
              ) : (
                <span className="font-mono font-semibold tabular-nums text-[#E8EAF2]">
                  {formatMnt(product.price)}
                </span>
              )}
              {!soldOut && !product.unlimitedStock && product.stock > 0 && product.stock <= 3 && (
                <>
                  <span aria-hidden="true" className="text-white/25">·</span>
                  <span className="font-mono text-[10px] font-semibold text-[#FF6B74]">
                    {tx(lang, `${product.stock} ш үлдсэн`, `${product.stock} left`)}
                  </span>
                </>
              )}
            </div>

            {!isSmall && (
              <span className="text-[11px] font-mono text-[#8E90A0] truncate max-w-full">
                {inStockSizes.length === 1
                  ? tx(lang, '1 хэмжээ', '1 Size')
                  : inStockSizes.length > 1
                    ? tx(lang, `${inStockSizes.length} хэмжээ`, `${inStockSizes.length} Sizes`)
                    : product.allowPreorder
                      ? tx(lang, 'Урьдчилсан захиалга', 'Pre-order')
                      : tx(lang, 'Архив', 'Archive')}
                {product.dropTag ? ` · ${product.dropTag}` : ''}
              </span>
            )}
          </div>
        </button>
      </>
    );
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden y2k-starfield-bg px-4 sm:px-6 lg:px-0 pt-6 pb-12"
    >
      {/* Full-Bleed Starfield & Varied Celestial Objects Backdrop */}
      <SpaceBackdrop variant="dense" className="opacity-95" />

      {/* Centered Star Map Subtitle */}
      <div className="relative z-20 flex flex-col items-center justify-center text-center gap-1 pb-6 px-4">
        <div className="flex items-center justify-center gap-2 text-xs font-mono text-[#FFFFFF] tracking-[0.14em] uppercase">
          <svg viewBox="0 0 20 20" className="w-3.5 h-3.5 text-[#FF4D5A]" aria-hidden="true">
            <path
              d="M10 1L11.8 8.2L19 10L11.8 11.8L10 19L8.2 11.8L1 10L8.2 8.2L10 1Z"
              fill="currentColor"
            />
          </svg>
          <span>
            {tx(
              lang,
              `Vesquex Оддын зураглал · ${products.length} загвар`,
              `Vesquex Star Map · ${products.length} pieces`,
            )}
          </span>
        </div>
        <p className="text-[11px] font-mono text-[#9D9FAA]">
          {tx(
            lang,
            'Од дээр чиглүүлж холбоосыг харна уу · Хувцас дээр дарж дэлгэрэнгүй үзнэ үү',
            'Hover a star to trace links · Click any piece to inspect',
          )}
        </p>
      </div>

      {/* Dynamic SVG Constellation Network */}
      {points.length > 1 && (
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${Math.max(1, canvasSize.w)} ${Math.max(1, canvasSize.h)}`}
          className="pointer-events-none absolute inset-0 w-full h-full z-10"
        >
          <defs>
            <linearGradient id="constellation-crimson" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#FF4D5A" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.95" />
            </linearGradient>
          </defs>

          {edges.map((edge) => {
            const p1 = points[edge.from];
            const p2 = points[edge.to];
            if (!p1 || !p2) return null;

            const isHighlighted =
              hoveredIndex !== null && (edge.from === hoveredIndex || edge.to === hoveredIndex);
            const isDimmed = hoveredIndex !== null && !isHighlighted;
            const mx = (p1.x + p2.x) / 2;
            const my = (p1.y + p2.y) / 2;

            return (
              <g key={`${edge.from}-${edge.to}`}>
                {isHighlighted && (
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="#FF4D5A"
                    strokeOpacity="0.34"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                )}
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  className="y2k-constellation-line"
                  stroke={isHighlighted ? 'url(#constellation-crimson)' : '#FFFFFF'}
                  strokeOpacity={isHighlighted ? 0.96 : isDimmed ? 0.14 : edge.primary ? 0.44 : 0.24}
                  strokeWidth={isHighlighted ? 1.85 : edge.primary ? 1.25 : 1}
                  strokeDasharray={edge.primary || isHighlighted ? undefined : '4 5'}
                />
                <circle
                  cx={mx}
                  cy={my}
                  r={isHighlighted ? 2.6 : 1.7}
                  fill={isHighlighted ? '#FF4D5A' : '#FFFFFF'}
                  fillOpacity={isHighlighted ? 0.95 : isDimmed ? 0.18 : 0.5}
                />
              </g>
            );
          })}
        </svg>
      )}

      {/* Desktop Full-Width Randomized Big & Small Star Scatter */}
      <div
        className="hidden lg:block relative z-20 w-full"
        style={{ height: `${desktopSkyHeight}px` }}
      >
        {products.map((product, index) => {
          const slot = slots[index % slots.length];
          const isHovered = hoveredIndex === index;
          const isConnected = connectedIndices.has(index);
          const isDimmed = hoveredIndex !== null && !isConnected;

          return (
            <article
              key={product.id}
              style={{
                left: `clamp(16px, calc(${slot.xPct}% - ${slot.width / 2}px), calc(100% - ${slot.width + 16}px))`,
                top: `${slot.y}px`,
                width: `${slot.width}px`,
              }}
              className={`absolute flex flex-col items-center transition-opacity duration-200 ${
                isDimmed ? 'opacity-55' : 'opacity-100'
              }`}
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex((cur) => (cur === index ? null : cur))}
            >
              {renderCardContent(product, index, isHovered, isConnected, slot.tier, 'desktop')}
            </article>
          );
        })}
      </div>

      {/* Mobile / Tablet 2-Column Star Grid */}
      <div className="lg:hidden relative z-25 grid grid-cols-2 gap-3 sm:gap-4 max-w-3xl mx-auto px-2">
        {products.map((product, index) => {
          const isHovered = hoveredIndex === index;
          const isConnected = connectedIndices.has(index);
          const isDimmed = hoveredIndex !== null && !isConnected;
          const tier: StarSizeTier = 'small';

          return (
            <article
              key={product.id}
              className={`relative flex flex-col items-center transition-opacity duration-200 ${
                isDimmed ? 'opacity-55' : 'opacity-100'
              }`}
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex((cur) => (cur === index ? null : cur))}
            >
              {renderCardContent(product, index, isHovered, isConnected, tier, 'mobile')}
            </article>
          );
        })}
      </div>
    </div>
  );
});
