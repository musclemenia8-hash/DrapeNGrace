import { useState } from 'react';
import { ChevronDown, Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../lib/format';

export function WishlistView() {
  const { products, wishlistIds, toggleWishlist, addToCart, navigate } = useStore();
  const [visibleCount, setVisibleCount] = useState(6);
  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));
  const displayed = savedProducts.slice(0, visibleCount);
  const remaining = Math.max(0, savedProducts.length - displayed.length);

  if (savedProducts.length === 0) {
    return (
      <div className="w-full bg-[#F3E8D5] min-h-[65vh] flex items-center justify-center px-5 py-16">
        <div className="max-w-md w-full rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-10 text-center">
          <Heart className="w-12 h-12 text-[#5F3A3A] mx-auto mb-4" strokeWidth={1.6} />
          <h1 className="font-serif text-[34px] font-bold text-[#2E1E19] mb-2">Your wishlist is empty</h1>
          <p className="text-[15.5px] text-[#543C34] mb-6 leading-relaxed">
            Save your favourite ethnic styles here and move them to your shopping bag whenever you are ready.
          </p>
          <button
            type="button"
            onClick={() => navigate('shop', { category: 'All' })}
            className="px-8 py-3 rounded-full bg-[#5F3A3A] text-[#FFF7EC] text-[15px] font-semibold hover:bg-[#4A2B2C] cursor-pointer"
          >
            Explore Styles
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-[#F3E8D5] min-h-[70vh] py-10 sm:py-14">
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

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-7">
          {displayed.map((product) => {
            const isPending = Boolean(product.pricePending) || product.sellingPrice <= 0 || Boolean(product.sizePending) || product.sizes.length === 0;
            const canBuy = product.available && product.stock > 0 && !isPending;
            return (
            <div
              key={product.id}
              className="rounded-2xl overflow-hidden bg-[#F9C2A2] border border-[#E7AE8E]/80 shadow-[0_10px_24px_rgba(120,66,42,0.14)] flex flex-col"
            >
              <button
                type="button"
                onClick={() => navigate('product', { productId: product.id })}
                className="aspect-[3/4] w-full overflow-hidden bg-[#D8C5A7] cursor-pointer"
              >
                <img
                  src={product.primaryImage}
                  alt={product.name}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-top"
                />
              </button>
              <div className="bg-gradient-to-br from-[#FFEBDD] via-[#FFD8BE] to-[#F9C2A2] px-3.5 sm:px-5 pt-4 pb-4 sm:pb-5 border-t border-[#FFF2E8] flex-1 flex flex-col">
                <p className="text-[12.5px] sm:text-[13px] font-semibold text-[#6E3B2B] tabular-nums mb-1">{product.sku}</p>
                <h2 className="font-serif text-[20px] sm:text-[23.5px] font-bold text-[#2A1813] leading-[1.2] line-clamp-2">
                  {product.name}
                </h2>
                <p className="text-[18.5px] sm:text-[20.5px] font-bold text-[#241410] mt-2.5 tabular-nums">
                  {isPending ? <span className="text-[15.5px] text-[#6E3B2B]">Price Pending</span> : formatINR(product.sellingPrice)}
                </p>
                <div className="mt-auto pt-4 flex gap-2">
                  <button
                    type="button"
                    disabled={!canBuy}
                    onClick={() => {
                      addToCart(product, product.sizes[0] || 'Standard', product.colors[0]);
                    }}
                    className="flex-1 min-w-0 h-10 sm:h-11 rounded-full bg-[#3B211B] text-[#FFF4EA] text-[13px] sm:text-[14px] font-bold flex items-center justify-center gap-1.5 hover:bg-[#2A1612] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap px-2.5 sm:px-3"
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
                    className="w-10 h-10 sm:w-11 sm:h-11 rounded-full border-[1.5px] border-[#6E3B2B]/70 text-[#2A1813] flex items-center justify-center hover:bg-[#FFF2E8]/70 cursor-pointer shrink-0"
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
              className="inline-flex items-center justify-center gap-2.5 min-w-[220px] px-8 py-3.5 rounded-full bg-gradient-to-r from-[#3B211B] to-[#563026] text-[#FFE8D6] border border-[#2C1713] text-[15.5px] font-semibold tracking-[0.06em] uppercase shadow-[0_8px_20px_rgba(59,33,27,0.22)] hover:from-[#2E1914] hover:to-[#45251D] transition-all cursor-pointer"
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
