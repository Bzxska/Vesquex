import React, { useMemo } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMnt, getSizeStock, isProductLive, isProductSoldOut } from '../utils/commerce';
import { tx } from '../utils/i18n';
import { AtelierWhiteBackdrop } from './AtelierWhiteBackdrop';
import { ConstellationShowcase } from './ConstellationShowcase';
import { EditableText } from './EditableText';
import { OrbitalDropCountdown } from './OrbitalDropCountdown';
import { SpaceBackdrop } from './SpaceBackdrop';

const DAY_MS = 24 * 60 * 60 * 1000;

export function HomeView() {
  const {
    lang,
    nowMs,
    products,
    productsLoaded,
    storeConfig,
    navigate,
    setSelectedProduct,
    openCollectionCategory,
    collectionCategory,
    priceFilter,
    addedFilter,
    discountFilter,
    selectedSize,
    inStockOnly,
    activeFilterCount,
    resetCollectionFilters,
  } = useStore();
  const content = storeConfig.siteContent;
  const targetIso = (content.dropBannerTargetIso || '').trim();
  const showCountdown =
    content.dropBannerEnabled === 'true' &&
    Boolean(targetIso) &&
    Number.isFinite(Date.parse(targetIso));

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

  const visibleArchive = useMemo(() => {
    const pool = activeProducts.filter((p) => {
      if (collectionCategory !== 'ALL' && p.category !== collectionCategory) return false;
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
        if (!activePromos.some((promo) => !promo.minSubtotal || p.price >= promo.minSubtotal)) {
          return false;
        }
      } else if (discountFilter.startsWith('promo:')) {
        const code = discountFilter.slice(6);
        const promo = activePromos.find((c) => c.code === code);
        if (!promo || (promo.minSubtotal && p.price < promo.minSubtotal)) return false;
      }
      return true;
    });

    return pool
      .filter((p) => Boolean(p.featured))
      .slice()
      .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999))
      .slice(0, 9);
  }, [
    activeProducts,
    collectionCategory,
    selectedSize,
    inStockOnly,
    priceFilter,
    addedFilter,
    discountFilter,
    activePromos,
    nowMs,
  ]);

  return (
    <div className="flex flex-col">
      {/* BAND 1 (BLACK + CRIMSON NEBULA GRADIENT): Centered Y2K Cosmic Stage */}
      <section className="relative w-full overflow-hidden y2k-space-bg">
        <SpaceBackdrop variant="dark" className="opacity-85" />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-18 flex flex-col items-center text-center">
          {/* Symmetrical Y2K Orbital Crest */}
          <div className="flex items-center justify-center gap-6 sm:gap-10 mb-5" aria-hidden="true">
            <div className="w-10 h-10 rounded-full border border-white/15 bg-white/[0.03] flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#FF6B74]">
                <path
                  d="M12 2L14 10L22 12L14 14L12 22L10 14L2 12L10 10L12 2Z"
                  fill="currentColor"
                />
              </svg>
            </div>

            <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full border border-white/25 bg-[#070408] shadow-[0_0_42px_rgba(225,29,72,0.38)] flex items-center justify-center">
              <svg viewBox="0 0 80 80" className="w-14 h-14 sm:w-16 sm:h-16">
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

            <div className="w-10 h-10 rounded-full border border-white/15 bg-white/[0.03] flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-white/80" fill="none">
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

          <p className="text-xs font-mono tracking-[0.22em] uppercase text-[#C9CBD6] mb-5">
            <EditableText
              k="heroEyebrow"
              label={tx(lang, 'Эхлэл: Дээд бичвэр', 'Hero Eyebrow')}
              fallback={tx(lang, 'Олон улсын захиалга · Өвлийн Капсул', 'Curated Import · Winter Capsule')}
            />
          </p>

          <div className="relative inline-flex items-center justify-center max-w-full px-6 sm:px-14 md:px-20 py-5 sm:py-7 my-1">
            {/* Ambient Crimson-Chrome Glow behind Outer Frame */}
            <div
              className="pointer-events-none select-none absolute -inset-4 vsq-hero-frame-aura"
              aria-hidden="true"
            />

            {/* Outer Chamfered Architectural Frame + Sweeping Orbital Arc */}
            <svg
              aria-hidden="true"
              viewBox="0 0 820 200"
              preserveAspectRatio="none"
              fill="none"
              className="pointer-events-none select-none absolute inset-0 w-full h-full overflow-visible"
            >
              <defs>
                <linearGradient id="vsq-frame-rim" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.72)" />
                  <stop offset="48%" stopColor="rgba(255,77,90,0.52)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0.72)" />
                </linearGradient>
                <linearGradient id="vsq-orbit-wing" x1="0%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stopColor="rgba(255,77,90,0)" />
                  <stop offset="20%" stopColor="rgba(255,77,90,0.78)" />
                  <stop offset="50%" stopColor="rgba(255,255,255,0.48)" />
                  <stop offset="80%" stopColor="rgba(255,77,90,0.78)" />
                  <stop offset="100%" stopColor="rgba(255,77,90,0)" />
                </linearGradient>
              </defs>

              {/* Outer chamfered perimeter frame */}
              <polygon
                points="26,8 794,8 812,26 812,174 794,192 26,192 8,174 8,26"
                stroke="url(#vsq-frame-rim)"
                strokeWidth="1.2"
                strokeOpacity="0.72"
                fill="rgba(7, 4, 8, 0.44)"
              />

              {/* Inner fine architectural trace */}
              <polygon
                points="34,16 786,16 804,34 804,166 786,184 34,184 16,166 16,34"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="0.9"
              />

              {/* Sweeping diagonal outer orbit ring slicing around the lockup */}
              <ellipse
                cx="410"
                cy="100"
                rx="438"
                ry="54"
                transform="rotate(-4 410 100)"
                stroke="url(#vsq-orbit-wing)"
                strokeWidth="1.25"
              />

              {/* Sculpted Chrome & Crimson Corner Brackets */}
              <path d="M 4 50 V 4 H 52" stroke="#FFFFFF" strokeWidth="2.4" />
              <path d="M 768 4 H 816 V 50" stroke="#FF4D5A" strokeWidth="2.4" />
              <path d="M 4 150 V 196 H 52" stroke="#FF4D5A" strokeWidth="2.4" />
              <path d="M 768 196 H 816 V 150" stroke="#FFFFFF" strokeWidth="2.4" />
            </svg>

            {/* Unstretched Left & Right Outer Wing Blades + Starburst Sigils */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none hidden sm:flex items-center absolute -left-14 md:-left-18 top-1/2 -translate-y-1/2"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#FF4D5A] drop-shadow-[0_0_10px_rgba(255,77,90,0.6)]">
                <path d="M12 1L14.3 9.7L23 12L14.3 14.3L12 23L9.7 14.3L1 12L9.7 9.7L12 1Z" fill="currentColor" />
              </svg>
              <span className="h-[1.5px] w-9 md:w-12 bg-gradient-to-r from-[#FF4D5A] to-white/75" />
            </div>

            <div
              aria-hidden="true"
              className="pointer-events-none select-none hidden sm:flex items-center absolute -right-14 md:-right-18 top-1/2 -translate-y-1/2"
            >
              <span className="h-[1.5px] w-9 md:w-12 bg-gradient-to-l from-[#FF4D5A] to-white/75" />
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]">
                <path d="M12 1L14.3 9.7L23 12L14.3 14.3L12 23L9.7 14.3L1 12L9.7 9.7L12 1Z" fill="currentColor" />
              </svg>
            </div>

            {/* Unstretched Top & Bottom Center Diamond Reticles */}
            <span
              aria-hidden="true"
              className="pointer-events-none select-none absolute -top-1 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#070408] border border-[#FF4D5A]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none select-none absolute -bottom-1 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#070408] border border-white/85"
            />

            <h1
              className="relative z-10 font-display font-black vsq-hero-headline leading-[1.02] tracking-[-0.035em] px-2"
              style={{
                fontSize: 'clamp(2.15rem, 6.2vw, 5.2rem)',
                textWrap: 'balance',
              }}
            >
              <EditableText
                k="heroHeadline"
                label={tx(lang, 'Эхлэл: Үндсэн гарчиг', 'Hero Headline')}
                fallback="Vesquex Mongolia"
              />
            </h1>
          </div>

          <div className="mt-5 flex items-center justify-center gap-3" aria-hidden="true">
            <span className="h-[1px] w-12 sm:w-20 bg-gradient-to-r from-transparent to-[#FF4D5A]" />
            <span className="w-2 h-2 rotate-45 border border-[#FF4D5A]" />
            <span className="h-[1px] w-12 sm:w-20 bg-gradient-to-l from-transparent to-[#FF4D5A]" />
          </div>

          <p className="mt-5 text-sm sm:text-base text-[#B6B8C6] leading-relaxed max-w-xl">
            <EditableText
              k="heroSubcopy"
              label={tx(lang, 'Эхлэл: Дэлгэрэнгүй тайлбар', 'Hero Subcopy')}
              multiline
              fallback={tx(
                lang,
                '“Хувцас бол зүгээр нэг өмсгөл биш — таны хэн болохыг чимээгүйгээр өгүүлэх хэв маяг.”',
                '“Clothing is more than what you wear — it is the quiet language of who you are.”',
              )}
            />
          </p>

          <div className="mt-8 flex items-center justify-center">
            <button
              type="button"
              onClick={() => openCollectionCategory('ALL')}
              className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-2 px-7 py-3.5 text-sm font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                <EditableText
                  k="heroPrimaryCta"
                  label={tx(lang, 'Эхлэл: Үндсэн товч', 'Hero Button')}
                  fallback={tx(lang, 'Бүх загвар үзэх', 'Shop Collection')}
                />
                {productsLoaded ? ` (${activeProducts.length})` : ''}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Atmospheric Transition Gradient: Crimson-Black Space -> Crisp White & Blush */}
      <div className="h-16 sm:h-24 w-full y2k-black-to-white" aria-hidden="true" />

      {/* BAND 2 (CLEAN WHITE & ROSE-SILK HEADER + FULL-HORIZONTAL STARFIELD CONSTELLATION) */}
      <section className="relative overflow-hidden w-full y2k-white-band">
        <AtelierWhiteBackdrop />

        {/* Streamlined Centered Header + 4–10 Day Orbital Transit Twist */}
        <div className="relative z-10 max-w-4xl w-full mx-auto px-4 sm:px-6 pt-12 sm:pt-14 pb-8 flex flex-col items-center text-center">
          <p className="text-[11px] font-mono text-[#6B6D7A] font-semibold mb-2 uppercase tracking-[0.18em]">
            <EditableText
              k="featuredEyebrow"
              label={tx(lang, 'Оддын хэсэг: Дээд бичвэр', 'Featured Eyebrow')}
              fallback={tx(lang, 'Студийн шууд худалдаа', 'Direct Studio Dispatch')}
            />
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#050507]">
            <EditableText
              k="featuredHeading"
              label={tx(lang, 'Оддын хэсэг: Гарчиг', 'Featured Heading')}
              fallback={tx(lang, 'Онцлох Оддын Сүлжээ', 'Featured Constellation')}
            />
          </h2>

          {/* Signature Twist: Chamfered Architectural 4–10 Day Shipping Trajectory */}
          <div className="relative mt-6 w-full max-w-lg border border-[#E11D48]/25 bg-gradient-to-r from-white/95 via-[#FFF4F7]/95 to-white/95 backdrop-blur-sm px-5 sm:px-6 py-3.5 shadow-[0_14px_34px_-22px_rgba(225,29,72,0.4)] flex flex-col sm:flex-row items-center justify-between gap-3">
            {/* Corner Brackets matching Vesquex architectural frame */}
            <span className="pointer-events-none absolute -top-[1px] -left-[1px] w-2.5 h-2.5 border-t-2 border-l-2 border-[#050507]" aria-hidden="true" />
            <span className="pointer-events-none absolute -top-[1px] -right-[1px] w-2.5 h-2.5 border-t-2 border-r-2 border-[#E11D48]" aria-hidden="true" />
            <span className="pointer-events-none absolute -bottom-[1px] -left-[1px] w-2.5 h-2.5 border-b-2 border-l-2 border-[#E11D48]" aria-hidden="true" />
            <span className="pointer-events-none absolute -bottom-[1px] -right-[1px] w-2.5 h-2.5 border-b-2 border-r-2 border-[#050507]" aria-hidden="true" />

            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rotate-45 border border-[#E11D48] bg-[#FFF0F4] shrink-0" aria-hidden="true" />
              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#050507]">
                <span className="font-mono uppercase tracking-wider text-[11px] text-[#6B6D7A]">
                  {tx(lang, 'Хүргэлт', 'Shipping')}
                </span>
                <span className="text-[#D4D6E0]" aria-hidden="true">·</span>
                <span className="font-display font-bold text-[#050507] tabular-nums">
                  <EditableText
                    k="featuredShippingText"
                    label={tx(lang, 'Хүргэлтийн хугацаа', 'Featured Shipping Text')}
                    fallback={tx(lang, '4–10 хоногт хүргэнэ', '4–10 days delivery')}
                  />
                </span>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-1.5 text-[#E11D48]" aria-hidden="true">
              <span className="w-1.5 h-1.5 rotate-45 bg-[#050507]" />
              <span className="w-10 h-[1px] bg-gradient-to-r from-[#050507] via-[#E11D48] to-transparent" />
            </div>

            <button
              type="button"
              onClick={() => navigate('/collection')}
              className="y2k-chamfer y2k-obsidian-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                <EditableText
                  k="featuredExploreLink"
                  label={tx(lang, 'Бүх загварыг үзэх товч', 'Explore Catalog Button')}
                  fallback={tx(lang, 'Бүх загварыг үзэх', 'Explore full catalog')}
                />
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[#FF4D5A]" aria-hidden="true" />
            </button>
          </div>

          {activeFilterCount > 0 && (
            <div className="mt-3 flex items-center justify-center gap-2 text-xs text-[#525461]">
              <span className="font-mono">
                {tx(lang, `${activeFilterCount} шүүлтүүр идэвхтэй`, `${activeFilterCount} active filters`)}
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={resetCollectionFilters}
                className="inline-flex items-center gap-1 font-mono text-[#D91E36] hover:text-[#050507] underline underline-offset-4 cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
                <span>{tx(lang, 'Цэвэрлэх', 'Reset')}</span>
              </button>
            </div>
          )}
        </div>

        {/* Full-Horizontal Scattered Constellation */}
        {!productsLoaded ? (
          <div className="relative z-10 w-full">
            <div className="h-16 sm:h-24 w-full y2k-white-to-black" aria-hidden="true" />
            <div
              className="relative w-full overflow-hidden y2k-starfield-bg px-4 sm:px-6 py-12"
              aria-busy="true"
              aria-label={tx(lang, 'Бүтээгдэхүүн ачаалж байна', 'Loading products')}
            >
              <SpaceBackdrop variant="dense" className="opacity-70" />
              <div className="relative z-10 max-w-5xl mx-auto grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="border border-white/15 bg-white/[0.04] p-2.5 animate-pulse"
                  >
                    <div className="aspect-[4/3] w-full bg-white/10" />
                    <div className="mt-3 h-3.5 w-3/4 mx-auto bg-white/10" />
                    <div className="mt-2 h-3 w-1/3 mx-auto bg-white/10" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : visibleArchive.length === 0 ? (
          <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pb-14">
            <div className="py-12 text-center border border-[#DEDFE7] bg-white text-sm text-[#5C5E6B]">
              {tx(
                lang,
                'Оддын сүлжээнд харуулах загвар сонгоогүй байна. Удирдлагын хэсгээс загвараа сонгоно уу.',
                'No garments selected for the stars preview yet. Pick featured items in Admin Catalog.',
              )}
            </div>
          </div>
        ) : (
          <div className="relative z-10 w-full">
            <div className="h-16 sm:h-24 w-full y2k-white-to-black" aria-hidden="true" />
            <ConstellationShowcase
              products={visibleArchive}
              onSelect={setSelectedProduct}
            />
          </div>
        )}
      </section>

      {/* Atmospheric Transition Gradient into Band 3 */}
      {!productsLoaded || visibleArchive.length > 0 ? (
        <div className="h-16 sm:h-24 w-full y2k-crimson-horizon" aria-hidden="true" />
      ) : (
        <div className="h-16 sm:h-24 w-full y2k-white-to-black" aria-hidden="true" />
      )}

      {/* BAND 3 (BLACK + CRIMSON NEBULA): Orbital Drop Chronometer & Tailored Studio Specifications */}
      <section className="relative overflow-hidden y2k-space-bg">
        <SpaceBackdrop variant="dark" className="opacity-70" />

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col items-center text-center gap-10 sm:gap-12">
          {showCountdown && <OrbitalDropCountdown />}

          <div
            className={`relative w-full max-w-[540px] mx-auto ${
              showCountdown ? 'pt-6 border-t border-white/10' : ''
            }`}
          >
            {/* Orbital Circle + Inscribed 3-Star Triangle Constellation */}
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center z-0"
              aria-hidden="true"
            >
              <svg
                className="w-[340px] h-[340px] sm:w-[430px] sm:h-[430px] overflow-visible"
                viewBox="0 0 400 400"
                fill="none"
              >
                <defs>
                  <linearGradient id="vsq-tri-orbit" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="rgba(255,255,255,0.45)" />
                    <stop offset="48%" stopColor="rgba(255,77,90,0.62)" />
                    <stop offset="100%" stopColor="rgba(255,255,255,0.38)" />
                  </linearGradient>
                  <radialGradient id="vsq-tri-aura" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="rgba(225,29,72,0.22)" />
                    <stop offset="60%" stopColor="rgba(225,29,72,0.06)" />
                    <stop offset="100%" stopColor="rgba(225,29,72,0)" />
                  </radialGradient>
                </defs>

                {/* Central crimson aura */}
                <circle cx="200" cy="204" r="158" fill="url(#vsq-tri-aura)" />

                {/* Main Orbital Circle */}
                <circle
                  cx="200"
                  cy="204"
                  r="146"
                  stroke="url(#vsq-tri-orbit)"
                  strokeWidth="1.2"
                />

                {/* Slow Rotating Inner Astrolabe Dashed Ring */}
                <circle
                  cx="200"
                  cy="204"
                  r="114"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="0.9"
                  strokeDasharray="4 7"
                  className="vsq-astrolabe-slow"
                />

                {/* Inscribed 3-Star Triangle Constellation Chords */}
                <polygon
                  points="200,58 74,277 326,277"
                  stroke="rgba(255,107,116,0.42)"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />

                {/* Spokes from center to the 3 stars */}
                <line x1="200" y1="204" x2="200" y2="58" stroke="rgba(255,255,255,0.14)" strokeWidth="0.8" />
                <line x1="200" y1="204" x2="74" y2="277" stroke="rgba(255,255,255,0.14)" strokeWidth="0.8" />
                <line x1="200" y1="204" x2="326" y2="277" stroke="rgba(255,255,255,0.14)" strokeWidth="0.8" />

                {/* 3 Glowing 4-Point Stars on the Circle Perimeter */}
                {/* Top Star (12 o'clock) */}
                <path
                  d="M200 44L203.2 54.8L214 58L203.2 61.2L200 72L196.8 61.2L186 58L196.8 54.8L200 44Z"
                  fill="#FFFFFF"
                />
                {/* Bottom-Left Star (8 o'clock) */}
                <path
                  d="M74 265L76.6 274.4L86 277L76.6 279.6L74 289L71.4 279.6L62 277L71.4 274.4L74 265Z"
                  fill="#FFD5DA"
                />
                {/* Bottom-Right Star (4 o'clock) */}
                <path
                  d="M326 265L328.6 274.4L338 277L328.6 279.6L326 289L323.4 279.6L314 277L323.4 274.4L326 265Z"
                  fill="#FFD5DA"
                />

                {/* Center core diamond */}
                <path
                  d="M200 194L202.4 201.6L210 204L202.4 206.4L200 214L197.6 206.4L190 204L197.6 201.6L200 194Z"
                  fill="#FF4D5A"
                />
              </svg>
            </div>

            {/* 3 Unboxed Condensed Star Nodes Positioned Around the Circle */}
            <div className="relative z-10 flex flex-col items-center gap-12 sm:gap-16 py-6 sm:py-8">
              {/* Star 1 (Top Vertex): Sizing Calculator */}
              <div className="relative max-w-[300px] sm:max-w-[340px] w-full flex flex-col items-center text-center">
                <svg
                  className="w-6 h-6 mb-2 text-white drop-shadow-[0_0_12px_rgba(255,77,90,0.95)]"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 1L14.3 9.7L23 12L14.3 14.3L12 23L9.7 14.3L1 12L9.7 9.7L12 1Z" />
                </svg>
                <p className="text-[10px] font-mono text-[#FF8C96] uppercase tracking-[0.22em]">
                  <EditableText
                    k="sizingSectionEyebrow"
                    label={tx(lang, 'Хэмжээ хэсэг: Дээд бичвэр', 'Sizing Eyebrow')}
                    fallback={tx(lang, 'ХЭМЖЭЭ', 'Sizing')}
                  />
                </p>
                <h2 className="mt-1 font-display text-lg sm:text-2xl font-bold tracking-tight text-[#FFFFFF]">
                  <EditableText
                    k="sizingSectionHeading"
                    label={tx(lang, 'Хэмжээ хэсэг: Гарчиг', 'Sizing Heading')}
                    fallback={tx(lang, 'Таарах хэмжээгээ ол.', 'Find your exact fit.')}
                  />
                </h2>
                <p className="mt-1 text-xs text-[#B6B8C6]">
                  <EditableText
                    k="sizingSectionBody"
                    label={tx(lang, 'Хэмжээ хэсэг: Тайлбар', 'Sizing Description')}
                    fallback={tx(lang, 'Өндөр, жингээр шууд тооцно.', 'Matched by height & weight.')}
                  />
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/sizing')}
                  className="mt-3.5 y2k-chamfer y2k-chrome-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>
                    <EditableText
                      k="sizingSectionCta"
                      label={tx(lang, 'Хэмжээ хэсэг: Товч', 'Sizing Button')}
                      fallback={tx(lang, 'Тооцоолуур', 'Calculator')}
                    />
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Stars 2 & 3 (Lower Vertices on the Circle — open, no boxes) */}
              <div className="w-full grid grid-cols-2 gap-6 sm:gap-16 items-start">
                {/* Star 2 (Bottom-Left): Shipping */}
                <div className="relative flex flex-col items-center text-center">
                  <svg
                    className="w-5 h-5 mb-2 text-[#FFD5DA] drop-shadow-[0_0_10px_rgba(255,77,90,0.9)]"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12 1L14.2 9.8L23 12L14.2 14.2L12 23L9.8 14.2L1 12L9.8 9.8L12 1Z" />
                  </svg>
                  <p className="text-[10px] font-mono text-[#9D9FAA] uppercase tracking-[0.16em]">
                    <EditableText
                      k="card02Eyebrow"
                      label={tx(lang, 'Стандарт 01: Гарчиг', 'Standard 01 Label')}
                      fallback={tx(lang, '01. Хүргэлт', '01. Shipping')}
                    />
                  </p>
                  <p className="mt-1 text-sm sm:text-base font-bold text-[#FFFFFF] leading-snug">
                    {content.card02Title ||
                      tx(
                        lang,
                        `${formatMnt(storeConfig.freeShippingThreshold)}+ үнэгүй`,
                        `Free ${formatMnt(storeConfig.freeShippingThreshold)}+`,
                      )}
                  </p>
                  <p className="mt-1 text-[11px] sm:text-xs font-mono text-[#B6B8C6]">
                    {content.card02Body ||
                      tx(
                        lang,
                        `${formatMnt(storeConfig.flatShippingFee)} · 4–10 хоног`,
                        `${formatMnt(storeConfig.flatShippingFee)} · 4–10 days`,
                      )}
                  </p>
                </div>

                {/* Star 3 (Bottom-Right): No Refund */}
                <div className="relative flex flex-col items-center text-center">
                  <svg
                    className="w-5 h-5 mb-2 text-[#FFD5DA] drop-shadow-[0_0_10px_rgba(255,77,90,0.9)]"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12 1L14.2 9.8L23 12L14.2 14.2L12 23L9.8 14.2L1 12L9.8 9.8L12 1Z" />
                  </svg>
                  <p className="text-[10px] font-mono text-[#9D9FAA] uppercase tracking-[0.16em]">
                    <EditableText
                      k="card03Eyebrow"
                      label={tx(lang, 'Стандарт 02: Гарчиг', 'Standard 02 Label')}
                      fallback={tx(lang, '02. Буцаалт', '02. Returns')}
                    />
                  </p>
                  <p className="mt-1 text-sm sm:text-base font-bold text-[#FFFFFF] leading-snug">
                    {content.returnPolicyTitle === 'Буцаалт болон солих боломжгүй (No Refund Policy)' ||
                    !content.returnPolicyTitle
                      ? tx(lang, 'Буцаалтгүй', 'No Refunds')
                      : content.returnPolicyTitle}
                  </p>
                  <p className="mt-1 text-[11px] sm:text-xs font-mono text-[#B6B8C6]">
                    {tx(lang, `Солихгүй · ${content.instagramHandle || '@Vesquex'}`, `Final sale · ${content.instagramHandle || '@Vesquex'}`)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
