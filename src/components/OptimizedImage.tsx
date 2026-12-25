import { useEffect, useRef, useState } from 'react';
import {
  getFullJpgUrl,
  getFullUrl,
  getResponsiveJpgSrcSet,
  getResponsiveWebpSrcSet,
  getThumbJpgUrl,
  getThumbUrl,
  getXsJpgUrl,
  getXsUrl,
  handleImageFallback,
} from '../lib/imageUrl';

// Tracks image URLs already loaded in this session so revisits & gallery switches render immediately
const loadedImageCache = new Set<string>();

interface OptimizedImageProps {
  src: string;
  alt: string;
  variant?: 'xs' | 'thumb' | 'full';
  sizes?: string;
  compactOnly?: boolean;
  priority?: boolean;
  className?: string;
  onClick?: () => void;
}

/**
 * Progressive <picture> renderer serving multi-resolution WebP with JPEG fallback,
 * explicit priority hints, cached-revisit instant display, and zero broken-image icons.
 */
export function OptimizedImage({
  src,
  alt,
  variant = 'thumb',
  sizes,
  compactOnly = false,
  priority = false,
  className = '',
  onClick,
}: OptimizedImageProps) {
  const cacheKey = `${variant}:${src}`;
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState<boolean>(() => priority || loadedImageCache.has(cacheKey));

  useEffect(() => {
    if (priority || loadedImageCache.has(cacheKey)) {
      setLoaded(true);
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      loadedImageCache.add(cacheKey);
      setLoaded(true);
      return;
    }
    setLoaded(false);
  }, [cacheKey, priority]);

  const webpSrcSet =
    variant === 'full' ? getResponsiveWebpSrcSet(src, false) : getResponsiveWebpSrcSet(src, compactOnly);
  const jpgSrcSet =
    variant === 'full' ? getResponsiveJpgSrcSet(src, false) : getResponsiveJpgSrcSet(src, compactOnly);

  const fallbackSrc =
    variant === 'xs'
      ? getXsJpgUrl(src)
      : variant === 'full'
      ? getFullJpgUrl(src)
      : getThumbJpgUrl(src);

  const webpSrc =
    variant === 'xs'
      ? getXsUrl(src)
      : variant === 'full'
      ? getFullUrl(src)
      : getThumbUrl(src);

  return (
    <picture className="block w-full h-full">
      {webpSrcSet && <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />}
      {!webpSrcSet && webpSrc !== fallbackSrc && <source type="image/webp" srcSet={webpSrc} />}
      {jpgSrcSet && <source type="image/jpeg" srcSet={jpgSrcSet} sizes={sizes} />}
      <img
        ref={imgRef}
        src={fallbackSrc || src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        onLoad={() => {
          loadedImageCache.add(cacheKey);
          setLoaded(true);
        }}
        onError={(e) => {
          setLoaded(true);
          handleImageFallback(src, variant)(e);
        }}
        onClick={onClick}
        className={`${className} transition-opacity duration-300 ${loaded || priority ? 'opacity-100' : 'opacity-90'}`}
      />
    </picture>
  );
}
