import { FormEvent, useState } from 'react';
import { Facebook, Instagram, Mail, MessageCircle, Phone, RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, normalizeWhatsAppDigits, safeExternalUrl } from '../lib/format';

export function AboutView() {
  const { settings, navigate } = useStore();
  return (
    <div className="w-full bg-transparent py-12 sm:py-18 px-4 sm:px-8">
      <div className="max-w-4xl mx-auto space-y-10">
        <div className="text-center space-y-4">
          <img
            src={settings.logoUrl}
            alt="DRAPE N GRACE logo"
            className="w-24 h-24 rounded-full object-contain bg-[#FAF4EA] mx-auto border border-[#C9B393] shadow-xs"
          />
          <p className="text-[13px] tracking-[0.16em] uppercase text-[#5F3A3A] font-bold">About Us</p>
          <h1 className="font-serif text-[42px] sm:text-[56px] font-bold text-[#2E1E19] tracking-[0.04em] leading-tight">
            {settings.brandName}
          </h1>
          <p className="text-[17.5px] font-medium text-[#3F2C26] leading-[1.8] max-w-2xl mx-auto">
            {settings.aboutStory}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-2xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-2">
            <Truck className="w-6 h-6 text-[#967268]" />
            <h2 className="font-serif text-2xl font-semibold">Pan India Delivery</h2>
            <p className="text-[14px] text-[#5C453D] leading-relaxed">
              Curated ethnic wear dispatched reliably to customers across India.
            </p>
          </div>
          <div className="rounded-2xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-2">
            <RefreshCw className="w-6 h-6 text-[#967268]" />
            <h2 className="font-serif text-2xl font-semibold">5 Days Return &amp; Exchange</h2>
            <p className="text-[14px] text-[#5C453D] leading-relaxed">
              Straightforward return and exchange support in line with our published policy.
            </p>
          </div>
          <div className="rounded-2xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-2">
            <ShieldCheck className="w-6 h-6 text-[#967268]" />
            <h2 className="font-serif text-2xl font-semibold">Prepaid Orders Only</h2>
            <p className="text-[14px] text-[#5C453D] leading-relaxed">
              Every order is processed securely on a prepaid basis. Cash on Delivery is unavailable.
            </p>
          </div>
        </div>

        <div className="text-center pt-4">
          <button
            type="button"
            onClick={() => navigate('shop', { category: 'All' })}
            className="px-8 py-3 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold hover:bg-[#3A2924] cursor-pointer"
          >
            Explore the Collection
          </button>
        </div>
      </div>
    </div>
  );
}

