import { useMemo } from 'react';
import { ArrowRight, PlayCircle, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getFullUrl, getLogoFallbackUrl, getLogoWebpUrl, handleImageFallback } from '../lib/imageUrl';
import { useNetworkQuality } from '../hooks/useNetworkQuality';
import { HeroVideoSlider } from '../components/HeroVideoSlider';
import { SareeHeroBanner } from '../components/SareeHeroBanner';
import { CircularCategoryStrip } from '../components/CircularCategoryStrip';
import { ProductGridSection } from '../components/ProductGridSection';
import { OptimizedImage } from '../components/OptimizedImage';

// Display priority order for the five newly added sarees (actual records, zero duplicates)
const PRIORITY_SAREE_IDS = [
  'saree-new-05', // SAREE-024: Off White Net Saree with Pearl Work — ₹2,000
  'saree-new-06', // SAREE-025: Pista Green Net Saree with Pearl Work — ₹2,000
  'saree-new-07', // SAREE-026: Hot Pink Designer Saree with Blouse — ₹1,900
  'saree-new-08', // SAREE-027: Baby Pink Chiffon Saree with Cut Work — ₹1,900
  'saree-new-09', // SAREE-028: Dark Green Chiffon Saree with Cut Dana & Pearl Work — ₹1,900
];

function prioritizeWithNewSarees<T extends { id: string }>(priorityItems: T[], sectionItems: T[]): T[] {
  const seen = new Set<string>();
  const ordered: T[] = [];
  for (const item of priorityItems) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      ordered.push(item);
    }
  }
  for (const item of sectionItems) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      ordered.push(item);
    }
  }
  return ordered;
}

