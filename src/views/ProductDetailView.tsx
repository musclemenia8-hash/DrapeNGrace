import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Heart,
  Maximize2,
  MessageCircle,
  ShoppingBag,
  Star,
  X,
  ZoomIn,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, calculateDiscountPercent, formatINR } from '../lib/format';
import { ProductGridSection } from '../components/ProductGridSection';

export function ProductDetailView() {
  const {
    activeProduct,
    products,
    settings,
    reviews,
    user,
    signInWithGoogle,
    navigate,
    addToCart,
    isWishlisted,
    toggleWishlist,
    submitReview,
    notify,
  } = useStore();

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [zoomed, setZoomed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);

  // Review form state
  const [rating, setRating] = useState(5);
  const [reviewName, setReviewName] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (activeProduct) {
      setSelectedIndex(0);
      setSelectedSize(activeProduct.sizes[0] || 'Standard');
      setSelectedColor(activeProduct.colors[0] || '');
      setZoomed(false);
      setLightboxOpen(false);
      // Update page title for SEO
      document.title = `${activeProduct.name} (${activeProduct.sku}) — ${settings.brandName}`;
    }
    return () => {
      document.title = `${settings.brandName} — Luxury Indian Ethnic Fashion & Kurtis`;
    };
  }, [activeProduct, settings.brandName]);

  useEffect(() => {
    if (user?.displayName && !reviewName) {
      setReviewName(user.displayName);
    }
  }, [user, reviewName]);

  if (!activeProduct) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-20 text-center">
        <h1 className="font-serif text-4xl font-semibold mb-3">Product not found</h1>
        <p className="text-[#6B524A] mb-6">This style may have been moved or removed from the catalogue.</p>
        <button
          type="button"
          onClick={() => navigate('shop', { category: 'All' })}
          className="px-6 py-2.5 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium cursor-pointer"
        >
          Browse All Products
        </button>
      </div>
    );
  }

  const gallery = activeProduct.images.length > 0 ? activeProduct.images : [activeProduct.primaryImage];
  const currentImg = gallery[selectedIndex] || gallery[0];
  const wishlisted = isWishlisted(activeProduct.id);
  const discountPct = calculateDiscountPercent(activeProduct.originalPrice, activeProduct.sellingPrice);
  const isPricePending = Boolean(activeProduct.pricePending) || activeProduct.sellingPrice <= 0;
  const isSizePending = Boolean(activeProduct.sizePending) || activeProduct.sizes.length === 0;
  const canPurchase = activeProduct.available && activeProduct.stock > 0 && !isPricePending && !isSizePending;
  const productReviews = reviews.filter((r) => r.productId === activeProduct.id && r.status === 'approved');
  const related = products
    .filter((p) => p.id !== activeProduct.id && p.status === 'active')
    .sort((a, b) => {
      const aMatch = a.category.toLowerCase() === activeProduct.category.toLowerCase() ? 0 : 1;
      const bMatch = b.category.toLowerCase() === activeProduct.category.toLowerCase() ? 0 : 1;
      return aMatch - bMatch;
    });

  const goPrev = () => setSelectedIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
  const goNext = () => setSelectedIndex((prev) => (prev + 1) % gallery.length);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || gallery.length <= 1) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(delta) > 45) {
      if (delta > 0) goPrev();
      else goNext();
    }
    touchStartX.current = null;
  };

  const handleBuyNow = () => {
    addToCart(activeProduct, selectedSize, selectedColor, 1);
    navigate('checkout');
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      await signInWithGoogle();
      return;
    }
    if (reviewComment.trim().length < 5) {
      notify('Please write a brief review before submitting.', 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      await submitReview({
        productId: activeProduct.id,
        rating,
        comment: reviewComment,
        customerName: reviewName || user.displayName || 'Customer',
      });
      setReviewComment('');
      setRating(5);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const waHref = buildWhatsAppLink(
    settings.whatsappNumber,
    `Hello Drape N Grace, I would like to enquire about ${activeProduct.name} (Product ID: ${activeProduct.sku}, Size: ${selectedSize}).`
  );

  return (
    <div className="w-full bg-[#F3E8D5] py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <button
          type="button"
          onClick={() => navigate('shop', { category: activeProduct.category })}
          className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#6B524A] hover:text-[#49352F] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to {activeProduct.category}</span>
        </button>

        {/* Main 2-column gallery + contiguous purchase module */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left: Product Gallery */}
          <div className="lg:col-span-6 space-y-4">
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative aspect-[3/4] w-full rounded-3xl overflow-hidden bg-[#E8DCC7] border border-[#C9B393] group"
            >
              <img
                src={currentImg}
                alt={`${activeProduct.name} photograph ${selectedIndex + 1}`}
                onClick={() => setZoomed((z) => !z)}
                className={`w-full h-full object-cover object-top transition-transform duration-300 cursor-zoom-in ${
                  zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
                }`}
              />

              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous product image"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#FAF4EA]/90 text-[#49352F] border border-[#D8C5A7] flex items-center justify-center hover:bg-[#FAF4EA] cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next product image"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#FAF4EA]/90 text-[#49352F] border border-[#D8C5A7] flex items-center justify-center hover:bg-[#FAF4EA] cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              <div className="absolute bottom-3 right-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  aria-label="Toggle zoom"
                  className="w-9 h-9 rounded-full bg-[#FAF4EA]/90 text-[#49352F] border border-[#D8C5A7] flex items-center justify-center cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="View fullscreen"
                  className="w-9 h-9 rounded-full bg-[#FAF4EA]/90 text-[#49352F] border border-[#D8C5A7] flex items-center justify-center cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {gallery.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
                {gallery.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => {
                      setSelectedIndex(idx);
                      setZoomed(false);
                    }}
                    className={`aspect-[3/4] rounded-xl overflow-hidden border-2 transition-all cursor-pointer bg-[#E8DCC7] ${
                      idx === selectedIndex ? 'border-[#49352F]' : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img}
                      alt={`${activeProduct.name} thumbnail ${idx + 1}`}
                      className="w-full h-full object-cover object-top"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Strictly linked product videos for THIS Product ID */}
            {activeProduct.videos && activeProduct.videos.length > 0 && (
              <div className="pt-4 space-y-3">
                <h2 className="font-serif text-2xl font-semibold text-[#49352F]">Product Video</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {activeProduct.videos.map((vid) => (
                    <video
                      key={vid.id}
                      src={vid.url}
                      poster={vid.posterUrl || activeProduct.primaryImage}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full aspect-[3/4] rounded-2xl object-cover bg-[#2E201C] border border-[#D8C5A7]"
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-6">
            <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-[13px] font-semibold text-[#5F3A3A] tracking-[0.06em] tabular-nums mb-1.5">
                  Product ID: {activeProduct.sku} · {activeProduct.category}
                </p>
                <h1 className="font-serif text-[36px] sm:text-[46px] font-bold text-[#2E1E19] leading-[1.08]">
                  {activeProduct.name}
                </h1>
              </div>

              <div className="flex flex-wrap items-baseline gap-3 tabular-nums">
                {isPricePending ? (
                  <span className="text-[24px] font-bold text-[#6E3B2B]">
                    Price Pending
                  </span>
                ) : (
                  <>
                    <span className="text-[32px] font-bold text-[#2E1E19]">
                      {formatINR(activeProduct.sellingPrice)}
                    </span>
                    {activeProduct.originalPrice && activeProduct.originalPrice > activeProduct.sellingPrice && (
                      <>
                        <span className="text-[18px] text-[#6B524A] line-through">
                          {formatINR(activeProduct.originalPrice)}
                        </span>
                        {discountPct && (
                          <span className="text-[15px] font-bold text-[#5F3A3A]">
                            {discountPct}% off
                          </span>
                        )}
                      </>
                    )}
                  </>
                )}
              </div>

              {isPricePending ? (
                <p className="text-[13.5px] font-medium text-[#6E3B2B] -mt-3">
                  Pricing &amp; size details are awaiting admin update. Enquire on WhatsApp for availability.
                </p>
              ) : (
                activeProduct.isDemoPrice && (
                  <p className="text-[13px] font-medium text-[#543C34] -mt-3">
                    Initial catalogue demonstration price (editable by store admin).
                  </p>
                )
              )}

              <p className="text-[16px] text-[#3F2C26] font-medium leading-[1.72]">{activeProduct.description}</p>

              {/* Attributes */}
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E8DCC7] text-[14px]">
                <div>
                  <dt className="text-[#6B524A]">Availability</dt>
                  <dd className="font-semibold text-[#49352F] tabular-nums">
                    {isPricePending || isSizePending
                      ? 'Pending Price & Size Setup'
                      : activeProduct.available && activeProduct.stock > 0
                      ? `In Stock (${activeProduct.stock} available)`
                      : 'Currently Out of Stock'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#6B524A]">Fabric</dt>
                  <dd className="font-medium text-[#49352F]">{activeProduct.fabric || 'Configurable in Admin'}</dd>
                </div>
                <div>
                  <dt className="text-[#6B524A]">Pattern &amp; Detail</dt>
                  <dd className="font-medium text-[#49352F]">{activeProduct.pattern}</dd>
                </div>
                <div>
                  <dt className="text-[#6B524A]">Occasion</dt>
                  <dd className="font-medium text-[#49352F]">{activeProduct.occasion}</dd>
                </div>
              </dl>

              {/* Colours */}
              {activeProduct.colors.length > 0 && (
                <div>
                  <p className="text-[13px] font-semibold text-[#49352F] mb-2">
                    Colour: <span className="font-normal text-[#6B524A]">{selectedColor}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activeProduct.colors.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setSelectedColor(col)}
                        className={`px-3.5 py-1.5 rounded-full text-[13px] border transition-colors cursor-pointer ${
                          selectedColor === col
                            ? 'bg-[#49352F] text-[#F3E8D5] border-[#49352F]'
                            : 'bg-[#F3E8D5] text-[#49352F] border-[#C9B393]'
                        }`}
                      >
                        {col}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Sizes */}
              <div>
                <p className="text-[13px] font-semibold text-[#49352F] mb-2">Select Size</p>
                {isSizePending ? (
                  <p className="text-[14px] font-medium text-[#6E3B2B] bg-[#FFEBDD] border border-[#E7AE8E] rounded-xl px-4 py-2.5">
                    Available sizes pending admin confirmation. Please enquire on WhatsApp.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {activeProduct.sizes.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSelectedSize(sz)}
                        className={`min-w-[52px] px-4 py-2 rounded-xl text-[13.5px] font-medium border transition-colors cursor-pointer ${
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

              {/* Action buttons */}
              <div className="space-y-3 pt-2">
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    disabled={!canPurchase}
                    onClick={() => addToCart(activeProduct, selectedSize, selectedColor, 1)}
                    className="flex-1 h-12 rounded-full bg-[#49352F] text-[#F3E8D5] text-[15px] font-semibold flex items-center justify-center gap-2 hover:bg-[#3A2924] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{canPurchase ? 'Add to Cart' : isPricePending || isSizePending ? 'Price & Size Pending' : 'Out of Stock'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(activeProduct.id)}
                    aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                    className={`w-12 h-12 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                      wishlisted
                        ? 'bg-[#49352F] text-[#F3E8D5] border-[#49352F]'
                        : 'border-[#B8988E] text-[#49352F] hover:bg-[#E8DCC7]'
                    }`}
                  >
                    <Heart className="w-5 h-5" fill={wishlisted ? 'currentColor' : 'none'} />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!canPurchase}
                  onClick={handleBuyNow}
                  className="w-full h-12 rounded-full bg-[#FFD8BE] hover:bg-[#FFCEAE] text-[#2A1813] border border-[#E7AE8E] text-[15.5px] font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {canPurchase ? 'Buy Now (Prepaid via WESTRO)' : 'Purchasing Unavailable Until Priced'}
                </button>

                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-11 rounded-full border border-[#C9B393] hover:bg-[#E8DCC7] text-[#49352F] text-[14.5px] font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Enquire on WhatsApp</span>
                </a>
              </div>

              <div className="pt-4 border-t border-[#E8DCC7] space-y-1.5 text-[14px] text-[#5C453D]">
                <p>Pan India Delivery Available</p>
                <p>14 Days Return &amp; Exchange Policy</p>
                <p className="font-semibold text-[#2E1E19]">Prepaid via WESTRO only · Cash on Delivery is not available</p>
              </div>
            </div>
          </div>
        </div>

        {/* Genuine Customer Reviews Section */}
        <section className="mt-16 pt-12 border-t border-[#D8C5A7]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-[13.5px] tracking-[0.16em] uppercase text-[#5F3A3A] font-bold">
                Verified Voices
              </p>
              <h2 className="font-serif text-[34px] sm:text-[42px] font-bold text-[#2E1E19] leading-tight">
                Customer Reviews
              </h2>
              {productReviews.length === 0 ? (
                <p className="text-[15.5px] text-[#543C34] leading-relaxed">
                  No approved reviews for this product yet. Share an honest review after experiencing this design.
                </p>
              ) : (
                <div className="space-y-4">
                  {productReviews.map((rev) => (
                    <div key={rev.id} className="rounded-2xl bg-[#FAF4EA] border border-[#D8C5A7] p-5">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold text-[14.5px]">{rev.customerName}</span>
                        <div className="flex items-center gap-0.5 text-[#967268]">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star key={i} className="w-3.5 h-3.5" fill={i < rev.rating ? 'currentColor' : 'none'} />
                          ))}
                        </div>
                      </div>
                      <p className="text-[14.5px] text-[#5C453D] leading-relaxed">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5">
              <form
                onSubmit={handleReviewSubmit}
                className="rounded-2xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-4"
              >
                <h3 className="font-serif text-2xl font-semibold text-[#49352F]">Write a Review</h3>
                <div>
                  <p className="text-[13px] font-medium mb-1.5">Rating</p>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setRating(num)}
                        aria-label={`Rate ${num} stars`}
                        className="p-1 text-[#967268] cursor-pointer"
                      >
                        <Star className="w-5 h-5" fill={num <= rating ? 'currentColor' : 'none'} />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label htmlFor="rev-name" className="block text-[13px] font-medium mb-1">
                    Your Name
                  </label>
                  <input
                    id="rev-name"
                    type="text"
                    required
                    value={reviewName}
                    onChange={(e) => setReviewName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full h-10 px-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="rev-comment" className="block text-[13px] font-medium mb-1">
                    Your Review
                  </label>
                  <textarea
                    id="rev-comment"
                    required
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share your genuine thoughts on the fit, finish, and drape..."
                    className="w-full p-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="w-full h-11 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold hover:bg-[#3A2924] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {user ? (submittingReview ? 'Submitting...' : 'Submit Review') : 'Sign in to Submit Review'}
                </button>
              </form>
            </div>
          </div>
        </section>

        {/* B. Suggested Products (same-category prioritized first) */}
        {related.length > 0 && (
          <section className="mt-16 pt-12 border-t border-[#D8C5A7]">
            <p className="text-[13.5px] tracking-[0.16em] uppercase text-[#5F3A3A] font-bold mb-1.5">
              Curated For You
            </p>
            <h2 className="font-serif text-[36px] sm:text-[46px] font-bold text-[#2E1E19] mb-8 leading-tight">
              Suggested Products
            </h2>
            <ProductGridSection
              products={related}
              resetKey={activeProduct.id}
              gridClassName="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-7"
              initialCount={6}
              step={6}
              loadMoreLabel="Load More Styles"
            />
          </section>
        )}
      </div>

      {/* Fullscreen Lightbox */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-50 bg-[#1F1512]/95 flex items-center justify-center p-4">
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close fullscreen view"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#F3E8D5] text-[#49352F] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          {gallery.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous image"
                className="absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#F3E8D5]/90 text-[#49352F] flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next image"
                className="absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#F3E8D5]/90 text-[#49352F] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}
          <img
            src={currentImg}
            alt={activeProduct.name}
            className="max-h-[90vh] max-w-[92vw] object-contain rounded-xl"
          />
        </div>
      )}
    </div>
  );
}