export function ContactView() {
  const { settings, submitEnquiry, notify } = useStore();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const waHref = buildWhatsAppLink(
    settings.whatsappNumber,
    'Hello Drape N Grace, I have a question regarding your collection.'
  );
  const callDigits = normalizeWhatsAppDigits(settings.contactPhone || settings.whatsappNumber);
  const telHref = callDigits ? `tel:+${callDigits}` : '';
  const contactEmail = (settings.contactEmail || '').trim();
  const fbUrl = safeExternalUrl(settings.facebookUrl);
  const igUrl = safeExternalUrl(settings.instagramUrl);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await submitEnquiry({ name, phone, email, subject, message });
      setName('');
      setPhone('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="w-full bg-transparent py-12 sm:py-16 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto">
        <div className="mb-10">
          <p className="text-[13px] tracking-[0.16em] uppercase text-[#5F3A3A] font-bold mb-1.5">Get in Touch</p>
          <h1 className="font-serif text-[40px] sm:text-[52px] font-bold text-[#2E1E19]">Contact Us</h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-7 space-y-6">
            <div>
              <h2 className="font-serif text-2xl font-semibold mb-2">Official Brand Support</h2>
              <p className="text-[14.5px] text-[#5C453D] leading-relaxed">
                Reach out to {settings.brandName} for styling questions, size assistance, order status, or exchange enquiries.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-[13px] font-semibold text-[#6B524A]">Booking &amp; Contact (Call / WhatsApp)</p>
              {telHref ? (
                <a
                  href={telHref}
                  className="inline-flex items-center gap-2 text-[18px] font-semibold tabular-nums hover:text-[#6E3B2B] hover:underline"
                >
                  <Phone className="w-4 h-4 shrink-0 text-[#967268]" />
                  <span>{settings.contactPhone || settings.whatsappNumber}</span>
                </a>
              ) : (
                <p className="text-[18px] font-semibold tabular-nums">{settings.whatsappNumber}</p>
              )}
              <div>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 mt-2 px-5 py-2.5 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium hover:bg-[#3A2924]"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Chat on WhatsApp</span>
                </a>
              </div>
            </div>

            {contactEmail && (
              <div className="space-y-1">
                <p className="text-[13px] font-semibold text-[#6B524A]">Business Email</p>
                <a
                  href={`mailto:${contactEmail}`}
                  className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#49352F] hover:text-[#6E3B2B] hover:underline break-all"
                >
                  <Mail className="w-4 h-4 shrink-0 text-[#967268]" />
                  <span>{contactEmail}</span>
                </a>
              </div>
            )}

            {settings.businessAddress && (
              <div>
                <p className="text-[13px] font-semibold text-[#6B524A]">Business Address</p>
                <p className="text-[14.5px] text-[#49352F] mt-1">{settings.businessAddress}</p>
              </div>
            )}

            <div className="pt-4 border-t border-[#E8DCC7] space-y-3 text-[14.5px]">
              <div className="flex items-center gap-2.5">
                <Facebook className="w-4 h-4 text-[#967268]" />
                {fbUrl ? (
                  <a href={fbUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-[#967268]">
                    Facebook: {settings.facebookName}
                  </a>
                ) : (
                  <span>Facebook Page: {settings.facebookName}</span>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                <Instagram className="w-4 h-4 text-[#967268]" />
                {igUrl ? (
                  <a href={igUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-[#967268]">
                    Instagram: {settings.instagramName}
                  </a>
                ) : (
                  <span>Instagram Page: {settings.instagramName}</span>
                )}
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-7 space-y-4"
          >
            <h2 className="font-serif text-2xl font-semibold">Send an Enquiry</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input required placeholder="Full Name *" value={name} onChange={(e) => setName(e.target.value)} className="h-11 px-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
              <input required placeholder="Phone / WhatsApp *" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-11 px-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input type="email" placeholder="Email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11 px-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
              <input placeholder="Subject (e.g. Sizing / Order)" value={subject} onChange={(e) => setSubject(e.target.value)} className="h-11 px-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
            </div>
            <textarea
              required
              rows={4}
              placeholder="How can we help you? *"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full p-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm"
            />
            <button
              type="submit"
              disabled={sending}
              className="px-7 h-11 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold hover:bg-[#3A2924] cursor-pointer disabled:opacity-50"
            >
              {sending ? 'Sending...' : 'Submit Message'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function ShippingPolicyView() {
  const { settings } = useStore();
  const s = settings.shippingConfig;
  return (
    <div className="w-full bg-transparent py-12 sm:py-16 px-4 sm:px-8">
      <div className="max-w-3xl mx-auto rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-8 sm:p-10 space-y-6">
        <p className="text-[12px] tracking-[0.14em] uppercase text-[#6B524A] font-medium">Shipping Policy</p>
        <h1 className="font-serif text-[36px] sm:text-[44px] font-semibold text-[#49352F] leading-tight">
          {s.headline}
        </h1>
        <div className="space-y-4 text-[15.5px] text-[#5C453D] leading-relaxed">
          <section>
            <h2 className="font-serif text-2xl font-semibold text-[#49352F] mb-1">Shipping Methods</h2>
            <p>{s.methods}</p>
          </section>
          <section>
            <h2 className="font-serif text-2xl font-semibold text-[#49352F] mb-1">Shipping Charges</h2>
            <p className="tabular-nums">
              Flat delivery charge of ₹100 per order across India (applied once per order, not per item quantity).
            </p>
          </section>
          <section>
            <h2 className="font-serif text-2xl font-semibold text-[#49352F] mb-1">Delivery Estimates &amp; Tracking</h2>
            <p>{s.estimateNote}</p>
            <p className="mt-2">{s.trackingNote}</p>
          </section>
        </div>
      </div>
    </div>
  );
}

export function ReturnsPolicyView() {
  const { settings } = useStore();
  const r = settings.returnPolicy;
  return (
    <div className="w-full bg-transparent py-12 sm:py-16 px-4 sm:px-8">
      <div className="max-w-3xl mx-auto rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-8 sm:p-10 space-y-6">
        <p className="text-[12px] tracking-[0.14em] uppercase text-[#6B524A] font-medium">Returns &amp; Exchanges</p>
        <h1 className="font-serif text-[36px] sm:text-[44px] font-semibold text-[#49352F] leading-tight">
          {r.headline}
        </h1>
        <div className="space-y-4 text-[15.5px] text-[#5C453D] leading-relaxed">
          <section>
            <h2 className="font-serif text-2xl font-semibold text-[#49352F] mb-1">Eligible Products</h2>
            <p>{r.eligibility}</p>
          </section>
          <section>
            <h2 className="font-serif text-2xl font-semibold text-[#49352F] mb-1">Return &amp; Exchange Conditions</h2>
            <p>{r.conditions}</p>
          </section>
          <section>
            <h2 className="font-serif text-2xl font-semibold text-[#49352F] mb-1">Request Procedure</h2>
            <p>{r.exchangeProcedure}</p>
          </section>
          <section>
            <h2 className="font-serif text-2xl font-semibold text-[#49352F] mb-1">Refund Processing</h2>
            <p>{r.refundRules}</p>
          </section>
        </div>
      </div>
    </div>
  );
}

export function PrivacyPolicyView() {
  const { settings } = useStore();
  return (
    <div className="w-full bg-transparent py-12 sm:py-16 px-4 sm:px-8">
      <div className="max-w-3xl mx-auto rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-8 sm:p-10 space-y-5">
        <p className="text-[12px] tracking-[0.14em] uppercase text-[#6B524A] font-medium">Privacy &amp; Security</p>
        <h1 className="font-serif text-[36px] sm:text-[44px] font-semibold text-[#49352F]">Privacy Policy</h1>
        <p className="text-[15.5px] text-[#5C453D] leading-relaxed">
          {settings.brandName} uses customer information solely to fulfil prepaid orders, coordinate shipping across India, maintain wishlists, and respond to support enquiries.
        </p>
        <p className="text-[15.5px] text-[#5C453D] leading-relaxed">
          Account addresses and order details are strictly restricted to the signed-in customer account owner and authorized store administrators. Payment gateway credentials and sensitive secrets are never stored in browser code.
        </p>
        <p className="text-[15.5px] text-[#5C453D] leading-relaxed">
          For data updates or support, contact WhatsApp Business / Call:{' '}
          <a
            href={`tel:+${normalizeWhatsAppDigits(settings.contactPhone || settings.whatsappNumber)}`}
            className="underline font-medium hover:text-[#2E1E19]"
          >
            {settings.contactPhone || settings.whatsappNumber}
          </a>
          {settings.contactEmail && (
            <>
              {' '}or email{' '}
              <a href={`mailto:${settings.contactEmail}`} className="underline font-medium hover:text-[#2E1E19]">
                {settings.contactEmail}
              </a>
            </>
          )}
          .
        </p>
      </div>
    </div>
  );
}
