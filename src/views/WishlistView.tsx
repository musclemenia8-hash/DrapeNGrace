import { useState } from 'react';
import { ChevronDown, Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateDiscountPercent, formatINR } from '../lib/format';
import { useNetworkQuality } from '../hooks/useNetworkQuality';
import { OptimizedImage } from '../components/OptimizedImage';

export function WishlistView() {
  const { products, wishlistIds, toggleWishlist, addToCart, navigate } = useStore();
  const { preferCompactImages } = useNetworkQuality();
  const [visibleCount, setVisibleCount] = useState(6);
  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));
  const displayed = savedProducts.slice(0, visibleCount);
  const remaining = Math.max(0, savedProducts.length - displayed.length);

  if (savedProducts.length === 0) {
    return (
      <div className="w-full bg-transparent min-h-[65vh] flex items-center justify-center px-5 py-16">
        <div className="max-w-md w-full rounded-3xl bg-[#FBECEF] border border-[#D7AEB5] p-10 text-center">
          <Heart className="w-12 h-12 text-[#5F3A3A] mx-auto mb-4" strokeWidth={1.6} />
          <h1 className="font-serif text-[34px] font-bold text-[#2E1E19] mb-2">Your wishlist is empty</h1>
          <p className="text-[15.5px] text-[#543C34] mb-6 leading-relaxed">
            Save your favourite ethnic suits and sarees here and move them to your shopping bag whenever you are ready.
          </p>
          <button
            type="button"
            onClick={() => navigate('shop', { category: 'All' })}
            className="px-8 py-3 rounded-full bg-[#3A2223] text-[#FBECEF] text-[15px] font-semibold hover:bg-[#2A1617] cursor-pointer"
          >
            Explore Styles
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-transparent min-h-[70vh] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <p className="text-[13px] tracking-[0.16em] uppercase text-[#5F3A3A] font-bold mb-1.5">
          Personal Selection
        </p>
        <h1 className="font-serif text-[38px] sm:text-[48px] font-bold text-[#2E1E19] mb-1.5 leading-tight">
          Saved Wishlist
        </h1>
        <p className="text-[15px] font-medium text-[#543C34] mb-8 tabular-nums">
          {savedProducts.length} saved {savedProducts.length === 1 ? 'item' : 'items'}
        </p>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-7">
          {displayed.map((product) => {
            const isPricePending = Boolean(product.pricePending) || product.sellingPrice <= 0;
            const isSizePending = Boolean(product.sizePending) || product.sizes.length === 0;
            const canBuy = product.available && product.stock > 0 && !isPricePending && !isSizePending;
            const discountPct = calculateDiscountPercent(product.originalPrice, product.sellingPrice);
            return (
              <div
                key={product.id}
                className="group rounded-2xl overflow-hidden bg-[#EBC0C3] border border-[#D4A1A7] shadow-[0_10px_26px_rgba(128,74,84,0.16)] flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => navigate('product', { productId: product.id })}
                  className="aspect-[3/4] w-full overflow-hidden bg-[#FAF2F2] cursor-pointer"
                >
                  <OptimizedImage
                    src={product.primaryImage}
                    alt={product.imageAlt || product.name}
                    variant={preferCompactImages ? 'xs' : 'thumb'}
                    compactOnly={preferCompactImages}
                    sizes="(max-width: 640px) 46vw, (max-width: 1024px) 45vw, 31vw"
                    className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </button>
                <div className="dusty-rose-panel px-3.5 sm:px-5 pt-4 sm:pt-5 pb-4 sm:pb-5 border-t border-[#DDAEB0]/85 flex-1 flex flex-col">
                  <p className="relative z-10 text-[12px] sm:text-[13px] font-semibold text-[#5F3A3A] tabular-nums mb-1">
                    {product.sku} · {product.productType || product.category}
                  </p>
                  <h2 className="relative z-10 font-serif text-[19px] sm:text-[23px] font-bold text-[#2A1813] leading-[1.2] line-clamp-2">
                    {product.name}
                  </h2>
                  <div className="relative z-10 flex flex-wrap items-baseline gap-2 mt-2.5 tabular-nums">
                    {isPricePending ? (
                      <span className="text-[15px] font-bold text-[#5F3A3A]">Price Pending · Size Pending</span>
                    ) : (
                      <>
                        <span className="text-[18px] sm:text-[20.5px] font-bold text-[#241410]">
                          {formatINR(product.sellingPrice)}
                        </span>
                        {!isSizePending && product.sizes[0] && (
                          <span className="text-[12.5px] font-bold text-[#452425]">
                            · {product.sizes[0] === 'Free Size' ? 'Free Size' : `Size ${product.sizes.join(', ')}`}
                          </span>
                        )}
                        {product.originalPrice && product.originalPrice > product.sellingPrice && (
                          <>
                            <span className="text-[13px] text-[#6E474B] line-through">
                              {formatINR(product.originalPrice)}
                            </span>
                            {discountPct && (
                              <span className="text-[12px] font-bold text-[#7A2330]">{discountPct}% off</span>
                            )}
                          </>
                        )}
                      </>
                    )}
                  </div>
                  <div className="relative z-10 mt-auto pt-4 flex gap-2">
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => {
                        addToCart(product, product.sizes[0] || 'Standard', product.colors[0]);
                      }}
                      className="flex-1 min-w-0 min-h-[42px] sm:h-11 rounded-full bg-[#3A2223] text-[#FBECEF] text-[12.5px] sm:text-[14px] font-bold flex items-center justify-center gap-1.5 hover:bg-[#2A1617] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap px-2.5 sm:px-3"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                      {canBuy ? (
                        <>
                          <span className="sm:hidden">Move</span>
                          <span className="hidden sm:inline">Move to Bag</span>
                        </>
                      ) : (
                        <span>Pending</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.id)}
                      aria-label="Remove from wishlist"
                      className="w-10 h-10 sm:w-11 sm:h-11 rounded-full border-[1.5px] border-[#5F3A3A]/75 text-[#2A1813] flex items-center justify-center hover:bg-[#FBECEF]/80 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {remaining > 0 && (
          <div className="mt-10 flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + 6)}
              className="inline-flex items-center justify-center gap-2.5 min-w-[220px] min-h-[48px] px-8 py-3.5 rounded-full bg-gradient-to-r from-[#3A2223] to-[#5F3A3A] text-[#FBECEF] border border-[#2C1718] text-[15px] font-semibold tracking-[0.06em] uppercase shadow-[0_8px_20px_rgba(74,43,44,0.22)] hover:from-[#2C191A] hover:to-[#4A2B2C] transition-all cursor-pointer"
            >
              <span>Load More</span>
              <ChevronDown className="w-4 h-4 shrink-0" strokeWidth={2.25} />
            </button>
            <p className="text-[13.5px] font-medium text-[#543C34] tabular-nums">
              Showing {displayed.length} of {savedProducts.length} saved styles
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