export function HomeView() {
  const { products, settings, reviews, navigate, isAdmin } = useStore();
  const { allowVideoAutoplay, isPageVisible } = useNetworkQuality();
  const vis = settings.homepageSections;

  const { activeProducts, featured, newArrivals, bestSellers, trending, productsWithVideos, approvedReviews } =
    useMemo(() => {
      const active = products.filter((p) => p.status === 'active');
      const byId = new Map(active.map((p) => [p.id, p]));
      const prioritySarees = PRIORITY_SAREE_IDS.map((id) => byId.get(id)).filter(
        (p): p is NonNullable<typeof p> => Boolean(p)
      );
      const flaggedFeatured = active.filter((p) => p.isFeatured);
      return {
        activeProducts: active,
        featured: prioritizeWithNewSarees(
          prioritySarees,
          flaggedFeatured.length > 0 ? flaggedFeatured : active.slice(0, 6)
        ),
        newArrivals: prioritizeWithNewSarees(
          prioritySarees,
          active.filter((p) => p.isNewArrival)
        ),
        bestSellers: prioritizeWithNewSarees(
          prioritySarees,
          active.filter((p) => p.isBestSeller)
        ),
        trending: prioritizeWithNewSarees(
          prioritySarees,
          active.filter((p) => p.isTrending)
        ),
        productsWithVideos: active.filter((p) => p.videos && p.videos.length > 0),
        approvedReviews: reviews.filter((r) => r.status === 'approved'),
      };
    }, [products, reviews]);
  const arrivalVideoSlide =
    settings.heroSlides.find((s) => s.order === 2 && s.videoUrl) || settings.heroSlides[1];
  const arrivalVideoUrl =
    arrivalVideoSlide?.videoUrl || '/assets/opt/video/hero-v2-2.mp4';
  const arrivalPosterUrl = arrivalVideoSlide?.posterUrl || activeProducts[6]?.primaryImage;

  return (
    <div className="w-full">
      {/* 3. Hero Video Slider (3 slots, includes Owner Banner) */}
      {vis.heroVideo && <HeroVideoSlider />}

      {/* 3b. Premium Luxury Saree Hero Banner — placed directly below the Owner Banner */}
      <SareeHeroBanner />

      {/* 4. Single-row Circular Category Strip (4 visible initially) */}
      {vis.categories && <CircularCategoryStrip />}

      {/* 5. Featured Collection (Rich Cream background, Dark Beige Rose card bases) */}
      {vis.featured && featured.length > 0 && (
        <section className="w-full bg-transparent py-14 sm:py-18">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
              <div>
                <p className="text-[14.5px] tracking-[0.16em] uppercase text-[#462526] font-bold mb-1.5">
                  Curated Selection
                </p>
                <h2 className="font-serif text-[39px] sm:text-[52px] font-bold text-[#1D100C] leading-tight">
                  Featured Collection
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('shop', { category: 'All' })}
                className="inline-flex items-center gap-1.5 text-[16.5px] font-bold text-[#1D100C] hover:text-[#462526] transition-colors cursor-pointer self-start sm:self-auto"
              >
                <span>View All</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
              </button>
            </div>
            <ProductGridSection
              products={featured}
              gridClassName="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-7"
              initialCount={6}
              step={6}
              prioritizeFirstRow
              loadMoreLabel="Load More Featured"
            />
          </div>
        </section>
      )}

      {/* Subtle Dark Beige Rose accent band */}
      <div className="w-full h-3 bg-[#B8988E]/45" aria-hidden="true" />

      {/* Strategic Campaign Video 2 — immediately before New Arrivals */}
      {vis.newArrivals && (
        <section
          aria-label="New Arrivals preview campaign"
          className="relative w-full overflow-hidden bg-[#2E1E19]"
        >
          <div className="relative w-full aspect-[16/9] sm:aspect-[16/6] max-h-[360px] overflow-hidden">
            {allowVideoAutoplay && isPageVisible ? (
              <video
                src={arrivalVideoUrl}
                poster={getFullUrl(arrivalPosterUrl)}
                muted
                loop
                autoPlay
                playsInline
                preload="none"
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <OptimizedImage
                src={arrivalPosterUrl}
                alt="New Arrivals Preview"
                variant="full"
                sizes="100vw"
                className="w-full h-full object-cover object-top"
              />
            )}
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#1E1310]/72 via-[#1E1310]/24 to-transparent"
              aria-hidden="true"
            />
            <div className="absolute inset-x-0 bottom-0 max-w-7xl mx-auto px-4 sm:px-8 pb-5 sm:pb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-[12.5px] sm:text-[13.5px] tracking-[0.18em] uppercase text-[#FFE4D1] font-semibold mb-1">
                  Latest Drop
                </p>
                <h2 className="font-serif text-[28px] sm:text-[42px] font-bold text-[#FFF7EC] leading-tight drop-shadow-sm">
                  Crafted for Every Grace
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('shop', { category: 'New Arrivals' })}
                className="self-start sm:self-auto h-11 sm:h-12 px-7 rounded-full bg-[#FFE4D1] text-[#2A1813] text-[14.5px] font-bold inline-flex items-center justify-center gap-2 hover:bg-[#FFF5EE] transition-colors cursor-pointer whitespace-nowrap shadow-md"
              >
                <span>Shop New Arrivals</span>
                <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={2.25} />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 6. New Arrivals */}
      {vis.newArrivals && newArrivals.length > 0 && (
        <section className="w-full bg-[#E8DCC7]/65 py-14 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
              <div>
                <p className="text-[14.5px] tracking-[0.16em] uppercase text-[#462526] font-bold mb-1.5">
                  Just In
                </p>
                <h2 className="font-serif text-[39px] sm:text-[52px] font-bold text-[#1D100C] leading-tight">
                  New Arrivals
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('shop', { category: 'New Arrivals' })}
                className="inline-flex items-center gap-1.5 text-[16.5px] font-bold text-[#1D100C] hover:text-[#462526] transition-colors cursor-pointer self-start sm:self-auto"
              >
                <span>View All New Arrivals</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
              </button>
            </div>
            <ProductGridSection
              products={newArrivals}
              gridClassName="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-7"
              initialCount={6}
              step={6}
              loadMoreLabel="Load More Arrivals"
            />
          </div>
        </section>
      )}

      {/* 7. Promotional Banner (admin-configurable, zero fabricated discounts) */}
      {vis.promoBanner && settings.promoBanner.enabled && (
        <section className="w-full bg-[#B8988E]/35 py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div className="grid grid-cols-1 md:grid-cols-2 rounded-3xl overflow-hidden bg-[#49352F] text-[#F3E8D5] shadow-md items-stretch">
              <div className="p-8 sm:p-12 lg:p-14 flex flex-col justify-center">
                <p className="text-[14px] tracking-[0.16em] uppercase text-[#FFE4D1] font-bold mb-2">
                  {settings.promoBanner.kicker}
                </p>
                <h2 className="font-serif text-[36px] sm:text-[48px] font-bold text-[#FFF7EC] leading-[1.08] text-balance mb-4">
                  {settings.promoBanner.title}
                </h2>
                <p className="text-[16.5px] text-[#F3E8D5] font-medium leading-relaxed mb-7 max-w-md">
                  {settings.promoBanner.subtitle}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('shop', { category: settings.promoBanner.ctaCategory || 'All' })}
                    className="h-12 px-8 rounded-full bg-[#FFE4D1] text-[#2A1813] text-[15px] font-bold inline-flex items-center justify-center gap-2 hover:bg-[#FFF5EE] transition-colors cursor-pointer whitespace-nowrap shadow-sm"
                  >
                    <span>{settings.promoBanner.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={2.25} />
                  </button>
                </div>
              </div>
              <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[380px] bg-[#3A2924]">
                <OptimizedImage
                  src={settings.promoBanner.imageUrl}
                  alt={settings.promoBanner.title}
                  variant="full"
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 8. Best Sellers */}
      {vis.bestSellers && bestSellers.length > 0 && (
        <section className="w-full bg-transparent py-14 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
              <div>
                <p className="text-[14.5px] tracking-[0.16em] uppercase text-[#462526] font-bold mb-1.5">
                  Admin Curated
                </p>
                <h2 className="font-serif text-[39px] sm:text-[52px] font-bold text-[#1D100C] leading-tight">
                  Best Sellers
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('shop', { category: 'Best Sellers' })}
                className="inline-flex items-center gap-1.5 text-[16.5px] font-bold text-[#1D100C] hover:text-[#462526] transition-colors cursor-pointer self-start sm:self-auto"
              >
                <span>Explore Best Sellers</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
              </button>
            </div>
            <ProductGridSection
              products={bestSellers}
              gridClassName="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-7"
              initialCount={6}
              step={6}
              loadMoreLabel="Load More Best Sellers"
            />
          </div>
        </section>
      )}

      {/* 9. Trending Collection */}
      {vis.trending && trending.length > 0 && (
        <section className="w-full bg-[#B8988E]/26 py-14 sm:py-16 border-y border-[#B8988E]/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
              <div>
                <p className="text-[14.5px] tracking-[0.16em] uppercase text-[#462526] font-bold mb-1.5">
                  In Focus
                </p>
                <h2 className="font-serif text-[39px] sm:text-[52px] font-bold text-[#1D100C] leading-tight">
                  Trending Collection
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('shop', { category: 'Trending Collection' })}
                className="inline-flex items-center gap-1.5 text-[16.5px] font-bold text-[#1D100C] hover:text-[#462526] transition-colors cursor-pointer self-start sm:self-auto"
              >
                <span>View Trending</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
              </button>
            </div>
            <ProductGridSection
              products={trending}
              gridClassName="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-7"
              initialCount={6}
              step={6}
              loadMoreLabel="Load More Trending"
            />
          </div>
        </section>
      )}

      {/* 10. Product Video Section (strictly linked by Product ID) */}
      {vis.productVideos && (
        <section className="w-full bg-transparent py-14 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
              <div>
                <p className="text-[13px] tracking-[0.16em] uppercase text-[#5F3A3A] font-bold mb-1.5">
                  In Motion
                </p>
                <h2 className="font-serif text-[34px] sm:text-[44px] font-bold text-[#2E1E19] leading-tight">
                  Product Video Showcase
                </h2>
              </div>
            </div>

            {productsWithVideos.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {productsWithVideos.flatMap((product) =>
                  product.videos.map((vid) => (
                    <div
                      key={vid.id}
                      className="rounded-2xl overflow-hidden bg-[#FAF4EA] border border-[#D8C5A7] flex flex-col"
                    >
                      <video
                        src={vid.url}
                        poster={getFullUrl(vid.posterUrl || product.primaryImage)}
                        controls
                        playsInline
                        preload="none"
                        className="w-full aspect-[3/4] object-cover bg-[#2E201C]"
                      />
                      <div className="p-4 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-[#6B524A] tabular-nums">{product.sku}</p>
                          <h3 className="font-serif text-lg font-semibold truncate">{product.name}</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('product', { productId: product.id })}
                          className="px-4 py-2 rounded-full bg-[#49352F] text-[#F3E8D5] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Shop Look
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="rounded-3xl bg-[#E8DCC7] border border-[#C9B393] p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-start gap-4 max-w-xl">
                  <PlayCircle className="w-10 h-10 text-[#967268] shrink-0 mt-0.5" strokeWidth={1.5} />
                  <div>
                    <h3 className="font-serif text-2xl font-semibold text-[#49352F]">
                      Dedicated product videos appear here
                    </h3>
                    <p className="text-[14.5px] text-[#5C453D] mt-1 leading-relaxed">
                      Every uploaded product video links directly to its exact Product ID so customers always view the right garment drape and detailing.
                    </p>
                  </div>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => navigate('admin')}
                    className="px-6 py-2.5 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Upload Product Video
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 11. Brand Introduction */}
      {vis.brandIntro && (
        <section className="w-full bg-[#E8DCC7] border-y border-[#D8C5A7] py-16 sm:py-20">
          <div className="max-w-3xl mx-auto px-5 sm:px-8 text-center">
            <picture className="block w-20 h-20 mx-auto mb-6">
              <source type="image/webp" srcSet={getLogoWebpUrl(settings.logoUrl)} />
              <img
                src={getLogoFallbackUrl(settings.logoUrl)}
                alt="DRAPE N GRACE emblem"
                loading="lazy"
                decoding="async"
                onError={handleImageFallback(settings.logoUrl, 'thumb')}
                className="w-20 h-20 rounded-full object-contain bg-[#FAF4EA] shadow-xs border border-[#C9B393]"
              />
            </picture>
            <p className="text-[14.5px] tracking-[0.16em] uppercase text-[#462526] font-bold mb-3">
              The House of {settings.brandName}
            </p>
            <h2 className="font-serif text-[39px] sm:text-[52px] font-bold text-[#1D100C] leading-tight mb-5">
              Effortless Grace in Every Silhouette
            </h2>
            <p className="text-[18px] sm:text-[19.5px] text-[#2B1A15] font-medium leading-[1.76] text-balance">
              {settings.aboutStory}
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={() => navigate('about')}
                className="h-12 min-w-[168px] px-7 rounded-full border-2 border-[#3B211B] text-[#2E1E19] text-[15px] font-bold inline-flex items-center justify-center hover:bg-[#3B211B] hover:text-[#FFF4EA] transition-colors cursor-pointer whitespace-nowrap"
              >
                About Our Brand
              </button>
              <button
                type="button"
                onClick={() => navigate('contact')}
                className="h-12 min-w-[168px] px-7 rounded-full bg-[#3B211B] text-[#FFF4EA] text-[15px] font-bold inline-flex items-center justify-center hover:bg-[#2A1612] transition-colors cursor-pointer whitespace-nowrap shadow-xs"
              >
                Contact Us
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 12. Genuine Customer Reviews (Zero fake testimonials!) */}
      {vis.reviews && (
        <section className="w-full bg-transparent py-14 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <p className="text-[14px] tracking-[0.16em] uppercase text-[#5F3A3A] font-bold mb-1.5">
                Verified Voices
              </p>
              <h2 className="font-serif text-[36px] sm:text-[48px] font-bold text-[#2E1E19]">
                Customer Reviews
              </h2>
            </div>

            {approvedReviews.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {approvedReviews.slice(0, 6).map((rev) => (
                  <blockquote
                    key={rev.id}
                    className="rounded-2xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-1 text-[#967268] mb-3" aria-label={`${rev.rating} out of 5 stars`}>
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className="w-4 h-4"
                            fill={i < rev.rating ? 'currentColor' : 'none'}
                            strokeWidth={1.5}
                          />
                        ))}
                      </div>
                      <p className="text-[15px] text-[#49352F] leading-relaxed">&ldquo;{rev.comment}&rdquo;</p>
                    </div>
                    <footer className="mt-4 pt-3 border-t border-[#E8DCC7] text-[13px] text-[#6B524A]">
                      {rev.customerName}
                    </footer>
                  </blockquote>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#FAF4EA] border border-[#D8C5A7] p-8 text-center max-w-2xl mx-auto">
                <p className="font-serif text-2xl font-semibold text-[#49352F] mb-2">
                  Only authentic customer reviews appear here
                </p>
                <p className="text-[14.5px] text-[#6B524A] leading-relaxed">
                  We never display fabricated testimonials or ratings. After exploring a style, visit any product page while signed in to share your genuine experience.
                </p>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
