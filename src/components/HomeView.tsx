import React, { useMemo } from 'react';
import { ArrowRight, Ruler } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { HERO_EDITORIAL_IMAGE } from '../data/seedData';
import { formatMnt } from '../utils/commerce';
import { ProductCard } from './ProductCard';

export function HomeView() {
  const { products, storeConfig, navigate, setSelectedProduct } = useStore();
  const content = storeConfig.siteContent;

  const featuredProducts = useMemo(() => {
    const active = products.filter((p) => p.active);
    const featured = active.filter((p) => p.featured);
    const rest = active.filter((p) => !p.featured);
    return [...featured, ...rest]
      .sort((a, b) => {
        if (Boolean(a.featured) !== Boolean(b.featured)) {
          return a.featured ? -1 : 1;
        }
        return (a.displayOrder ?? 999) - (b.displayOrder ?? 999);
      })
      .slice(0, 6);
  }, [products]);

  return (
    <div className="flex flex-col">
      {/* Section 1: Editorial Campaign Hero */}
      <section className="relative w-full border-b border-[#DCDAD3] bg-[#161614] overflow-hidden">
        <div className="relative w-full max-w-[1440px] mx-auto h-[480px] sm:h-[540px] lg:h-[620px]">
          <img
            src={HERO_EDITORIAL_IMAGE}
            alt="Vesquex Ulaanbaatar editorial campaign"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-top sm:object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D0C]/90 via-[#0D0D0C]/40 to-[#0D0D0C]/15" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0D0D0C]/75 via-[#0D0D0C]/30 to-transparent" />

          <div className="absolute inset-0 flex items-end">
            <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 pb-8 sm:pb-12">
              <div className="max-w-full sm:max-w-xl">
                <p className="text-xs font-mono tracking-wider text-[#EFECE6] mb-2">
                  {content.heroEyebrow || 'Ulaanbaatar Studio · Winter Capsule'}
                </p>
                <h1
                  className="font-display font-bold text-[#F7F6F3] leading-[1.06] tracking-tight"
                  style={{
                    fontSize: 'clamp(1.95rem, 4.2vw, 3.75rem)',
                    textWrap: 'balance',
                  }}
                >
                  {content.heroHeadline || 'Architectural weight built for the steppe.'}
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#E6E4DD] leading-relaxed max-w-lg">
                  {content.heroSubcopy ||
                    'Direct-to-consumer heavyweight fleece, 3-layer storm shells, and articulated cargos engineered in small numbered runs.'}
                </p>
                <div className="mt-5 sm:mt-6 flex flex-wrap items-center gap-3 sm:gap-4">
                  <button
                    type="button"
                    onClick={() => navigate('/collection')}
                    className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 bg-[#F7F6F3] text-[#121211] text-sm font-semibold hover:bg-[#FFFFFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Explore Collection</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/sizing')}
                    className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 border border-[#F7F6F3]/70 bg-[#0D0D0C]/35 text-[#F7F6F3] text-sm font-medium hover:bg-[#F7F6F3]/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Ruler className="w-4 h-4" aria-hidden="true" />
                    <span>Size Calculator</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Featured Collection Grid */}
      <section className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-14 sm:py-18">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#DCDAD3]">
          <div>
            <p className="text-xs font-mono text-[#5E5C56] mb-1.5">
              Direct Studio Release · {featuredProducts.length} Pieces
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#121211]">
              Featured Archive
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/collection')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#121211] hover:text-[#B8292F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>View Full Catalog</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
          {featuredProducts.map((product) => (
            <ProductCard key={product.id} product={product} onSelect={setSelectedProduct} />
          ))}
        </div>
      </section>

      {/* Section 3: Craftsmanship, Sizing & Direct Delivery Details */}
      <section className="border-t border-[#DCDAD3] bg-[#EFECE6]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-mono text-[#5E5C56] mb-2">
              Ulaanbaatar D2C · Tailored Proportions
            </p>
            <h2
              className="font-display text-3xl font-semibold tracking-tight text-[#121211]"
              style={{ textWrap: 'balance' }}
            >
              Engineered fit by height and weight.
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-[#4A4843] leading-relaxed">
              Every Vesquex silhouette is patterned around boxy drop-shoulder drape and articulated
              trouser volume. Enter your height and weight in our sizing tool for an instant size
              match before placing your transfer order.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => navigate('/sizing')}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#121211] text-[#F7F6F3] text-sm font-medium hover:bg-[#2A2A27] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Sizing Calculator</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-6 border-t lg:border-t-0 lg:border-l border-[#DCDAD3] pt-6 lg:pt-0 lg:pl-10">
            <div>
              <p className="text-xs font-mono text-[#5E5C56] mb-1">01. Heavyweight Spec</p>
              <p className="text-base font-semibold text-[#121211]">310–520 GSM Fabrics</p>
              <p className="mt-1.5 text-sm text-[#4A4843] leading-relaxed">
                Combed dry-hand cotton, 3-layer seam-taped shells, and local Mongolian merino knit.
              </p>
            </div>
            <div>
              <p className="text-xs font-mono text-[#5E5C56] mb-1">02. Nationwide Shipping</p>
              <p className="text-base font-semibold text-[#121211]">
                Free over {formatMnt(storeConfig.freeShippingThreshold)}
              </p>
              <p className="mt-1.5 text-sm text-[#4A4843] leading-relaxed">
                Flat {formatMnt(storeConfig.flatShippingFee)} courier across all 9 Ulaanbaatar
                districts and 21 aimags.
              </p>
            </div>
            <div>
              <p className="text-xs font-mono text-[#5E5C56] mb-1">03. Return Policy</p>
              <p className="text-base font-semibold text-[#121211]">
                {content.returnPolicyTitle || '72-Hour Size Exchange'}
              </p>
              <p className="mt-1.5 text-sm text-[#4A4843] leading-relaxed">
                {content.returnPolicyBody ||
                  'Unworn garments with intact tags qualify for size exchange within 72 hours.'}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
