import type { SyntheticEvent } from 'react';
import manifest from '../data/imageManifest.json';

const OPTIMIZED_STEMS = new Set<string>(manifest.stems);
const LOGO_ORIGINAL = '/assets/aistudio/1797762319933_dca60692.png';
const LOGO_OPT_PNG = '/assets/opt/logo-256.png';
const LOGO_OPT_WEBP = '/assets/opt/logo-256.webp';

// Inline lightweight dusty-blush SVG placeholder (never substitutes another product's photo)
export const IMAGE_FALLBACK_PLACEHOLDER =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" fill="none">' +
      '<rect width="300" height="400" fill="#F7EAEA"/>' +
      '<circle cx="150" cy="184" r="28" stroke="#CE9FA1" stroke-width="2"/>' +
      '<path d="M138 194l10-12 8 9 7-6 11 9" stroke="#B68285" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<text x="150" y="238" text-anchor="middle" fill="#6B4649" font-family="Georgia,serif" font-size="13">DRAPE N GRACE</text>' +
    '</svg>'
  );

const failedUrlLog = new Set<string>();

export function getFailedImageUrls(): string[] {
  return Array.from(failedUrlLog);
}

function recordFailedUrl(url: string) {
  if (!url || url.startsWith('data:')) return;
  if (!failedUrlLog.has(url)) {
    failedUrlLog.add(url);
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('[image-delivery] Failed to load:', url);
    }
  }
}

export function extractAssetStem(url?: string | null): string | null {
  if (!url) return null;
  const match = /^\/assets\/aistudio\/([a-zA-Z0-9_.-]+)\.(?:png|jpg|jpeg|webp|avif)$/i.exec(url.trim());
  if (!match) return null;
  return match[1];
}

export function isOptimizedLocalAsset(url?: string | null): boolean {
  const stem = extractAssetStem(url);
  return Boolean(stem && OPTIMIZED_STEMS.has(stem));
}

export function getLogoWebpUrl(url?: string | null): string {
  if (!url) return LOGO_OPT_WEBP;
  if (url === LOGO_ORIGINAL) return LOGO_OPT_WEBP;
  return url;
}

export function getLogoFallbackUrl(url?: string | null): string {
  if (!url) return LOGO_OPT_PNG;
  if (url === LOGO_ORIGINAL) return LOGO_OPT_PNG;
  return url;
}

/**
 * 360px compact WebP (avg ~21 KB) for mobile product cards and 2G/3G connections.
 */
export function getXsUrl(url?: string | null): string {
  if (!url) return '';
  if (url === LOGO_ORIGINAL) return LOGO_OPT_WEBP;
  const stem = extractAssetStem(url);
  if (stem && OPTIMIZED_STEMS.has(stem)) {
    return `/assets/opt/xs/${stem}.webp`;
  }
  return url;
}

/**
 * 360px JPEG fallback (avg ~30 KB) for browsers without WebP support.
 */
export function getXsJpgUrl(url?: string | null): string {
  if (!url) return '';
  if (url === LOGO_ORIGINAL) return LOGO_OPT_PNG;
  const stem = extractAssetStem(url);
  if (stem && OPTIMIZED_STEMS.has(stem)) {
    return `/assets/opt/xs/${stem}.jpg`;
  }
  return url;
}

/**
 * 600px WebP thumbnail (avg ~50 KB) for desktop cards, search results, category avatars, and PDP thumbs.
 */
export function getThumbUrl(url?: string | null): string {
  if (!url) return '';
  if (url === LOGO_ORIGINAL) return LOGO_OPT_WEBP;
  const stem = extractAssetStem(url);
  if (stem && OPTIMIZED_STEMS.has(stem)) {
    return `/assets/opt/thumb/${stem}.webp`;
  }
  return url;
}

/**
 * 600px JPEG fallback (avg ~73 KB).
 */
export function getThumbJpgUrl(url?: string | null): string {
  if (!url) return '';
  if (url === LOGO_ORIGINAL) return LOGO_OPT_PNG;
  const stem = extractAssetStem(url);
  if (stem && OPTIMIZED_STEMS.has(stem)) {
    return `/assets/opt/thumb/${stem}.jpg`;
  }
  return url;
}

