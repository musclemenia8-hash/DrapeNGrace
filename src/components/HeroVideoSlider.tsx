import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useNetworkQuality } from '../hooks/useNetworkQuality';
import { OptimizedImage } from './OptimizedImage';
import { HeroOwnerIntro } from './HeroOwnerIntro';
import type { HeroSlide } from '../types/store';

const OWNER_INTRO_DURATION_MS = 5200;
const CROSSFADE_DURATION_MS = 1050;
const PRELOAD_NEXT_DELAY_MS = 2200;

function getWebpPoster(url: string): string | null {
  if (url.startsWith('/assets/opt/video/') && url.endsWith('.jpg')) {
    return url.replace(/\.jpg$/, '.webp');
  }
  return null;
}

const SlidePoster = memo(function SlidePoster({
  slide,
  priority,
  animateFallback,
}: {
  slide: HeroSlide;
  priority: boolean;
  animateFallback: boolean;
}) {
  const webpPoster = getWebpPoster(slide.posterUrl);
  const className = `w-full h-full object-cover object-top ${
    animateFallback ? 'animate-hero-kenburns' : ''
  }`;

  if (webpPoster) {
    return (
      <picture className="block w-full h-full">
        <source type="image/webp" srcSet={webpPoster} />
        <img
          src={slide.posterUrl}
          alt={slide.title}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          className={className}
        />
      </picture>
    );
  }

  return (
    <OptimizedImage
      src={slide.posterUrl}
      alt={slide.title}
      variant="full"
      sizes="100vw"
      priority={priority}
      className={className}
    />
  );
});

