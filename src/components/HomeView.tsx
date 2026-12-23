import React, { useMemo, useState } from 'react';
import { ArrowRight, LayoutGrid, Ruler, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMnt, isProductLive } from '../utils/commerce';
import { tx } from '../utils/i18n';
import { ConstellationShowcase } from './ConstellationShowcase';
import { OrbitalDropCountdown } from './OrbitalDropCountdown';
import { ProductCard } from './ProductCard';
import { SpaceBackdrop } from './SpaceBackdrop';

export function HomeView() {
  const {
    lang,
    nowMs,
    products,
    storeConfig,
    navigate,
    setSelectedProduct,
    openCollectionCategory,
  } = useStore();
  const content = storeConfig.siteContent;
  const targetIso = (content.dropBannerTargetIso || '').trim();
  const showCountdown =
    content.dropBannerEnabled === 'true' &&
    Boolean(targetIso) &&
    Number.isFinite(Date.parse(targetIso));

  const [homeCategory, setHomeCategory] = useState<string>('ALL');
  const [archiveMode, setArchiveMode] = useState<'constellation' | 'grid'>('constellation');

  const activeProducts = useMemo(
    () => products.filter((p) => isProductLive(p, nowMs)),
    [products, nowMs],
  );

  const visibleArchive = useMemo(() => {
    const pool =
      homeCategory === 'ALL'
        ? activeProducts
        : activeProducts.filter((p) => p.category === homeCategory);

    return pool
      .slice()
      .sort((a, b) => {
        if (Boolean(a.featured) !== Boolean(b.featured)) {
          return a.featured ? -1 : 1;
        }
        return (a.displayOrder ?? 999) - (b.displayOrder ?? 999);
      })
      .slice(0, 9);
  }, [activeProducts, homeCategory]);

  return (
    <div className="flex flex-col">
      {/* BAND 1 (BLACK + CRIMSON NEBULA GRADIENT): Centered Y2K Cosmic Stage */}
      <section className="relative w-full overflow-hidden y2k-space-bg">
        <SpaceBackdrop variant="dark" className="opacity-85" />

        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 py-14 sm:py-20 flex flex-col items-center text-center">
          {/* Symmetrical Y2K Orbital Crest */}
          <div className="flex items-center justify-center gap-6 sm:gap-10 mb-7" aria-hidden="true">
            <div className="w-11 h-11 rounded-full border border-white/15 bg-white/[0.03] flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#FF6B74]">
                <path
                  d="M12 2L14 10L22 12L14 14L12 22L10 14L2 12L10 10L12 2Z"
                  fill="currentColor"
                />
              </svg>
            </div>

            <div className="relative w-20 h-20 rounded-full border border-white/25 bg-[#070408] shadow-[0_0_42px_rgba(225,29,72,0.38)] flex items-center justify-center">
              <svg viewBox="0 0 80 80" className="w-16 h-16">
                <circle cx="40" cy="40" r="32" stroke="rgba(255,255,255,0.22)" strokeWidth="1" fill="none" />
                <ellipse
                  cx="40"
                  cy="40"
                  rx="34"
                  ry="12"
                  transform="rotate(-24 40 40)"
                  stroke="#FF4D5A"
                  strokeWidth="1.2"
                  fill="none"
                />
                <ellipse
                  cx="40"
                  cy="40"
                  rx="30"
                  ry="10"
                  transform="rotate(24 40 40)"
                  stroke="rgba(255,255,255,0.65)"
                  strokeWidth="1"
                  fill="none"
                />
                <path
                  d="M40 21L43.4 36.6L59 40L43.4 43.4L40 59L36.6 43.4L21 40L36.6 36.6L40 21Z"
                  fill="#FFFFFF"
                />
              </svg>
            </div>

            <div className="w-11 h-11 rounded-full border border-white/15 bg-white/[0.03] flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-white/80" fill="none">
                <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.2" />
                <ellipse
                  cx="12"
                  cy="12"
                  rx="10"
                  ry="3.6"
                  transform="rotate(-22 12 12)"
                  stroke="#FF4D5A"
                  strokeWidth="1.2"
                />
              </svg>
            </div>
          </div>

          <p className="text-xs font-mono tracking-[0.22em] uppercase text-[#C9CBD6] mb-4">
            {content.heroEyebrow || tx(lang, 'Улаанбаатар Студи · Өвлийн Капсул', 'Ulaanbaatar Studio · Winter Capsule')}
          </p>

          <h1
            className="font-display font-extrabold text-[#FFFFFF] leading-[1.06] tracking-tight max-w-3xl"
            style={{
              fontSize: 'clamp(2.1rem, 4.2vw, 3.75rem)',
              textWrap: 'balance',
            }}
          >
            {content.heroHeadline || tx(lang, 'Тал нутагт зориулсан зузаан хийц.', 'Architectural weight built for the steppe.')}
          </h1>

          <p className="mt-5 text-sm sm:text-base text-[#B6B8C6] leading-relaxed max-w-xl">
            {content.heroSubcopy ||
              tx(
                lang,
                'Хүнд жингийн хөвөн цамц, 3 давхар салхи борооны хүрэм, чөлөөтэй эсгүүрийн карго өмд — цөөн тоогоор бүтээв.',
                'Direct-to-consumer heavyweight fleece, 3-layer storm shells, and articulated cargos engineered in small numbered runs.',
              )}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={() => openCollectionCategory('ALL')}
              className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-2 px-7 py-3.5 text-sm font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                {tx(lang, `Бүх загвар үзэх (${activeProducts.length})`, `Shop Collection (${activeProducts.length})`)}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/sizing')}
              className="inline-flex items-center gap-2 px-5 py-3.5 border border-white/25 bg-white/[0.04] text-[#FFFFFF] text-sm font-medium hover:border-[#FF4D5A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Ruler className="w-4 h-4" aria-hidden="true" />
              <span>{tx(lang, 'Хэмжээ тооцоолуур', 'Size Calculator')}</span>
            </button>
          </div>

          {/* Centered Silhouette Index Bar */}
          <div className="mt-10 pt-7 border-t border-white/12 w-full max-w-3xl">
            <div className="flex items-center justify-center gap-4 mb-4">
              <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9D9FAA]">
                {tx(lang, 'Ангиллын жагсаалт', 'Silhouette Index')}
              </span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <button
                type="button"
                onClick={() => openCollectionCategory('ALL')}
                className="text-xs font-mono text-[#D0D2DC] hover:text-[#FF6B74] transition-colors cursor-pointer"
              >
                {tx(lang, 'Бүх загвар →', 'All Pieces →')}
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {storeConfig.categories.slice(0, 6).map((cat) => {
                const count = activeProducts.filter((p) => p.category === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => openCollectionCategory(cat.id)}
                    className="group y2k-space-panel inline-flex items-center justify-center gap-2.5 px-4 py-2.5 border border-white/14 hover:border-[#FF4D5A] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="text-xs font-medium text-[#E5E7F0] group-hover:text-[#FFFFFF]">
                      {cat.label}
                    </span>
                    <span className="font-mono text-[11px] text-[#8C8E9D] group-hover:text-[#FF6B74] tabular-nums">
                      {String(count).padStart(2, '0')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Atmospheric Transition Gradient: Crimson-Black Space -> Crisp White */}
      <div className="h-14 sm:h-20 w-full y2k-black-to-white" aria-hidden="true" />

      {/* BAND 2 (WHITE HEADER + FULL-HORIZONTAL STARFIELD CONSTELLATION) */}
      <section className="relative overflow-hidden w-full y2k-white-band">
        <SpaceBackdrop variant="light" className="opacity-65" />

        {/* Centered Section Header & Controls */}
        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-12 sm:pt-14 pb-6 flex flex-col items-center text-center">
          <p className="text-xs font-mono text-[#5C5E6B] font-semibold mb-1.5 uppercase tracking-[0.16em]">
            {tx(
              lang,
              `Студийн шууд худалдаа · ${visibleArchive.length} од`,
              `Direct Studio Dispatch · ${visibleArchive.length} stars`,
            )}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#050507]">
            {tx(lang, 'Онцлох Оддын Сүлжээ', 'Featured Constellation')}
          </h2>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <div
              className="inline-flex items-center border border-[#D4D6E0] bg-white p-0.5"
              role="group"
              aria-label={tx(lang, 'Загвар харах хэлбэр', 'Showcase display mode')}
            >
              <button
                type="button"
                onClick={() => setArchiveMode('constellation')}
                aria-pressed={archiveMode === 'constellation'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono transition-colors cursor-pointer ${
                  archiveMode === 'constellation'
                    ? 'y2k-obsidian-btn font-bold'
                    : 'text-[#525461] hover:text-[#050507]'
                }`}
              >
                <Sparkles
                  className={`w-3.5 h-3.5 ${archiveMode === 'constellation' ? 'text-[#FF4D5A]' : ''}`}
                  aria-hidden="true"
                />
                <span>{tx(lang, 'Оддын сүлжээ', 'Constellation')}</span>
              </button>
              <button
                type="button"
                onClick={() => setArchiveMode('grid')}
                aria-pressed={archiveMode === 'grid'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono transition-colors cursor-pointer ${
                  archiveMode === 'grid'
                    ? 'y2k-obsidian-btn font-bold'
                    : 'text-[#525461] hover:text-[#050507]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tx(lang, 'Хүснэгт', 'Grid')}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => openCollectionCategory(homeCategory)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#050507] hover:text-[#D91E36] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{tx(lang, 'Бүх загварыг үзэх', 'Explore full catalog')}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Centered Category Filter Strip */}
          <div
            className="mt-5 w-full flex items-center justify-start sm:justify-center gap-1.5 overflow-x-auto pb-1"
            role="tablist"
            aria-label={tx(lang, 'Ангиллаар шүүх', 'Filter by category')}
          >
            <button
              type="button"
              role="tab"
              aria-selected={homeCategory === 'ALL'}
              onClick={() => setHomeCategory('ALL')}
              className={`px-3.5 py-2 text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                homeCategory === 'ALL'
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
                  aria-selected={homeCategory === cat.id}
                  onClick={() => setHomeCategory(cat.id)}
                  className={`px-3.5 py-2 text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    homeCategory === cat.id
                      ? 'y2k-obsidian-btn border-[#050507] font-bold'
                      : 'bg-white text-[#525461] border-[#D8DAE3] hover:border-[#050507] hover:text-[#050507]'
                  }`}
                >
                  {cat.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Full-Horizontal Scattered Constellation OR Centered Grid */}
        {visibleArchive.length === 0 ? (
          <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pb-14">
            <div className="py-12 text-center border border-[#DEDFE7] bg-white text-sm text-[#5C5E6B]">
              {tx(lang, 'Энэ ангилалд одоогоор бүтээгдэхүүн алга байна.', 'No active products in this category yet.')}
            </div>
          </div>
        ) : archiveMode === 'constellation' ? (
          <div className="relative z-10 w-full">
            <div className="h-14 sm:h-20 w-full y2k-white-to-black" aria-hidden="true" />
            <ConstellationShowcase
              products={visibleArchive}
              onSelect={setSelectedProduct}
            />
          </div>
        ) : (
          <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 pt-2 pb-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
            {visibleArchive.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onSelect={setSelectedProduct}
                surface="light"
              />
            ))}
          </div>
        )}
      </section>

      {/* Atmospheric Transition Gradient into Band 3 */}
      {archiveMode === 'constellation' && visibleArchive.length > 0 ? (
        <div className="h-14 sm:h-20 w-full y2k-crimson-horizon" aria-hidden="true" />
      ) : (
        <div className="h-14 sm:h-20 w-full y2k-white-to-black" aria-hidden="true" />
      )}

      {/* BAND 3 (BLACK + CRIMSON NEBULA): Orbital Drop Chronometer & Tailored Studio Specifications */}
      <section className="relative overflow-hidden y2k-space-bg">
        <SpaceBackdrop variant="dark" className="opacity-70" />

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 py-14 sm:py-20 flex flex-col items-center text-center gap-16 sm:gap-20">
          {showCountdown && <OrbitalDropCountdown />}

          <div
            className={`max-w-2xl flex flex-col items-center w-full ${
              showCountdown ? 'pt-4 border-t border-white/10' : ''
            }`}
          >
            <p
              className={`text-xs font-mono text-[#9D9FAA] uppercase tracking-[0.16em] mb-2 ${
                showCountdown ? 'mt-10' : ''
              }`}
            >
              {tx(lang, 'Улаанбаатар D2C · Нарийн эсгүүр', 'Ulaanbaatar D2C · Precision Sizing')}
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#FFFFFF]"
              style={{ textWrap: 'balance' }}
            >
              {tx(lang, 'Өндөр, жинд тааруулсан эсгүүр.', 'Tailored proportions from height & weight.')}
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-[#A2A4B2] leading-relaxed">
              {tx(
                lang,
                'Vesquex-ийн загвар бүрийг унжсан мөртэй чөлөөтэй суулт болон өргөн эсгүүрийн өмдний харьцаанд тулгуурлан бүтээсэн. Захиалга хийхийн өмнө хэмжээний тооцоолуурт өндөр, жингээ оруулж яг таарах хэмжээгээ шууд тодорхойлоорой.',
                'Every Vesquex silhouette is cut around boxy drop-shoulder drape and articulated wide-leg proportions. Enter your height and weight to lock in your exact studio size before ordering.',
              )}
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => navigate('/sizing')}
                className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-2 px-6 py-3 text-sm font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{tx(lang, 'Хэмжээ тооцоолуур нээх', 'Open Sizing Calculator')}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="y2k-space-panel border border-white/12 hover:border-[#FF4D5A]/55 transition-colors p-5 flex flex-col items-center text-center">
              <p className="text-xs font-mono text-[#9D9FAA] mb-1.5">
                {tx(lang, '01. Материалын стандарт', '01. Material Standard')}
              </p>
              <p className="text-base font-semibold text-[#FFFFFF]">
                {tx(lang, '310–520 Г/М² Зузаан даавуу', '310–520 GSM Heavyweight')}
              </p>
              <p className="mt-1.5 text-sm text-[#9D9FAA] leading-relaxed">
                {tx(
                  lang,
                  'Самнасан зузаан хөвөн, 3 давхар наалттай оёдолтой хүрэм, Монгол мерино ноосон сүлжмэл.',
                  'Combed heavy cotton fleece, seam-taped 3L technical shells, and Mongolian merino rib knits.',
                )}
              </p>
            </div>
            <div className="y2k-space-panel border border-white/12 hover:border-[#FF4D5A]/55 transition-colors p-5 flex flex-col items-center text-center">
              <p className="text-xs font-mono text-[#9D9FAA] mb-1.5">
                {tx(lang, '02. Орон даяар хүргэлт', '02. Nationwide Dispatch')}
              </p>
              <p className="text-base font-semibold text-[#FFFFFF]">
                {tx(
                  lang,
                  `${formatMnt(storeConfig.freeShippingThreshold)}-с дээш үнэгүй`,
                  `Free above ${formatMnt(storeConfig.freeShippingThreshold)}`,
                )}
              </p>
              <p className="mt-1.5 text-sm text-[#9D9FAA] leading-relaxed">
                {tx(
                  lang,
                  `Улаанбаатарын 9 дүүрэг болон 21 аймаг руу тогтмол ${formatMnt(storeConfig.flatShippingFee)}-р хүргэнэ.`,
                  `Flat ${formatMnt(storeConfig.flatShippingFee)} courier dispatch across all 9 UB districts & 21 aimags.`,
                )}
              </p>
            </div>
            <div className="y2k-space-panel border border-white/12 hover:border-[#FF4D5A]/55 transition-colors p-5 flex flex-col items-center text-center">
              <p className="text-xs font-mono text-[#9D9FAA] mb-1.5">
                {tx(lang, '03. Буцаалтын нөхцөл', '03. Exchange Policy')}
              </p>
              <p className="text-base font-semibold text-[#FFFFFF]">
                {content.returnPolicyTitle || tx(lang, '72 цагт хэмжээ солих', '72-Hour Size Exchange')}
              </p>
              <p className="mt-1.5 text-sm text-[#9D9FAA] leading-relaxed">
                {content.returnPolicyBody ||
                  tx(
                    lang,
                    'Шошго бүрэн, өмсөөгүй нөхцөлд 72 цагийн дотор хэмжээ солих боломжтой.',
                    'Size exchanges are accepted within 72 hours of delivery with tags attached and unworn.',
                  )}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
