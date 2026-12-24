import { X, User, ShieldCheck, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink } from '../lib/format';
import { getLogoFallbackUrl, getLogoWebpUrl, handleImageFallback } from '../lib/imageUrl';

export function NavigationDrawer() {
  const { drawerOpen, setDrawerOpen, navigate, settings, categories, user, isAdmin, view, selectedCategory } = useStore();

  if (!drawerOpen) return null;

  const hasVisibleCategory = (slug: string) =>
    categories.some((c) => c.visible && c.slug.toLowerCase() === slug.toLowerCase());

  const primaryLinks = [
    { label: 'Home', active: view === 'home', action: () => navigate('home'), show: true },
    { label: 'All Products', active: view === 'shop' && selectedCategory === 'All', action: () => navigate('shop', { category: 'All', search: '' }), show: true },
    { label: 'Kurtis', active: view === 'shop' && selectedCategory.toLowerCase() === 'kurtis', action: () => navigate('shop', { category: 'Kurtis', search: '' }), show: hasVisibleCategory('Kurtis') },
    { label: 'Ethnic Wear', active: view === 'shop' && selectedCategory.toLowerCase() === 'ethnic wear', action: () => navigate('shop', { category: 'Ethnic Wear', search: '' }), show: hasVisibleCategory('Ethnic Wear') },
    { label: 'SAREES', active: view === 'shop' && selectedCategory.toLowerCase() === 'sarees', action: () => navigate('shop', { category: 'SAREES', search: '' }), show: hasVisibleCategory('SAREES') },
    { label: 'New Arrivals', active: view === 'shop' && selectedCategory.toLowerCase() === 'new arrivals', action: () => navigate('shop', { category: 'New Arrivals', search: '' }), show: hasVisibleCategory('New Arrivals') },
    { label: 'Best Sellers', active: view === 'shop' && selectedCategory.toLowerCase() === 'best sellers', action: () => navigate('shop', { category: 'Best Sellers', search: '' }), show: hasVisibleCategory('Best Sellers') },
    { label: 'Trending Collection', active: view === 'shop' && selectedCategory.toLowerCase() === 'trending collection', action: () => navigate('shop', { category: 'Trending Collection', search: '' }), show: hasVisibleCategory('Trending Collection') },
    { label: 'CUSTOMIZED PRODUCTS', active: view === 'shop' && selectedCategory.toLowerCase() === 'customized products', action: () => navigate('shop', { category: 'CUSTOMIZED PRODUCTS', search: '' }), show: hasVisibleCategory('CUSTOMIZED PRODUCTS') },
  ].filter((l) => l.show);

  const infoLinks = [
    { label: 'About Us', active: view === 'about', action: () => navigate('about') },
    { label: 'Contact Us', active: view === 'contact', action: () => navigate('contact') },
    { label: 'Shipping Policy', active: view === 'shipping', action: () => navigate('shipping') },
    { label: '14 Days Return & Exchange', active: view === 'returns', action: () => navigate('returns') },
    { label: 'Privacy Policy', active: view === 'privacy', action: () => navigate('privacy') },
  ];

  const waHref = buildWhatsAppLink(
    settings.whatsappNumber,
    'Hello Drape N Grace, I would like assistance with your ethnic wear collection.'
  );

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-[#2C1819]/52 backdrop-blur-[2px] transition-opacity"
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside
        aria-label="Store navigation"
        className="dusty-rose-drawer-gloss relative w-[85%] max-w-[350px] text-[#1D0F0C] h-full flex flex-col border-r border-[#C99699] overflow-y-auto"
      >
        <div className="relative z-10 dusty-rose-bar-gloss px-5 py-4 flex items-center justify-between gap-2 border-b border-[#C69296]">
          <div className="flex items-center gap-3">
            <div className="w-13 h-13 rounded-full bg-[#FCF6F6] border border-[#CE9FA1] p-0.5 shrink-0 shadow-xs overflow-hidden">
              <picture className="w-full h-full block">
                <source type="image/webp" srcSet={getLogoWebpUrl(settings.logoUrl)} />
                <img
                  src={getLogoFallbackUrl(settings.logoUrl)}
                  alt="DRAPE N GRACE logo"
                  decoding="async"
                  onError={handleImageFallback(settings.logoUrl, 'thumb')}
                  className="w-full h-full rounded-full object-contain"
                />
              </picture>
            </div>
            <span className="font-serif text-[23px] font-bold tracking-[0.05em] text-[#1D0F0C] whitespace-nowrap leading-none">
              {settings.brandName}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#1D0F0C] hover:bg-[#2C1819]/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2C1819] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={2.2} />
          </button>
        </div>

        <nav className="relative z-10 flex-1 px-5 py-6 space-y-6">
          <div>
            <p className="text-[13.5px] tracking-[0.15em] uppercase text-[#462526] font-bold mb-3 px-1">
              Collections
            </p>
            <ul className="space-y-1.5">
              {primaryLinks.map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={link.action}
                    aria-current={link.active ? 'page' : undefined}
                    className={`w-full text-left py-2.5 px-3.5 rounded-xl font-serif text-[24px] font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2C1819] ${
                      link.active
                        ? 'bg-[#2C1819] text-[#FCF4F4] shadow-[0_4px_12px_rgba(44,24,25,0.2)]'
                        : 'text-[#1D0F0C] hover:bg-[#FCF2F2]/72 active:bg-[#D5A7AA]/70'
                    }`}
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-[#C48F93]/80 pt-5">
            <p className="text-[13.5px] tracking-[0.15em] uppercase text-[#462526] font-bold mb-3 px-1">
              Brand &amp; Policies
            </p>
            <ul className="space-y-1">
              {infoLinks.map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={link.action}
                    aria-current={link.active ? 'page' : undefined}
                    className={`w-full text-left py-2.5 px-3.5 rounded-xl text-[16.5px] font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2C1819] ${
                      link.active
                        ? 'bg-[#2C1819] text-[#FCF4F4]'
                        : 'text-[#241310] hover:bg-[#FCF2F2]/72 active:bg-[#D5A7AA]/70'
                    }`}
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-[#C48F93]/80 pt-5 space-y-2.5">
            <button
              type="button"
              onClick={() => navigate('account')}
              className="w-full flex items-center gap-3 py-3 px-4 rounded-xl bg-[#FCF2F2]/75 hover:bg-[#FCF6F6] border border-[#CE9FA1] text-[#1D0F0C] text-[16px] font-semibold transition-colors cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]"
            >
              <User className="w-4.5 h-4.5 shrink-0 text-[#462526]" />
              <span>{user ? user.displayName || 'My Account' : 'Sign In / My Account'}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('admin')}
              className="w-full flex items-center gap-3 py-3 px-4 rounded-xl bg-[#DFB6B9]/65 hover:bg-[#FCF2F2]/80 border border-[#B98286] text-[#1D0F0C] text-[16px] font-semibold transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4.5 h-4.5 shrink-0 text-[#462526]" />
              <span>{isAdmin ? 'Admin Dashboard' : 'Admin Portal'}</span>
            </button>
          </div>
        </nav>

        <div className="relative z-10 p-5 bg-[#DDB3B6]/82 border-t border-[#C69296]">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#2C1819] text-[#FCF4F4] text-[15px] font-bold hover:bg-[#1D0F10] transition-colors shadow-[0_4px_14px_rgba(44,24,25,0.22)]"
          >
            <MessageCircle className="w-4.5 h-4.5" />
            <span>WhatsApp {settings.whatsappNumber}</span>
          </a>
        </div>
      </aside>
    </div>
  );
}