export function HeroVideoSlider() {
  const { settings, navigate } = useStore();
  const { allowVideoAutoplay, allowPrefetch, isPageVisible } = useNetworkQuality();

  // Memoize sorted slides to avoid churning effects on unrelated store updates
  const slides = useMemo(
    () =>
      [...(settings.heroSlides || [])]
        .filter((s) => Boolean(s.videoUrl) || Boolean(s.posterUrl))
        .sort((a, b) => a.order - b.order)
        .slice(0, 3),
    [settings.heroSlides]
  );

  const hasOwnerIntro = Boolean(settings.ownerIntroImageUrl);
  const [activeIndex, setActiveIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [cycleKey, setCycleKey] = useState(0);
  const [introActive, setIntroActive] = useState<boolean>(hasOwnerIntro);
  const [isPaused, setIsPaused] = useState(false);
  const [failedVideos, setFailedVideos] = useState<Record<string, boolean>>({});
  const [readyVideos, setReadyVideos] = useState<Record<string, boolean>>({});
  const [preloadNext, setPreloadNext] = useState(false);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const advancingRef = useRef(false);

  // Guard index when slide list updates dynamically
  useEffect(() => {
    if (slides.length > 0 && activeIndex >= slides.length) {
      setActiveIndex(0);
      setPrevIndex(null);
    }
  }, [slides.length, activeIndex]);

  const safeIndex = slides.length > 0 ? Math.min(activeIndex, slides.length - 1) : 0;
  const nextIndex = slides.length > 1 ? (safeIndex + 1) % slides.length : safeIndex;
  const activeSlide = slides[safeIndex];
  const activeHasVideo =
    allowVideoAutoplay && Boolean(activeSlide?.videoUrl) && !failedVideos[activeSlide?.id || ''];

  // Cleanly release the outgoing slide AFTER the crossfade finishes so no two video streams run long-term
  useEffect(() => {
    if (prevIndex === null) return;
    const prevSlideId = slides[prevIndex]?.id;
    const timer = window.setTimeout(() => {
      if (prevSlideId) {
        const el = videoRefs.current[prevSlideId];
        if (el) {
          el.pause();
          try {
            el.currentTime = 0;
          } catch {
            // ignore seek error before metadata loads
          }
        }
      }
      setPrevIndex(null);
      advancingRef.current = false;
    }, CROSSFADE_DURATION_MS + 80);
    return () => window.clearTimeout(timer);
  }, [prevIndex, slides]);

  // Run exact 6-second cinematic owner intro BEFORE the first Hero Banner video starts
  useEffect(() => {
    if (!hasOwnerIntro || safeIndex !== 0 || !isPageVisible || !introActive) {
      return;
    }
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const timer = window.setTimeout(() => {
      setIntroActive(false);
    }, prefersReduced ? 3000 : OWNER_INTRO_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [hasOwnerIntro, safeIndex, cycleKey, isPageVisible, introActive]);

  // Defer preloading the single next video until after active video begins (never loads all 3 at once)
  useEffect(() => {
    setPreloadNext(false);
    if (!allowVideoAutoplay || !allowPrefetch || slides.length <= 1 || isPaused || !isPageVisible) {
      return;
    }
    const delay = introActive ? Math.max(2000, OWNER_INTRO_DURATION_MS - 2600) : PRELOAD_NEXT_DELAY_MS;
    const timer = window.setTimeout(() => {
      setPreloadNext(true);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [safeIndex, introActive, isPaused, isPageVisible, allowVideoAutoplay, allowPrefetch, slides.length]);

  const advanceToIndex = useCallback(
    (targetIdx: number, completedFullCycle = false) => {
      if (slides.length === 0) return;
      const bounded = ((targetIdx % slides.length) + slides.length) % slides.length;
      if (bounded === safeIndex && !completedFullCycle) return;
      advancingRef.current = true;
      setPrevIndex(safeIndex);
      setActiveIndex(bounded);
      if (completedFullCycle && bounded === 0 && hasOwnerIntro) {
        setCycleKey((k) => k + 1);
        setIntroActive(true);
      } else {
        setIntroActive(false);
      }
    },
    [slides.length, safeIndex, hasOwnerIntro]
  );

  // Fallback timer for poster-only slides, blocked autoplay, or stalled videos
  useEffect(() => {
    if (introActive || isPaused || !isPageVisible || slides.length <= 1) return;
    const baseSec = Math.max(6, activeSlide?.durationSec || 10);
    // Give active videos a comfortable grace period past natural end before forcing advance
    const ms = activeHasVideo ? (baseSec + 3.5) * 1000 : baseSec * 1000;
    const timer = window.setTimeout(() => {
      const next = (safeIndex + 1) % slides.length;
      advanceToIndex(next, safeIndex === slides.length - 1);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [
    introActive,
    safeIndex,
    isPaused,
    isPageVisible,
    slides.length,
    activeSlide?.durationSec,
    activeHasVideo,
    advanceToIndex,
  ]);

  // Synchronized playback controller: only the active slide plays; outgoing pauses after crossfade
  useEffect(() => {
    slides.forEach((slide, idx) => {
      const el = videoRefs.current[slide.id];
      if (!el) return;
      if (idx === safeIndex && !introActive && !isPaused && isPageVisible && allowVideoAutoplay) {
        if (el.ended) {
          try {
            el.currentTime = 0;
          } catch {
            // ignore
          }
        }
        const playPromise = el.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Autoplay blocked by browser policy; crisp poster remains seamlessly visible
          });
        }
      } else if (idx !== prevIndex) {
        el.pause();
        if (idx === safeIndex && introActive) {
          try {
            el.currentTime = 0;
          } catch {
            // ignore
          }
        }
      }
    });
  }, [safeIndex, prevIndex, introActive, isPaused, isPageVisible, allowVideoAutoplay, slides]);

  // Cleanup all video refs on unmount to avoid leaked decoders on mobile
  useEffect(() => {
    const refs = videoRefs.current;
    return () => {
      Object.values(refs).forEach((el) => {
        if (el) {
          el.pause();
          el.removeAttribute('src');
          el.load();
        }
      });
    };
  }, []);

  if (slides.length === 0) return null;

  const goPrev = () => advanceToIndex(safeIndex - 1, false);
  const goNext = () => advanceToIndex(safeIndex + 1, safeIndex === slides.length - 1);
  const showingOwnerIntro = hasOwnerIntro && introActive && safeIndex === 0;

  return (
    <section
      aria-label="Featured campaign showcase"
      className={
        showingOwnerIntro
          ? 'relative w-full aspect-[9/16] sm:w-[calc(min(86vh,780px)*9/16)] sm:max-w-full sm:h-[min(86vh,780px)] mx-auto bg-transparent overflow-hidden'
          : 'relative w-full h-[64vh] min-h-[380px] sm:h-[68vh] sm:min-h-[440px] max-h-[760px] bg-[#2F221D] overflow-hidden'
      }
    >
      {slides.map((slide, idx) => {
        const isActive = idx === safeIndex;
        const isOutgoing = idx === prevIndex && prevIndex !== safeIndex;
        const isUpcoming = preloadNext && idx === nextIndex && slides.length > 1;
        const canStreamVideo =
          allowVideoAutoplay && Boolean(slide.videoUrl) && !failedVideos[slide.id];
        // Efficient source management: mount ONLY active, brief outgoing crossfade, or single preloaded next
        const shouldMountVideo = canStreamVideo && (isActive || isOutgoing || isUpcoming);
        const videoReady = Boolean(readyVideos[slide.id]);
        const videoVisible = shouldMountVideo && !introActive && videoReady;

        // Z-index choreography: keep first slide poster visible behind owner intro fade-out (zero blank peach frame)
        const layerClasses = isActive
          ? showingOwnerIntro
            ? 'opacity-100 z-10 pointer-events-none'
            : 'opacity-100 z-20'
          : isOutgoing && !showingOwnerIntro
            ? 'opacity-100 z-10 pointer-events-none'
            : 'opacity-0 z-0 pointer-events-none';

        return (
          <div
            key={slide.id}
            aria-hidden={!isActive}
            className={`absolute inset-0 transition-opacity duration-[1050ms] ease-in-out will-change-[opacity] ${layerClasses}`}
          >
            {/* Always render crisp WebP/JPG poster underneath to prevent black frames or CLS */}
            <SlidePoster
              slide={slide}
              priority={idx === 0}
              animateFallback={(!canStreamVideo || !videoReady) && isActive && !introActive}
            />

            {/* Optimized muted HTML5 video — preloads active first, lazy-buffers only next slide */}
            {shouldMountVideo && (
              <video
                ref={(node) => {
                  if (node) {
                    node.defaultMuted = true;
                    node.muted = true;
                  }
                  videoRefs.current[slide.id] = node;
                }}
                src={slide.videoUrl}
                poster={slide.posterUrl}
                muted
                loop={slides.length <= 1}
                playsInline
                disablePictureInPicture
                autoPlay={isActive && !introActive && !isPaused && isPageVisible}
                preload={isActive ? 'auto' : isUpcoming ? 'metadata' : 'none'}
                onLoadedData={() =>
                  setReadyVideos((prev) => (prev[slide.id] ? prev : { ...prev, [slide.id]: true }))
                }
                onCanPlay={() =>
                  setReadyVideos((prev) => (prev[slide.id] ? prev : { ...prev, [slide.id]: true }))
                }
                onEnded={() => {
                  if (
                    isActive &&
                    !introActive &&
                    !isPaused &&
                    slides.length > 1 &&
                    !advancingRef.current
                  ) {
                    advanceToIndex(safeIndex + 1, safeIndex === slides.length - 1);
                  }
                }}
                onError={() =>
                  setFailedVideos((prev) => ({
                    ...prev,
                    [slide.id]: true,
                  }))
                }
                className={`absolute inset-0 w-full h-full object-cover object-top transition-opacity duration-700 ease-out will-change-[opacity] ${
                  videoVisible ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}

            {/* Subtle lower scrim for clean text legibility while preserving full video brightness */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#241612]/62 via-[#241612]/12 to-transparent pointer-events-none" />
          </div>
        );
      })}

      {/* 6-second Cinematic Owner Introduction played strictly BEFORE the hero video */}
      <HeroOwnerIntro
        imageUrl={settings.ownerIntroImageUrl}
        active={showingOwnerIntro}
        cycleKey={cycleKey}
      />

      {/* Minimal editorial overlay */}
      {!showingOwnerIntro && (
        <div className="relative z-30 h-full max-w-7xl mx-auto px-5 sm:px-10 pb-16 sm:pb-16 flex flex-col justify-end pointer-events-none transition-opacity duration-700 opacity-100">
          <div className="max-w-lg text-[#FFF8EE] pointer-events-auto">
            <h1 className="font-serif text-[clamp(2.2rem,5vw,4rem)] font-bold leading-[1.06] tracking-[0.02em] text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.4)]">
              {activeSlide?.title}
            </h1>
            {activeSlide?.subtitle && (
              <p className="mt-1.5 text-[15px] sm:text-[17px] text-[#FAF0DF] font-medium leading-snug max-w-sm drop-shadow-[0_1px_6px_rgba(0,0,0,0.38)]">
                {activeSlide.subtitle}
              </p>
            )}
            <div className="mt-4 sm:mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('shop', { category: activeSlide?.ctaCategory || 'All' })}
                className="inline-flex items-center justify-center h-11 sm:h-12 px-7 rounded-full bg-[#FFE4D1] text-[#2A1813] text-[14.5px] sm:text-[15px] font-bold tracking-[0.04em] hover:bg-[#FFF5EE] active:scale-[0.985] transition-all cursor-pointer whitespace-nowrap shadow-[0_6px_18px_rgba(0,0,0,0.22)]"
              >
                {activeSlide?.ctaLabel || 'Explore'}
              </button>
              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                aria-label={isPaused ? 'Resume campaign video' : 'Pause campaign video'}
                className="inline-flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#2E1E19]/65 backdrop-blur-sm text-[#FFF7EC] border border-[#FFF7EC]/40 hover:bg-[#2E1E19]/85 active:scale-[0.98] transition-all cursor-pointer shrink-0 shadow-[0_4px_12px_rgba(0,0,0,0.2)]"
              >
                {isPaused ? (
                  <Play className="w-4 h-4 ml-0.5" fill="currentColor" />
                ) : (
                  <Pause className="w-4 h-4" fill="currentColor" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Controls & Slide Progress */}
      <div
        className={`absolute z-40 flex items-center gap-2.5 sm:gap-3 ${
          showingOwnerIntro
            ? 'bottom-2.5 right-2.5 sm:bottom-3.5 sm:right-4'
            : 'bottom-5 right-5 sm:bottom-6 sm:right-10'
        }`}
      >
        {showingOwnerIntro && (
          <button
            type="button"
            onClick={() => setIntroActive(false)}
            className="px-3 sm:px-3.5 h-7 sm:h-8 rounded-full bg-[#2A1419]/68 backdrop-blur-sm text-[#FFF4DE] border border-[#E8C57B]/50 text-[10.5px] sm:text-[11px] font-semibold tracking-[0.06em] uppercase hover:bg-[#2A1419]/88 cursor-pointer"
          >
            Skip Intro
          </button>
        )}
        {!showingOwnerIntro && (
          <>
            <div className="flex items-center gap-2">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => advanceToIndex(idx, false)}
                  aria-label={`View slide ${idx + 1}: ${s.title}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === safeIndex ? 'w-8 bg-[#FFE4D1]' : 'w-2.5 bg-[#FFF7EC]/50 hover:bg-[#FFF7EC]/80'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous campaign slide"
              className="hidden sm:flex w-10 h-10 rounded-full bg-[#2E1E19]/60 backdrop-blur-sm text-[#FFF7EC] border border-[#FFF7EC]/30 items-center justify-center hover:bg-[#2E1E19]/85 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next campaign slide"
              className="hidden sm:flex w-10 h-10 rounded-full bg-[#2E1E19]/60 backdrop-blur-sm text-[#FFF7EC] border border-[#FFF7EC]/30 items-center justify-center hover:bg-[#2E1E19]/85 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
    </section>
  );
}
