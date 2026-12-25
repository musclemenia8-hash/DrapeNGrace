import { Mail, MessageCircle, Phone, Facebook, Instagram } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, normalizeWhatsAppDigits, safeExternalUrl } from '../lib/format';
import { getFullUrl, getLogoFallbackUrl, getLogoWebpUrl, handleImageFallback } from '../lib/imageUrl';
import { useNetworkQuality } from '../hooks/useNetworkQuality';
import { OptimizedImage } from './OptimizedImage';

export function Footer() {
  const { settings, navigate } = useStore();
  const { allowVideoAutoplay, isPageVisible } = useNetworkQuality();
  const waHref = buildWhatsAppLink(
    settings.whatsappNumber,
    'Hello Drape N Grace, I have an enquiry about your products.'
  );
  const callDigits = normalizeWhatsAppDigits(settings.contactPhone || settings.whatsappNumber);
  const telHref = callDigits ? `tel:+${callDigits}` : '';
  const contactEmail = (settings.contactEmail || '').trim();
  const fbUrl = safeExternalUrl(settings.facebookUrl);
  const igUrl = safeExternalUrl(settings.instagramUrl);
  // Strategic placement: use the 3rd campaign video in the footer to avoid repeating the opening hero/New Arrivals video
  const footerSlide = [...(settings.heroSlides || [])]
    .sort((a, b) => a.order - b.order)
    .find((s) => s.order === 3 && s.videoUrl) ||
    (settings.heroSlides || []).find((s) => s.videoUrl);

  return (
    <footer className="bg-[#D8C5A7] text-[#2E1E19] border-t border-[#BFA682] pt-12 pb-floating-nav">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 pb-10 border-b border-[#BFA682] items-start">
          {/* Brand + Larger Logo */}
          <div className="md:col-span-3 space-y-4">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex items-center gap-3.5 cursor-pointer text-left"
            >
              <div className="w-16 h-16 rounded-full bg-[#FAF4EA] border border-[#B0926B] p-0.5 shrink-0 shadow-[0_3px_10px_rgba(46,30,25,0.16)] overflow-hidden flex items-center justify-center">
                <picture className="w-full h-full block">
                  <source type="image/webp" srcSet={getLogoWebpUrl(settings.logoUrl)} />
                  <img
                    src={getLogoFallbackUrl(settings.logoUrl)}
                    alt="DRAPE N GRACE logo"
                    decoding="async"
                    loading="lazy"
                    onError={handleImageFallback(settings.logoUrl, 'thumb')}
                    className="w-full h-full rounded-full object-contain"
                  />
                </picture>
              </div>
              <span className="font-serif text-[26.5px] font-bold tracking-[0.06em] text-[#1D100C] whitespace-nowrap leading-none">
                {settings.brandName}
              </span>
            </button>
            <p className="text-[16.5px] text-[#33201A] leading-relaxed font-medium">
              Timeless Indian ethnic fashion crafted for elegance, poise, and everyday grace.
            </p>
            <p className="text-[14.5px] font-semibold text-[#4B2627]">
              Pan India Delivery (₹100 Flat) · 5 Days Return &amp; Exchange · Prepaid via WhatsApp
            </p>
          </div>

          {/* Shop */}
          <div className="md:col-span-2">
            <h3 className="font-serif text-[25.5px] font-bold text-[#1D100C] mb-4">Collections</h3>
            <ul className="space-y-2.5 text-[16.5px] font-medium text-[#2A1813]">
              <li>
                <button type="button" onClick={() => navigate('shop', { category: 'All' })} className="hover:text-[#6E3B2B] hover:underline cursor-pointer">
                  All Products
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('shop', { category: 'Kurtis' })} className="hover:text-[#6E3B2B] hover:underline cursor-pointer">
                  Kurtis
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('shop', { category: 'Ethnic Wear' })} className="hover:text-[#6E3B2B] hover:underline cursor-pointer">
                  Ethnic Wear
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('shop', { category: 'SAREES' })} className="hover:text-[#6E3B2B] hover:underline cursor-pointer">
                  Sarees
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('shop', { category: 'New Arrivals' })} className="hover:text-[#6E3B2B] hover:underline cursor-pointer">
                  New Arrivals
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('shop', { category: 'Trending Collection' })} className="hover:text-[#6E3B2B] hover:underline cursor-pointer">
                  Trending Collection
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('shop', { category: 'CUSTOMIZED PRODUCTS' })} className="hover:text-[#6E3B2B] hover:underline cursor-pointer">
                  CUSTOMIZED PRODUCTS
                </button>
              </li>
            </ul>
          </div>

          {/* Information */}
          <div className="md:col-span-2">
            <h3 className="font-serif text-[25.5px] font-bold text-[#1D100C] mb-4">Customer Care</h3>
            <ul className="space-y-2.5 text-[16.5px] font-medium text-[#2A1813]">
              <li>
                <button type="button" onClick={() => navigate('about')} className="hover:text-[#6E3B2B] hover:underline cursor-pointer">
                  About Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('contact')} className="hover:text-[#6E3B2B] hover:underline cursor-pointer">
                  Contact Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('shipping')} className="hover:text-[#6E3B2B] hover:underline cursor-pointer">
                  Shipping Information
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('returns')} className="hover:text-[#6E3B2B] hover:underline cursor-pointer">
                  5 Days Return &amp; Exchange
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('privacy')} className="hover:text-[#6E3B2B] hover:underline cursor-pointer">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('account')} className="hover:text-[#6E3B2B] hover:underline cursor-pointer">
                  My Account
                </button>
              </li>
            </ul>
          </div>

          {/* Contact & Social */}
          <div className="md:col-span-2 space-y-4">
            <h3 className="font-serif text-[25.5px] font-bold text-[#1D100C]">Connect</h3>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#3B211B] text-[#FFF4EA] text-[14.5px] font-semibold hover:bg-[#2A1612] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{settings.whatsappNumber}</span>
            </a>

            <div className="space-y-1.5 text-[14px] font-medium text-[#3A2721]">
              {telHref && (
                <a href={telHref} className="flex items-center gap-2 hover:text-[#6E3B2B] hover:underline whitespace-nowrap">
                  <Phone className="w-3.5 h-3.5 shrink-0 text-[#6E3B2B]" />
                  <span>Call {settings.contactPhone || settings.whatsappNumber}</span>
                </a>
              )}
              {contactEmail && (
                <a href={`mailto:${contactEmail}`} className="flex items-center gap-2 hover:text-[#6E3B2B] hover:underline break-all">
                  <Mail className="w-3.5 h-3.5 shrink-0 text-[#6E3B2B]" />
                  <span>{contactEmail}</span>
                </a>
              )}
            </div>

            {settings.businessAddress && (
              <p className="text-[14.5px] text-[#4A342C] leading-relaxed font-medium">{settings.businessAddress}</p>
            )}

            <div className="space-y-2 pt-1 text-[15px] font-medium text-[#3A2721]">
              <div className="flex items-center gap-2">
                <Facebook className="w-4 h-4 shrink-0 text-[#6E3B2B]" />
                {fbUrl ? (
                  <a href={fbUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    {settings.facebookName}
                  </a>
                ) : (
                  <span>{settings.facebookName}</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Instagram className="w-4 h-4 shrink-0 text-[#6E3B2B]" />
                {igUrl ? (
                  <a href={igUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    {settings.instagramName}
                  </a>
                ) : (
                  <span>{settings.instagramName}</span>
                )}
              </div>
            </div>
          </div>

          {/* Strategic Compact Footer Campaign Video (Look 3) */}
          {footerSlide?.videoUrl && (
            <div className="md:col-span-3">
              <div className="relative rounded-2xl overflow-hidden border border-[#B0926B]/80 bg-[#2E1E19] shadow-[0_8px_22px_rgba(46,30,25,0.2)] aspect-video max-h-[190px] w-full">
                {allowVideoAutoplay && isPageVisible ? (
                  <video
                    src={footerSlide.videoUrl}
                    poster={getFullUrl(footerSlide.posterUrl)}
                    muted
                    loop
                    autoPlay
                    playsInline
                    preload="none"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <OptimizedImage
                    src={footerSlide.posterUrl}
                    alt="Shop Festive collection"
                    variant="thumb"
                    compactOnly
                    sizes="(max-width: 768px) 92vw, 320px"
                    className="w-full h-full object-cover object-top"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#241612]/65 via-transparent to-transparent pointer-events-none" />
                <button
                  type="button"
                  onClick={() => navigate('shop', { category: footerSlide.ctaCategory || 'Ethnic Wear' })}
                  className="absolute bottom-3 left-3 px-4 py-1.5 rounded-full bg-[#FFE4D1]/95 text-[#2A1813] text-[12.5px] font-bold tracking-[0.03em] hover:bg-[#FFF5EE] transition-colors cursor-pointer shadow-xs"
                >
                  Shop Festive
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[14px] font-medium text-[#4A342C]">
          <p>© {new Date().getFullYear()} {settings.brandName}. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <span>Prepaid via WhatsApp</span>
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="underline font-semibold text-[#2E1E19] hover:text-[#6E3B2B] cursor-pointer"
            >
              Admin
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
