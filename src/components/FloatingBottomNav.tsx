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
        className="dusty-rose-nav-gloss grid grid-cols-4 items-center backdrop-blur-md border border-[#C99A9D] rounded-full px-2 py-1.5"
      >
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className={`relative z-10 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                item.active
                  ? 'bg-[#2C1819] text-[#FCF4F4] shadow-[0_3px_10px_rgba(44,24,25,0.28)]'
                  : 'text-[#1D0F0C] hover:bg-[#2C1819]/12'
              }`}
            >
              <span className="relative flex items-center justify-center">
                <Icon className="w-[19px] h-[19px]" strokeWidth={item.active ? 2.25 : 2} />
                {item.badge > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full text-[10.5px] font-bold flex items-center justify-center tabular-nums ${
                      item.active ? 'bg-[#FCF4F4] text-[#1D0F0C]' : 'bg-[#2C1819] text-[#FCF4F4]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </span>
              <span className="text-[12.5px] font-bold leading-tight tracking-[0.015em]">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
