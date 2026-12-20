import { FormEvent, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, MessageCircle, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, formatINR } from '../lib/format';
import type { OrderRecord, PaymentMethod } from '../types/store';

export function CheckoutView() {
  const { cart, cartSubtotal, settings, userProfile, user, placeOrder, navigate, notify } = useStore();

  const [customerName, setCustomerName] = useState(userProfile?.displayName || user?.displayName || '');
  const [mobile, setMobile] = useState(userProfile?.phone || '');
  const [email, setEmail] = useState(userProfile?.email || user?.email || '');
  const [addressLine, setAddressLine] = useState(userProfile?.addresses?.[0]?.addressLine || '');
  const [city, setCity] = useState(userProfile?.addresses?.[0]?.city || '');
  const [stateName, setStateName] = useState(userProfile?.addresses?.[0]?.state || '');
  const [pinCode, setPinCode] = useState(userProfile?.addresses?.[0]?.pinCode || '');
  const paymentMethod: PaymentMethod = 'prepaid_westro';
  const [gatewayStatus, setGatewayStatus] = useState<{ liveGatewayEnabled: boolean; westroReady: boolean } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    fetch('/api/payments/status')
      .then((r) => r.json())
      .then((d) => setGatewayStatus({ liveGatewayEnabled: Boolean(d?.liveGatewayEnabled), westroReady: Boolean(d?.westroReady) }))
      .catch(() => setGatewayStatus({ liveGatewayEnabled: false, westroReady: false }));
  }, []);

  const shippingCharge =
    settings.shippingConfig.freeAbove !== null && cartSubtotal >= settings.shippingConfig.freeAbove
      ? 0
      : settings.shippingConfig.flatCharge || 0;
  const totalAmount = cartSubtotal + shippingCharge;

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    if (!/^[0-9]{6}$/.test(pinCode.trim())) {
      notify('Please enter a valid 6-digit Indian PIN code.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const orderNumber = `DNG-${Date.now().toString().slice(-6)}`;
      const orderId = `ord-${Date.now()}`;

      const payRes = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: totalAmount, orderNumber, method: paymentMethod }),
      });
      const payData = await payRes.json();

      if (!payRes.ok) {
        throw new Error(payData?.error || 'Could not initiate prepaid checkout.');
      }

      const saved = await placeOrder({
        id: orderId,
        orderNumber,
        customerName: customerName.trim(),
        mobile: mobile.trim(),
        email: email.trim(),
        addressLine: addressLine.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pinCode: pinCode.trim(),
        items: cart,
        subtotal: cartSubtotal,
        discountCode: '',
        discountAmount: 0,
        shippingCharge,
        totalAmount,
        paymentMethod,
        paymentStatus: payData.gatewayConfigured ? 'pending_verification' : 'awaiting_gateway_setup',
        orderStatus: 'pending_payment',
        trackingNote: payData.message || 'Awaiting verified prepaid payment confirmation.',
      });

      setCompletedOrder(saved);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save order request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (completedOrder) {
    const waHref = buildWhatsAppLink(
      settings.whatsappNumber,
      `Hello Drape N Grace, I have submitted order request ${completedOrder.orderNumber} for ${formatINR(completedOrder.totalAmount)}. Please share verified prepaid payment instructions.`
    );
    return (
      <div className="w-full bg-[#F3E8D5] py-14 px-4 sm:px-8">
        <div className="max-w-2xl mx-auto rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-8 sm:p-10 space-y-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-8 h-8 text-[#967268] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs tracking-[0.12em] uppercase text-[#6B524A] font-medium">
                Order Reference Saved · Awaiting Prepaid Verification
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#49352F] mt-1">
                Order #{completedOrder.orderNumber}
              </h1>
            </div>
          </div>

          <div className="rounded-2xl bg-[#E8DCC7] border border-[#C9B393] p-4 text-[14px] text-[#49352F] leading-relaxed">
            <strong>No payment has been charged yet.</strong> Orders are confirmed strictly after verified prepaid payment gateway confirmation (Cash on Delivery is unavailable).
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[14px] border-t border-[#E8DCC7] pt-4">
            <div>
              <dt className="text-[#6B524A]">Recipient</dt>
              <dd className="font-medium">{completedOrder.customerName}</dd>
            </div>
            <div>
              <dt className="text-[#6B524A]">Mobile</dt>
              <dd className="font-medium tabular-nums">{completedOrder.mobile}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[#6B524A]">Delivery Address</dt>
              <dd className="font-medium">
                {completedOrder.addressLine}, {completedOrder.city}, {completedOrder.state} — {completedOrder.pinCode}
              </dd>
            </div>
            <div>
              <dt className="text-[#6B524A]">Total Payable (Prepaid)</dt>
              <dd className="font-semibold text-[18px] tabular-nums">{formatINR(completedOrder.totalAmount)}</dd>
            </div>
            <div>
              <dt className="text-[#543C34] font-medium">Payment Method</dt>
              <dd className="font-bold text-[#2E1E19]">WESTRO (Prepaid)</dd>
            </div>
            <div>
              <dt className="text-[#543C34] font-medium">Payment Status</dt>
              <dd className="font-bold text-[#2E1E19]">Awaiting WESTRO Verification</dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-w-[220px] h-11 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#3A2924]"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Confirm Prepaid Link on WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="px-6 h-11 rounded-full border border-[#B8988E] text-[#49352F] text-sm font-medium hover:bg-[#E8DCC7] cursor-pointer"
            >
              Return Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="w-full bg-[#F3E8D5] py-20 px-4 text-center">
        <h1 className="font-serif text-3xl font-semibold mb-3">No items to check out</h1>
        <button
          type="button"
          onClick={() => navigate('shop', { category: 'All' })}
          className="px-6 py-2.5 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium cursor-pointer"
        >
          Browse Collection
        </button>
      </div>
    );
  }

  return (
    <div className="w-full bg-[#F3E8D5] py-10 sm:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-8">
        <div className="mb-8">
          <p className="text-[12px] tracking-[0.14em] uppercase text-[#6B524A] font-medium mb-1">
            Prepaid Orders Only · COD Not Available
          </p>
          <h1 className="font-serif text-[36px] sm:text-[44px] font-semibold text-[#49352F]">
            Secure Checkout
          </h1>
        </div>

        {gatewayStatus && !gatewayStatus.liveGatewayEnabled && (
          <div className="mb-6 rounded-2xl bg-[#E8DCC7] border border-[#B8988E] p-4 flex items-start gap-3 text-[15px] text-[#2E1E19]">
            <AlertCircle className="w-5 h-5 text-[#6E3B2B] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>WESTRO Setup Pending:</strong> Live automated payment processing activates once WESTRO merchant credentials are added to server environment settings. Submitting below saves your order request as awaiting WESTRO verification without charging any card.
            </p>
          </div>
        )}

        <form onSubmit={handleCheckout} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Customer & Shipping Form */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 sm:p-7 space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-[#49352F]">Delivery Details</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="co-name" className="block text-[13px] font-medium mb-1">
                    Full Name *
                  </label>
                  <input
                    id="co-name"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter recipient full name"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="co-mobile" className="block text-[13px] font-medium mb-1">
                    Mobile Number *
                  </label>
                  <input
                    id="co-mobile"
                    required
                    type="tel"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="co-email" className="block text-[13px] font-medium mb-1">
                  Email Address
                </label>
                <input
                  id="co-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="For order updates"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm"
                />
              </div>

              <div>
                <label htmlFor="co-address" className="block text-[13px] font-medium mb-1">
                  Complete Delivery Address *
                </label>
                <textarea
                  id="co-address"
                  required
                  rows={2}
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  placeholder="House/flat no., building, street, landmark"
                  className="w-full p-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="co-city" className="block text-[13px] font-medium mb-1">
                    City *
                  </label>
                  <input
                    id="co-city"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="co-state" className="block text-[13px] font-medium mb-1">
                    State *
                  </label>
                  <input
                    id="co-state"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="co-pin" className="block text-[13px] font-medium mb-1">
                    PIN Code *
                  </label>
                  <input
                    id="co-pin"
                    required
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="6 digits"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Prepaid Payment Method: WESTRO only */}
            <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 sm:p-7 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-[26px] font-bold text-[#2E1E19]">Payment Method</h2>
                <Lock className="w-5 h-5 text-[#6E3B2B]" />
              </div>
              <p className="text-[14.5px] text-[#543C34] font-medium">
                Orders are processed securely via <strong>WESTRO</strong> prepaid checkout only.
              </p>

              <div className="flex items-center gap-3.5 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#FFEBDD] to-[#FFD8BE] border border-[#DFAA8A]">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked
                  readOnly
                  aria-label="WESTRO Prepaid Payment"
                  className="accent-[#3B211B] w-4 h-4 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[16.5px] font-bold text-[#2A1813] tracking-[0.02em]">
                    WESTRO
                  </p>
                  <p className="text-[13.5px] font-medium text-[#5A3427]">
                    {gatewayStatus?.westroReady
                      ? 'Connected · Ready for secure prepaid checkout'
                      : 'Selected payment method · Awaiting server credential connection'}
                  </p>
                </div>
                <ShieldCheck className="w-5 h-5 text-[#3B211B] shrink-0" />
              </div>
            </div>
          </div>

          {/* Order Review */}
          <aside className="lg:col-span-5 rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 sm:p-7 space-y-5 lg:sticky lg:top-24">
            <h2 className="font-serif text-2xl font-semibold text-[#49352F]">Review Order</h2>

            <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
              {cart.map((item) => (
                <div key={`${item.productId}-${item.size}`} className="flex items-center gap-3">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-14 h-18 rounded-lg object-cover object-top bg-[#E8DCC7] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-medium truncate">{item.name}</p>
                    <p className="text-[12.5px] text-[#6B524A] tabular-nums">
                      {item.size} × {item.quantity}
                    </p>
                  </div>
                  <p className="text-[14.5px] font-semibold tabular-nums shrink-0">
                    {formatINR(item.unitPrice * item.quantity)}
                  </p>
                </div>
              ))}
            </div>

            <dl className="space-y-2 pt-4 border-t border-[#E8DCC7] text-[14.5px]">
              <div className="flex justify-between">
                <dt className="text-[#6B524A]">Subtotal</dt>
                <dd className="tabular-nums">{formatINR(cartSubtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6B524A]">Shipping (Pan India)</dt>
                <dd className="tabular-nums">{shippingCharge === 0 ? 'Included' : formatINR(shippingCharge)}</dd>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E8DCC7] text-[18px] font-semibold">
                <dt>Total Payable</dt>
                <dd className="tabular-nums">{formatINR(totalAmount)}</dd>
              </div>
            </dl>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-full bg-[#49352F] text-[#F3E8D5] text-[15px] font-semibold hover:bg-[#3A2924] transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Saving Order Request...' : 'Place Prepaid Order Request'}
            </button>

            <div className="flex items-center justify-center gap-2 text-[12.5px] text-[#6B524A]">
              <ShieldCheck className="w-4 h-4 text-[#967268]" />
              <span>Orders confirmed only after verified payment</span>
            </div>
          </aside>
        </form>
      </div>
    </div>
  );
}
