/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ErrorBoundary } from './components/ErrorBoundary';
import { StoreProvider, useStore } from './context/StoreContext';
import { AnnouncementStrip } from './components/AnnouncementStrip';
import { Navbar } from './components/Navbar';
import { NavigationDrawer } from './components/NavigationDrawer';
import { FloatingBottomNav } from './components/FloatingBottomNav';
import { Footer } from './components/Footer';
import { QuickViewModal } from './components/QuickViewModal';
import { Toast } from './components/Toast';
import { HomeView } from './views/HomeView';
import { ShopView } from './views/ShopView';
import { ProductDetailView } from './views/ProductDetailView';
import { CartView } from './views/CartView';
import { WishlistView } from './views/WishlistView';
import { CheckoutView } from './views/CheckoutView';
import { AccountView } from './views/AccountView';
import {
  AboutView,
  ContactView,
  PrivacyPolicyView,
  ReturnsPolicyView,
  ShippingPolicyView,
} from './views/InfoPages';
import { AdminDashboardView } from './views/AdminDashboardView';

function StoreShell() {
  const { view } = useStore();

  const renderView = () => {
    switch (view) {
      case 'shop':
        return <ShopView />;
      case 'product':
        return <ProductDetailView />;
      case 'cart':
        return <CartView />;
      case 'wishlist':
        return <WishlistView />;
      case 'checkout':
        return <CheckoutView />;
      case 'account':
        return <AccountView />;
      case 'about':
        return <AboutView />;
      case 'contact':
        return <ContactView />;
      case 'shipping':
        return <ShippingPolicyView />;
      case 'returns':
        return <ReturnsPolicyView />;
      case 'privacy':
        return <PrivacyPolicyView />;
      case 'admin':
        return <AdminDashboardView />;
      case 'home':
      default:
        return <HomeView />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F3E8D5] text-[#49352F]">
      <AnnouncementStrip />
      <Navbar />
      <NavigationDrawer />
      <main className="flex-1 w-full">{renderView()}</main>
      <Footer />
      <FloatingBottomNav />
      <QuickViewModal />
      <Toast />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <StoreShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
