import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  buildWhatsAppLink,
  buildWhatsAppOrderMessage,
  FIXED_DELIVERY_CHARGE,
  formatINR,
  normalizeWhatsAppDigits,
} from '../lib/format';
import { getXsJpgUrl, getXsUrl, handleImageFallback } from '../lib/imageUrl';

function formatOrderDateTime(date: Date): string {
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function BuyNowModal() {
  const {
    buyNowModalOpen,
    closeBuyNowModal,
    buyNowItem,
    updateBuyNowQty,
    settings,
    user,
    userProfile,
    placeOrder,
    submitOrderBackupEnquiry,
    notify,
  } = useStore();

  const [fullName, setFullName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [touched, setTouched] = useState<{ name?: boolean; address?: boolean; phone?: boolean }>({});
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmation, setConfirmation] = useState<{
    orderNumber: string;
    orderDateTime: string;
    totalAmount: number;
    waHref: string;
    message: string;
    savedToServer: boolean;
    serverTarget: 'orders' | 'enquiries' | 'none';
  } | null>(null);

  // Pre-fill from logged-in profile whenever modal opens
  useEffect(() => {
    if (!buyNowModalOpen) return;
    const savedAddr = userProfile?.addresses?.[0];
    const combinedAddr = savedAddr
      ? [savedAddr.addressLine, savedAddr.city, savedAddr.state, savedAddr.pinCode].filter(Boolean).join(', ')
      : '';
    setFullName((prev) => prev || userProfile?.displayName || user?.displayName || '');
    setPhone((prev) => prev || userProfile?.phone || '');
    setAddress((prev) => prev || combinedAddr);
    setTouched({});
    setSubmitError('');
    setConfirmation(null);
    setCopied(false);
  }, [buyNowModalOpen, buyNowItem?.productId, userProfile, user]);

  // Escape key close + lock body scroll while open
  useEffect(() => {
    if (!buyNowModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeBuyNowModal();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [buyNowModalOpen, closeBuyNowModal]);

  const cleanName = fullName.trim();
  const cleanAddress = address.trim();
  const phoneDigits = phone.replace(/\D/g, '');

  const nameValid = cleanName.length >= 2;
  const addressValid = cleanAddress.length >= 5;
  const phoneValid = phoneDigits.length >= 10 && phoneDigits.length <= 12;
  const formValid = nameValid && addressValid && phoneValid;

  const subtotal = useMemo(
    () => (buyNowItem ? buyNowItem.unitPrice * buyNowItem.quantity : 0),
    [buyNowItem]
  );
  const deliveryCharge = buyNowItem ? FIXED_DELIVERY_CHARGE : 0;
  const totalAmount = subtotal + deliveryCharge;
  const hasWhatsAppConfigured = normalizeWhatsAppDigits(settings.whatsappNumber).length >= 10;

  if (!buyNowModalOpen || !buyNowItem) return null;

  const handleOrderNow = async (e: FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, address: true, phone: true });
    setSubmitError('');

    if (!formValid) {
      setSubmitError('Please enter your full name, complete delivery address, and a valid 10-digit phone number.');
      return;
    }
    if (!hasWhatsAppConfigured) {
      setSubmitError('Seller WhatsApp number is not configured yet.');
      return;
    }

    setSubmitting(true);
    try {
      const now = new Date();
      const orderNumber = `DNG-${now.getTime().toString().slice(-6)}`;
      const orderId = `ord-${now.getTime()}`;
      const orderDateTime = formatOrderDateTime(now);

      const message = buildWhatsAppOrderMessage({
        orderNumber,
        orderDateTime,
        customerName: cleanName,
        mobile: phone.trim(),
        addressLine: cleanAddress,
        items: [buyNowItem],
        subtotal,
        deliveryCharge,
        totalAmount,
      });
      const waHref = buildWhatsAppLink(settings.whatsappNumber, message);

      let savedToServer = false;
      let serverTarget: 'orders' | 'enquiries' | 'none' = 'none';

      if (user?.emailVerified) {
        try {
          await placeOrder({
            id: orderId,
            orderNumber,
            customerName: cleanName,
            mobile: phone.trim(),
            email: userProfile?.email || user?.email || '',
            addressLine: cleanAddress,
            city: userProfile?.addresses?.[0]?.city || '',
            state: userProfile?.addresses?.[0]?.state || '',
            pinCode: userProfile?.addresses?.[0]?.pinCode || '',
            items: [buyNowItem],
            subtotal,
            discountCode: '',
            discountAmount: 0,
            shippingCharge: deliveryCharge,
            totalAmount,
            paymentMethod: 'prepaid_whatsapp',
            paymentStatus: 'pending_verification',
            orderStatus: 'pending_payment',
            orderSource: 'buy_now',
            trackingNote: 'Buy Now order request submitted. Awaiting WhatsApp confirmation & prepaid payment.',
          });
          savedToServer = true;
          serverTarget = 'orders';
        } catch (err) {
          console.warn('Firestore order save failed, attempting enquiry fallback:', err);
        }
      } else {
        // Record locally in customer history without wiping cart
        try {
          await placeOrder({
            id: orderId,
            orderNumber,
            customerName: cleanName,
            mobile: phone.trim(),
            email: '',
            addressLine: cleanAddress,
            city: '',
            state: '',
            pinCode: '',
            items: [buyNowItem],
            subtotal,
            discountCode: '',
            discountAmount: 0,
            shippingCharge: deliveryCharge,
            totalAmount,
            paymentMethod: 'prepaid_whatsapp',
            paymentStatus: 'pending_verification',
            orderStatus: 'pending_payment',
            orderSource: 'buy_now',
            trackingNote: 'Guest Buy Now order request. Sent via seller enquiry & WhatsApp booking.',
          });
        } catch {
          // ignore local record failure
        }
      }

      // Guests (or signed-in fallback) write a validated booking entry to Admin Enquiries so seller receives it persistently
      if (!savedToServer) {
        const savedEnq = await submitOrderBackupEnquiry({
          orderNumber,
          name: cleanName,
          phone: phone.trim(),
          email: userProfile?.email || user?.email || '',
          message,
        });
        if (savedEnq) {
          savedToServer = true;
          serverTarget = 'enquiries';
        }
      }

      setConfirmation({
        orderNumber,
        orderDateTime,
        totalAmount,
        waHref,
        message,
        savedToServer,
        serverTarget,
      });

      // Open WhatsApp click-to-chat directly for the customer to press Send to seller (+91 83689 28480)
      const anchor = document.createElement('a');
      anchor.href = waHref;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);

      notify(
        savedToServer
          ? `Order request #${orderNumber} saved! Please press Send in WhatsApp to confirm.`
          : 'WhatsApp order message prepared. Please press Send in WhatsApp so the seller receives your order.',
        'success'
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit order request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!confirmation) return;
    try {
      await navigator.clipboard.writeText(confirmation.message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
      notify('Order details copied.', 'success');
    } catch {
      notify('Could not copy automatically. Please use the WhatsApp button.', 'info');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#241511]/65 backdrop-blur-[3px] transition-opacity"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeBuyNowModal();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Order ${buyNowItem.name}`}
        className="relative w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-[#FAF4EA] text-[#2A1813] rounded-t-3xl sm:rounded-3xl border border-[#D7AEB5] shadow-[0_24px_60px_rgba(32,14,18,0.34)]"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 sm:px-6 py-4 bg-[#FAF4EA]/95 backdrop-blur-sm border-b border-[#E8D5D8]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6E3D43]">
              Express Checkout · Prepaid Order
            </p>
            <h2 className="font-serif text-[23px] sm:text-[26px] font-bold text-[#1D0F0C] leading-tight">
              {confirmation ? 'Order Request Prepared' : 'Complete Your Order'}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeBuyNowModal}
            aria-label="Close order panel"
            className="w-9 h-9 rounded-full bg-[#F4DFE1] hover:bg-[#E8C5C9] text-[#2A1813] border border-[#D7AEB5] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Selected Product Summary */}
          <div className="flex gap-3.5 rounded-2xl bg-gradient-to-br from-[#FBECEF] to-[#F1D9DC] border border-[#D7AEB5] p-3.5">
            <div className="w-20 sm:w-24 aspect-[3/4] rounded-xl overflow-hidden bg-[#FAF2F2] border border-[#D7AEB5]/60 shrink-0">
              <picture className="block w-full h-full">
                <source type="image/webp" srcSet={getXsUrl(buyNowItem.image)} />
                <img
                  src={getXsJpgUrl(buyNowItem.image)}
                  alt={buyNowItem.name}
                  onError={handleImageFallback(buyNowItem.image, 'xs')}
                  className="w-full h-full object-cover object-top"
                />
              </picture>
            </div>
            <div className="flex-1 min-w-0 flex flex-col">
              <p className="text-[11.5px] font-semibold text-[#5F3A3A] tabular-nums">
                {buyNowItem.sku}
              </p>
              <h3 className="font-serif text-[19px] sm:text-[21px] font-bold text-[#1D0F0C] leading-snug line-clamp-2">
                {buyNowItem.name}
              </h3>
              <p className="text-[13px] font-medium text-[#452425] mt-0.5">
                Size: <strong>{buyNowItem.size}</strong>
                {buyNowItem.color ? ` · ${buyNowItem.color}` : ''}
              </p>

              <div className="mt-auto pt-2.5 flex items-center justify-between gap-2">
                {!confirmation ? (
                  <div className="inline-flex items-center rounded-full border border-[#C99FA5] bg-[#FAF4EA]">
                    <button
                      type="button"
                      onClick={() => updateBuyNowQty(buyNowItem.quantity - 1)}
                      aria-label="Decrease quantity"
                      className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-[#E8C5C9]/70 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-2.5 text-[13.5px] font-bold tabular-nums">
                      {buyNowItem.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateBuyNowQty(buyNowItem.quantity + 1)}
                      aria-label="Increase quantity"
                      className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-[#E8C5C9]/70 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="text-[13px] font-semibold text-[#452425] tabular-nums">
                    Qty: {buyNowItem.quantity}
                  </span>
                )}
                <p className="text-[17px] font-bold text-[#1D0F0C] tabular-nums">
                  {formatINR(buyNowItem.unitPrice)}
                </p>
              </div>
            </div>
          </div>

          {confirmation ? (
            /* Honest Confirmation & WhatsApp Handoff */
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#D7AEB5] p-4 sm:p-5 space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[#1C6B3A] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-[15.5px] font-bold text-[#1D0F0C]">
                      Order ID: <span className="tabular-nums">{confirmation.orderNumber}</span>
                    </p>
                    <p className="text-[13px] text-[#5F3A3A] tabular-nums">
                      Date &amp; Time: {confirmation.orderDateTime}
                    </p>
                    <p className="text-[13.5px] font-semibold text-[#2A1813] tabular-nums">
                      Final Total: {formatINR(confirmation.totalAmount)} (incl. ₹100 delivery)
                    </p>
                  </div>
                </div>
                <p className="text-[13.5px] text-[#3F2C26] leading-relaxed pt-2 border-t border-[#EEE0DF]">
                  {confirmation.savedToServer ? (
                    <>
                      Your order request has been recorded in our store system ({confirmation.serverTarget === 'orders' ? 'Order History' : 'Seller Order Enquiries'}). It is <strong>not paid or confirmed yet</strong> — please press <strong>Send</strong> in WhatsApp so the seller can confirm availability and share prepaid payment details.
                    </>
                  ) : (
                    <>
                      Your order message is ready. Please press <strong>Send</strong> in WhatsApp so the seller directly receives your order and shares prepaid payment details.
                    </>
                  )}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <a
                  href={confirmation.waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[48px] px-5 rounded-full bg-[#1C6B3A] hover:bg-[#15542D] text-white text-[14.5px] font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Open WhatsApp</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="min-h-[48px] px-5 rounded-full border border-[#C99FA5] bg-[#FAF4EA] hover:bg-[#F4DFE1] text-[#2A1813] text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4 text-[#1C6B3A]" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'Copied' : 'Copy Details'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={closeBuyNowModal}
                className="w-full h-11 rounded-full bg-[#2C1819] hover:bg-[#1D0F10] text-[#FCF4F4] text-[14px] font-semibold cursor-pointer transition-colors"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            /* Exact 3-field Checkout Form + Price Breakdown + Dusty Pink ORDER NOW */
            <form onSubmit={handleOrderNow} noValidate className="space-y-4">
              <div>
                <label htmlFor="bn-name" className="block text-[13.5px] font-semibold text-[#2A1813] mb-1">
                  Full Name <span className="text-[#8B2332]">*</span>
                </label>
                <input
                  id="bn-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                  placeholder="Enter your full name"
                  className={`w-full h-11 px-4 rounded-xl bg-[#FFFDF9] border text-[15px] text-[#1D0F0C] focus:outline-none focus:ring-2 focus:ring-[#C98E96]/50 ${
                    touched.name && !nameValid ? 'border-[#A62839]' : 'border-[#D7AEB5]'
                  }`}
                />
                {touched.name && !nameValid && (
                  <p className="text-[12px] font-medium text-[#A62839] mt-1">Please enter your full name.</p>
                )}
              </div>

              <div>
                <label htmlFor="bn-address" className="block text-[13.5px] font-semibold text-[#2A1813] mb-1">
                  Complete Delivery Address <span className="text-[#8B2332]">*</span>
                </label>
                <textarea
                  id="bn-address"
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, address: true }))}
                  placeholder="House/flat no., street, area, city, state & PIN code"
                  className={`w-full p-3.5 rounded-xl bg-[#FFFDF9] border text-[15px] text-[#1D0F0C] focus:outline-none focus:ring-2 focus:ring-[#C98E96]/50 ${
                    touched.address && !addressValid ? 'border-[#A62839]' : 'border-[#D7AEB5]'
                  }`}
                />
                {touched.address && !addressValid && (
                  <p className="text-[12px] font-medium text-[#A62839] mt-1">
                    Please enter your complete delivery address.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="bn-phone" className="block text-[13.5px] font-semibold text-[#2A1813] mb-1">
                  Phone Number <span className="text-[#8B2332]">*</span>
                </label>
                <input
                  id="bn-phone"
                  type="tel"
                  inputMode="numeric"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s-]/g, ''))}
                  onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
                  placeholder="10-digit mobile number"
                  className={`w-full h-11 px-4 rounded-xl bg-[#FFFDF9] border text-[15px] text-[#1D0F0C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#C98E96]/50 ${
                    touched.phone && !phoneValid ? 'border-[#A62839]' : 'border-[#D7AEB5]'
                  }`}
                />
                {touched.phone && !phoneValid && (
                  <p className="text-[12px] font-medium text-[#A62839] mt-1">
                    Please enter a valid 10-digit phone number.
                  </p>
                )}
              </div>

              {/* Price Summary */}
              <dl className="rounded-2xl bg-[#FFFDF9] border border-[#E5D2D4] p-4 space-y-2 text-[14px]">
                <div className="flex justify-between">
                  <dt className="text-[#5F3A3A]">
                    Product ({buyNowItem.quantity} × {formatINR(buyNowItem.unitPrice)})
                  </dt>
                  <dd className="font-semibold text-[#1D0F0C] tabular-nums">{formatINR(subtotal)}</dd>
                </div>
                <div className="flex justify-between items-center">
                  <dt className="text-[#5F3A3A] inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5" />
                    <span>Delivery Charge</span>
                  </dt>
                  <dd className="font-semibold text-[#1D0F0C] tabular-nums">{formatINR(deliveryCharge)}</dd>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#E8D8D8] text-[17px] font-bold text-[#1D0F0C]">
                  <dt>Final Total</dt>
                  <dd className="tabular-nums">{formatINR(totalAmount)}</dd>
                </div>
              </dl>

              {submitError && (
                <p className="text-[13px] font-medium text-[#A62839] text-center">{submitError}</p>
              )}

              {/* Dusty Pink ORDER NOW Button — disabled until all 3 required fields are valid */}
              <button
                type="submit"
                disabled={!formValid || submitting || !hasWhatsAppConfigured}
                className="w-full min-h-[50px] px-6 rounded-full bg-[#C98E96] hover:bg-[#B87A83] active:scale-[0.985] text-white text-[15.5px] font-bold tracking-[0.06em] uppercase transition-all shadow-[0_8px_20px_rgba(184,122,131,0.34)] disabled:opacity-45 disabled:hover:bg-[#C98E96] disabled:active:scale-100 disabled:shadow-none disabled:cursor-not-allowed cursor-pointer"
              >
                {submitting ? 'Submitting Order...' : 'ORDER NOW'}
              </button>

              <p className="text-[12px] text-[#5F3A3A] text-center flex items-center justify-center gap-1.5 leading-snug">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Sends booking request to seller &amp; opens WhatsApp for prepaid confirmation.</span>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
