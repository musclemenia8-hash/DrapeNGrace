import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { OptimizedImage } from './OptimizedImage';

const HERO_SAREE_PRIMARY = '/assets/aistudio/1798120808249_e2454542.jpg';
const HERO_SAREE_DETAIL = '/assets/aistudio/1798120808152_83808040.png';
const HERO_SAREE_PRODUCT_ID = 'saree-new-01';

// Soft, restrained champagne-gold light particles positioned to avoid crowding text or the saree border
const SAREE_GOLD_PARTICLES: Array<{
  left: string;
  bottom: string;
  size: number;
  delay: string;
  dur: string;
  drift: string;
}> = [
  { left: '7%', bottom: '16%', size: 4, delay: '0.1s', dur: '5.8s', drift: '14px' },
  { left: '19%', bottom: '68%', size: 3.5, delay: '1.1s', dur: '6.2s', drift: '-10px' },
  { left: '34%', bottom: '12%', size: 4, delay: '0.6s', dur: '5.6s', drift: '12px' },
  { left: '47%', bottom: '78%', size: 3.5, delay: '1.6s', dur: '6.4s', drift: '10px' },
  { left: '54%', bottom: '28%', size: 4.5, delay: '0.4s', dur: '5.4s', drift: '-14px' },
  { left: '66%', bottom: '82%', size: 3.5, delay: '1.2s', dur: '6.0s', drift: '12px' },
  { left: '83%', bottom: '18%', size: 4, delay: '0.8s', dur: '5.9s', drift: '-12px' },
  { left: '93%', bottom: '64%', size: 4, delay: '0.3s', dur: '5.5s', drift: '-10px' },
  { left: '26%', bottom: '42%', size: 3, delay: '1.9s', dur: '6.5s', drift: '11px' },
  { left: '74%', bottom: '44%', size: 3.5, delay: '1.4s', dur: '6.1s', drift: '-11px' },
];

/**
 * Premium luxury Saree Hero Banner placed immediately after the Owner Banner.
 * Uses strictly the authentic uploaded SAREE-020 (Rani Pink) photographs with
 * zero alterations to the garment's design, color, embroidery, or pattern.
 */
