import { memo, useCallback, useState } from 'react';
import { Eye, Heart, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateDiscountPercent, formatINR } from '../lib/format';
import { getFullUrl } from '../lib/imageUrl';
import { useNetworkQuality } from '../hooks/useNetworkQuality';
import { OptimizedImage } from './OptimizedImage';
import type { Product } from '../types/store';

const prefetchedFullUrls = new Set<string>();

interface ProductCardProps {
  product: Product;
  priority?: boolean;
}

export const ProductCard = memo(function ProductCard({ product, priority = false }: ProductCardProps) {
  const { navigate, isWishlisted, toggleWishlist, setQuickViewProduct, addToCart, openBuyNowModal } = useStore();
  const { allowPrefetch, preferCompactImages } = useNetworkQuality();
  const [hovered, setHovered] = useState(false);

  const warmPrimaryImage = useCallback(() => {
    if (!allowPrefetch) return;
    const url = getFullUrl(product.primaryImage);
    if (!url || prefetchedFullUrls.has(url)) return;
    prefetchedFullUrls.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  }, [allowPrefetch, product.primaryImage]);

  const wishlisted = isWishlisted(product.id);
  const secondaryImage = product.images[1] || product.primaryImage;
  const activeOriginal =
    hovered && allowPrefetch && secondaryImage !== product.primaryImage
      ? secondaryImage
      : product.primaryImage;
  const altText = product.imageAlt || `${product.name} — DRAPE N GRACE`;

  const discountPct = calculateDiscountPercent(product.originalPrice, product.sellingPrice);
  const savings =
    product.originalPrice && product.originalPrice > product.sellingPrice && product.sellingPrice > 0
      ? Math.round(product.originalPrice - product.sellingPrice)
      : null;

  const isPricePending = Boolean(product.pricePending) || product.sellingPrice <= 0;
  const isSizePending = Boolean(product.sizePending) || product.sizes.length === 0;
  const canPurchase = product.available && product.stock > 0 && !isPricePending && !isSizePending;

  return (
    <article
      className="group flex flex-col h-full transition-transform duration-300 ease-out hover:-translate-y-1"
      onMouseEnter={() => {
        setHovered(true);
        warmPrimaryImage();
      }}
      onFocus={warmPrimaryImage}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Unified luxury card frame with darker peach-pink / blush-pink bottom info panel */}
      <div className="flex flex-col h-full rounded-2xl overflow-hidden border border-[#D4A1A7] shadow-[0_10px_26px_rgba(128,74,84,0.16)] hover:shadow-[0_16px_34px_rgba(128,74,84,0.24)] transition-shadow duration-300 bg-[#EBC0C3]">
        {/* Crisp portrait image frame (zero CLS via explicit aspect-[3/4]) */}
        <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#FAF2F2]">
          <button
            type="button"
            onClick={() => navigate('product', { productId: product.id })}
            aria-label={`View ${product.name}`}
            className="w-full h-full block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A2B2C]"
          >
            <OptimizedImage
              src={activeOriginal}
              alt={altText}
              variant={preferCompactImages ? 'xs' : 'thumb'}
              compactOnly={preferCompactImages}
              sizes="(max-width: 640px) 46vw, (max-width: 1024px) 45vw, 31vw"
              priority={priority}
              className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.035]"
            />
          </button>

          {/* Interactive Wishlist & Quick View buttons */}
          <div className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 flex flex-col gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer shadow-sm ${
                wishlisted
                  ? 'bg-[#4A2B2C] text-[#FBECEF] border border-[#FBECEF]/45'
                  : 'bg-[#FBECEF]/92 text-[#2A1813] border border-[#D7AEB5]/70 hover:bg-[#FFFFFF]'
              }`}
            >
              <Heart className="w-4 h-4" fill={wishlisted ? 'currentColor' : 'none'} strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => setQuickViewProduct(product)}
              aria-label={`Quick view ${product.name}`}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#FBECEF]/92 text-[#2A1813] border border-[#D7AEB5]/70 hover:bg-[#FFFFFF] backdrop-blur-sm flex items-center justify-center transition-colors cursor-pointer shadow-sm"
            >
              <Eye className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Refined Darker Peach-Pink / Blush-Pink Information Panel */}
        <div className="dusty-rose-panel flex-1 flex flex-col px-3.5 sm:px-5 pt-4 sm:pt-5 pb-4 sm:pb-5 border-t border-[#DDAEB0]/85">
          <p className="relative z-10 text-[12.5px] sm:text-[14px] font-semibold text-[#452425] tracking-[0.03em] tabular-nums mb-1 line-clamp-1">
            {product.sku} <span aria-hidden="true">·</span> {product.productType || product.category}
          </p>

          <button
            type="button"
            onClick={() => navigate('product', { productId: product.id })}
            className="relative z-10 text-left cursor-pointer focus-visible:outline-none focus-visible:underline"
          >
            <h3 className="font-serif text-[21px] sm:text-[25px] font-bold text-[#1D0F0C] leading-[1.15] tracking-[0.008em] line-clamp-2 group-hover:underline decoration-[#452425]/70 underline-offset-4">
              {product.name}
            </h3>
          </button>

          {/* Compact one-line visual highlight for quick scanning on desktop */}
          {product.colors[0] && (
            <p className="relative z-10 hidden sm:block mt-1 text-[13.5px] font-medium text-[#3B2123] line-clamp-1">
              {product.colors[0]}
              {product.subcategories?.[0] ? ` · ${product.subcategories[0]}` : ''}
            </p>
          )}

          {/* Premium Price, Size & Discount Summary */}
          <div className="relative z-10 mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
            {isPricePending ? (
              <>
                <span className="text-[15px] sm:text-[16.5px] font-bold text-[#452425] tracking-[0.015em]">
                  Price Pending
                </span>
                <span className="text-[12.5px] sm:text-[13.5px] font-semibold text-[#4E2F31]">
                  · Size Pending
                </span>
              </>
            ) : (
              <>
                <span className="text-[19px] sm:text-[22px] font-bold text-[#180C09] tracking-[0.01em]">
                  {formatINR(product.sellingPrice)}
                </span>
                {!isSizePending && product.sizes[0] && (
                  <span className="text-[12.5px] sm:text-[13.5px] font-bold text-[#452425] tracking-[0.02em]">
                    · {product.sizes[0] === 'Free Size' ? 'Free Size' : `Size ${product.sizes.join(', ')}`}
                  </span>
                )}
                {product.originalPrice && product.originalPrice > product.sellingPrice && (
                  <>
                    <span className="text-[13.5px] sm:text-[15px] text-[#553236] line-through">
                      {formatINR(product.originalPrice)}
                    </span>
                    {discountPct && (
                      <span className="text-[12.5px] sm:text-[13.5px] font-bold text-[#6E1A26]">
                        {discountPct}% off
                      </span>
                    )}
                  </>
                )}
              </>
            )}
          </div>
          {savings !== null && savings > 0 && (
            <p className="relative z-10 text-[12.5px] sm:text-[13.5px] font-semibold text-[#4E1E26] tabular-nums mt-0.5">
              You save {formatINR(savings)}
            </p>
          )}

          {/* Exactly Two Primary Purchase Buttons: BUY NOW & ADD TO CART */}
          <div className="relative z-10 mt-auto pt-3.5 sm:pt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <button
              type="button"
              disabled={!canPurchase}
              onClick={() => openBuyNowModal(product, product.sizes[0] || 'Standard', product.colors[0], 1)}
              className="flex-1 min-w-0 min-h-[42px] sm:h-11 rounded-full bg-[#C98E96] hover:bg-[#B87A83] active:scale-[0.985] text-white text-[13px] sm:text-[13.5px] font-bold tracking-[0.04em] uppercase flex items-center justify-center disabled:opacity-50 disabled:hover:bg-[#C98E96] disabled:cursor-not-allowed transition-all cursor-pointer whitespace-nowrap px-3 shadow-[0_6px_14px_rgba(148,88,97,0.28)]"
            >
              {canPurchase ? 'BUY NOW' : isPricePending || isSizePending ? 'PENDING' : 'SOLD OUT'}
            </button>
            <button
              type="button"
              disabled={!canPurchase}
              onClick={() => addToCart(product, product.sizes[0] || 'Standard', product.colors[0])}
              className="flex-1 min-w-0 min-h-[42px] sm:h-11 rounded-full bg-[#2C1819] hover:bg-[#1D0F10] active:scale-[0.985] text-[#FCF4F4] text-[12.5px] sm:text-[13px] font-bold tracking-[0.03em] uppercase flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer whitespace-nowrap px-2.5 shadow-xs"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
              <span>{canPurchase ? 'ADD TO CART' : 'UNAVAILABLE'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
});
