import { X, User, ShieldCheck, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink } from '../lib/format';

export function NavigationDrawer() {
  const { drawerOpen, setDrawerOpen, navigate, settings, categories, user, isAdmin } = useStore();

  if (!drawerOpen) return null;

  const hasVisibleCategory = (slug: string) =>
    categories.some((c) => c.visible && c.slug.toLowerCase() === slug.toLowerCase());

  const primaryLinks = [
    { label: 'Home', action: () => navigate('home'), show: true },
    { label: 'All Products', action: () => navigate('shop', { category: 'All', search: '' }), show: true },
    { label: 'Kurtis', action: () => navigate('shop', { category: 'Kurtis', search: '' }), show: hasVisibleCategory('Kurtis') },
    { label: 'Ethnic Wear', action: () => navigate('shop', { category: 'Ethnic Wear', search: '' }), show: hasVisibleCategory('Ethnic Wear') },
    { label: 'SAREES', action: () => navigate('shop', { category: 'SAREES', search: '' }), show: hasVisibleCategory('SAREES') },
    { label: 'New Arrivals', action: () => navigate('shop', { category: 'New Arrivals', search: '' }), show: hasVisibleCategory('New Arrivals') },
    { label: 'Best Sellers', action: () => navigate('shop', { category: 'Best Sellers', search: '' }), show: hasVisibleCategory('Best Sellers') },
    { label: 'Trending Collection', action: () => navigate('shop', { category: 'Trending Collection', search: '' }), show: hasVisibleCategory('Trending Collection') },
  ].filter((l) => l.show);

  const infoLinks = [
    { label: 'About Us', action: () => navigate('about') },
    { label: 'Contact Us', action: () => navigate('contact') },
    { label: 'Shipping Policy', action: () => navigate('shipping') },
    { label: '14 Days Return & Exchange', action: () => navigate('returns') },
    { label: 'Privacy Policy', action: () => navigate('privacy') },
  ];

  const waHref = buildWhatsAppLink(
    settings.whatsappNumber,
    'Hello Drape N Grace, I would like assistance with your ethnic wear collection.'
  );

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-[#2E201C]/50 backdrop-blur-[2px] transition-opacity"
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside
        aria-label="Store navigation"
        className="relative w-[84%] max-w-[340px] bg-[#F3E8D5] text-[#49352F] h-full flex flex-col shadow-2xl border-r border-[#D8C5A7] overflow-y-auto"
      >
        <div className="bg-[#D8C5A7] px-5 py-4 flex items-center justify-between gap-2 border-b border-[#BFA682]">
          <div className="flex items-center gap-3">
            <img
              src={settings.logoUrl}
              alt="DRAPE N GRACE logo"
              className="w-13 h-13 rounded-full object-contain bg-[#FAF4EA] border border-[#B0926B] p-0.5 shrink-0 shadow-xs"
            />
            <span className="font-serif text-[21.5px] font-bold tracking-[0.05em] text-[#2E1E19] whitespace-nowrap leading-none">
              {settings.brandName}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#2E1E19] hover:bg-[#2E1E19]/10 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={2} />
          </button>
        </div>

        <nav className="flex-1 px-5 py-6 space-y-6">
          <div>
            <p className="text-[12.5px] tracking-[0.14em] uppercase text-[#5F3A3A] font-bold mb-3">
              Collections
            </p>
            <ul className="space-y-1">
              {primaryLinks.map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={link.action}
                    className="w-full text-left py-2.5 px-3 rounded-xl font-serif text-[22px] font-semibold text-[#2E1E19] hover:bg-[#E8DCC7] transition-colors cursor-pointer"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-[#C9B393] pt-5">
            <p className="text-[12.5px] tracking-[0.14em] uppercase text-[#5F3A3A] font-bold mb-3">
              Brand & Policies
            </p>
            <ul className="space-y-1">
              {infoLinks.map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={link.action}
                    className="w-full text-left py-2 px-3 rounded-lg text-[15.5px] font-medium text-[#2E1E19] hover:bg-[#E8DCC7] transition-colors cursor-pointer"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-[#D8C5A7] pt-5 space-y-2">
            <button
              type="button"
              onClick={() => navigate('account')}
              className="w-full flex items-center gap-3 py-2.5 px-3 rounded-xl bg-[#E8DCC7] hover:bg-[#D8C5A7] text-[15px] font-medium transition-colors cursor-pointer"
            >
              <User className="w-4 h-4 shrink-0" />
              <span>{user ? user.displayName || 'My Account' : 'Sign In / My Account'}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('admin')}
              className="w-full flex items-center gap-3 py-2.5 px-3 rounded-xl border border-[#B8988E] hover:bg-[#B8988E]/20 text-[15px] font-medium transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{isAdmin ? 'Admin Dashboard' : 'Admin Portal'}</span>
            </button>
          </div>
        </nav>

        <div className="p-5 bg-[#E8DCC7] border-t border-[#D8C5A7]">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium hover:bg-[#3A2924] transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp {settings.whatsappNumber}</span>
          </a>
        </div>
      </aside>
    </div>
  );
}