/**
 * 1200px WebP image (avg ~136 KB) for product detail main view, hero posters, banners, and quick view.
 */
export function getFullUrl(url?: string | null): string {
  if (!url) return '';
  if (url === LOGO_ORIGINAL) return LOGO_OPT_WEBP;
  const stem = extractAssetStem(url);
  if (stem && OPTIMIZED_STEMS.has(stem)) {
    return `/assets/opt/full/${stem}.webp`;
  }
  return url;
}

/**
 * 1200px JPEG fallback (avg ~210 KB).
 */
export function getFullJpgUrl(url?: string | null): string {
  if (!url) return '';
  if (url === LOGO_ORIGINAL) return LOGO_OPT_PNG;
  const stem = extractAssetStem(url);
  if (stem && OPTIMIZED_STEMS.has(stem)) {
    return `/assets/opt/full/${stem}.jpg`;
  }
  return url;
}

/**
 * Responsive WebP and JPEG srcSet strings for <picture> elements.
 */
export function getResponsiveWebpSrcSet(url?: string | null, compactOnly = false): string | undefined {
  const stem = extractAssetStem(url);
  if (!stem || !OPTIMIZED_STEMS.has(stem)) return undefined;
  if (compactOnly) {
    return `/assets/opt/xs/${stem}.webp 360w, /assets/opt/thumb/${stem}.webp 600w`;
  }
  return `/assets/opt/xs/${stem}.webp 360w, /assets/opt/thumb/${stem}.webp 600w, /assets/opt/full/${stem}.webp 1200w`;
}

export function getResponsiveJpgSrcSet(url?: string | null, compactOnly = false): string | undefined {
  const stem = extractAssetStem(url);
  if (!stem || !OPTIMIZED_STEMS.has(stem)) return undefined;
  if (compactOnly) {
    return `/assets/opt/xs/${stem}.jpg 360w, /assets/opt/thumb/${stem}.jpg 600w`;
  }
  return `/assets/opt/xs/${stem}.jpg 360w, /assets/opt/thumb/${stem}.jpg 600w, /assets/opt/full/${stem}.jpg 1200w`;
}

/**
 * Backward-compatible alias returning the WebP responsive srcSet.
 */
export function getResponsiveSrcSet(url?: string | null): string | undefined {
  return getResponsiveWebpSrcSet(url, false);
}

/**
 * Untouched original asset URL (loaded ONLY on zoom request or final fallback).
 */
export function getOriginalUrl(url?: string | null): string {
  return url || '';
}

/**
 * Bounded multi-stage fallback error handler:
 * Step 1: retry once with a short backoff via JPEG derivative (for WebP failures or transient hiccups)
 * Step 2: fall back to the untouched original asset URL
 * Step 3: display clean inline dusty-blush SVG placeholder (never broken icon, never wrong product photo)
 */
export function handleImageFallback(originalUrl: string, variant: 'xs' | 'thumb' | 'full' = 'thumb') {
  return (e: SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    const step = Number(img.dataset.fallbackStep || '0');
    const failedSrc = img.currentSrc || img.src;

    if (step === 0) {
      img.dataset.fallbackStep = '1';
      img.removeAttribute('srcset');
      const jpegFallback =
        originalUrl === LOGO_ORIGINAL
          ? LOGO_OPT_PNG
          : variant === 'xs'
          ? getXsJpgUrl(originalUrl)
          : variant === 'full'
          ? getFullJpgUrl(originalUrl)
          : getThumbJpgUrl(originalUrl);
      if (jpegFallback && jpegFallback !== failedSrc) {
        img.src = jpegFallback;
        return;
      }
    }

    if (step <= 1 && originalUrl) {
      img.dataset.fallbackStep = '2';
      img.removeAttribute('srcset');
      if (originalUrl !== failedSrc) {
        window.setTimeout(() => {
          img.src = originalUrl;
        }, 180);
        return;
      }
    }

    if (step <= 2) {
      img.dataset.fallbackStep = '3';
      img.removeAttribute('srcset');
      recordFailedUrl(originalUrl || failedSrc);
      img.src = IMAGE_FALLBACK_PLACEHOLDER;
    }
  };
}
