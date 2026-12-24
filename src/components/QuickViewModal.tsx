import { useEffect, useState } from 'react';
import { Heart, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../lib/format';

export function QuickViewModal() {
  const { quickViewProduct, setQuickViewProduct, addToCart, isWishlisted, toggleWishlist, navigate } = useStore();
  const [selectedSize, setSelectedSize] = useState('');
  const [activeImg, setActiveImg] = useState('');

  useEffect(() => {
    if (quickViewProduct) {
      setSelectedSize(quickViewProduct.sizes[0] || 'Standard');
      setActiveImg(quickViewProduct.primaryImage);
    }
  }, [quickViewProduct]);

  if (!quickViewProduct) return null;

  const wishlisted = isWishlisted(quickViewProduct.id);
  const isPricePending = Boolean(quickViewProduct.pricePending) || quickViewProduct.sellingPrice <= 0;
  const isSizePending = Boolean(quickViewProduct.sizePending) || quickViewProduct.sizes.length === 0;
  const canPurchase = quickViewProduct.available && quickViewProduct.stock > 0 && !isPricePending && !isSizePending;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2E201C]/60 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={quickViewProduct.name}
        className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#FAF4EA] text-[#49352F] rounded-3xl border border-[#D8C5A7] shadow-2xl grid grid-cols-1 md:grid-cols-2"
      >
        <button
          type="button"
          onClick={() => setQuickViewProduct(null)}
          aria-label="Close quick view"
          className="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-[#FAF4EA]/90 text-[#49352F] border border-[#D8C5A7] flex items-center justify-center hover:bg-[#E8DCC7] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Gallery */}
        <div className="bg-[#E8DCC7] flex flex-col">
          <div className="aspect-[3/4] w-full overflow-hidden">
            <img
              src={activeImg || quickViewProduct.primaryImage}
              alt={quickViewProduct.name}
              className="w-full h-full object-cover object-top"
            />
          </div>
          {quickViewProduct.images.length > 1 && (
            <div className="flex gap-2 p-3 overflow-x-auto no-scrollbar bg-[#E8DCC7]">
              {quickViewProduct.images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => setActiveImg(img)}
                  className={`w-14 h-16 rounded-lg overflow-hidden shrink-0 border-2 cursor-pointer ${
                    activeImg === img ? 'border-[#49352F]' : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt={`${quickViewProduct.name} view ${i + 1}`} className="w-full h-full object-cover object-top" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="p-6 sm:p-7 flex flex-col">
          <p className="text-[13px] font-semibold tracking-[0.06em] text-[#5F3A3A] tabular-nums mb-1">
            {quickViewProduct.sku} · {quickViewProduct.category}
          </p>
          <h2 className="font-serif text-[30px] font-bold leading-tight text-[#2E1E19]">
            {quickViewProduct.name}
          </h2>
          <p className="mt-3 text-[24px] font-bold text-[#2E1E19] tabular-nums">
            {isPricePending ? <span className="text-[20px] text-[#6E3B2B]">Price Pending</span> : formatINR(quickViewProduct.sellingPrice)}
          </p>
          {isPricePending ? (
            <p className="text-[12.5px] font-medium text-[#6E3B2B] mt-0.5">
              Pricing &amp; sizes awaiting admin setup
            </p>
          ) : (
            quickViewProduct.isDemoPrice && (
              <p className="text-[12.5px] font-medium text-[#543C34] mt-0.5">
                Indicative demo price (editable in Admin Dashboard)
              </p>
            )
          )}
          <p className="mt-4 text-[15px] font-medium text-[#3F2C26] leading-relaxed">
            {quickViewProduct.description}
          </p>

          <div className="mt-5">
            <p className="text-[12.5px] font-semibold text-[#49352F] mb-2">Select Size</p>
            {isSizePending ? (
              <p className="text-[13px] font-medium text-[#6E3B2B] bg-[#FFEBDD] border border-[#E7AE8E] rounded-xl px-3.5 py-2">
                Available sizes pending admin confirmation.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {quickViewProduct.sizes.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSize(sz)}
                    className={`px-3.5 py-2 rounded-lg text-[13px] font-medium border transition-colors cursor-pointer ${
                      selectedSize === sz
                        ? 'bg-[#49352F] text-[#F3E8D5] border-[#49352F]'
                        : 'bg-[#F3E8D5] text-[#49352F] border-[#C9B393] hover:bg-[#E8DCC7]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-auto pt-6 space-y-2.5">
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!canPurchase}
                onClick={() => {
                  addToCart(quickViewProduct, selectedSize, quickViewProduct.colors[0]);
                  setQuickViewProduct(null);
                }}
                className="flex-1 h-11 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#3A2924] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{canPurchase ? 'Add to Cart' : isPricePending || isSizePending ? 'Pending Setup' : 'Sold Out'}</span>
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(quickViewProduct.id)}
                aria-label="Toggle wishlist"
                className={`w-11 h-11 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                  wishlisted
                    ? 'bg-[#49352F] text-[#F3E8D5] border-[#49352F]'
                    : 'border-[#B8988E] text-[#49352F] hover:bg-[#E8DCC7]'
                }`}
              >
                <Heart className="w-4 h-4" fill={wishlisted ? 'currentColor' : 'none'} />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                const id = quickViewProduct.id;
                setQuickViewProduct(null);
                navigate('product', { productId: id });
              }}
              className="w-full h-10 rounded-full border border-[#B8988E] text-[#49352F] text-sm font-medium hover:bg-[#E8DCC7] transition-colors cursor-pointer"
            >
              View Full Product Details
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
