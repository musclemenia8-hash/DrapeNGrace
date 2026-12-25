import { useEffect, useState } from 'react';
import { Heart, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateDiscountPercent, formatINR } from '../lib/format';
import { getXsJpgUrl, getXsUrl, handleImageFallback } from '../lib/imageUrl';
import { OptimizedImage } from './OptimizedImage';

export function QuickViewModal() {
  const { quickViewProduct, setQuickViewProduct, addToCart, openBuyNowModal, isWishlisted, toggleWishlist, navigate } = useStore();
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
  const isSaree = (quickViewProduct.productType || '').toLowerCase() === 'saree' || quickViewProduct.category.toUpperCase() === 'SAREES';
  const discountPct = calculateDiscountPercent(quickViewProduct.originalPrice, quickViewProduct.sellingPrice);
  const isPricePending = Boolean(quickViewProduct.pricePending) || quickViewProduct.sellingPrice <= 0;
  const isSizePending = Boolean(quickViewProduct.sizePending) || quickViewProduct.sizes.length === 0;
  const hasSizeInventory = Boolean(quickViewProduct.sizeStock && Object.keys(quickViewProduct.sizeStock).length > 0);
  const activeStock = selectedSize && hasSizeInventory ? quickViewProduct.sizeStock?.[selectedSize] ?? 0 : quickViewProduct.stock;
  const canPurchase =
    quickViewProduct.available &&
    quickViewProduct.stock > 0 &&
    !isPricePending &&
    !isSizePending &&
    (!hasSizeInventory || activeStock > 0);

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
        <div className="bg-[#F4DFE1] flex flex-col">
          <div className="aspect-[3/4] w-full overflow-hidden">
            <OptimizedImage
              src={activeImg || quickViewProduct.primaryImage}
              alt={quickViewProduct.imageAlt || quickViewProduct.name}
              variant="full"
              sizes="(max-width: 768px) 92vw, 380px"
              priority
              className="w-full h-full object-cover object-top"
            />
          </div>
          {quickViewProduct.images.length > 1 && (
            <div className="flex gap-2 p-3 overflow-x-auto no-scrollbar bg-[#E8C5C9]/55">
              {quickViewProduct.images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => setActiveImg(img)}
                  className={`w-14 h-16 rounded-lg overflow-hidden shrink-0 border-2 cursor-pointer ${
                    activeImg === img ? 'border-[#3A2223]' : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <picture className="w-full h-full block">
                    <source type="image/webp" srcSet={getXsUrl(img)} />
                    <img
                      src={getXsJpgUrl(img)}
                      onError={handleImageFallback(img, 'xs')}
                      alt={`${quickViewProduct.name} view ${i + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover object-top"
                    />
                  </picture>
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
          <p className="mt-3 flex flex-wrap items-baseline gap-2.5 text-[24px] font-bold text-[#2E1E19] tabular-nums">
            {isPricePending ? (
              <span className="text-[20px] text-[#5F3A3A]">Price Pending · Size Pending</span>
            ) : (
              <>
                <span>{formatINR(quickViewProduct.sellingPrice)}</span>
                {!isSizePending && quickViewProduct.sizes[0] && (
                  <span className="text-[15px] font-bold text-[#5F3A3A]">
                    · {quickViewProduct.sizes[0] === 'Free Size' ? 'Free Size' : `Size ${quickViewProduct.sizes.join(', ')}`}
                  </span>
                )}
                {quickViewProduct.originalPrice && quickViewProduct.originalPrice > quickViewProduct.sellingPrice && (
                  <>
                    <span className="text-[15px] text-[#6E474B] line-through font-medium">
                      {formatINR(quickViewProduct.originalPrice)}
                    </span>
                    {discountPct && (
                      <span className="text-[13px] font-bold text-[#7A2330]">{discountPct}% off</span>
                    )}
                  </>
                )}
              </>
            )}
          </p>
          {isPricePending ? (
            <p className="text-[12.5px] font-medium text-[#5F3A3A] mt-0.5">
              Pricing &amp; details awaiting admin setup
            </p>
          ) : (
            quickViewProduct.isDemoPrice && (
              <p className="text-[12.5px] font-medium text-[#543C34] mt-0.5">
                Indicative demo price (editable in Admin Dashboard)
              </p>
            )
          )}
          <p className="mt-4 text-[14.5px] font-medium text-[#3F2C26] leading-relaxed line-clamp-4">
            {quickViewProduct.shortDescription || quickViewProduct.description}
          </p>

          <div className="mt-5">
            <p className="text-[12.5px] font-semibold text-[#49352F] mb-2">
              {isSaree ? 'Drape & Sizing Info' : 'Select Size'}
            </p>
            {isSaree ? (
              <p className="text-[13px] font-medium text-[#4A3234] bg-[#FBECEF] border border-[#D7AEB5] rounded-xl px-3.5 py-2">
                Free-size saree drape. Exact lengths &amp; blouse piece inclusion pending confirmation.
              </p>
            ) : isSizePending ? (
              <p className="text-[13px] font-medium text-[#5F3A3A] bg-[#FBECEF] border border-[#D7AEB5] rounded-xl px-3.5 py-2">
                Available sizes pending admin confirmation.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {quickViewProduct.sizes.map((sz) => {
                  const qty = hasSizeInventory ? quickViewProduct.sizeStock?.[sz] ?? 0 : quickViewProduct.stock;
                  const out = qty <= 0;
                  return (
                    <button
                      key={sz}
                      type="button"
                      disabled={out}
                      onClick={() => setSelectedSize(sz)}
                      className={`px-3.5 py-2 rounded-lg text-[13px] font-medium border transition-colors ${
                        out
                          ? 'bg-[#E8DCC7]/60 text-[#8B716A] border-[#D8C5A7] line-through cursor-not-allowed'
                          : selectedSize === sz
                          ? 'bg-[#3A2223] text-[#FBECEF] border-[#3A2223] cursor-pointer'
                          : 'bg-[#FAF4EA] text-[#2A1813] border-[#D7AEB5] hover:bg-[#F4DFE1] cursor-pointer'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-auto pt-6 space-y-2.5">
            <button
              type="button"
              disabled={!canPurchase}
              onClick={() => {
                const p = quickViewProduct;
                setQuickViewProduct(null);
                openBuyNowModal(p, selectedSize || p.sizes[0] || 'Standard', p.colors[0], 1);
              }}
              className="w-full h-11 rounded-full bg-[#C98E96] hover:bg-[#B87A83] text-white text-[14.5px] font-bold tracking-[0.05em] uppercase transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shadow-[0_6px_16px_rgba(184,122,131,0.3)]"
            >
              {canPurchase ? 'BUY NOW' : isPricePending || isSizePending ? 'PENDING SETUP' : 'SOLD OUT'}
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!canPurchase}
                onClick={() => {
                  addToCart(quickViewProduct, selectedSize, quickViewProduct.colors[0]);
                  setQuickViewProduct(null);
                }}
                className="flex-1 h-11 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold uppercase tracking-[0.03em] flex items-center justify-center gap-2 hover:bg-[#3A2924] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{canPurchase ? 'ADD TO CART' : isPricePending || isSizePending ? 'PENDING' : 'SOLD OUT'}</span>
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
