import type { CSSProperties } from 'react';
import {
  getFullJpgUrl,
  getFullUrl,
  getResponsiveJpgSrcSet,
  getResponsiveWebpSrcSet,
  handleImageFallback,
} from '../lib/imageUrl';

interface HeroOwnerIntroProps {
  imageUrl?: string | null;
  active: boolean;
  isFadingOut?: boolean;
  cycleKey: number;
}

// Restrained GPU-only ambient gold dust motes positioned away from the owner's face and title
const GOLDEN_PARTICLES: Array<{
  left: string;
  bottom: string;
  size: number;
  delay: string;
  dur: string;
  drift: string;
}> = [
  { left: '6%', bottom: '18%', size: 4, delay: '0.2s', dur: '4.6s', drift: '14px' },
  { left: '14%', bottom: '68%', size: 3.5, delay: '0.9s', dur: '5.0s', drift: '10px' },
  { left: '46%', bottom: '20%', size: 4, delay: '0.4s', dur: '4.5s', drift: '-12px' },
  { left: '53%', bottom: '74%', size: 3.5, delay: '1.1s', dur: '4.8s', drift: '12px' },
  { left: '68%', bottom: '14%', size: 4.5, delay: '0.5s', dur: '4.4s', drift: '15px' },
  { left: '84%', bottom: '28%', size: 3.5, delay: '0.8s', dur: '4.9s', drift: '-14px' },
  { left: '91%', bottom: '62%', size: 4, delay: '0.3s', dur: '4.3s', drift: '-10px' },
  { left: '22%', bottom: '12%', size: 3.5, delay: '1.3s', dur: '4.7s', drift: '12px' },
  { left: '78%', bottom: '78%', size: 3.5, delay: '1.0s', dur: '5.1s', drift: '-12px' },
  { left: '61%', bottom: '36%', size: 3, delay: '0.7s', dur: '4.6s', drift: '10px' },
];

/**
 * Exact 6-second cinematic Owner Introduction banner (Slide 1 of 4).
 * Stays mounted during crossfade so transitioning to/from Video 1 & Video 3 is seamless
 * with zero black screens, flashes, or abrupt snaps.
 * All existing VFX, light sweep, golden dust particles, grading, lighting, and caption are preserved.
 */
export function HeroOwnerIntro({
  imageUrl,
  active,
  isFadingOut = false,
  cycleKey,
}: HeroOwnerIntroProps) {
  if (!imageUrl) return null;

  const isVisible = active || isFadingOut;
  const webpSrcSet = getResponsiveWebpSrcSet(imageUrl, false);
  const jpgSrcSet = getResponsiveJpgSrcSet(imageUrl, false);
  const resolvedSrc = getFullUrl(imageUrl) || getFullJpgUrl(imageUrl);

  return (
    <div
      aria-label="Founder and Owner Introduction"
      aria-hidden={!active}
      className={`absolute inset-0 z-30 flex items-center justify-center pointer-events-none select-none transition-opacity duration-[900ms] ease-in-out will-change-[opacity] ${
        active ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {isVisible && (
        <div
          key={`owner-cinematic-${cycleKey}`}
          className="animate-owner-stage-6s relative h-full w-auto max-w-full aspect-[9/16] overflow-hidden bg-transparent shadow-[0_14px_38px_rgba(44,20,26,0.22)]"
        >
          {/* Supplied 9:16 portrait Owner Banner Photograph — edge-to-edge fill with no bars or gaps */}
          <picture className="animate-owner-photo-6s relative z-10 block w-full h-full">
            {webpSrcSet && (
              <source type="image/webp" srcSet={webpSrcSet} sizes="(max-width: 640px) 100vw, 480px" />
            )}
            {jpgSrcSet && (
              <source type="image/jpeg" srcSet={jpgSrcSet} sizes="(max-width: 640px) 100vw, 480px" />
            )}
            <img
              src={resolvedSrc}
              alt="Aprana Singh (B.A. L.L.B) — Founder & Owner of Drape N Grace"
              loading="eager"
              decoding="async"
              fetchPriority="high"
              onError={handleImageFallback(imageUrl, 'full')}
              className="w-full h-full object-cover object-center owner-banner-grade"
            />
          </picture>

          {/* Refined cinematic lighting, gentle warm key light, and subtle edge depth */}
          <div
            aria-hidden="true"
            className="absolute inset-0 z-20"
            style={{
              background:
                'radial-gradient(ellipse 68% 72% at 33% 44%, rgba(255, 232, 184, 0.1) 0%, rgba(255, 218, 160, 0.03) 48%, rgba(44, 16, 24, 0.22) 100%)',
            }}
          />

          {/* Subtle top-edge silk rim highlight for studio polish */}
          <div
            aria-hidden="true"
            className="absolute inset-0 z-20"
            style={{
              background:
                'linear-gradient(180deg, rgba(255, 244, 224, 0.1) 0%, rgba(255, 244, 224, 0) 18%, rgba(36, 14, 20, 0) 80%, rgba(36, 14, 20, 0.16) 100%)',
            }}
          />

          {/* Restrained diagonal champagne light sweep */}
          <div
            aria-hidden="true"
            className="animate-owner-gold-ray absolute inset-y-[-20%] left-0 w-[30%] z-30"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,232,178,0) 0%, rgba(255,236,188,0.22) 48%, rgba(255,249,228,0.34) 52%, rgba(255,224,154,0.12) 66%, rgba(255,232,178,0) 100%)',
            }}
          />

          {/* Subtle ambient golden dust sparkles */}
          <div aria-hidden="true" className="absolute inset-0 z-30 overflow-hidden">
            {GOLDEN_PARTICLES.map((p, i) => (
              <span
                key={i}
                className="animate-owner-particle absolute rounded-full"
                style={
                  {
                    left: p.left,
                    bottom: p.bottom,
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    background:
                      'radial-gradient(circle, rgba(255,249,224,0.95) 0%, rgba(244,204,116,0.68) 55%, rgba(212,158,64,0) 100%)',
                    boxShadow: '0 0 6px rgba(255,225,152,0.52)',
                    '--p-delay': p.delay,
                    '--p-dur': p.dur,
                    '--p-drift': p.drift,
                  } as CSSProperties
                }
              />
            ))}
          </div>

          {/* Compact bottom-left caption — never crowds the owner portrait or name typography */}
          <div className="absolute bottom-2.5 left-2.5 sm:bottom-3.5 sm:left-4 z-40">
            <div className="px-3 sm:px-4 py-1 rounded-full bg-[#2A1419]/64 backdrop-blur-xs border border-[#E8C57B]/50 text-[#FFF4DE] text-[10px] sm:text-[11.5px] font-semibold tracking-[0.15em] uppercase shadow-[0_4px_14px_rgba(32,12,18,0.28)]">
              Founder &amp; Owner · Drape N Grace
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
