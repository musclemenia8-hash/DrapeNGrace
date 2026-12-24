import { FormEvent, useEffect, useRef } from 'react';
import { Heart, Menu, Search, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../lib/format';
import { getLogoFallbackUrl, getLogoWebpUrl, getXsJpgUrl, getXsUrl, handleImageFallback } from '../lib/imageUrl';

export function Navbar() {
  const {
    settings,
    navigate,
    cartCount,
    wishlistIds,
    setDrawerOpen,
    searchOpen,
    setSearchOpen,
    searchQuery,
    setSearchQuery,
    products,
  } = useStore();
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [searchOpen]);

  const trimmed = searchQuery.trim().toLowerCase();
  const matches = trimmed
    ? products
        .filter((p) => p.status === 'active')
        .filter((p) => {
          const hay = [p.name, p.sku, p.id, p.category, p.pattern, ...p.tags, ...p.colors]
            .join(' ')
            .toLowerCase();
          return hay.includes(trimmed);
        })
        .slice(0, 6)
    : [];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    navigate('shop', { category: 'All', search: searchQuery });
  };

  return (
    <header className="sticky top-0 z-30 w-full dusty-rose-bar-gloss border-b border-[#C89699]">
      <div className="relative overflow-hidden">
        <div aria-hidden="true" className="navbar-luxury-shine pointer-events-none" />
        <div className="relative z-10 max-w-7xl mx-auto px-2 sm:px-6 h-[78px] sm:h-[90px] flex items-center justify-between gap-1 sm:gap-4">
        {/* Left: Hamburger + Prominent Original Logo + Full Brand Name */}
        <div className="flex items-center gap-1 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            className="w-8 h-8 min-[380px]:w-9 min-[380px]:h-9 sm:w-11 sm:h-11 flex items-center justify-center rounded-full text-[#1E100E] hover:bg-[#2C1819]/12 transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={2.15} />
          </button>

          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2 sm:gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2C1819] rounded-xl py-1 pr-0.5 shrink-0"
          >
            <div className="w-11 h-11 min-[380px]:w-12 min-[380px]:h-12 sm:w-16 sm:h-16 rounded-full bg-[#FCF6F6] border border-[#CE9FA1] p-0.5 flex items-center justify-center shrink-0 shadow-[0_3px_12px_rgba(74,43,44,0.18)] overflow-hidden">
              <picture className="w-full h-full block">
                <source type="image/webp" srcSet={getLogoWebpUrl(settings.logoUrl)} />
                <img
                  src={getLogoFallbackUrl(settings.logoUrl)}
                  alt="DRAPE N GRACE logo"
                  decoding="async"
                  fetchPriority="high"
                  onError={handleImageFallback(settings.logoUrl, 'thumb')}
                  className="w-full h-full rounded-full object-contain"
                />
              </picture>
            </div>
            <span className="font-serif text-[16px] min-[360px]:text-[17.5px] min-[390px]:text-[20.5px] sm:text-[27px] font-bold tracking-[0.03em] min-[390px]:tracking-[0.05em] sm:tracking-[0.09em] text-[#1D0F0D] whitespace-nowrap leading-none">
              {settings.brandName}
            </span>
          </button>
        </div>

        {/* Right: Search, Wishlist, Cart */}
        <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(!searchOpen)}
            aria-label="Search products"
            className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full text-[#1E100E] hover:bg-[#2C1819]/12 transition-colors cursor-pointer"
          >
            {searchOpen ? <X className="w-5 h-5" strokeWidth={2.15} /> : <Search className="w-5 h-5" strokeWidth={2.15} />}
          </button>

          <button
            type="button"
            onClick={() => navigate('wishlist')}
            aria-label={`Wishlist (${wishlistIds.length} items)`}
            className="relative w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full text-[#1E100E] hover:bg-[#2C1819]/12 transition-colors cursor-pointer"
          >
            <Heart className="w-5 h-5" strokeWidth={2.15} />
            {wishlistIds.length > 0 && (
              <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#2C1819] text-[#FCF4F4] text-[11px] font-bold flex items-center justify-center tabular-nums">
                {wishlistIds.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate('cart')}
            aria-label={`Shopping cart (${cartCount} items)`}
            className="relative w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full text-[#1E100E] hover:bg-[#2C1819]/12 transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-5 h-5" strokeWidth={2.15} />
            {cartCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#2C1819] text-[#FCF4F4] text-[11px] font-bold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </button>
        </div>
        </div>
      </div>

      {/* Expandable live search bar */}
      {searchOpen && (
        <div className="bg-[#FAF4EA] border-t border-[#C5B08F] px-4 py-3 shadow-md">
          <form onSubmit={handleSubmit} className="max-w-3xl mx-auto flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6B524A] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by product name, Product ID (e.g. DG-SUIT-001), category, or keyword..."
                className="w-full h-11 pl-10 pr-4 rounded-full bg-[#F3E8D5] border border-[#C5B08F] text-[#49352F] placeholder:text-[#6B524A]/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#49352F]/40"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-5 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium hover:bg-[#3A2924] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Search
            </button>
          </form>

          {trimmed && (
            <div className="max-w-3xl mx-auto mt-3 pt-3 border-t border-[#E8DCC7]">
              {matches.length === 0 ? (
                <p className="text-sm text-[#6B524A] py-2">
                  No matching styles found for &ldquo;{searchQuery}&rdquo;. Try searching &ldquo;Kurtis&rdquo;, &ldquo;Palazzo&rdquo;, &ldquo;Floral&rdquo;, or a Product ID (e.g. DG-SUIT-001).
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {matches.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate('product', { productId: item.id });
                      }}
                      className="flex items-center gap-3 p-2 rounded-xl hover:bg-[#E8DCC7]/60 text-left transition-colors cursor-pointer"
                    >
                      <picture className="w-12 h-14 rounded-lg overflow-hidden bg-[#F7EAEA] shrink-0 block">
                        <source type="image/webp" srcSet={getXsUrl(item.primaryImage)} />
                        <img
                          src={getXsJpgUrl(item.primaryImage)}
                          alt={item.imageAlt || item.name}
                          loading="lazy"
                          decoding="async"
                          onError={handleImageFallback(item.primaryImage, 'xs')}
                          className="w-full h-full object-cover object-top"
                        />
                      </picture>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#49352F] truncate">{item.name}</p>
                        <p className="text-xs text-[#6B524A] tabular-nums">
                          {item.sku} · {item.pricePending || item.sellingPrice <= 0 ? 'Price Pending' : formatINR(item.sellingPrice)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
