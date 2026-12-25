/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StoreProvider, useStore } from './context/StoreContext';
import { AnnouncementStrip } from './components/AnnouncementStrip';
import { Navbar } from './components/Navbar';
import { NavigationDrawer } from './components/NavigationDrawer';
import { FloatingBottomNav } from './components/FloatingBottomNav';
import { Footer } from './components/Footer';
import { QuickViewModal } from './components/QuickViewModal';
import { BuyNowModal } from './components/BuyNowModal';
import { Toast } from './components/Toast';
import { HomeView } from './views/HomeView';

// Route-level code splitting for fast initial homepage load
const ShopView = lazy(() => import('./views/ShopView').then((m) => ({ default: m.ShopView })));
const ProductDetailView = lazy(() => import('./views/ProductDetailView').then((m) => ({ default: m.ProductDetailView })));
const CartView = lazy(() => import('./views/CartView').then((m) => ({ default: m.CartView })));
const WishlistView = lazy(() => import('./views/WishlistView').then((m) => ({ default: m.WishlistView })));
const CheckoutView = lazy(() => import('./views/CheckoutView').then((m) => ({ default: m.CheckoutView })));
const AccountView = lazy(() => import('./views/AccountView').then((m) => ({ default: m.AccountView })));
const AdminDashboardView = lazy(() => import('./views/AdminDashboardView').then((m) => ({ default: m.AdminDashboardView })));
const AboutView = lazy(() => import('./views/InfoPages').then((m) => ({ default: m.AboutView })));
const ContactView = lazy(() => import('./views/InfoPages').then((m) => ({ default: m.ContactView })));
const ShippingPolicyView = lazy(() => import('./views/InfoPages').then((m) => ({ default: m.ShippingPolicyView })));
const ReturnsPolicyView = lazy(() => import('./views/InfoPages').then((m) => ({ default: m.ReturnsPolicyView })));
const PrivacyPolicyView = lazy(() => import('./views/InfoPages').then((m) => ({ default: m.PrivacyPolicyView })));

function ViewFallback() {
  return (
    <div className="w-full min-h-[60vh] bg-transparent py-12 px-4 sm:px-8">
      <div className="max-w-7xl mx-auto space-y-6 animate-pulse">
        <div className="h-10 w-56 rounded-xl bg-[#E8C5C9]/55" />
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-7">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-2xl overflow-hidden border border-[#D7AEB5]/60">
              <div className="aspect-[3/4] bg-[#F4DFE1]/80" />
              <div className="h-28 bg-[#E8C5C9]/60" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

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
    <div className="min-h-screen flex flex-col bg-transparent text-[#49352F]">
      <AnnouncementStrip />
      <Navbar />
      <NavigationDrawer />
      <main className="flex-1 w-full">
        <Suspense fallback={<ViewFallback />}>{renderView()}</Suspense>
      </main>
      <Footer />
      <FloatingBottomNav />
      <QuickViewModal />
      <BuyNowModal />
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
