import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useNetworkQuality } from '../hooks/useNetworkQuality';
import { OptimizedImage } from './OptimizedImage';
import { HeroOwnerIntro } from './HeroOwnerIntro';
import type { HeroSlide } from '../types/store';

// Fixed 4-slide sequence: OWNER IMAGE (0) -> VIDEO 1 (1) -> VIDEO 2 (2) -> VIDEO 3 (3) -> REPEAT
const SLIDE_DURATION_MS = 6000;
const CROSSFADE_DURATION_MS = 900;
const PRELOAD_VIDEO_DELAY_MS = 1000;
const FAILED_VIDEO_SKIP_MS = 500;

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
  const { allowVideoAutoplay, allowPrefetch, isPageVisible, isOnline } = useNetworkQuality();

  // Memoize sorted 3 campaign video slides in their exact original order
  const videoSlides = useMemo(
    () =>
      [...(settings.heroSlides || [])]
        .filter((s) => Boolean(s.videoUrl) || Boolean(s.posterUrl))
        .sort((a, b) => a.order - b.order)
        .slice(0, 3),
    [settings.heroSlides]
  );

  const hasOwnerIntro = Boolean(settings.ownerIntroImageUrl);
  // Total slots: if owner photo exists -> 4 slots [Owner, Video 1, Video 2, Video 3]; otherwise [Video 1, Video 2, Video 3]
  const totalSlots = hasOwnerIntro ? videoSlides.length + 1 : videoSlides.length;

  const [activeSlot, setActiveSlot] = useState(0);
  const [prevSlot, setPrevSlot] = useState<number | null>(null);
  const [cycleKey, setCycleKey] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedVideos, setFailedVideos] = useState<Record<string, boolean>>({});
  const [readyVideos, setReadyVideos] = useState<Record<string, boolean>>({});
  // Persist mounted video indices once preloaded so loops play instantly from cache with zero re-downloads
  const [mountedVideoIndices, setMountedVideoIndices] = useState<Record<number, boolean>>({});

  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const wasOnlineRef = useRef(isOnline);

  // Guard activeSlot if slide list shrinks dynamically
  useEffect(() => {
    if (totalSlots > 0 && activeSlot >= totalSlots) {
      setActiveSlot(0);
      setPrevSlot(null);
    }
  }, [totalSlots, activeSlot]);

  // Recover failed videos automatically when network connectivity returns
  useEffect(() => {
    if (!wasOnlineRef.current && isOnline) {
      setFailedVideos({});
    }
    wasOnlineRef.current = isOnline;
  }, [isOnline]);

  // If video autoplay becomes disabled (e.g. Data Saver), release mounted decoders cleanly
  useEffect(() => {
    if (!allowVideoAutoplay) {
      setMountedVideoIndices({});
      setReadyVideos({});
    }
  }, [allowVideoAutoplay]);

  const isOwnerActive = hasOwnerIntro && activeSlot === 0;
  const wasOwnerOutgoing = hasOwnerIntro && prevSlot === 0 && activeSlot !== 0;

  // Map current/previous slot index to videoSlides index (-1 means owner slot)
  const activeVideoIdx = hasOwnerIntro ? activeSlot - 1 : activeSlot;
  const prevVideoIdx =
    prevSlot === null ? -1 : hasOwnerIntro ? prevSlot - 1 : prevSlot;
  const activeSlide = activeVideoIdx >= 0 ? videoSlides[activeVideoIdx] : videoSlides[0];
  const nextVideoIdx =
    videoSlides.length === 0
      ? -1
      : activeVideoIdx < 0
        ? 0
        : activeVideoIdx + 1 < videoSlides.length
          ? activeVideoIdx + 1
          : -1;

  // Single centralized transition helper with clean outgoing release
  const goToSlot = useCallback(
    (targetSlot: number) => {
      if (totalSlots <= 0) return;
      const bounded = ((targetSlot % totalSlots) + totalSlots) % totalSlots;
      setActiveSlot((current) => {
        if (bounded === current) return current;
        setPrevSlot(current);
        if (hasOwnerIntro && bounded === 0) {
          setCycleKey((k) => k + 1);
        }
        return bounded;
      });
    },
    [totalSlots, hasOwnerIntro]
  );

  // Release outgoing slide strictly AFTER the 900ms crossfade finishes
  useEffect(() => {
    if (prevSlot === null) return;
    const outgoingVideoIdx = hasOwnerIntro ? prevSlot - 1 : prevSlot;
    const outgoingSlideId = outgoingVideoIdx >= 0 ? videoSlides[outgoingVideoIdx]?.id : null;
    const timer = window.setTimeout(() => {
      if (outgoingSlideId) {
        const el = videoRefs.current[outgoingSlideId];
        if (el) {
          el.pause();
          try {
            el.currentTime = 0;
          } catch {
            // ignore seek error before metadata loads
          }
        }
      }
      setPrevSlot(null);
    }, CROSSFADE_DURATION_MS + 60);
    return () => window.clearTimeout(timer);
  }, [prevSlot, hasOwnerIntro, videoSlides]);

  // Smart progressive video mounting & preloading (never downloads all 3 large videos at once)
  useEffect(() => {
    if (!allowVideoAutoplay || !isOnline || videoSlides.length === 0) return;

    // Immediately mount the active video slide so it starts playing without delay
    if (activeVideoIdx >= 0 && videoSlides[activeVideoIdx]?.videoUrl && !failedVideos[videoSlides[activeVideoIdx].id]) {
      setMountedVideoIndices((prev) => (prev[activeVideoIdx] ? prev : { ...prev, [activeVideoIdx]: true }));
    }

    // Defer preloading only the SINGLE next video (after Owner Image settles or active video starts)
    if (nextVideoIdx < 0 || !isPageVisible || isPaused) return;
    const nextSlide = videoSlides[nextVideoIdx];
    if (!nextSlide?.videoUrl || failedVideos[nextSlide.id] || mountedVideoIndices[nextVideoIdx]) {
      return;
    }

    // On slow connections, only preload Video 1 right before it plays (not extra background videos)
    if (!allowPrefetch && activeVideoIdx >= 0) return;

    const timer = window.setTimeout(() => {
      setMountedVideoIndices((prev) => (prev[nextVideoIdx] ? prev : { ...prev, [nextVideoIdx]: true }));
    }, PRELOAD_VIDEO_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [
    allowVideoAutoplay,
    allowPrefetch,
    isOnline,
    isPageVisible,
    isPaused,
    activeVideoIdx,
    nextVideoIdx,
    videoSlides,
    failedVideos,
    mountedVideoIndices,
  ]);

  // Single deterministic 6-second slideshow timer — Owner (6s) -> Video 1 (6s) -> Video 2 (6s) -> Video 3 (6s) -> Repeat
  useEffect(() => {
    if (isPaused || !isPageVisible || totalSlots <= 1) return;

    const activeVideo = activeVideoIdx >= 0 ? videoSlides[activeVideoIdx] : null;
    const activeVideoFailed = Boolean(activeVideo && failedVideos[activeVideo.id]);
    const allVideosFailed =
      videoSlides.length > 0 && videoSlides.every((s) => !s.videoUrl || Boolean(failedVideos[s.id]));

    // If a single video failed to load while online, gracefully skip past it without stalling.
    // If all videos failed (e.g. offline), hold each poster cleanly for the standard 6s cycle.
    const delayMs =
      activeVideoFailed && !allVideosFailed && isOnline ? FAILED_VIDEO_SKIP_MS : SLIDE_DURATION_MS;

    const timer = window.setTimeout(() => {
      goToSlot(activeSlot + 1);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    activeSlot,
    activeVideoIdx,
    isPaused,
    isPageVisible,
    isOnline,
    totalSlots,
    videoSlides,
    failedVideos,
    goToSlot,
  ]);

  // Synchronized playback controller: guarantees ONLY the active video plays and restarts cleanly from 0
  useEffect(() => {
    videoSlides.forEach((slide, idx) => {
      const el = videoRefs.current[slide.id];
      if (!el) return;

      const shouldPlay =
        idx === activeVideoIdx &&
        !isOwnerActive &&
        !isPaused &&
        isPageVisible &&
        allowVideoAutoplay &&
        isOnline &&
        !failedVideos[slide.id];

      if (shouldPlay) {
        el.muted = true;
        el.defaultMuted = true;
        // Re-check readyState immediately so cached videos reveal without waiting for another event
        if (el.readyState >= 2) {
          setReadyVideos((prev) => (prev[slide.id] ? prev : { ...prev, [slide.id]: true }));
        }
        // Start from the beginning when newly entering this slide (not when resuming from pause)
        if (idx !== prevVideoIdx && el.ended) {
          try {
            el.currentTime = 0;
          } catch {
            // ignore
          }
        }
        const playPromise = el.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch((err) => {
            // Retry once if interrupted by a quick transition/AbortError
            if (err?.name === 'AbortError' && el.isConnected) {
              window.setTimeout(() => {
                if (!el.paused) return;
                el.play().catch(() => {
                  // Autoplay blocked by browser policy; crisp WebP poster remains seamlessly visible
                });
              }, 120);
            }
          });
        }
      } else if (idx !== prevVideoIdx) {
        el.pause();
        // Pre-rewind inactive slides so next activation starts cleanly at frame 0
        if (el.currentTime > 0 && idx !== activeVideoIdx) {
          try {
            el.currentTime = 0;
          } catch {
            // ignore
          }
        }
      }
    });
  }, [
    activeVideoIdx,
    prevVideoIdx,
    isOwnerActive,
    isPaused,
    isPageVisible,
    allowVideoAutoplay,
    isOnline,
    failedVideos,
    mountedVideoIndices,
    videoSlides,
  ]);

  // Clean up all video elements on unmount to prevent leaked hardware decoders on mobile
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

  if (videoSlides.length === 0) return null;

  const markVideoReady = (slideId: string) => {
    setReadyVideos((prev) => (prev[slideId] ? prev : { ...prev, [slideId]: true }));
  };

  const handleVideoError = (slideId: string) => {
    setFailedVideos((prev) => (prev[slideId] ? prev : { ...prev, [slideId]: true }));
    setReadyVideos((prev) => (prev[slideId] ? { ...prev, [slideId]: false } : prev));
  };

  const goPrev = () => goToSlot(activeSlot - 1);
  const goNext = () => goToSlot(activeSlot + 1);

  return (
    <section
      aria-label="Featured campaign showcase"
      className={
        isOwnerActive
          ? 'relative w-full aspect-[9/16] sm:w-[calc(min(86vh,780px)*9/16)] sm:max-w-full sm:h-[min(86vh,780px)] mx-auto bg-transparent overflow-hidden'
          : 'relative w-full h-[64vh] min-h-[380px] sm:h-[68vh] sm:min-h-[440px] max-h-[760px] bg-[#2F221D] overflow-hidden'
      }
    >
      {/* Slides 2, 3, 4: Three campaign videos with crisp WebP posters underneath */}
      {videoSlides.map((slide, idx) => {
        const isActiveVideo = !isOwnerActive && idx === activeVideoIdx;
        const isOutgoingVideo = idx === prevVideoIdx && idx !== activeVideoIdx;
        const isBackgroundDuringOwner = isOwnerActive && idx === 0;
        const isUpcomingVideo = idx === nextVideoIdx;
        const canStreamVideo =
          allowVideoAutoplay && Boolean(slide.videoUrl) && !failedVideos[slide.id];
        const shouldMountVideo = canStreamVideo && Boolean(mountedVideoIndices[idx]);
        const videoReady = Boolean(readyVideos[slide.id]);
        const videoVisible = shouldMountVideo && videoReady && !isOwnerActive;

        // Layer ordering ensures outgoing slide stays solid underneath incoming 900ms crossfade
        const layerClasses = isActiveVideo
          ? 'opacity-100 z-20'
          : isOutgoingVideo
            ? 'opacity-100 z-10 pointer-events-none'
            : isBackgroundDuringOwner
              ? 'opacity-100 z-10 pointer-events-none'
              : 'opacity-0 z-0 pointer-events-none';

        return (
          <div
            key={slide.id}
            aria-hidden={!isActiveVideo}
            className={`absolute inset-0 transition-opacity duration-[900ms] ease-in-out will-change-[opacity] ${layerClasses}`}
          >
            {/* Always render crisp WebP/JPG poster underneath to prevent black frames or blank flashes */}
            <SlidePoster
              slide={slide}
              priority={idx === 0}
              animateFallback={(!canStreamVideo || !videoReady) && isActiveVideo}
            />

            {/* Persistent muted inline HTML5 video — faststart H.264 MP4, cached across loops */}
            {shouldMountVideo && (
              <video
                ref={(node) => {
                  if (node) {
                    node.defaultMuted = true;
                    node.muted = true;
                    node.setAttribute('webkit-playsinline', 'true');
                  }
                  videoRefs.current[slide.id] = node;
                }}
                src={slide.videoUrl}
                poster={slide.posterUrl}
                muted
                playsInline
                loop
                disablePictureInPicture
                preload={
                  isActiveVideo || (isUpcomingVideo && (allowPrefetch || isOwnerActive))
                    ? 'auto'
                    : 'metadata'
                }
                onLoadedData={() => markVideoReady(slide.id)}
                onCanPlay={() => markVideoReady(slide.id)}
                onPlaying={() => markVideoReady(slide.id)}
                onError={() => handleVideoError(slide.id)}
                className={`absolute inset-0 w-full h-full object-cover object-top transition-opacity duration-500 ease-out will-change-[opacity] ${
                  videoVisible ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}

            {/* Subtle lower scrim for clean text legibility while preserving full video brightness */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#241612]/62 via-[#241612]/12 to-transparent pointer-events-none" />
          </div>
        );
      })}

      {/* Slide 1: 6-second Cinematic Owner Introduction with seamless 900ms crossfade */}
      <HeroOwnerIntro
        imageUrl={settings.ownerIntroImageUrl}
        active={isOwnerActive}
        isFadingOut={wasOwnerOutgoing}
        cycleKey={cycleKey}
      />

      {/* Minimal editorial overlay (hidden while Owner Image displays, fades smoothly on video slides) */}
      {!isOwnerActive && (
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
          isOwnerActive
            ? 'bottom-2.5 right-2.5 sm:bottom-3.5 sm:right-4'
            : 'bottom-5 right-5 sm:bottom-6 sm:right-10'
        }`}
      >
        {isOwnerActive && (
          <button
            type="button"
            onClick={() => goToSlot(1)}
            className="px-3 sm:px-3.5 h-7 sm:h-8 rounded-full bg-[#2A1419]/68 backdrop-blur-sm text-[#FFF4DE] border border-[#E8C57B]/50 text-[10.5px] sm:text-[11px] font-semibold tracking-[0.06em] uppercase hover:bg-[#2A1419]/88 cursor-pointer"
          >
            Skip Intro
          </button>
        )}
        {!isOwnerActive && (
          <>
            <div className="flex items-center gap-2">
              {videoSlides.map((s, idx) => {
                const targetSlot = hasOwnerIntro ? idx + 1 : idx;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => goToSlot(targetSlot)}
                    aria-label={`View slide ${idx + 1}: ${s.title}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === activeVideoIdx
                        ? 'w-8 bg-[#FFE4D1]'
                        : 'w-2.5 bg-[#FFF7EC]/50 hover:bg-[#FFF7EC]/80'
                    }`}
                  />
                );
              })}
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
