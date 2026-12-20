import { Grid, Heart, Home, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';

/**
 * Floating Bottom Navigation — strictly 4 options:
 * 1. Home
 * 2. All Products
 * 3. Add to Cart (opens shopping cart)
 * 4. Wishlist
 */
export function FloatingBottomNav() {
  const { view, navigate, cartCount, wishlistIds } = useStore();

  const items = [
    {
      id: 'home',
      label: 'Home',
      icon: Home,
      active: view === 'home',
      badge: 0,
      onClick: () => navigate('home'),
    },
    {
      id: 'shop',
      label: 'All Products',
      icon: Grid,
      active: view === 'shop' || view === 'product',
      badge: 0,
      onClick: () => navigate('shop', { category: 'All' }),
    },
    {
      id: 'cart',
      label: 'Cart',
      icon: ShoppingBag,
      active: view === 'cart' || view === 'checkout',
      badge: cartCount,
      onClick: () => navigate('cart'),
    },
    {
      id: 'wishlist',
      label: 'Wishlist',
      icon: Heart,
      active: view === 'wishlist',
      badge: wishlistIds.length,
      onClick: () => navigate('wishlist'),
    },
  ];

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] max-w-[440px]"
      style={{ bottom: 'calc(52px + env(safe-area-inset-bottom, 0px))' }}
    >
      <nav
        aria-label="Quick store navigation"
        className="grid grid-cols-4 items-center bg-[#D8C5A7]/95 backdrop-blur-md border border-[#BFA886] rounded-full shadow-[0_10px_28px_rgba(73,53,47,0.22)] px-2 py-1.5"
      >
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                item.active
                  ? 'bg-[#3B211B] text-[#FFF4EA]'
                  : 'text-[#2E1E19] hover:bg-[#2E1E19]/10'
              }`}
            >
              <span className="relative flex items-center justify-center">
                <Icon className="w-[19px] h-[19px]" strokeWidth={item.active ? 2.15 : 1.9} />
                {item.badge > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums ${
                      item.active ? 'bg-[#FFE4D1] text-[#2A1813]' : 'bg-[#3B211B] text-[#FFF4EA]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </span>
              <span className="text-[12px] font-semibold leading-tight tracking-[0.02em]">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