export function SareeHeroBanner() {
  const { navigate, products } = useStore();
  const sectionRef = useRef<HTMLElement | null>(null);
  const [inView, setInView] = useState(false);
  const [parallaxY, setParallaxY] = useState(0);

  const featuredSaree = products.find((p) => p.id === HERO_SAREE_PRODUCT_ID) || null;
  const primaryImage = featuredSaree?.images.includes(HERO_SAREE_PRIMARY)
    ? HERO_SAREE_PRIMARY
    : featuredSaree?.primaryImage || HERO_SAREE_PRIMARY;
  const detailImage = featuredSaree?.images.includes(HERO_SAREE_DETAIL)
    ? HERO_SAREE_DETAIL
    : featuredSaree?.images[3] || HERO_SAREE_DETAIL;

  // Reveal choreography once the banner enters the viewport
  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.14 }
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  // Subtle GPU-composited parallax shift linked to scroll position
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const node = sectionRef.current;
        if (!node) return;
        const rect = node.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        if (rect.bottom < 0 || rect.top > vh) return;
        const progress = (rect.top + rect.height / 2 - vh / 2) / vh;
        const clamped = Math.max(-1, Math.min(1, progress));
        setParallaxY(Number((clamped * -18).toFixed(2)));
      });
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  const openSareeProduct = () => {
    if (featuredSaree) {
      navigate('product', { productId: featuredSaree.id });
    } else {
      navigate('shop', { category: 'SAREES' });
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Marwari Collection — Elegance Woven in Every Thread"
      className="relative w-full overflow-hidden border-y border-[#CFA96D]/45"
      style={{
        background:
          'linear-gradient(132deg, #320D19 0%, #5B182E 38%, #76203C 62%, #3D1020 100%)',
      }}
    >
      {/* Subtle silk fabric-flow luminous shimmer layer */}
      <div
        aria-hidden="true"
        className="saree-hero-fabric-flow absolute inset-[-20%] pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 58% 48% at 24% 26%, rgba(246, 214, 152, 0.2) 0%, rgba(246, 214, 152, 0) 68%), radial-gradient(ellipse 52% 62% at 78% 68%, rgba(235, 118, 152, 0.22) 0%, rgba(235, 118, 152, 0) 70%), linear-gradient(115deg, rgba(255,244,224,0) 22%, rgba(255,232,184,0.12) 48%, rgba(255,248,232,0) 74%)',
        }}
      />

      {/* Restrained diagonal champagne-gold light sweep */}
      <div
        aria-hidden="true"
        className="saree-hero-gold-sweep absolute inset-y-[-20%] left-0 w-[34%] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(255,232,178,0) 0%, rgba(248,218,150,0.16) 46%, rgba(255,248,228,0.26) 52%, rgba(240,198,118,0.08) 68%, rgba(255,232,178,0) 100%)',
        }}
      />

      {/* Soft ambient golden light particles */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
        {SAREE_GOLD_PARTICLES.map((p, i) => (
          <span
            key={i}
            className="saree-hero-particle absolute rounded-full"
            style={
              {
                left: p.left,
                bottom: p.bottom,
                width: `${p.size}px`,
                height: `${p.size}px`,
                background:
                  'radial-gradient(circle, rgba(255,250,232,0.96) 0%, rgba(239,198,118,0.72) 55%, rgba(212,158,64,0) 100%)',
                boxShadow: '0 0 8px rgba(248,216,144,0.5)',
                '--p-delay': p.delay,
                '--p-dur': p.dur,
                '--p-drift': p.drift,
              } as CSSProperties
            }
          />
        ))}
      </div>

      {/* Delicate top & bottom champagne hairline accents */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E9C885]/70 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#E9C885]/70 to-transparent"
      />

      {/* Responsive Campaign Container — wide 16:9 editorial stage on desktop, vertical layout on mobile */}
      <div className="relative z-10 max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-14 py-10 sm:py-14 lg:py-0 lg:aspect-[16/9] lg:max-h-[760px] lg:min-h-[540px] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left: Refined Editorial Campaign Copy & CTAs */}
        <div
          className={`lg:col-span-6 text-center lg:text-left space-y-5 sm:space-y-6 transition-all duration-1000 ease-out ${
            inView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
          }`}
        >
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-[#E5C17A]/55 bg-[#2A0B15]/45 backdrop-blur-xs">
            <Sparkles className="w-3.5 h-3.5 text-[#F1CF86]" strokeWidth={2} />
            <span className="text-[11px] sm:text-[12px] font-bold tracking-[0.26em] uppercase text-[#F7DFA8]">
              MARWARI COLLECTION
            </span>
          </div>

          <h2 className="font-serif text-[clamp(2.35rem,5.2vw,4.35rem)] font-bold text-[#FFF7EC] leading-[1.04] tracking-[0.015em] text-balance drop-shadow-[0_3px_14px_rgba(24,4,10,0.45)]">
            Elegance Woven in Every Thread
          </h2>

          {/* Minimal champagne ornamental divider */}
          <div className="flex items-center justify-center lg:justify-start gap-3" aria-hidden="true">
            <span className="h-px w-12 sm:w-16 bg-gradient-to-r from-transparent via-[#E9C885] to-[#E9C885]" />
            <span className="w-1.5 h-1.5 rotate-45 bg-[#F1CF86]" />
            <span className="h-px w-12 sm:w-16 bg-gradient-to-l from-transparent via-[#E9C885] to-[#E9C885]" />
          </div>

          <p className="text-[16px] sm:text-[18.5px] lg:text-[20px] text-[#F8E7D2]/95 font-normal leading-relaxed max-w-xl mx-auto lg:mx-0">
            Discover the Beauty of Timeless Indian Sarees
          </p>

          <p className="font-serif italic text-[26px] sm:text-[30px] lg:text-[32px] text-[#F7DFA8] font-medium leading-[1.28] sm:leading-[1.26] max-w-xl lg:max-w-2xl mx-auto lg:mx-0 tracking-[0.02em] text-balance drop-shadow-[0_2px_8px_rgba(24,4,10,0.4)] py-0.5">
            KCPC Sarees and Jaipur Chiffon Sarees – Where Traditional Beauty Meets Timeless Elegance.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 sm:gap-4">
            <button
              type="button"
              onClick={() => navigate('shop', { category: 'SAREES' })}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] sm:h-13 px-7 sm:px-8 rounded-full bg-gradient-to-r from-[#F3D89A] via-[#E8C072] to-[#F3D89A] text-[#2B0C16] text-[13.5px] sm:text-[14.5px] font-bold tracking-[0.12em] uppercase hover:brightness-105 active:scale-[0.985] transition-all cursor-pointer shadow-[0_10px_28px_rgba(20,4,10,0.34)] whitespace-nowrap"
            >
              <span>Explore Collection</span>
              <ArrowRight className="w-4 h-4" strokeWidth={2.3} />
            </button>

            <button
              type="button"
              onClick={openSareeProduct}
              className="w-full sm:w-auto inline-flex items-center justify-center min-h-[48px] sm:h-13 px-7 sm:px-8 rounded-full border border-[#F1CF86]/75 bg-[#2A0B15]/45 backdrop-blur-xs text-[#FFF6E8] text-[13.5px] sm:text-[14.5px] font-bold tracking-[0.14em] uppercase hover:bg-[#FFF6E8]/14 active:scale-[0.985] transition-all cursor-pointer whitespace-nowrap"
            >
              Shop Now
            </button>
          </div>
        </div>

        {/* Right: Authentic Uploaded Saree Campaign Showcase (SAREE-020 Rani Pink) */}
        <div
          className={`lg:col-span-6 relative flex items-center justify-center lg:justify-end transition-all duration-1000 delay-150 ease-out ${
            inView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-7'
          }`}
        >
          {/* Soft warm halo directly behind the editorial frame */}
          <div
            aria-hidden="true"
            className="absolute inset-6 rounded-full blur-3xl opacity-45 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(242, 198, 118, 0.55) 0%, rgba(220, 74, 126, 0.25) 55%, rgba(0, 0, 0, 0) 100%)',
            }}
          />

          <div
            className="relative w-full max-w-[360px] sm:max-w-[420px] lg:max-w-[460px] lg:mr-4 will-change-transform"
            style={{ transform: `translate3d(0, ${parallaxY}px, 0)` }}
          >
            {/* Primary Authentic Saree Photograph Frame */}
            <button
              type="button"
              onClick={openSareeProduct}
              aria-label="View featured Rani Pink saree"
              className="group relative block w-full aspect-[3/4] rounded-[28px] overflow-hidden border border-[#EBC982]/75 shadow-[0_26px_60px_rgba(18,3,9,0.52)] bg-[#401222] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3D89A]"
            >
              <OptimizedImage
                src={primaryImage}
                alt="Rani Pink saree with circular Pichwai-inspired medallion borders — Marwari Collection campaign"
                variant="full"
                sizes="(max-width: 1024px) 90vw, 460px"
                priority
                className="w-full h-full object-cover object-top saree-hero-kenburns transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              />
              {/* Subtle warm vignette along the very bottom edge only — garment colors remain faithful */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#240711]/72 via-[#240711]/18 to-transparent pointer-events-none"
              />
              {featuredSaree && (
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex items-end justify-between text-left pointer-events-none">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#F3D89A]">
                      {featuredSaree.sku}
                    </p>
                    <p className="font-serif text-[22px] sm:text-[25px] font-bold text-[#FFF7EC] leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.4)]">
                      {featuredSaree.name}
                    </p>
                  </div>
                  <span className="text-[13px] font-semibold tracking-[0.06em] text-[#FFF4DC] underline underline-offset-4">
                    View
                  </span>
                </div>
              )}
            </button>

            {/* Secondary Close-up Medallion Detail Frame (Desktop Editorial Accent) */}
            <button
              type="button"
              onClick={openSareeProduct}
              aria-label="Inspect embroidery and border detail of Rani Pink saree"
              style={{ transform: `translate3d(0, ${parallaxY * -0.55}px, 0)` }}
              className="hidden sm:block absolute -left-14 lg:-left-24 bottom-8 w-[148px] lg:w-[172px] aspect-[4/5] rounded-2xl overflow-hidden border-[1.5px] border-[#F1CF86]/85 shadow-[0_18px_42px_rgba(18,3,9,0.5)] bg-[#3D1020] cursor-pointer group will-change-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3D89A]"
            >
              <OptimizedImage
                src={detailImage}
                alt="Close-up border detail of the Rani Pink saree"
                variant="thumb"
                sizes="172px"
                className="w-full h-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.06]"
              />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
