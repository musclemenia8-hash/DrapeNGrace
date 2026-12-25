import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Heart,
  Maximize2,
  MessageCircle,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  X,
  ZoomIn,
  RotateCcw,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, calculateDiscountPercent, formatINR } from '../lib/format';
import { getFullUrl, getOriginalUrl, getXsJpgUrl, getXsUrl, handleImageFallback } from '../lib/imageUrl';
import { useNetworkQuality } from '../hooks/useNetworkQuality';
import { OptimizedImage } from '../components/OptimizedImage';
import { ProductGridSection } from '../components/ProductGridSection';

const preloadedGalleryUrls = new Set<string>();

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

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
    startBuyNow,
    isWishlisted,
    toggleWishlist,
    submitReview,
    notify,
  } = useStore();

  const { allowPrefetch } = useNetworkQuality();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [zoomed, setZoomed] = useState(false);
  const [lightboxZoomed, setLightboxZoomed] = useState(false);
  const [fitMode, setFitMode] = useState<'contain' | 'cover'>('cover');
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);

  // Review form state
  const [rating, setRating] = useState(5);
  const [reviewName, setReviewName] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const gallery = useMemo(() => {
    if (!activeProduct) return [];
    return activeProduct.images.length > 0 ? activeProduct.images : [activeProduct.primaryImage];
  }, [activeProduct]);

  const related = useMemo(() => {
    if (!activeProduct) return [];
    return products
      .filter((p) => p.id !== activeProduct.id && p.status === 'active')
      .sort((a, b) => {
        const aMatch = a.category.toLowerCase() === activeProduct.category.toLowerCase() ? 0 : 1;
        const bMatch = b.category.toLowerCase() === activeProduct.category.toLowerCase() ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
        return (b.popularityScore ?? 0) - (a.popularityScore ?? 0);
      });
  }, [products, activeProduct]);

  useEffect(() => {
    if (!activeProduct) return;
    setSelectedIndex(0);
    // Select first in-stock size if inventory map exists
    const firstAvailableSize =
      activeProduct.sizes.find((sz) => {
        if (!activeProduct.sizeStock || Object.keys(activeProduct.sizeStock).length === 0) return true;
        return (activeProduct.sizeStock[sz] ?? 0) > 0;
      }) ||
      activeProduct.sizes[0] ||
      '';
    setSelectedSize(firstAvailableSize);
    setSelectedColor(activeProduct.colors[0] || '');
    setZoomed(false);
    setLightboxZoomed(false);
    setLightboxOpen(false);

    // Dynamic SEO meta tags & Schema.org Product JSON-LD
    const seoTitle = activeProduct.seoTitle || `${activeProduct.name} (${activeProduct.sku}) — ${settings.brandName}`;
    const seoDesc =
      activeProduct.seoDescription ||
      activeProduct.shortDescription ||
      activeProduct.description.slice(0, 155);
    const fullHeroImg = getFullUrl(activeProduct.primaryImage);

    document.title = seoTitle;
    upsertMetaTag('name', 'description', seoDesc);
    upsertMetaTag('property', 'og:title', seoTitle);
    upsertMetaTag('property', 'og:description', seoDesc);
    if (fullHeroImg) upsertMetaTag('property', 'og:image', fullHeroImg);
    upsertMetaTag('name', 'twitter:title', seoTitle);
    upsertMetaTag('name', 'twitter:description', seoDesc);

    const ldId = 'dng-product-jsonld';
    let script = document.getElementById(ldId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = ldId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }

    const isPriced = !activeProduct.pricePending && activeProduct.sellingPrice > 0;
    const ldData: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: activeProduct.name,
      sku: activeProduct.sku,
      description: activeProduct.description,
      image: activeProduct.images.map((img) => getFullUrl(img)),
      brand: { '@type': 'Brand', name: settings.brandName },
      category: activeProduct.productType || activeProduct.category,
    };
    if (activeProduct.colors.length > 0) ldData.color = activeProduct.colors.join(', ');
    if (isPriced) {
      ldData.offers = {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: activeProduct.sellingPrice,
        availability:
          activeProduct.available && activeProduct.stock > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
      };
    }
    script.textContent = JSON.stringify(ldData);

    return () => {
      document.title = `${settings.brandName} — Luxury Indian Ethnic Fashion, Suits & Sarees`;
      document.getElementById(ldId)?.remove();
    };
  }, [activeProduct, settings.brandName]);

  // Preload adjacent gallery photos (next + previous) once per URL on fast connections
  useEffect(() => {
    if (!allowPrefetch || gallery.length <= 1) return;
    const indices = [
      (selectedIndex + 1) % gallery.length,
      (selectedIndex - 1 + gallery.length) % gallery.length,
    ];
    for (const idx of indices) {
      const url = getFullUrl(gallery[idx]);
      if (!url || preloadedGalleryUrls.has(url)) continue;
      preloadedGalleryUrls.add(url);
      const pre = new Image();
      pre.decoding = 'async';
      pre.src = url;
    }
  }, [allowPrefetch, gallery, selectedIndex]);

  // Keyboard navigation in fullscreen lightbox
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      else if (e.key === 'ArrowLeft' && gallery.length > 1) {
        setSelectedIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
      } else if (e.key === 'ArrowRight' && gallery.length > 1) {
        setSelectedIndex((prev) => (prev + 1) % gallery.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, gallery.length]);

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
          className="px-6 py-2.5 rounded-full bg-[#3A2223] text-[#FBECEF] text-sm font-semibold cursor-pointer"
        >
          Browse All Products
        </button>
      </div>
    );
  }

  const isSaree = (activeProduct.productType || '').toLowerCase() === 'saree' || activeProduct.category.toUpperCase() === 'SAREES';
  const currentOriginal = gallery[selectedIndex] || gallery[0];
  const currentFull = getFullUrl(currentOriginal);
  const wishlisted = isWishlisted(activeProduct.id);
  const discountPct = calculateDiscountPercent(activeProduct.originalPrice, activeProduct.sellingPrice);
  const savings =
    activeProduct.originalPrice && activeProduct.originalPrice > activeProduct.sellingPrice && activeProduct.sellingPrice > 0
      ? Math.round(activeProduct.originalPrice - activeProduct.sellingPrice)
      : null;

  const isPricePending = Boolean(activeProduct.pricePending) || activeProduct.sellingPrice <= 0;
  const isSizePending = Boolean(activeProduct.sizePending) || activeProduct.sizes.length === 0;
  const hasSizeInventory = Boolean(activeProduct.sizeStock && Object.keys(activeProduct.sizeStock).length > 0);

  const selectedSizeStock = selectedSize && hasSizeInventory ? activeProduct.sizeStock?.[selectedSize] ?? 0 : activeProduct.stock;
  const canPurchase =
    activeProduct.available &&
    activeProduct.stock > 0 &&
    !isPricePending &&
    !isSizePending &&
    (!hasSizeInventory || selectedSizeStock > 0);

  const productReviews = reviews.filter((r) => r.productId === activeProduct.id && r.status === 'approved');

  const goPrev = () => {
    setSelectedIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
    setZoomed(false);
  };
  const goNext = () => {
    setSelectedIndex((prev) => (prev + 1) % gallery.length);
    setZoomed(false);
  };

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
    if (!canPurchase) return;
    startBuyNow(activeProduct, selectedSize || (isSaree ? 'Standard Drape' : 'Standard'), selectedColor, 1);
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
    `Hello Drape N Grace, I would like to enquire about ${activeProduct.name} (Product ID: ${activeProduct.sku}${selectedSize ? `, Size: ${selectedSize}` : ''}).`
  );

  // Build structured specs strictly from verified fields
  const specRows: Array<{ label: string; value: string }> = [
    { label: 'Product Type', value: activeProduct.productType || activeProduct.category },
    { label: 'Category', value: activeProduct.category },
    ...(activeProduct.subcategories && activeProduct.subcategories.length > 0
      ? [{ label: 'Style Collection', value: activeProduct.subcategories.join(', ') }]
      : []),
    {
      label: 'Fabric / Material',
      value: activeProduct.fabric || 'Not specified (awaiting verification)',
    },
    ...(activeProduct.colors.length > 0 ? [{ label: 'Colour', value: activeProduct.colors.join(', ') }] : []),
    ...(activeProduct.pattern ? [{ label: 'Design / Pattern', value: activeProduct.pattern }] : []),
    ...(activeProduct.workDetails ? [{ label: 'Work Details', value: activeProduct.workDetails }] : []),
    ...(activeProduct.style ? [{ label: 'Silhouette / Style', value: activeProduct.style }] : []),
    ...(activeProduct.neckline ? [{ label: 'Neckline', value: activeProduct.neckline }] : []),
    ...(activeProduct.sleeves ? [{ label: 'Sleeves', value: activeProduct.sleeves }] : []),
    ...(activeProduct.bottomDetail ? [{ label: 'Bottom', value: activeProduct.bottomDetail }] : []),
    ...(activeProduct.dupattaDetail ? [{ label: 'Dupatta', value: activeProduct.dupattaDetail }] : []),
    ...(activeProduct.borderDetail ? [{ label: 'Border', value: activeProduct.borderDetail }] : []),
    ...(activeProduct.blouseDetail ? [{ label: 'Blouse Styling', value: activeProduct.blouseDetail }] : []),
    ...(activeProduct.occasion ? [{ label: 'Occasion', value: activeProduct.occasion }] : []),
  ];

  return (
    <div className="w-full bg-transparent py-7 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <button
          type="button"
          onClick={() => navigate('shop', { category: activeProduct.category })}
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#5F3A3A] hover:text-[#2A1813] mb-5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to {activeProduct.category}</span>
        </button>

        {/* Main 2-column gallery + structured purchase panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-start">
          {/* Left: High-Clarity Uncropped Product Gallery */}
          <div className="lg:col-span-6 space-y-4">
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative aspect-[3/4] w-full rounded-3xl overflow-hidden bg-gradient-to-b from-[#FBECEF] to-[#F4DFE1] border border-[#D7AEB5] shadow-[0_14px_34px_rgba(128,74,84,0.12)] group"
            >
              <OptimizedImage
                src={currentOriginal}
                alt={`${activeProduct.imageAlt || activeProduct.name} — view ${selectedIndex + 1} of ${gallery.length}`}
                variant="full"
                sizes="(max-width: 1024px) 100vw, 48vw"
                priority
                onClick={() => setZoomed((z) => !z)}
                className={`w-full h-full transition-transform duration-300 ${
                  fitMode === 'contain' ? 'object-contain' : 'object-cover object-top'
                } ${zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100 cursor-zoom-in'}`}
              />

              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous product image"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#FBECEF]/92 text-[#2A1813] border border-[#D7AEB5] flex items-center justify-center hover:bg-[#FFFFFF] cursor-pointer shadow-sm"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next product image"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#FBECEF]/92 text-[#2A1813] border border-[#D7AEB5] flex items-center justify-center hover:bg-[#FFFFFF] cursor-pointer shadow-sm"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#2E1E19]/75 text-[#FFF7EC] text-xs font-semibold tabular-nums backdrop-blur-xs">
                    {selectedIndex + 1} / {gallery.length}
                  </span>
                </>
              )}

              <div className="absolute bottom-3 right-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFitMode((m) => (m === 'contain' ? 'cover' : 'contain'))}
                  className="h-9 px-3 rounded-full bg-[#FBECEF]/92 text-[#2A1813] border border-[#D7AEB5] text-xs font-semibold cursor-pointer shadow-sm hover:bg-[#FFFFFF]"
                >
                  {fitMode === 'contain' ? 'Fill Frame' : 'Full View'}
                </button>
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  aria-label="Toggle zoom"
                  className="w-9 h-9 rounded-full bg-[#FBECEF]/92 text-[#2A1813] border border-[#D7AEB5] flex items-center justify-center cursor-pointer shadow-sm hover:bg-[#FFFFFF]"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="View fullscreen"
                  className="w-9 h-9 rounded-full bg-[#FBECEF]/92 text-[#2A1813] border border-[#D7AEB5] flex items-center justify-center cursor-pointer shadow-sm hover:bg-[#FFFFFF]"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {gallery.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5 sm:gap-3">
                {gallery.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => {
                      setSelectedIndex(idx);
                      setZoomed(false);
                    }}
                    aria-label={`View photo ${idx + 1}`}
                    className={`aspect-[3/4] rounded-xl overflow-hidden border-2 transition-all cursor-pointer bg-[#F4DFE1] ${
                      idx === selectedIndex
                        ? 'border-[#3A2223] shadow-sm'
                        : 'border-[#D7AEB5]/50 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <picture className="w-full h-full block">
                      <source type="image/webp" srcSet={getXsUrl(img)} />
                      <img
                        src={getXsJpgUrl(img)}
                        onError={handleImageFallback(img, 'xs')}
                        alt={`${activeProduct.name} thumbnail ${idx + 1}`}
                        loading={idx < 6 ? 'eager' : 'lazy'}
                        decoding="async"
                        className="w-full h-full object-cover object-top"
                      />
                    </picture>
                  </button>
                ))}
              </div>
            )}

            {/* Strictly linked product videos for THIS Product ID */}
            {activeProduct.videos && activeProduct.videos.length > 0 && (
              <div className="pt-4 space-y-3">
                <h2 className="font-serif text-2xl font-semibold text-[#2E1E19]">Product Video</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {activeProduct.videos.map((vid) => (
                    <video
                      key={vid.id}
                      src={vid.url}
                      poster={getFullUrl(vid.posterUrl || activeProduct.primaryImage)}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full aspect-[3/4] rounded-2xl object-cover bg-[#2E201C] border border-[#D7AEB5]"
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Structured A–E Product Details & Purchase Module */}
          <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-5">
            <div className="rounded-3xl bg-[#FAF4EA] border border-[#D7AEB5] p-5 sm:p-8 space-y-6 shadow-[0_12px_30px_rgba(128,74,84,0.08)]">
              {/* A. Product Name */}
              <div>
                <p className="text-[13.5px] sm:text-[14px] font-semibold text-[#452425] tracking-[0.055em] tabular-nums mb-1.5">
                  {activeProduct.sku} · {activeProduct.productType || activeProduct.category}
                  {activeProduct.subcategories?.[0] ? ` · ${activeProduct.subcategories[0]}` : ''}
                </p>
                <h1 className="font-serif text-[37px] sm:text-[50px] font-bold text-[#1D0F0C] leading-[1.06]">
                  {activeProduct.name}
                </h1>
              </div>

              {/* B. Short Description */}
              {activeProduct.shortDescription && (
                <p className="text-[16.5px] sm:text-[17.5px] font-medium text-[#2E1B16] leading-relaxed -mt-2">
                  {activeProduct.shortDescription}
                </p>
              )}

              {/* Premium Price & Discount Section */}
              <div className="rounded-2xl bg-gradient-to-br from-[#FBECEF] via-[#F4DFE1] to-[#E8C5C9] border border-[#D7AEB5] p-4 sm:p-5 tabular-nums">
                {isPricePending ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#5F3A3A]">Pricing Status</p>
                      <p className="text-[24px] font-bold text-[#2A1813] leading-tight">Price Pending</p>
                      <p className="text-[13px] font-medium text-[#543436] mt-0.5">
                        Awaiting final pricing update. Message us on WhatsApp for quick enquiry.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-baseline gap-3">
                      <span className="text-[32px] font-bold text-[#2A1813] leading-none">
                        {formatINR(activeProduct.sellingPrice)}
                      </span>
                      {!isSizePending && (selectedSize || activeProduct.sizes[0]) && (
                        <span className="text-[16px] font-bold text-[#5F3A3A]">
                          · {(selectedSize || activeProduct.sizes[0]) === 'Free Size' ? 'Free Size' : `Size ${selectedSize || activeProduct.sizes[0]}`}
                        </span>
                      )}
                      {activeProduct.originalPrice && activeProduct.originalPrice > activeProduct.sellingPrice && (
                        <>
                          <span className="text-[17px] text-[#6E474B] line-through">
                            MRP {formatINR(activeProduct.originalPrice)}
                          </span>
                          {discountPct && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#3A2223] text-[#FBECEF] text-[12.5px] font-bold">
                              {discountPct}% OFF
                            </span>
                          )}
                        </>
                      )}
                    </div>
                    {savings !== null && savings > 0 && (
                      <p className="text-[14px] font-bold text-[#6E2130]">
                        You save {formatINR(savings)} on MRP
                      </p>
                    )}
                    <p className="text-[12.5px] text-[#543436]">
                      {activeProduct.isDemoPrice
                        ? 'Indicative demo price (editable by store admin).'
                        : 'Inclusive of taxes · Flat ₹100 delivery per order · Prepaid via WhatsApp.'}
                    </p>
                  </div>
                )}
              </div>

              {/* Colours */}
              {activeProduct.colors.length > 0 && (
                <div>
                  <p className="text-[13px] font-bold uppercase tracking-[0.05em] text-[#5F3A3A] mb-2">
                    Colour: <span className="normal-case font-semibold text-[#2A1813]">{selectedColor}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activeProduct.colors.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setSelectedColor(col)}
                        className={`px-4 py-2 min-h-[40px] rounded-full text-[13.5px] font-medium border transition-colors cursor-pointer ${
                          selectedColor === col
                            ? 'bg-[#3A2223] text-[#FBECEF] border-[#3A2223]'
                            : 'bg-[#FAF4EA] text-[#2A1813] border-[#D7AEB5] hover:bg-[#F4DFE1]'
                        }`}
                      >
                        {col}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Dedicated Size Selection Section (or Saree-Specific Drape Info) */}
              <div>
                <p className="text-[13px] font-bold uppercase tracking-[0.05em] text-[#5F3A3A] mb-2">
                  {isSaree ? 'Drape & Sizing Info' : 'Select Size'}
                </p>

                {isSaree ? (
                  <div className="rounded-xl bg-[#FBECEF] border border-[#D7AEB5] px-4 py-3 text-[14px] text-[#3F2C26] space-y-1">
                    <p className="font-semibold text-[#2A1813]">Free-size Saree Drape</p>
                    <p>
                      {isSizePending
                        ? 'Exact saree length, blouse piece inclusion, and availability are awaiting admin confirmation. Please enquire on WhatsApp before ordering.'
                        : activeProduct.packageContents || 'Standard saree drape. Confirm blouse piece details with store if needed.'}
                    </p>
                  </div>
                ) : isSizePending ? (
                  <p className="text-[14px] font-medium text-[#5F3A3A] bg-[#FBECEF] border border-[#D7AEB5] rounded-xl px-4 py-3">
                    Available sizes &amp; stock quantities are pending admin confirmation. Please enquire on WhatsApp.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      {activeProduct.sizes.map((sz) => {
                        const qty = hasSizeInventory ? activeProduct.sizeStock?.[sz] ?? 0 : activeProduct.stock;
                        const outOfStock = qty <= 0;
                        const selected = selectedSize === sz;
                        return (
                          <button
                            key={sz}
                            type="button"
                            disabled={outOfStock}
                            onClick={() => setSelectedSize(sz)}
                            className={`min-w-[56px] min-h-[44px] px-4 py-2 rounded-xl text-[14px] font-semibold border transition-colors ${
                              outOfStock
                                ? 'bg-[#E8DCC7]/60 text-[#8B716A] border-[#D8C5A7] line-through cursor-not-allowed opacity-70'
                                : selected
                                ? 'bg-[#3A2223] text-[#FBECEF] border-[#3A2223] cursor-pointer'
                                : 'bg-[#FAF4EA] text-[#2A1813] border-[#D7AEB5] hover:bg-[#F4DFE1] cursor-pointer'
                            }`}
                          >
                            {sz}
                          </button>
                        );
                      })}
                    </div>
                    {selectedSize && hasSizeInventory && (
                      <p className="text-[12.5px] font-medium text-[#543C34] tabular-nums">
                        {selectedSizeStock > 0 ? `${selectedSizeStock} left in size ${selectedSize}` : `Size ${selectedSize} is out of stock`}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Action buttons */}
              <div className="space-y-2.5 pt-1">
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    disabled={!canPurchase}
                    onClick={() => addToCart(activeProduct, selectedSize || (isSaree ? 'Standard Drape' : 'Standard'), selectedColor, 1)}
                    className="flex-1 min-h-[48px] rounded-full bg-[#3A2223] text-[#FBECEF] text-[15px] font-bold flex items-center justify-center gap-2 hover:bg-[#2A1617] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>
                      {canPurchase ? 'Add to Cart' : isPricePending || isSizePending ? 'Price & Size Pending' : 'Out of Stock'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(activeProduct.id)}
                    aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                    className={`w-12 min-h-[48px] rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                      wishlisted
                        ? 'bg-[#3A2223] text-[#FBECEF] border-[#3A2223]'
                        : 'border-[#D7AEB5] text-[#2A1813] bg-[#FBECEF] hover:bg-[#E8C5C9]'
                    }`}
                  >
                    <Heart className="w-5 h-5" fill={wishlisted ? 'currentColor' : 'none'} />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!canPurchase}
                  onClick={handleBuyNow}
                  className="w-full min-h-[50px] rounded-full bg-[#C98E96] hover:bg-[#B87A83] active:scale-[0.985] text-white text-[15.5px] font-bold tracking-[0.06em] uppercase transition-all cursor-pointer disabled:opacity-45 disabled:hover:bg-[#C98E96] disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(184,122,131,0.32)]"
                >
                  {canPurchase ? 'BUY NOW' : 'Purchasing Unavailable Until Priced'}
                </button>

                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] rounded-full border border-[#C9B393] hover:bg-[#E8DCC7] text-[#2E1E19] text-[14.5px] font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Enquire on WhatsApp</span>
                </a>
              </div>

              {/* Compact Trust Policy Lines */}
              <div className="pt-4 border-t border-[#E8DCC7] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[13px] text-[#4A3234]">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#5F3A3A] shrink-0" />
                  <span>Pan India Delivery</span>
                </div>
                <div className="flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-[#5F3A3A] shrink-0" />
                  <span>5 Days Return</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#5F3A3A] shrink-0" />
                  <span>Prepaid via WhatsApp</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* C. Detailed Product Description, D. Product Information & E. More Information */}
        <section className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
          <div className="lg:col-span-7 space-y-6">
            {/* C. Detailed Description */}
            <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 sm:p-8">
              <h2 className="font-serif text-[31px] sm:text-[37px] font-bold text-[#1D0F0C] mb-3">
                Product Description
              </h2>
              <p className="text-[16.5px] sm:text-[17.5px] text-[#2B1A15] leading-[1.78]">
                {activeProduct.description}
              </p>
            </div>

            {/* D. Structured Product Information */}
            <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 sm:p-8">
              <h2 className="font-serif text-[31px] sm:text-[37px] font-bold text-[#1D0F0C] mb-4">
                Product Information
              </h2>
              <dl className="divide-y divide-[#E8DCC7]">
                {specRows.map((row) => (
                  <div key={row.label} className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 text-[14.5px]">
                    <dt className="font-semibold text-[#5F3A3A]">{row.label}</dt>
                    <dd className="sm:col-span-2 text-[#2E1E19]">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* E. More Information */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-3xl bg-[#FBECEF] border border-[#D7AEB5] p-6 sm:p-8 space-y-5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#5F3A3A]" />
                <h2 className="font-serif text-[28px] sm:text-[32px] font-bold text-[#2A1813]">
                  More Information
                </h2>
              </div>

              <div className="space-y-4 text-[14.5px] text-[#3F2C26] leading-relaxed">
                <div>
                  <h3 className="font-bold text-[#2A1813] mb-1">Care Instructions</h3>
                  <p>
                    {activeProduct.careInstructions ||
                      'Dry clean recommended until exact fabric care is verified. Keep away from direct sunlight and harsh fragrances.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#D7AEB5]/70">
                  <h3 className="font-bold text-[#2A1813] mb-1">Package Contents</h3>
                  <p>
                    {activeProduct.packageContents ||
                      (isSaree
                        ? '1 Saree drape (blouse piece and exact lengths pending confirmation).'
                        : 'Three-piece suit set as photographed (measurements pending confirmation).')}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#D7AEB5]/70">
                  <h3 className="font-bold text-[#2A1813] mb-1">Delivery &amp; Returns</h3>
                  <ul className="space-y-1.5 list-disc pl-4">
                    <li>{settings.shippingConfig.headline}</li>
                    <li>{settings.returnPolicy.headline}</li>
                    <li className="font-semibold text-[#2A1813]">
                      Prepaid orders via WhatsApp · Flat ₹100 delivery per order · Cash on Delivery not available
                    </li>
                  </ul>
                </div>

                <div className="pt-3 border-t border-[#D7AEB5]/70 text-[13px] text-[#5F3A3A]">
                  <p>
                    Availability:{' '}
                    <span className="font-semibold text-[#2A1813]">
                      {isPricePending || isSizePending
                        ? 'Pending Price & Size Verification'
                        : activeProduct.available && activeProduct.stock > 0
                        ? `In Stock (${activeProduct.stock} units)`
                        : 'Out of Stock'}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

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
                  className="w-full h-11 rounded-full bg-[#3A2223] text-[#FBECEF] text-sm font-semibold hover:bg-[#2A1617] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {user ? (submittingReview ? 'Submitting...' : 'Submit Review') : 'Sign in to Submit Review'}
                </button>
              </form>
            </div>
          </div>
        </section>

        {/* Suggested Products (same-category prioritized first) */}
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
              gridClassName="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-7"
              initialCount={6}
              step={6}
              loadMoreLabel="Load More Styles"
            />
          </section>
        )}
      </div>

      {/* Fullscreen Lightbox */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${activeProduct.name} fullscreen gallery`}
          className="fixed inset-0 z-50 bg-[#1F1512]/95 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close fullscreen view"
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-[#FBECEF] text-[#2A1813] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          {gallery.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous image"
                className="absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#FBECEF]/90 text-[#2A1813] flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next image"
                className="absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#FBECEF]/90 text-[#2A1813] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setLightboxZoomed((z) => !z)}
            aria-label={lightboxZoomed ? 'Exit high-resolution zoom' : 'Load high-resolution zoom'}
            className="absolute top-4 left-4 h-11 px-4 rounded-full bg-[#FBECEF] text-[#2A1813] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
            <span>{lightboxZoomed ? 'Reset Zoom' : 'HD Zoom'}</span>
          </button>
          <img
            src={lightboxZoomed ? getOriginalUrl(currentOriginal) : currentFull}
            onError={handleImageFallback(currentOriginal, 'full')}
            onClick={() => setLightboxZoomed((z) => !z)}
            alt={activeProduct.imageAlt || activeProduct.name}
            className={`max-h-[90vh] max-w-[92vw] object-contain rounded-xl transition-transform duration-300 ${
              lightboxZoomed ? 'scale-125 cursor-zoom-out' : 'cursor-zoom-in'
            }`}
          />
          {gallery.length > 1 && (
            <span className="absolute bottom-5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#2E1E19]/80 text-[#FBECEF] text-xs font-semibold tabular-nums">
              {selectedIndex + 1} / {gallery.length}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
