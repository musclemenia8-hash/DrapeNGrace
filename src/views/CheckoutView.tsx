import { FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  Truck,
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
import type { OrderRecord } from '../types/store';

interface FieldErrors {
  customerName?: string;
  mobile?: string;
  addressLine?: string;
  city?: string;
  stateName?: string;
  pinCode?: string;
}

export function CheckoutView() {
  const {
    cart,
    checkoutMode,
    buyNowItem,
    updateBuyNowQty,
    updateCartQty,
    settings,
    userProfile,
    user,
    placeOrder,
    submitOrderBackupEnquiry,
    navigate,
    notify,
  } = useStore();

  const [customerName, setCustomerName] = useState(userProfile?.displayName || user?.displayName || '');
  const [mobile, setMobile] = useState(userProfile?.phone || '');
  const [addressLine, setAddressLine] = useState(userProfile?.addresses?.[0]?.addressLine || '');
  const [city, setCity] = useState(userProfile?.addresses?.[0]?.city || '');
  const [stateName, setStateName] = useState(userProfile?.addresses?.[0]?.state || '');
  const [pinCode, setPinCode] = useState(userProfile?.addresses?.[0]?.pinCode || '');
  const [landmark, setLandmark] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [handoff, setHandoff] = useState<{
    orderNumber: string;
    orderDateTime: string;
    waHref: string;
    message: string;
    totalAmount: number;
    savedToServer: boolean;
  } | null>(null);

  // Strictly isolate single-product Buy Now from unrelated cart items
  const activeItems = useMemo(() => {
    if (checkoutMode === 'buy_now' && buyNowItem) {
      return [buyNowItem];
    }
    return cart;
  }, [checkoutMode, buyNowItem, cart]);

  const subtotal = useMemo(
    () => activeItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [activeItems]
  );

  // Fixed ₹100 delivery charge applied ONCE per order (never per quantity, never twice)
  const deliveryCharge = activeItems.length > 0 ? FIXED_DELIVERY_CHARGE : 0;
  const totalAmount = subtotal + deliveryCharge;
  const waConfiguredDigits = normalizeWhatsAppDigits(settings.whatsappNumber);
  const hasWhatsAppConfigured = waConfiguredDigits.length >= 10;
  const mobileDigitsOnly = mobile.replace(/\D/g, '');
  const isCheckoutFormReady =
    customerName.trim().length >= 2 &&
    mobileDigitsOnly.length >= 10 &&
    mobileDigitsOnly.length <= 12 &&
    addressLine.trim().length >= 5 &&
    city.trim().length >= 2 &&
    stateName.trim().length >= 2 &&
    /^[0-9]{6}$/.test(pinCode.trim());

  const validate = (): boolean => {
    const next: FieldErrors = {};
    const cleanName = customerName.trim();
    const cleanMobile = mobile.replace(/\D/g, '');
    const cleanAddr = addressLine.trim();
    const cleanCity = city.trim();
    const cleanState = stateName.trim();
    const cleanPin = pinCode.trim();

    if (cleanName.length < 2) next.customerName = 'Please enter your full name.';
    if (cleanMobile.length < 10 || cleanMobile.length > 12) {
      next.mobile = 'Please enter a valid 10-digit mobile number.';
    }
    if (cleanAddr.length < 5) next.addressLine = 'Please enter your complete delivery address.';
    if (cleanCity.length < 2) next.city = 'Please enter your city.';
    if (cleanState.length < 2) next.stateName = 'Please enter your state.';
    if (!/^[0-9]{6}$/.test(cleanPin)) next.pinCode = 'Please enter a valid 6-digit PIN code.';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleConfirmWhatsAppOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (activeItems.length === 0) return;

    if (!validate()) {
      notify('Please fill in all required delivery details accurately.', 'error');
      return;
    }

    if (!hasWhatsAppConfigured) {
      notify('Business WhatsApp number is not configured yet. Please update it in Website Settings.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const now = new Date();
      const orderNumber = `DNG-${now.getTime().toString().slice(-6)}`;
      const orderId = `ord-${now.getTime()}`;
      const orderDateTime = now.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });

      const message = buildWhatsAppOrderMessage({
        orderNumber,
        orderDateTime,
        customerName,
        mobile,
        addressLine,
        city,
        state: stateName,
        pinCode,
        landmark,
        items: activeItems,
        subtotal,
        deliveryCharge,
        totalAmount,
      });

      const waHref = buildWhatsAppLink(settings.whatsappNumber, message);

      // Record order request honestly as pending_payment / pending_verification (NEVER paid!)
      const recordInput: Omit<OrderRecord, 'createdAt' | 'userId'> = {
        id: orderId,
        orderNumber,
        customerName: customerName.trim(),
        mobile: mobile.trim(),
        email: userProfile?.email || user?.email || '',
        addressLine: addressLine.trim(),
        landmark: landmark.trim() || undefined,
        city: city.trim(),
        state: stateName.trim(),
        pinCode: pinCode.trim(),
        items: activeItems,
        subtotal,
        discountCode: '',
        discountAmount: 0,
        shippingCharge: deliveryCharge,
        totalAmount,
        paymentMethod: 'prepaid_whatsapp',
        paymentStatus: 'pending_verification',
        orderStatus: 'pending_payment',
        orderSource: checkoutMode === 'buy_now' && buyNowItem ? 'buy_now' : 'cart',
        trackingNote: 'Awaiting customer WhatsApp booking message and prepaid payment confirmation.',
      };

      // Keep cart/buy-now intact until user leaves so entered details are never lost if WhatsApp takes time
      let savedToServer = false;
      try {
        await placeOrder({
          ...recordInput,
          orderSource: 'buy_now',
        });
        if (user?.emailVerified) savedToServer = true;
      } catch (err) {
        console.warn('Firestore order save notice:', err);
      }

      // Guests persist a validated booking record to Admin Enquiries so seller receives every order
      if (!savedToServer) {
        savedToServer = await submitOrderBackupEnquiry({
          orderNumber,
          name: customerName.trim(),
          phone: mobile.trim(),
          email: userProfile?.email || user?.email || '',
          message,
        });
      }

      setHandoff({
        orderNumber,
        orderDateTime,
        waHref,
        message,
        totalAmount,
        savedToServer,
      });

      // Open WhatsApp click-to-chat using a safe anchor navigation (works on Android, iPhone, Desktop & Web)
      const anchor = document.createElement('a');
      anchor.href = waHref;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);

      notify('Order request prepared! Please review and press Send in WhatsApp.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to prepare your WhatsApp order.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyMessage = async () => {
    if (!handoff) return;
    try {
      await navigator.clipboard.writeText(handoff.message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
      notify('Order details copied.', 'success');
    } catch {
      notify('Could not copy automatically. Please open WhatsApp directly.', 'info');
    }
  };

  if (activeItems.length === 0) {
    return (
      <div className="w-full bg-transparent py-20 px-4 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#1D0F0C] mb-3">
          No product selected for checkout
        </h1>
        <p className="text-[15.5px] text-[#4A322B] mb-6">
          Choose a product and click Buy Now, or add items to your bag to continue.
        </p>
        <button
          type="button"
          onClick={() => navigate('shop', { category: 'All' })}
          className="px-7 py-3 rounded-full bg-[#3A2223] text-[#FBECEF] text-[15px] font-semibold cursor-pointer hover:bg-[#2A1617]"
        >
          Browse Collection
        </button>
      </div>
    );
  }

  return (
    <div className="w-full bg-transparent py-9 sm:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-8">
        <div className="mb-7 sm:mb-9">
          <p className="text-[12.5px] tracking-[0.15em] uppercase text-[#4B2627] font-bold mb-1">
            {checkoutMode === 'buy_now' && buyNowItem
              ? 'Express Buy Now · Single Product Order'
              : 'Shopping Bag Checkout'}{' '}
            · Prepaid Order Only
          </p>
          <h1 className="font-serif text-[36px] sm:text-[48px] font-bold text-[#1D0F0C] leading-tight">
            Order Details &amp; WhatsApp Booking
          </h1>
        </div>

        {!hasWhatsAppConfigured && (
          <div className="mb-6 rounded-2xl bg-[#F7EAEA] border border-[#C88E93] p-4 flex items-start gap-3 text-[15px] text-[#2A1813]">
            <AlertCircle className="w-5 h-5 text-[#7A2330] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>WhatsApp Number Pending Setup:</strong> Please configure the official business WhatsApp number in{' '}
              <strong>Admin Dashboard → Website Settings</strong> before customers submit orders.
            </p>
          </div>
        )}

        {/* Honest WhatsApp handoff panel — keeps all entered details visible and NEVER fakes payment success */}
        {handoff && (
          <div className="mb-7 rounded-3xl bg-[#FBECEF] border-2 border-[#C88E93] p-5 sm:p-7 space-y-4 shadow-[0_10px_28px_rgba(95,52,56,0.12)]">
            <div className="flex items-start gap-3">
              <MessageCircle className="w-7 h-7 text-[#1B6E3A] shrink-0 mt-0.5" />
              <div>
                <p className="text-[12px] uppercase tracking-[0.14em] font-bold text-[#4B2627]">
                  Step Pending · Send Message in WhatsApp
                </p>
                <h2 className="font-serif text-[26px] sm:text-[32px] font-bold text-[#1D0F0C] leading-snug">
                  Order ID #{handoff.orderNumber} ({formatINR(handoff.totalAmount)})
                </h2>
                <p className="text-[13px] font-medium text-[#5F3A3A] mt-0.5 tabular-nums">
                  {handoff.orderDateTime}
                </p>
                <p className="text-[14.5px] sm:text-[15.5px] text-[#2E1B16] mt-1 leading-relaxed">
                  {handoff.savedToServer
                    ? 'Your order request has been saved for the seller, but it is '
                    : 'Your order is '}
                  <strong>not confirmed or paid yet</strong>. Please press <strong>Send</strong> inside WhatsApp so our team can confirm availability and share prepaid payment instructions.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href={handoff.waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-[220px] h-12 px-6 rounded-full bg-[#1C6B3A] hover:bg-[#15542D] text-[#FFFFFF] text-[15px] font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                <MessageCircle className="w-5 h-5" />
                <span>Open WhatsApp Again</span>
                <ExternalLink className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={handleCopyMessage}
                className="h-12 px-5 rounded-full bg-[#FAF4EA] border border-[#C9B393] text-[#1D0F0C] text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#E8DCC7] cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-[#1C6B3A]" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied' : 'Copy Message'}</span>
              </button>
            </div>
          </div>
        )}

        <form
          onSubmit={handleConfirmWhatsAppOrder}
          noValidate
          className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-start"
        >
          {/* Left: Customer Delivery Information + Payment Selection */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-5 sm:p-7 space-y-4">
              <h2 className="font-serif text-[27px] sm:text-[30px] font-bold text-[#1D0F0C]">
                Customer Information
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="co-name" className="block text-[14px] font-semibold text-[#2A1813] mb-1">
                    Full Name <span className="text-[#8B2332]">*</span>
                  </label>
                  <input
                    id="co-name"
                    required
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (errors.customerName) setErrors((p) => ({ ...p, customerName: undefined }));
                    }}
                    placeholder="Enter your full name"
                    className={`w-full h-12 px-4 rounded-xl bg-[#F3E8D5] border text-[15.5px] text-[#1D0F0C] focus:outline-none focus:ring-2 focus:ring-[#4B2627]/35 ${
                      errors.customerName ? 'border-[#A62839]' : 'border-[#C9B393]'
                    }`}
                  />
                  {errors.customerName && (
                    <p className="text-[12.5px] font-medium text-[#A62839] mt-1">{errors.customerName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="co-mobile" className="block text-[14px] font-semibold text-[#2A1813] mb-1">
                    Mobile Number <span className="text-[#8B2332]">*</span>
                  </label>
                  <input
                    id="co-mobile"
                    required
                    type="tel"
                    inputMode="numeric"
                    value={mobile}
                    onChange={(e) => {
                      setMobile(e.target.value.replace(/[^\d+\s-]/g, ''));
                      if (errors.mobile) setErrors((p) => ({ ...p, mobile: undefined }));
                    }}
                    placeholder="10-digit mobile number"
                    className={`w-full h-12 px-4 rounded-xl bg-[#F3E8D5] border text-[15.5px] text-[#1D0F0C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4B2627]/35 ${
                      errors.mobile ? 'border-[#A62839]' : 'border-[#C9B393]'
                    }`}
                  />
                  {errors.mobile && (
                    <p className="text-[12.5px] font-medium text-[#A62839] mt-1">{errors.mobile}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="co-address" className="block text-[14px] font-semibold text-[#2A1813] mb-1">
                  Complete Delivery Address <span className="text-[#8B2332]">*</span>
                </label>
                <textarea
                  id="co-address"
                  required
                  rows={2}
                  value={addressLine}
                  onChange={(e) => {
                    setAddressLine(e.target.value);
                    if (errors.addressLine) setErrors((p) => ({ ...p, addressLine: undefined }));
                  }}
                  placeholder="House/flat no., building, street, area"
                  className={`w-full p-3.5 rounded-xl bg-[#F3E8D5] border text-[15.5px] text-[#1D0F0C] focus:outline-none focus:ring-2 focus:ring-[#4B2627]/35 ${
                    errors.addressLine ? 'border-[#A62839]' : 'border-[#C9B393]'
                  }`}
                />
                {errors.addressLine && (
                  <p className="text-[12.5px] font-medium text-[#A62839] mt-1">{errors.addressLine}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="co-city" className="block text-[14px] font-semibold text-[#2A1813] mb-1">
                    City <span className="text-[#8B2332]">*</span>
                  </label>
                  <input
                    id="co-city"
                    required
                    value={city}
                    onChange={(e) => {
                      setCity(e.target.value);
                      if (errors.city) setErrors((p) => ({ ...p, city: undefined }));
                    }}
                    placeholder="City"
                    className={`w-full h-12 px-4 rounded-xl bg-[#F3E8D5] border text-[15.5px] text-[#1D0F0C] focus:outline-none focus:ring-2 focus:ring-[#4B2627]/35 ${
                      errors.city ? 'border-[#A62839]' : 'border-[#C9B393]'
                    }`}
                  />
                  {errors.city && (
                    <p className="text-[12.5px] font-medium text-[#A62839] mt-1">{errors.city}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="co-state" className="block text-[14px] font-semibold text-[#2A1813] mb-1">
                    State <span className="text-[#8B2332]">*</span>
                  </label>
                  <input
                    id="co-state"
                    required
                    value={stateName}
                    onChange={(e) => {
                      setStateName(e.target.value);
                      if (errors.stateName) setErrors((p) => ({ ...p, stateName: undefined }));
                    }}
                    placeholder="State"
                    className={`w-full h-12 px-4 rounded-xl bg-[#F3E8D5] border text-[15.5px] text-[#1D0F0C] focus:outline-none focus:ring-2 focus:ring-[#4B2627]/35 ${
                      errors.stateName ? 'border-[#A62839]' : 'border-[#C9B393]'
                    }`}
                  />
                  {errors.stateName && (
                    <p className="text-[12.5px] font-medium text-[#A62839] mt-1">{errors.stateName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="co-pin" className="block text-[14px] font-semibold text-[#2A1813] mb-1">
                    PIN Code <span className="text-[#8B2332]">*</span>
                  </label>
                  <input
                    id="co-pin"
                    required
                    inputMode="numeric"
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => {
                      setPinCode(e.target.value.replace(/\D/g, ''));
                      if (errors.pinCode) setErrors((p) => ({ ...p, pinCode: undefined }));
                    }}
                    placeholder="6 digits"
                    className={`w-full h-12 px-4 rounded-xl bg-[#F3E8D5] border text-[15.5px] text-[#1D0F0C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4B2627]/35 ${
                      errors.pinCode ? 'border-[#A62839]' : 'border-[#C9B393]'
                    }`}
                  />
                  {errors.pinCode && (
                    <p className="text-[12.5px] font-medium text-[#A62839] mt-1">{errors.pinCode}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="co-landmark" className="block text-[14px] font-semibold text-[#2A1813] mb-1">
                  Landmark <span className="text-[#6B524A] font-normal">(Optional)</span>
                </label>
                <input
                  id="co-landmark"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Nearby temple, school, market, or road"
                  className="w-full h-12 px-4 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-[15.5px] text-[#1D0F0C] focus:outline-none focus:ring-2 focus:ring-[#4B2627]/35"
                />
              </div>
            </div>

            {/* Payment Method: Prepaid Order Only (Coordinated via WhatsApp) */}
            <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-5 sm:p-7 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-[27px] sm:text-[30px] font-bold text-[#1D0F0C]">
                  Payment Method
                </h2>
                <ShieldCheck className="w-5 h-5 text-[#4B2627]" />
              </div>

              <div className="flex items-start gap-3.5 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#FBECEF] to-[#F0D5D7] border border-[#D7AEB5]">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked
                  readOnly
                  aria-label="Prepaid Order"
                  className="accent-[#2C1819] w-4 h-4 mt-1 shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <p className="text-[17px] font-bold text-[#1D0F0C]">
                    Payment Method: Prepaid Order
                  </p>
                  <p className="text-[14px] sm:text-[14.5px] text-[#3C2324] leading-relaxed">
                    You will receive order confirmation and verified prepaid payment instructions directly on WhatsApp after sending your order booking message. No money is charged on this website.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live Order Summary with Automatic ₹100 Delivery Charge */}
          <aside className="lg:col-span-5 rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-5 sm:p-7 space-y-5 lg:sticky lg:top-24 shadow-[0_10px_26px_rgba(72,39,40,0.08)]">
            <h2 className="font-serif text-[27px] sm:text-[30px] font-bold text-[#1D0F0C]">
              Order Summary
            </h2>

            <div className="space-y-4 max-h-[360px] overflow-y-auto pr-1">
              {activeItems.map((item) => {
                const isBuyNow = checkoutMode === 'buy_now' && buyNowItem?.productId === item.productId;
                return (
                  <div
                    key={`${item.productId}-${item.size}-${item.color}`}
                    className="flex items-start gap-3.5 pb-4 border-b border-[#E8DCC7] last:border-b-0 last:pb-0"
                  >
                    <picture className="w-16 h-22 rounded-xl overflow-hidden bg-[#F7EAEA] border border-[#D7AEB5]/60 shrink-0 block">
                      <source type="image/webp" srcSet={getXsUrl(item.image)} />
                      <img
                        src={getXsJpgUrl(item.image)}
                        alt={item.name}
                        onError={handleImageFallback(item.image, 'xs')}
                        className="w-full h-full object-cover object-top"
                      />
                    </picture>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-semibold text-[#5F3A3A] tabular-nums">{item.sku}</p>
                      <p className="text-[16px] font-bold text-[#1D0F0C] leading-snug line-clamp-2">
                        {item.name}
                      </p>
                      <p className="text-[13.5px] text-[#4A322B] mt-0.5">
                        {item.size}
                        {item.color ? ` · ${item.color}` : ''}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-full border border-[#C9B393] bg-[#F3E8D5]">
                          <button
                            type="button"
                            onClick={() =>
                              isBuyNow
                                ? updateBuyNowQty(item.quantity - 1)
                                : updateCartQty(item.productId, item.size, Math.max(1, item.quantity - 1))
                            }
                            aria-label="Decrease quantity"
                            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#D8C5A7] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-[14px] font-bold text-[#1D0F0C] tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              isBuyNow
                                ? updateBuyNowQty(item.quantity + 1)
                                : updateCartQty(item.productId, item.size, item.quantity + 1)
                            }
                            aria-label="Increase quantity"
                            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#D8C5A7] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <p className="text-[16px] font-bold text-[#1D0F0C] tabular-nums">
                          {formatINR(item.unitPrice * item.quantity)}
                        </p>
                      </div>
                      <p className="text-[12px] text-[#6B524A] mt-1 tabular-nums">
                        {formatINR(item.unitPrice)} × {item.quantity}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <dl className="space-y-2.5 pt-4 border-t border-[#E8DCC7] text-[15.5px]">
              <div className="flex justify-between">
                <dt className="text-[#4A322B] font-medium">
                  {activeItems.length === 1 ? 'Product Price' : 'Subtotal'}
                  {activeItems.length === 1 && activeItems[0].quantity > 1
                    ? ` (${activeItems[0].quantity} pcs)`
                    : ''}
                </dt>
                <dd className="font-semibold text-[#1D0F0C] tabular-nums">{formatINR(subtotal)}</dd>
              </div>
              <div className="flex justify-between items-center">
                <dt className="text-[#4A322B] font-medium inline-flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-[#5F3A3A]" />
                  <span>Delivery Charge</span>
                </dt>
                <dd className="font-semibold text-[#1D0F0C] tabular-nums">
                  {formatINR(deliveryCharge)}
                </dd>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#D8C5A7] text-[20px] font-bold text-[#1D0F0C]">
                <dt>Total Payable</dt>
                <dd className="tabular-nums">{formatINR(totalAmount)}</dd>
              </div>
              <p className="text-[12.5px] text-[#5F3A3A]">
                Flat ₹100 delivery charge applied once per order.
              </p>
            </dl>

            <button
              type="submit"
              disabled={!isCheckoutFormReady || submitting || !hasWhatsAppConfigured}
              className="w-full min-h-[52px] px-5 rounded-full bg-[#C98E96] hover:bg-[#B87A83] active:scale-[0.985] text-white text-[15.5px] font-bold tracking-[0.06em] uppercase inline-flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-45 disabled:hover:bg-[#C98E96] disabled:active:scale-100 disabled:shadow-none disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(184,122,131,0.34)]"
            >
              <span>
                {submitting ? 'Submitting Order...' : 'ORDER NOW'}
              </span>
            </button>

            <p className="text-[12.5px] text-[#4A322B] text-center leading-relaxed">
              Clicking opens WhatsApp with your pre-filled order details. Your booking is confirmed only after you send the message and we share payment instructions.
            </p>
          </aside>
        </form>
      </div>
    </div>
  );
}
