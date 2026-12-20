import { useEffect, useRef, useState } from 'react';
import { Pause, Play, ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function HeroVideoSlider() {
  const { settings, navigate } = useStore();
  const slides = [...(settings.heroSlides || [])]
    .sort((a, b) => a.order - b.order)
    .slice(0, 3);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedVideos, setFailedVideos] = useState<Record<string, boolean>>({});
  const [readyVideos, setReadyVideos] = useState<Record<string, boolean>>({});
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  const activeSlide = slides[activeIndex];
  const activeHasVideo = Boolean(activeSlide?.videoUrl) && !failedVideos[activeSlide?.id || ''];

  // Fallback timer for poster-only slides or if autoplay/ended doesn't fire
  useEffect(() => {
    if (isPaused || slides.length <= 1) return;
    const baseSec = Math.max(5, activeSlide?.durationSec || 8);
    // Give live videos extra buffer so `onEnded` triggers smoothly at natural completion
    const ms = activeHasVideo ? (baseSec + 6) * 1000 : baseSec * 1000;
    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [activeIndex, isPaused, slides.length, activeSlide?.durationSec, activeHasVideo]);

  // Smoothly play active video & pause inactive ones; reset finished videos only after crossfade completes
  useEffect(() => {
    const resetTimers: number[] = [];
    slides.forEach((slide, idx) => {
      const el = videoRefs.current[slide.id];
      if (!el) return;
      if (idx === activeIndex && !isPaused) {
        if (el.ended) {
          try {
            el.currentTime = 0;
          } catch {
            // ignore seek error before metadata loads
          }
        }
        const playPromise = el.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Autoplay blocked by browser policy; poster remains visible smoothly
          });
        }
      } else {
        el.pause();
        if (idx !== activeIndex) {
          const t = window.setTimeout(() => {
            try {
              el.currentTime = 0;
            } catch {
              // ignore
            }
          }, 1050);
          resetTimers.push(t);
        }
      }
    });
    return () => resetTimers.forEach((id) => window.clearTimeout(id));
  }, [activeIndex, isPaused, slides]);

  if (slides.length === 0) return null;

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % slides.length);

  return (
    <section
      aria-label="Featured campaign showcase"
      className="relative w-full h-[68vh] min-h-[440px] max-h-[760px] bg-[#2F221D] overflow-hidden"
    >
      {slides.map((slide, idx) => {
        const isActive = idx === activeIndex;
        const isNext = idx === (activeIndex + 1) % slides.length;
        const shouldMountVideo = Boolean(slide.videoUrl) && !failedVideos[slide.id] && (isActive || isNext);
        const videoVisible = shouldMountVideo && Boolean(readyVideos[slide.id]);

        return (
          <div
            key={slide.id}
            aria-hidden={!isActive}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out will-change-[opacity] ${
              isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
          >
            {/* Always render sharp poster image first for instant low-internet display */}
            <img
              src={slide.posterUrl}
              alt={slide.title}
              loading={idx === 0 ? 'eager' : 'lazy'}
              decoding="async"
              className={`w-full h-full object-cover object-top ${
                !slide.videoUrl || failedVideos[slide.id] ? (isActive ? 'animate-hero-kenburns' : '') : ''
              }`}
            />

            {/* Progressive video loading: active buffers smoothly, next preloads metadata lazily */}
            {shouldMountVideo && (
              <video
                ref={(node) => {
                  videoRefs.current[slide.id] = node;
                }}
                src={slide.videoUrl}
                poster={slide.posterUrl}
                muted
                loop={slides.length <= 1}
                playsInline
                autoPlay={isActive && !isPaused}
                preload={isActive ? 'auto' : 'metadata'}
                onCanPlay={() =>
                  setReadyVideos((prev) => (prev[slide.id] ? prev : { ...prev, [slide.id]: true }))
                }
                onEnded={() => {
                  if (isActive && !isPaused && slides.length > 1) {
                    setActiveIndex((prev) => (prev + 1) % slides.length);
                  }
                }}
                onError={() =>
                  setFailedVideos((prev) => ({
                    ...prev,
                    [slide.id]: true,
                  }))
                }
                className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-out ${
                  videoVisible ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}

            {/* Subtle lower scrim so hero videos remain bright and unobstructed */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#241612]/62 via-[#241612]/12 to-transparent pointer-events-none" />
          </div>
        );
      })}

      {/* Minimal editorial overlay — keeps video as the primary visual focus */}
      <div className="relative z-20 h-full max-w-7xl mx-auto px-5 sm:px-10 pb-16 sm:pb-16 flex flex-col justify-end pointer-events-none">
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
              {isPaused ? <Play className="w-4 h-4 ml-0.5" fill="currentColor" /> : <Pause className="w-4 h-4" fill="currentColor" />}
            </button>
          </div>
        </div>
      </div>

      {/* Controls & Slide Progress positioned cleanly apart from overlay buttons */}
      <div className="absolute z-20 bottom-5 right-5 sm:bottom-6 sm:right-10 flex items-center gap-3">
        <div className="flex items-center gap-2">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`View slide ${idx + 1}: ${s.title}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === activeIndex ? 'w-8 bg-[#FFE4D1]' : 'w-2.5 bg-[#FFF7EC]/50 hover:bg-[#FFF7EC]/80'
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
      </div>
    </section>
  );
}
