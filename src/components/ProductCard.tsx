import { useState } from 'react';
import { Eye, Heart, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateDiscountPercent, formatINR } from '../lib/format';
import type { Product } from '../types/store';

interface ProductCardProps {
  product: Product;
  showBeigeRoseBase?: boolean;
}

export function ProductCard({ product }: ProductCardProps) {
  const { navigate, isWishlisted, toggleWishlist, setQuickViewProduct, addToCart } = useStore();
  const [hovered, setHovered] = useState(false);

  const wishlisted = isWishlisted(product.id);
  const secondaryImage = product.images[1] || product.primaryImage;
  const activeImg = hovered && secondaryImage !== product.primaryImage ? secondaryImage : product.primaryImage;
  const discountPct = calculateDiscountPercent(product.originalPrice, product.sellingPrice);
  const isPricePending = Boolean(product.pricePending) || product.sellingPrice <= 0;
  const isSizePending = Boolean(product.sizePending) || product.sizes.length === 0;
  const canPurchase = product.available && product.stock > 0 && !isPricePending && !isSizePending;

  return (
    <article
      className="group flex flex-col h-full transition-transform duration-200 hover:-translate-y-0.5"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Unified luxury card frame with luminous Shining Peach bottom info panel */}
      <div className="flex flex-col h-full rounded-2xl overflow-hidden border border-[#E7AE8E]/80 shadow-[0_10px_24px_rgba(120,66,42,0.14)] bg-[#F9C2A2]">
        {/* Untouched high-quality Image Frame */}
        <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#D8C5A7]">
          <button
            type="button"
            onClick={() => navigate('product', { productId: product.id })}
            aria-label={`View ${product.name}`}
            className="w-full h-full block cursor-pointer"
          >
            <img
              src={activeImg}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          </button>

          {/* Wishlist & Quick View affordances */}
          <div className="absolute top-3 right-3 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer shadow-sm ${
                wishlisted
                  ? 'bg-[#3B211B] text-[#FFF4EA] border border-[#FFF4EA]/35'
                  : 'bg-[#FAF4EA]/95 text-[#2A1813] hover:bg-[#FFFFFF]'
              }`}
            >
              <Heart className="w-4 h-4" fill={wishlisted ? 'currentColor' : 'none'} strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => setQuickViewProduct(product)}
              aria-label={`Quick view ${product.name}`}
              className="w-9 h-9 rounded-full bg-[#FAF4EA]/95 text-[#2A1813] hover:bg-[#FFFFFF] backdrop-blur-sm flex items-center justify-center transition-colors cursor-pointer shadow-sm"
            >
              <Eye className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Luminous Shining Peach Bottom Information Area */}
        <div className="flex-1 flex flex-col bg-gradient-to-br from-[#FFEBDD] via-[#FFD8BE] to-[#F9C2A2] px-3.5 sm:px-5 pt-4 pb-4 sm:pb-5 border-t border-[#FFF2E8]">
          <p className="text-[12px] sm:text-[13.5px] font-semibold text-[#6E3B2B] tracking-[0.04em] tabular-nums mb-1.5 line-clamp-1">
            {product.sku} <span aria-hidden="true">·</span> {product.category}
          </p>

          <button
            type="button"
            onClick={() => navigate('product', { productId: product.id })}
            className="text-left cursor-pointer"
          >
            <h3 className="font-serif text-[20px] sm:text-[23.5px] font-bold text-[#2A1813] leading-[1.2] tracking-[0.008em] line-clamp-2 group-hover:underline decoration-[#6E3B2B]/65 underline-offset-4">
              {product.name}
            </h3>
          </button>

          <div className="mt-2.5 flex flex-wrap items-baseline gap-2 tabular-nums">
            {isPricePending ? (
              <span className="text-[15px] sm:text-[16.5px] font-bold text-[#6E3B2B] tracking-[0.02em]">
                Price Pending
              </span>
            ) : (
              <>
                <span className="text-[18.5px] sm:text-[21px] font-bold text-[#241410] tracking-[0.01em]">
                  {formatINR(product.sellingPrice)}
                </span>
                {product.originalPrice && product.originalPrice > product.sellingPrice && (
                  <>
                    <span className="text-[13.5px] sm:text-[14.5px] text-[#7A4B3B] line-through">
                      {formatINR(product.originalPrice)}
                    </span>
                    {discountPct && (
                      <span className="text-[12.5px] sm:text-[13.5px] font-bold text-[#7C2D1B]">
                        {discountPct}% off
                      </span>
                    )}
                  </>
                )}
              </>
            )}
          </div>

          <div className="mt-auto pt-4 flex items-center gap-2">
            <button
              type="button"
              disabled={!canPurchase}
              onClick={() => addToCart(product, product.sizes[0] || 'Standard', product.colors[0])}
              className="flex-1 min-w-0 h-10 sm:h-11 rounded-full bg-[#3B211B] text-[#FFF4EA] text-[13px] sm:text-[14px] font-bold tracking-[0.01em] flex items-center justify-center gap-1.5 hover:bg-[#2A1612] disabled:opacity-55 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap px-2.5 sm:px-3.5 shadow-xs"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
              {canPurchase ? (
                <>
                  <span className="sm:hidden">Add</span>
                  <span className="hidden sm:inline">Add to Cart</span>
                </>
              ) : isPricePending || isSizePending ? (
                <span>Pending</span>
              ) : (
                <span>Sold Out</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate('product', { productId: product.id })}
              className="h-10 sm:h-11 px-3 sm:px-4 rounded-full border-[1.5px] border-[#6E3B2B]/70 text-[#2A1813] text-[13px] sm:text-[14px] font-semibold hover:bg-[#FFF2E8]/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              View
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
