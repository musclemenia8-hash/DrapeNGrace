import { useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { FIXED_DELIVERY_CHARGE, formatINR } from '../lib/format';
import { getXsJpgUrl, getXsUrl, handleImageFallback } from '../lib/imageUrl';

export function CartView() {
  const { cart, cartSubtotal, discounts, updateCartQty, removeFromCart, startCartCheckout, navigate, notify } = useStore();
  const [couponInput, setCouponInput] = useState('');
  const [appliedCode, setAppliedCode] = useState<string>('');

  const activeDiscount = discounts.find(
    (d) => d.active && d.code.toUpperCase() === appliedCode.toUpperCase() && cartSubtotal >= (d.minOrder || 0)
  );
  const discountAmount = activeDiscount
    ? activeDiscount.type === 'percent'
      ? Math.round((cartSubtotal * activeDiscount.value) / 100)
      : Math.min(cartSubtotal, activeDiscount.value)
    : 0;

  const shippingCharge = cart.length === 0 ? 0 : FIXED_DELIVERY_CHARGE;

  const payableTotal = Math.max(0, cartSubtotal - discountAmount + shippingCharge);

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    const found = discounts.find((d) => d.active && d.code.toUpperCase() === code);
    if (!found) {
      notify('Coupon code is not valid or currently inactive.', 'error');
      return;
    }
    if (cartSubtotal < (found.minOrder || 0)) {
      notify(`Minimum order of ${formatINR(found.minOrder)} required for ${found.code}.`, 'error');
      return;
    }
    setAppliedCode(found.code);
    notify(`Coupon ${found.code} applied.`, 'success');
  };

  if (cart.length === 0) {
    return (
      <div className="w-full bg-transparent min-h-[65vh] flex items-center justify-center px-5 py-16">
        <div className="max-w-md w-full rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-10 text-center">
          <ShoppingBag className="w-12 h-12 text-[#967268] mx-auto mb-4" strokeWidth={1.5} />
          <h1 className="font-serif text-3xl font-semibold text-[#49352F] mb-2">Your shopping bag is empty</h1>
          <p className="text-[14.5px] text-[#6B524A] mb-6">
            Explore our curated kurtis, sarees, and festive Anarkalis crafted with effortless grace.
          </p>
          <button
            type="button"
            onClick={() => navigate('shop', { category: 'All' })}
            className="px-7 py-3 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold hover:bg-[#3A2924] cursor-pointer"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-transparent min-h-[70vh] py-10 sm:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-8">
        <h1 className="font-serif text-[36px] sm:text-[44px] font-semibold text-[#49352F] mb-8">
          Shopping Bag
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Items */}
          <div className="lg:col-span-8 space-y-4">
            {cart.map((item) => (
              <div
                key={`${item.productId}-${item.size}`}
                className="flex gap-4 sm:gap-5 rounded-2xl bg-[#FAF4EA] border border-[#D8C5A7] p-4"
              >
                <button
                  type="button"
                  onClick={() => navigate('product', { productId: item.productId })}
                  className="w-24 sm:w-28 aspect-[3/4] rounded-xl overflow-hidden bg-[#F7EAEA] shrink-0 cursor-pointer"
                >
                  <picture className="w-full h-full block">
                    <source type="image/webp" srcSet={getXsUrl(item.image)} />
                    <img
                      src={getXsJpgUrl(item.image)}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      onError={handleImageFallback(item.image, 'xs')}
                      className="w-full h-full object-cover object-top"
                    />
                  </picture>
                </button>

                <div className="flex-1 flex flex-col min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[12px] text-[#6B524A] tabular-nums">{item.sku}</p>
                      <button
                        type="button"
                        onClick={() => navigate('product', { productId: item.productId })}
                        className="text-left cursor-pointer"
                      >
                        <h2 className="font-serif text-[21px] font-semibold text-[#49352F] leading-snug line-clamp-2">
                          {item.name}
                        </h2>
                      </button>
                      <p className="text-[13.5px] text-[#6B524A] mt-0.5">
                        Size: {item.size}
                        {item.color ? ` · ${item.color}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.productId, item.size)}
                      aria-label={`Remove ${item.name}`}
                      className="p-2 rounded-full text-[#6B524A] hover:text-[#7A352C] hover:bg-[#E8DCC7] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-auto pt-4 flex items-center justify-between gap-3">
                    <div className="inline-flex items-center rounded-full border border-[#C9B393] bg-[#F3E8D5]">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.size, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#D8C5A7] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-[14px] font-semibold tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.size, item.quantity + 1)}
                        aria-label="Increase quantity"
                        className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#D8C5A7] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-right tabular-nums">
                      <p className="text-[17px] font-semibold text-[#49352F]">
                        {formatINR(item.unitPrice * item.quantity)}
                      </p>
                      <p className="text-[12px] text-[#6B524A]">
                        {formatINR(item.unitPrice)} each
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Summary */}
          <aside className="lg:col-span-4 rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-5 lg:sticky lg:top-24">
            <h2 className="font-serif text-2xl font-semibold text-[#49352F]">Order Summary</h2>

            {discounts.some((d) => d.active) && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Promo code"
                  className="flex-1 h-10 px-3.5 rounded-full bg-[#F3E8D5] border border-[#C9B393] text-sm uppercase"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="px-4 h-10 rounded-full border border-[#49352F] text-[#49352F] text-sm font-medium hover:bg-[#E8DCC7] cursor-pointer"
                >
                  Apply
                </button>
              </div>
            )}

            <dl className="space-y-2.5 text-[14.5px] border-t border-[#E8DCC7] pt-4">
              <div className="flex justify-between">
                <dt className="text-[#6B524A]">Subtotal</dt>
                <dd className="font-medium tabular-nums">{formatINR(cartSubtotal)}</dd>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#0E3B20]">
                  <dt>Discount ({appliedCode})</dt>
                  <dd className="font-medium tabular-nums">-{formatINR(discountAmount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-[#6B524A]">Delivery Charge</dt>
                <dd className="font-medium tabular-nums">
                  {formatINR(shippingCharge)}
                </dd>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E8DCC7] text-[17px] font-semibold">
                <dt>Total Payable</dt>
                <dd className="tabular-nums">{formatINR(payableTotal)}</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={startCartCheckout}
              className="w-full h-12 rounded-full bg-[#C98E96] hover:bg-[#B87A83] active:scale-[0.985] text-white text-[15px] font-bold tracking-[0.04em] uppercase transition-all cursor-pointer shadow-[0_8px_18px_rgba(184,122,131,0.3)]"
            >
              BUY NOW / PROCEED TO ORDER
            </button>

            <p className="text-[13px] text-[#543C34] text-center leading-relaxed">
              Prepaid orders via WhatsApp · Flat ₹100 delivery per order · 14 days return &amp; exchange policy.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
