import { FormEvent, useEffect, useState } from 'react';
import { LogOut, MapPin, Package, Plus, Trash2, User as UserIcon } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../lib/format';
import type { SavedAddress } from '../types/store';

export function AccountView() {
  const {
    user,
    userProfile,
    signInWithGoogle,
    signOutUser,
    saveUserProfile,
    orders,
    requestOrderReturn,
    navigate,
    notify,
  } = useStore();

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [newAddr, setNewAddr] = useState<Omit<SavedAddress, 'id'>>({
    label: 'Home',
    fullName: '',
    mobile: '',
    addressLine: '',
    city: '',
    state: '',
    pinCode: '',
  });
  const [showAddrForm, setShowAddrForm] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || user?.displayName || '');
      setPhone(userProfile.phone || '');
      setAddresses(userProfile.addresses || []);
    }
  }, [userProfile, user]);

  if (!user) {
    return (
      <div className="w-full bg-transparent min-h-[65vh] flex items-center justify-center px-5 py-16">
        <div className="max-w-md w-full rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-9 text-center space-y-5">
          <UserIcon className="w-12 h-12 text-[#967268] mx-auto" strokeWidth={1.5} />
          <h1 className="font-serif text-3xl font-semibold text-[#49352F]">Customer Account</h1>
          <p className="text-[14.5px] text-[#6B524A] leading-relaxed">
            Sign in with Google to view your prepaid order history, manage saved delivery addresses, and sync your wishlist across devices.
          </p>
          <button
            type="button"
            onClick={signInWithGoogle}
            className="w-full h-12 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold hover:bg-[#3A2924] transition-colors cursor-pointer"
          >
            Continue with Google
          </button>
        </div>
      </div>
    );
  }

  const myOrders = orders.filter((o) => o.userId === user.uid);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await saveUserProfile({
        displayName: displayName.trim(),
        email: user.email || '',
        phone: phone.trim(),
        addresses,
      });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    }
  };

  const handleAddAddress = async (e: FormEvent) => {
    e.preventDefault();
    const next = [...addresses, { id: `addr-${Date.now()}`, ...newAddr }];
    setAddresses(next);
    setShowAddrForm(false);
    setNewAddr({ label: 'Home', fullName: '', mobile: '', addressLine: '', city: '', state: '', pinCode: '' });
    try {
      await saveUserProfile({
        displayName: displayName.trim(),
        email: user.email || '',
        phone: phone.trim(),
        addresses: next,
      });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save address.', 'error');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    const next = addresses.filter((a) => a.id !== id);
    setAddresses(next);
    await saveUserProfile({
      displayName: displayName.trim(),
      email: user.email || '',
      phone: phone.trim(),
      addresses: next,
    });
  };

  return (
    <div className="w-full bg-transparent py-10 sm:py-14">
      <div className="max-w-5xl mx-auto px-4 sm:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#D8C5A7] pb-6">
          <div>
            <p className="text-[12px] tracking-[0.14em] uppercase text-[#6B524A] font-medium">My Account</p>
            <h1 className="font-serif text-[36px] sm:text-[42px] font-semibold text-[#49352F]">
              Welcome, {user.displayName || 'Guest'}
            </h1>
            <p className="text-[14px] text-[#6B524A]">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={signOutUser}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#B8988E] text-[#49352F] text-sm font-medium hover:bg-[#E8DCC7] cursor-pointer self-start sm:self-auto"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Profile & Addresses */}
          <div className="lg:col-span-5 space-y-6">
            <form
              onSubmit={handleSaveProfile}
              className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-4"
            >
              <h2 className="font-serif text-2xl font-semibold">Profile Details</h2>
              <div>
                <label htmlFor="acc-name" className="block text-[13px] font-medium mb-1">Full Name</label>
                <input
                  id="acc-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm"
                />
              </div>
              <div>
                <label htmlFor="acc-phone" className="block text-[13px] font-medium mb-1">Mobile Number</label>
                <input
                  id="acc-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 ..."
                  className="w-full h-10 px-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full h-10 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold cursor-pointer"
              >
                Save Profile
              </button>
            </form>

            <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl font-semibold flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#967268]" />
                  <span>Saved Addresses</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddrForm((v) => !v)}
                  className="text-sm font-medium text-[#49352F] flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              </div>

              {addresses.length === 0 && !showAddrForm && (
                <p className="text-[13.5px] text-[#6B524A]">No saved addresses yet.</p>
              )}

              {addresses.map((addr) => (
                <div key={addr.id} className="rounded-2xl bg-[#F3E8D5] border border-[#D8C5A7] p-3.5 flex justify-between gap-2 text-[13.5px]">
                  <div>
                    <p className="font-semibold">{addr.label} — {addr.fullName}</p>
                    <p className="text-[#5C453D]">{addr.addressLine}, {addr.city}, {addr.state} {addr.pinCode}</p>
                    <p className="text-[#6B524A] tabular-nums">{addr.mobile}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr.id)}
                    aria-label="Delete address"
                    className="p-1.5 text-[#6B524A] hover:text-[#7A352C] self-start cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}

              {showAddrForm && (
                <form onSubmit={handleAddAddress} className="space-y-2.5 pt-2 border-t border-[#E8DCC7]">
                  <input required placeholder="Label (Home / Work)" value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  <input required placeholder="Recipient Name" value={newAddr.fullName} onChange={(e) => setNewAddr({ ...newAddr, fullName: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  <input required placeholder="Mobile Number" value={newAddr.mobile} onChange={(e) => setNewAddr({ ...newAddr, mobile: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  <input required placeholder="Street Address" value={newAddr.addressLine} onChange={(e) => setNewAddr({ ...newAddr, addressLine: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  <div className="grid grid-cols-3 gap-2">
                    <input required placeholder="City" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                    <input required placeholder="State" value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                    <input required placeholder="PIN" maxLength={6} value={newAddr.pinCode} onChange={(e) => setNewAddr({ ...newAddr, pinCode: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  </div>
                  <button type="submit" className="w-full h-9 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium cursor-pointer">
                    Save Address
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Order History */}
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-serif text-2xl font-semibold flex items-center gap-2">
              <Package className="w-5 h-5 text-[#967268]" />
              <span>Order History</span>
            </h2>
            {myOrders.length === 0 ? (
              <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-8 text-center">
                <p className="text-[15px] text-[#6B524A] mb-4">You have not placed any orders yet.</p>
                <button
                  type="button"
                  onClick={() => navigate('shop', { category: 'All' })}
                  className="px-6 py-2.5 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium cursor-pointer"
                >
                  Explore Collection
                </button>
              </div>
            ) : (
              myOrders.map((ord) => (
                <div key={ord.id} className="rounded-2xl bg-[#FAF4EA] border border-[#D8C5A7] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E8DCC7]">
                    <div>
                      <p className="font-semibold text-[15px] tabular-nums">Order #{ord.orderNumber}</p>
                      <p className="text-[12.5px] text-[#6B524A]">
                        Status: {ord.orderStatus.replace(/_/g, ' ')} · Payment: {ord.paymentStatus.replace(/_/g, ' ')}
                      </p>
                    </div>
                    <p className="text-[16px] font-semibold tabular-nums">{formatINR(ord.totalAmount)}</p>
                  </div>
                  <div className="space-y-1.5 text-[13.5px] text-[#5C453D]">
                    {ord.items.map((it, idx) => (
                      <p key={idx}>
                        {it.name} ({it.size}) × {it.quantity} — {formatINR(it.unitPrice * it.quantity)}
                      </p>
                    ))}
                  </div>
                  {ord.trackingNote && (
                    <p className="text-[12.5px] text-[#6B524A] italic">{ord.trackingNote}</p>
                  )}
                  {ord.orderStatus === 'delivered' && (
                    <button
                      type="button"
                      onClick={() => requestOrderReturn(ord.id, 'Customer requested 14-day return/exchange')}
                      className="text-[13px] font-medium underline text-[#49352F] cursor-pointer"
                    >
                      Request 14-Day Return / Exchange
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
