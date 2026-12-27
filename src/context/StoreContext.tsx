import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  ADMIN_EMAIL,
  ALLOWED_PRODUCT_IDS,
  BRAND_LOGO_URL,
  CONFIRMED_SUIT_DATA,
  INITIAL_MEDIA_LIBRARY,
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  SEED_SETTINGS,
  SUIT_PRICE_REVISION,
} from '../data/seedCatalog';
import { ALLOWED_SAREE_IDS, CONFIRMED_SAREE_PRICES, SAREE_PRICE_REVISION, SEED_SAREES } from '../data/sareeSeed';
import {
  ALLOWED_CUSTOMIZED_IDS,
  CUSTOMIZED_DEFAULT_PRICE,
  CUSTOMIZED_PRICE_REVISION,
  LEGACY_SPLIT_CUSTOMIZED_IDS,
  SEED_CUSTOMIZED_PRODUCTS,
} from '../data/customizedSeed';
import type {
  AppView,
  CartItem,
  Category,
  CustomerEnquiry,
  CustomerReview,
  DiscountCode,
  MediaAsset,
  OrderRecord,
  Product,
  StorefrontSettings,
  UserProfile,
} from '../types/store';

interface ToastMessage {
  id: number;
  text: string;
  kind: 'info' | 'success' | 'error';
}

interface StoreContextValue {
  view: AppView;
  navigate: (next: AppView, opts?: { category?: string; productId?: string; search?: string }) => void;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  activeProductId: string | null;
  activeProduct: Product | null;
  quickViewProduct: Product | null;
  setQuickViewProduct: (p: Product | null) => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;

  // Catalog & Settings
  products: Product[];
  categories: Category[];
  settings: StorefrontSettings;
  reviews: CustomerReview[];
  discounts: DiscountCode[];
  mediaLibrary: MediaAsset[];
  orders: OrderRecord[];
  enquiries: CustomerEnquiry[];
  dbSeeded: boolean;
  loadingCatalog: boolean;

  // Auth & User
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  userProfile: UserProfile | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  saveUserProfile: (profile: Omit<UserProfile, 'uid'>) => Promise<void>;

  // Cart & Wishlist & Buy Now Checkout Mode
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  checkoutMode: 'cart' | 'buy_now';
  buyNowItem: CartItem | null;
  buyNowModalOpen: boolean;
  openBuyNowModal: (product: Product, size: string, color?: string, qty?: number) => void;
  closeBuyNowModal: () => void;
  startBuyNow: (product: Product, size: string, color?: string, qty?: number) => void;
  updateBuyNowQty: (qty: number) => void;
  startCartCheckout: () => void;
  addToCart: (product: Product, size: string, color?: string, qty?: number) => void;
  updateCartQty: (productId: string, size: string, qty: number) => void;
  removeFromCart: (productId: string, size: string) => void;
  clearCart: () => void;
  wishlistIds: string[];
  toggleWishlist: (productId: string) => Promise<void>;
  isWishlisted: (productId: string) => boolean;

  // Mutations (Customer & Admin)
  placeOrder: (order: Omit<OrderRecord, 'createdAt' | 'userId'>) => Promise<OrderRecord>;
  submitOrderBackupEnquiry: (input: {
    orderNumber: string;
    name: string;
    phone: string;
    email?: string;
    message: string;
  }) => Promise<boolean>;
  requestOrderReturn: (orderId: string, reason: string) => Promise<void>;
  submitReview: (input: { productId: string; rating: number; comment: string; customerName: string }) => Promise<void>;
  submitEnquiry: (input: { name: string; phone: string; email: string; subject: string; message: string }) => Promise<void>;
  saveProduct: (product: Product) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  saveCategory: (category: Category) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;
  saveSettings: (next: StorefrontSettings) => Promise<void>;
  updateOrderStatus: (orderId: string, patch: Partial<OrderRecord>) => Promise<void>;
  saveReviewStatus: (reviewId: string, status: CustomerReview['status']) => Promise<void>;
  deleteReview: (reviewId: string) => Promise<void>;
  saveDiscount: (discount: DiscountCode) => Promise<void>;
  deleteDiscount: (discountId: string) => Promise<void>;
  updateEnquiryStatus: (enquiryId: string, status: CustomerEnquiry['status']) => Promise<void>;
  addMediaAsset: (asset: MediaAsset) => Promise<void>;
  deleteMediaAsset: (assetId: string) => Promise<void>;
  seedDatabaseToFirestore: () => Promise<void>;
  syncMissingProductsToFirestore: () => Promise<void>;
  cleanupNonAllowedProductsInFirestore: () => Promise<void>;
  refreshAdminData: () => Promise<void>;

  // Toast
  toast: ToastMessage | null;
  notify: (text: string, kind?: ToastMessage['kind']) => void;
  dismissToast: () => void;
}

const CART_STORAGE_KEY = 'dng_cart_v1';
const WISHLIST_STORAGE_KEY = 'dng_wishlist_v1';
const LOCAL_ORDERS_KEY = 'dng_local_orders_v1';

const StoreContext = createContext<StoreContextValue | null>(null);

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function isRemovedBaselineImage(url?: string): boolean {
  if (!url || url === BRAND_LOGO_URL) return false;
  return url.includes('/assets/aistudio/17977623');
}

const OLD_OWNER_INTRO_IMAGE_URLS = new Set([
  '/assets/aistudio/file_00000000ec60921198b3367bb5c7a46a_b0e64df7.png',
  '/assets/aistudio/file_000000003f34921081cb7611c41a8afe_3619477b.png',
]);
const OLD_PHONE_DIGITS = new Set(['8368928480', '918368928480']);

function normalizeReturnPeriodText(text: string): string {
  return text
    .replace(/\b14 Days\b/g, '5 Days')
    .replace(/\b14 days\b/g, '5 days')
    .replace(/\b14 DAYS\b/g, '5 DAYS')
    .replace(/\b14-Day\b/g, '5-Day')
    .replace(/\b14-day\b/g, '5-day');
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState<AppView>('home');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>(() => [
    ...SEED_PRODUCTS,
    ...SEED_SAREES,
    ...SEED_CUSTOMIZED_PRODUCTS,
  ]);
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [settings, setSettings] = useState<StorefrontSettings>(SEED_SETTINGS);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [discounts, setDiscounts] = useState<DiscountCode[]>([]);
  const [mediaLibrary, setMediaLibrary] = useState<MediaAsset[]>(INITIAL_MEDIA_LIBRARY);
  const [orders, setOrders] = useState<OrderRecord[]>(() => readLocalJson<OrderRecord[]>(LOCAL_ORDERS_KEY, []));
  const [enquiries, setEnquiries] = useState<CustomerEnquiry[]>([]);
  const [dbSeeded, setDbSeeded] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const isKnownCatalogId = (id: string) =>
    !LEGACY_SPLIT_CUSTOMIZED_IDS.has(id) &&
    (ALLOWED_PRODUCT_IDS.has(id) ||
      ALLOWED_SAREE_IDS.has(id) ||
      ALLOWED_CUSTOMIZED_IDS.has(id) ||
      id.startsWith('saree-') ||
      id.startsWith('custom-'));

  const [cart, setCart] = useState<CartItem[]>(() =>
    readLocalJson<CartItem[]>(CART_STORAGE_KEY, []).filter((i) => isKnownCatalogId(i.productId))
  );
  const [checkoutMode, setCheckoutMode] = useState<'cart' | 'buy_now'>('cart');
  const [buyNowItem, setBuyNowItem] = useState<CartItem | null>(null);
  const [buyNowModalOpen, setBuyNowModalOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    readLocalJson<string[]>(WISHLIST_STORAGE_KEY, []).filter((id) => isKnownCatalogId(id))
  );

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback((text: string, kind: ToastMessage['kind'] = 'info') => {
    const id = Date.now();
    setToast({ id, text, kind });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3600);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const isAdmin = Boolean(
    user?.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  // Persist cart & wishlist locally
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // ignore storage errors
    }
  }, [wishlistIds]);

  // URL parameter hydration for clean deep links
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('view') as AppView | null;
    const p = params.get('product');
    const c = params.get('category');
    if (c) setSelectedCategory(c);
    if (p) {
      setActiveProductId(p);
      setView('product');
    } else if (v && ['home', 'shop', 'cart', 'wishlist', 'checkout', 'account', 'about', 'contact', 'shipping', 'returns', 'privacy', 'admin'].includes(v)) {
      setView(v);
    }
  }, []);

  const navigate = useCallback(
    (next: AppView, opts?: { category?: string; productId?: string; search?: string }) => {
      setView(next);
      setDrawerOpen(false);
      if (opts?.category !== undefined) setSelectedCategory(opts.category);
      if (opts?.search !== undefined) setSearchQuery(opts.search);
      if (opts?.productId !== undefined) setActiveProductId(opts.productId);
      setQuickViewProduct(null);
      try {
        const url = new URL(window.location.href);
        url.search = '';
        if (next !== 'home') url.searchParams.set('view', next);
        if (next === 'shop' && opts?.category && opts.category !== 'All') {
          url.searchParams.set('category', opts.category);
        }
        if (next === 'product' && opts?.productId) {
          url.searchParams.set('product', opts.productId);
        }
        window.history.replaceState({}, '', url.toString());
      } catch {
        // ignore history error
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  // Startup connectivity check + public catalog fetch
  useEffect(() => {
    let active = true;
    async function loadPublicCatalog() {
      void testFirestoreConnection();
      try {
        const [prodSnap, catSnap, settingsSnap, revSnap, discSnap, mediaSnap] = await Promise.all([
          getDocs(query(collection(db, 'products'), where('status', '==', 'active'), limit(100))),
          getDocs(query(collection(db, 'categories'), where('visible', '==', true), limit(50))),
          getDoc(doc(db, 'settings', 'storefront')),
          getDocs(query(collection(db, 'reviews'), where('status', '==', 'approved'), limit(100))),
          getDocs(query(collection(db, 'discounts'), where('active', '==', true), limit(40))),
          getDocs(query(collection(db, 'media'), limit(120))),
        ]);

        if (!active) return;

        if (!prodSnap.empty) {
          const allSeedItems = [...SEED_PRODUCTS, ...SEED_SAREES, ...SEED_CUSTOMIZED_PRODUCTS];
          const seedSareeById = new Map(SEED_SAREES.map((s) => [s.id, s]));
          const seedCustomById = new Map(SEED_CUSTOMIZED_PRODUCTS.map((c) => [c.id, c]));
          const firestoreAllowed = prodSnap.docs
            .map((d) => {
              const p = d.data() as Product;
              // Hydrate confirmed suit prices & sizes (DG-SUIT-001..020)
              const suitData = CONFIRMED_SUIT_DATA[p.sku];
              const isSuit020Pending =
                (p.id === 'dg-suit-020' || p.sku === 'DG-SUIT-020') &&
                (p.pricePending || p.sellingPrice <= 0 || p.sizePending || p.sizes.length === 0);
              if (suitData && (p.priceRevision !== SUIT_PRICE_REVISION || isSuit020Pending)) {
                return {
                  ...p,
                  sellingPrice: suitData.price,
                  sizes: [suitData.size],
                  pricePending: false,
                  sizePending: false,
                  isDemoPrice: false,
                  available: true,
                  stock: p.stock && p.stock > 0 ? p.stock : 5,
                  priceRevision: SUIT_PRICE_REVISION,
                };
              }
              const seedSaree = seedSareeById.get(p.id);
              if (seedSaree && p.priceRevision !== SAREE_PRICE_REVISION) {
                const confirmedPrice = CONFIRMED_SAREE_PRICES[seedSaree.sku];
                if (confirmedPrice !== undefined) {
                  return {
                    ...p,
                    sku: seedSaree.sku,
                    name: seedSaree.name,
                    sellingPrice: confirmedPrice,
                    pricePending: false,
                    isDemoPrice: false,
                    sizes: p.sizes && p.sizes.length > 0 ? p.sizes : ['Free Size'],
                    sizePending: false,
                    available: true,
                    stock: p.stock && p.stock > 0 ? p.stock : 5,
                    priceRevision: SAREE_PRICE_REVISION,
                  };
                }
              }
              const seedCustom = seedCustomById.get(p.id);
              if (seedCustom && p.priceRevision !== CUSTOMIZED_PRICE_REVISION) {
                return {
                  ...p,
                  sku: seedCustom.sku,
                  name: seedCustom.name,
                  category: seedCustom.category,
                  description: seedCustom.description,
                  images: seedCustom.images,
                  primaryImage: seedCustom.primaryImage,
                  seoTitle: seedCustom.seoTitle,
                  seoDescription: seedCustom.seoDescription,
                  sellingPrice: CUSTOMIZED_DEFAULT_PRICE,
                  pricePending: false,
                  isDemoPrice: false,
                  sizes: p.sizes && p.sizes.length > 0 ? p.sizes : ['Free Size'],
                  sizePending: false,
                  available: true,
                  stock: p.stock && p.stock > 0 ? p.stock : 5,
                  sortOrder: seedCustom.sortOrder,
                  priceRevision: CUSTOMIZED_PRICE_REVISION,
                };
              }
              if (
                p.category.toUpperCase() === 'CUSTOMIZED PRODUCTS' &&
                !LEGACY_SPLIT_CUSTOMIZED_IDS.has(p.id) &&
                p.priceRevision !== CUSTOMIZED_PRICE_REVISION &&
                (p.pricePending || p.sellingPrice <= 0)
              ) {
                return {
                  ...p,
                  sellingPrice: CUSTOMIZED_DEFAULT_PRICE,
                  pricePending: false,
                  isDemoPrice: false,
                  sizes: p.sizes && p.sizes.length > 0 ? p.sizes : ['Free Size'],
                  sizePending: false,
                  available: true,
                  stock: p.stock && p.stock > 0 ? p.stock : 5,
                  priceRevision: CUSTOMIZED_PRICE_REVISION,
                };
              }
              return p;
            })
            .filter((p) => isKnownCatalogId(p.id) && p.status === 'active');
          const presentIds = new Set(firestoreAllowed.map((p) => p.id));
          const missingAllowed = allSeedItems.filter((p) => !presentIds.has(p.id));
          const list = [...firestoreAllowed, ...missingAllowed].sort(
            (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
          );
          setProducts(list);
          setDbSeeded(true);
        }
        if (!catSnap.empty) {
          const seedImgById = new Map(SEED_CATEGORIES.map((c) => [c.id, c.image]));
          const firestoreCats = catSnap.docs
            .map((d) => {
              const cat = d.data() as Category;
              return isRemovedBaselineImage(cat.image)
                ? { ...cat, image: seedImgById.get(cat.id) || SEED_CATEGORIES[0].image }
                : cat;
            })
            .filter((c) => c.id !== 'exclusive-custom-collection');
          const presentCatIds = new Set(firestoreCats.map((c) => c.id));
          const missingCats = SEED_CATEGORIES.filter((c) => !presentCatIds.has(c.id));
          const cats = [...firestoreCats, ...missingCats].sort(
            (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
          );
          setCategories(cats);
        }
        if (settingsSnap.exists()) {
          const rawSettings = settingsSnap.data() as Partial<StorefrontSettings>;
          const rawSlides = (rawSettings.heroSlides || SEED_SETTINGS.heroSlides)
            .slice()
            .sort((a, b) => a.order - b.order);
          const containsLegacyVideo = (url?: string) =>
            Boolean(
              url &&
                (url.includes('gemini_generated_video_ad9d80ef_96667783.mp4') ||
                  url.includes('gemini_generated_video_246d85e1_a228faa7.mp4') ||
                  url.includes('gemini_generated_video_161c7ec9_8f034da8.mp4'))
            );
          const hasAllNewSlides =
            rawSlides.length === 3 &&
            rawSlides.every((s) => Boolean(s.videoUrl) && !containsLegacyVideo(s.videoUrl));
          const sourceSlides = hasAllNewSlides ? rawSlides : SEED_SETTINGS.heroSlides;
          const mergedSlides = sourceSlides.slice(0, 3).map((s, idx) => {
            const url = s.videoUrl || '';
            const optimizedVideoMap: Record<number, { match: string[]; opt: string }> = {
              0: {
                match: ['/assets/opt/video/hero-v2-1.mp4', '/assets/opt/video/hero-v2-1-trimmed.mp4'],
                opt: '/assets/opt/video/hero-v2-1-opt.mp4',
              },
              1: {
                match: ['/assets/opt/video/hero-v2-2.mp4'],
                opt: '/assets/opt/video/hero-v2-2-opt.mp4',
              },
              2: {
                match: ['/assets/opt/video/hero-v2-3.mp4'],
                opt: '/assets/opt/video/hero-v2-3-opt.mp4',
              },
            };
            const mapEntry = optimizedVideoMap[idx];
            const shouldUpgrade = Boolean(mapEntry && mapEntry.match.some((m) => url.includes(m)));
            return {
              ...s,
              order: idx + 1,
              videoUrl: shouldUpgrade ? mapEntry.opt : url,
              durationSec: 6,
              posterUrl:
                !s.posterUrl || isRemovedBaselineImage(s.posterUrl)
                  ? SEED_SETTINGS.heroSlides[idx]?.posterUrl || SEED_PRODUCTS[0].primaryImage
                  : s.posterUrl,
            };
          });
          const rawPromo = rawSettings.promoBanner || SEED_SETTINGS.promoBanner;
          const mergedPromo = {
            ...rawPromo,
            imageUrl: isRemovedBaselineImage(rawPromo.imageUrl)
              ? SEED_SETTINGS.promoBanner.imageUrl
              : rawPromo.imageUrl,
            subtitle: normalizeReturnPeriodText(rawPromo.subtitle || SEED_SETTINGS.promoBanner.subtitle),
          };
          const rawReturn = rawSettings.returnPolicy || SEED_SETTINGS.returnPolicy;
          const mergedReturnPolicy = {
            ...rawReturn,
            headline: normalizeReturnPeriodText(rawReturn.headline || SEED_SETTINGS.returnPolicy.headline),
            windowDays: rawReturn.windowDays === 14 ? 5 : rawReturn.windowDays,
            eligibility: normalizeReturnPeriodText(rawReturn.eligibility || SEED_SETTINGS.returnPolicy.eligibility),
          };
          const baseAnnouncements = (rawSettings.announcements || SEED_SETTINGS.announcements).map((a) =>
            normalizeReturnPeriodText(a)
          );
          const hasDelivery5Days = baseAnnouncements.some((a) =>
            a.toLowerCase().includes('delivery within 5 days')
          );
          const mergedAnnouncements = hasDelivery5Days
            ? baseAnnouncements
            : ['Delivery Within 5 Days', ...baseAnnouncements];
          const rawWaDigits = (rawSettings.whatsappNumber || '').replace(/[^\d]/g, '');
          const rawPhoneDigits = (rawSettings.contactPhone || '').replace(/[^\d]/g, '');
          setSettings({
            ...SEED_SETTINGS,
            ...rawSettings,
            whatsappNumber:
              rawSettings.whatsappNumber && !OLD_PHONE_DIGITS.has(rawWaDigits)
                ? rawSettings.whatsappNumber
                : SEED_SETTINGS.whatsappNumber,
            contactPhone:
              rawSettings.contactPhone && !OLD_PHONE_DIGITS.has(rawPhoneDigits)
                ? rawSettings.contactPhone
                : SEED_SETTINGS.contactPhone,
            contactEmail: rawSettings.contactEmail || SEED_SETTINGS.contactEmail,
            announcements: mergedAnnouncements,
            heroSlides: mergedSlides,
            promoBanner: mergedPromo,
            returnPolicy: mergedReturnPolicy,
            ownerIntroImageUrl:
              !rawSettings.ownerIntroImageUrl || OLD_OWNER_INTRO_IMAGE_URLS.has(rawSettings.ownerIntroImageUrl)
                ? SEED_SETTINGS.ownerIntroImageUrl
                : rawSettings.ownerIntroImageUrl,
          });
        }
        if (!revSnap.empty) {
          setReviews(revSnap.docs.map((d) => d.data() as CustomerReview));
        }
        if (!discSnap.empty) {
          setDiscounts(discSnap.docs.map((d) => d.data() as DiscountCode));
        }
        if (!mediaSnap.empty) {
          setMediaLibrary(
            mediaSnap.docs
              .map((d) => d.data() as MediaAsset)
              .filter((m) => (!m.productId || ALLOWED_PRODUCT_IDS.has(m.productId)) && !isRemovedBaselineImage(m.url))
          );
        }
      } catch (err) {
        console.warn('Using initial uploaded catalog while database initializes:', err);
      } finally {
        if (active) setLoadingCatalog(false);
      }
    }
    loadPublicCatalog();
    return () => {
      active = false;
    };
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        try {
          const profileRef = doc(db, 'users', nextUser.uid, 'private', 'profile');
          const snap = await getDoc(profileRef);
          if (snap.exists()) {
            setUserProfile(snap.data() as UserProfile);
          } else {
            setUserProfile({
              uid: nextUser.uid,
              displayName: nextUser.displayName || '',
              email: nextUser.email || '',
              phone: '',
              addresses: [],
            });
          }

          // Load wishlist from Firestore
          const wishSnap = await getDocs(query(collection(db, 'users', nextUser.uid, 'wishlist'), limit(100)));
          if (!wishSnap.empty) {
            const ids = wishSnap.docs.map((d) => d.id);
            setWishlistIds((prev) => Array.from(new Set([...prev, ...ids])));
          }

          // Load own orders
          const orderSnap = await getDocs(
            query(collection(db, 'orders'), where('userId', '==', nextUser.uid), limit(50))
          );
          if (!orderSnap.empty) {
            const fetched = orderSnap.docs
              .map((d) => d.data() as OrderRecord)
              .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
            setOrders(fetched);
          }
        } catch (err) {
          console.warn('Profile/orders hydration notice:', err);
        }
      } else {
        setUserProfile(null);
      }
    });
    return () => unsub();
  }, []);

  const refreshAdminData = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [prodSnap, catSnap, ordSnap, revSnap, discSnap, enqSnap, mediaSnap] = await Promise.all([
        getDocs(query(collection(db, 'products'), limit(150))),
        getDocs(query(collection(db, 'categories'), limit(60))),
        getDocs(query(collection(db, 'orders'), limit(150))),
        getDocs(query(collection(db, 'reviews'), limit(150))),
        getDocs(query(collection(db, 'discounts'), limit(60))),
        getDocs(query(collection(db, 'enquiries'), limit(100))),
        getDocs(query(collection(db, 'media'), limit(200))),
      ]);
      if (!prodSnap.empty) {
        setProducts(prodSnap.docs.map((d) => d.data() as Product).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)));
        setDbSeeded(true);
      }
      if (!catSnap.empty) {
        setCategories(catSnap.docs.map((d) => d.data() as Category).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)));
      }
      setOrders(ordSnap.docs.map((d) => d.data() as OrderRecord).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')));
      setReviews(revSnap.docs.map((d) => d.data() as CustomerReview));
      setDiscounts(discSnap.docs.map((d) => d.data() as DiscountCode));
      setEnquiries(enqSnap.docs.map((d) => d.data() as CustomerEnquiry).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')));
      if (!mediaSnap.empty) {
        setMediaLibrary(mediaSnap.docs.map((d) => d.data() as MediaAsset));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin_dashboard');
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin && view === 'admin') {
      refreshAdminData().catch((err) => notify(String(err), 'error'));
    }
  }, [authReady, isAdmin, view, refreshAdminData, notify]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Signed in successfully.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not be completed.';
      notify(msg, 'error');
    }
  }, [notify]);

  const signOutUser = useCallback(async () => {
    await firebaseSignOut(auth);
    notify('You have been signed out.', 'info');
  }, [notify]);

  const saveUserProfile = useCallback(
    async (profile: Omit<UserProfile, 'uid'>) => {
      if (!user) throw new Error('Please sign in first.');
      const path = `users/${user.uid}/private/profile`;
      try {
        const next: UserProfile = { uid: user.uid, ...profile };
        await setDoc(doc(db, 'users', user.uid, 'private', 'profile'), {
          ...next,
          updatedAt: serverTimestamp(),
        });
        setUserProfile(next);
        notify('Profile saved.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [user, notify]
  );

  // Cart actions
  const addToCart = useCallback(
    (product: Product, size: string, color?: string, qty = 1) => {
      if (product.pricePending || product.sellingPrice <= 0 || product.sizePending || product.sizes.length === 0) {
        notify('Price and size details are still pending for this suit.', 'info');
        return;
      }
      const chosenSize = size || product.sizes[0] || 'Standard';
      const chosenColor = color || product.colors[0] || '';
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.productId === product.id && i.size === chosenSize);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], quantity: Math.min(20, next[idx].quantity + qty) };
          return next;
        }
        return [
          ...prev,
          {
            productId: product.id,
            sku: product.sku,
            name: product.name,
            image: product.primaryImage,
            size: chosenSize,
            color: chosenColor,
            unitPrice: product.sellingPrice,
            quantity: qty,
          },
        ];
      });
      notify(`Added "${product.name}" to your bag.`, 'success');
    },
    [notify]
  );

  const openBuyNowModal = useCallback(
    (product: Product, size: string, color?: string, qty = 1) => {
      if (product.pricePending || product.sellingPrice <= 0 || product.sizePending || product.sizes.length === 0) {
        notify('Price and size details are still pending for this product.', 'info');
        return;
      }
      const chosenSize = size || product.sizes[0] || 'Standard';
      const chosenColor = color || product.colors[0] || '';
      setBuyNowItem({
        productId: product.id,
        sku: product.sku,
        name: product.name,
        image: product.primaryImage,
        size: chosenSize,
        color: chosenColor,
        unitPrice: product.sellingPrice,
        quantity: Math.max(1, Math.min(20, qty)),
      });
      setCheckoutMode('buy_now');
      setBuyNowModalOpen(true);
    },
    [notify]
  );

  const closeBuyNowModal = useCallback(() => {
    setBuyNowModalOpen(false);
  }, []);

  const startBuyNow = useCallback(
    (product: Product, size: string, color?: string, qty = 1) => {
      openBuyNowModal(product, size, color, qty);
    },
    [openBuyNowModal]
  );

  const updateBuyNowQty = useCallback((qty: number) => {
    setBuyNowItem((prev) =>
      prev ? { ...prev, quantity: Math.max(1, Math.min(20, qty)) } : prev
    );
  }, []);

  const startCartCheckout = useCallback(() => {
    setCheckoutMode('cart');
    navigate('checkout');
  }, [navigate]);

  const updateCartQty = useCallback((productId: string, size: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => !(i.productId === productId && i.size === size)));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId && i.size === size ? { ...i, quantity: Math.min(20, qty) } : i
      )
    );
  }, []);

  const removeFromCart = useCallback((productId: string, size: string) => {
    setCart((prev) => prev.filter((i) => !(i.productId === productId && i.size === size)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const isWishlisted = useCallback((productId: string) => wishlistIds.includes(productId), [wishlistIds]);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      const exists = wishlistIds.includes(productId);
      setWishlistIds((prev) => (exists ? prev.filter((id) => id !== productId) : [...prev, productId]));
      notify(exists ? 'Removed from wishlist.' : 'Saved to wishlist.', 'info');
      if (user) {
        const ref = doc(db, 'users', user.uid, 'wishlist', productId);
        try {
          if (exists) {
            await deleteDoc(ref);
          } else {
            await setDoc(ref, { productId, savedAt: new Date().toISOString() });
          }
        } catch (err) {
          handleFirestoreError(err, exists ? OperationType.DELETE : OperationType.WRITE, `users/${user.uid}/wishlist/${productId}`);
        }
      }
    },
    [wishlistIds, user, notify]
  );

  // Order creation
  const placeOrder = useCallback(
    async (orderInput: Omit<OrderRecord, 'createdAt' | 'userId'>): Promise<OrderRecord> => {
      const record: OrderRecord = {
        ...orderInput,
        userId: user?.uid || 'guest',
        createdAt: new Date().toISOString(),
      };

      if (user?.emailVerified) {
        try {
          await setDoc(doc(db, 'orders', record.id), {
            ...record,
            updatedAt: new Date().toISOString(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `orders/${record.id}`);
        }
      }

      setOrders((prev) => {
        const next = [record, ...prev.filter((o) => o.id !== record.id)];
        try {
          window.localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(next.slice(0, 30)));
        } catch {
          // ignore
        }
        return next;
      });
      // Only clear cart for cart orders; keep unrelated cart intact on single-product Buy Now orders.
      if (orderInput.orderSource !== 'buy_now') {
        clearCart();
      }
      return record;
    },
    [user, clearCart]
  );

  const requestOrderReturn = useCallback(
    async (orderId: string, reason: string) => {
      const existing = orders.find((o) => o.id === orderId);
      if (!existing) return;
      const updated = { ...existing, orderStatus: 'return_requested' as const, returnReason: reason };
      if (user?.emailVerified) {
        try {
          await setDoc(
            doc(db, 'orders', orderId),
            { orderStatus: 'return_requested', returnReason: reason, updatedAt: new Date().toISOString() },
            { merge: true }
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
        }
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      notify('Return/exchange request submitted.', 'success');
    },
    [orders, user, notify]
  );

  // Reviews
  const submitReview = useCallback(
    async (input: { productId: string; rating: number; comment: string; customerName: string }) => {
      if (!user || !user.emailVerified) {
        throw new Error('Please sign in with Google to submit a verified customer review.');
      }
      const id = `rev-${Date.now()}`;
      const review: CustomerReview = {
        id,
        productId: input.productId,
        userId: user.uid,
        customerName: input.customerName.trim().slice(0, 80),
        rating: Math.max(1, Math.min(5, Math.round(input.rating))),
        comment: input.comment.trim().slice(0, 1000),
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'reviews', id), review);
        setReviews((prev) => [review, ...prev]);
        notify('Thank you! Your review has been submitted for approval.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `reviews/${id}`);
      }
    },
    [user, notify]
  );

  // Persistent seller backup for guest orders (firestore.rules allows validated creates into /enquiries, admin-only reads)
  const submitOrderBackupEnquiry = useCallback(
    async (input: {
      orderNumber: string;
      name: string;
      phone: string;
      email?: string;
      message: string;
    }): Promise<boolean> => {
      const id = `ord-enq-${Date.now()}`;
      const record: CustomerEnquiry = {
        id,
        name: input.name.trim().slice(0, 120),
        phone: input.phone.trim().slice(0, 24),
        email: (input.email || '').trim().slice(0, 140),
        subject: `Order Request ${input.orderNumber}`.slice(0, 160),
        message: input.message.trim().slice(0, 2000),
        status: 'new',
        createdAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'enquiries', id), record);
        setEnquiries((prev) => [record, ...prev]);
        return true;
      } catch (err) {
        console.warn('Could not save order enquiry to Firestore:', err);
        return false;
      }
    },
    []
  );

  // Enquiries
  const submitEnquiry = useCallback(
    async (input: { name: string; phone: string; email: string; subject: string; message: string }) => {
      const id = `enq-${Date.now()}`;
      const record: CustomerEnquiry = {
        id,
        name: input.name.trim().slice(0, 120),
        phone: input.phone.trim().slice(0, 24),
        email: input.email.trim().slice(0, 140),
        subject: input.subject.trim().slice(0, 160),
        message: input.message.trim().slice(0, 2000),
        status: 'new',
        createdAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'enquiries', id), record);
        setEnquiries((prev) => [record, ...prev]);
        notify('Your message has been received. We will respond shortly.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `enquiries/${id}`);
      }
    },
    [notify]
  );

  // Admin mutations
  const saveProduct = useCallback(
    async (product: Product) => {
      const cleaned: Product = {
        ...product,
        updatedAt: new Date().toISOString(),
        primaryImage: product.primaryImage || product.images[0] || '',
      };
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === cleaned.id);
        return exists
          ? prev.map((p) => (p.id === cleaned.id ? cleaned : p))
          : [cleaned, ...prev];
      });
      if (isAdmin) {
        try {
          await setDoc(doc(db, 'products', cleaned.id), cleaned);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `products/${cleaned.id}`);
        }
      }
      notify(`Saved "${cleaned.name}".`, 'success');
    },
    [isAdmin, notify]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      if (isAdmin) {
        try {
          await deleteDoc(doc(db, 'products', productId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
        }
      }
      notify('Product removed.', 'info');
    },
    [isAdmin, notify]
  );

  const saveCategory = useCallback(
    async (category: Category) => {
      setCategories((prev) => {
        const exists = prev.some((c) => c.id === category.id);
        const next = exists ? prev.map((c) => (c.id === category.id ? category : c)) : [...prev, category];
        return next.sort((a, b) => a.sortOrder - b.sortOrder);
      });
      if (isAdmin) {
        try {
          await setDoc(doc(db, 'categories', category.id), category);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `categories/${category.id}`);
        }
      }
      notify(`Saved category "${category.name}".`, 'success');
    },
    [isAdmin, notify]
  );

  const deleteCategory = useCallback(
    async (categoryId: string) => {
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
      if (isAdmin) {
        try {
          await deleteDoc(doc(db, 'categories', categoryId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `categories/${categoryId}`);
        }
      }
      notify('Category deleted.', 'info');
    },
    [isAdmin, notify]
  );

  const saveSettings = useCallback(
    async (next: StorefrontSettings) => {
      setSettings(next);
      if (isAdmin) {
        try {
          await setDoc(doc(db, 'settings', 'storefront'), {
            ...next,
            updatedAt: new Date().toISOString(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'settings/storefront');
        }
      }
      notify('Website settings updated.', 'success');
    },
    [isAdmin, notify]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, patch: Partial<OrderRecord>) => {
      const existing = orders.find((o) => o.id === orderId);
      if (!existing) return;
      const merged = { ...existing, ...patch };
      setOrders((prev) => prev.map((o) => (o.id === orderId ? merged : o)));
      if (isAdmin) {
        try {
          await setDoc(doc(db, 'orders', orderId), merged);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
        }
      }
      notify('Order updated.', 'success');
    },
    [orders, isAdmin, notify]
  );

  const saveReviewStatus = useCallback(
    async (reviewId: string, status: CustomerReview['status']) => {
      const existing = reviews.find((r) => r.id === reviewId);
      if (!existing) return;
      const merged = { ...existing, status };
      setReviews((prev) => prev.map((r) => (r.id === reviewId ? merged : r)));
      if (isAdmin) {
        try {
          await setDoc(doc(db, 'reviews', reviewId), merged);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `reviews/${reviewId}`);
        }
      }
      notify(`Review marked ${status}.`, 'success');
    },
    [reviews, isAdmin, notify]
  );

  const deleteReview = useCallback(
    async (reviewId: string) => {
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      if (isAdmin) {
        try {
          await deleteDoc(doc(db, 'reviews', reviewId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `reviews/${reviewId}`);
        }
      }
      notify('Review deleted.', 'info');
    },
    [isAdmin, notify]
  );

  const saveDiscount = useCallback(
    async (discount: DiscountCode) => {
      const normalized = { ...discount, code: discount.code.trim().toUpperCase() };
      setDiscounts((prev) => {
        const exists = prev.some((d) => d.id === normalized.id);
        return exists ? prev.map((d) => (d.id === normalized.id ? normalized : d)) : [...prev, normalized];
      });
      if (isAdmin) {
        try {
          await setDoc(doc(db, 'discounts', normalized.id), normalized);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `discounts/${normalized.id}`);
        }
      }
      notify(`Discount code "${normalized.code}" saved.`, 'success');
    },
    [isAdmin, notify]
  );

  const deleteDiscount = useCallback(
    async (discountId: string) => {
      setDiscounts((prev) => prev.filter((d) => d.id !== discountId));
      if (isAdmin) {
        try {
          await deleteDoc(doc(db, 'discounts', discountId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `discounts/${discountId}`);
        }
      }
      notify('Discount removed.', 'info');
    },
    [isAdmin, notify]
  );

  const updateEnquiryStatus = useCallback(
    async (enquiryId: string, status: CustomerEnquiry['status']) => {
      const existing = enquiries.find((e) => e.id === enquiryId);
      if (!existing) return;
      const merged = { ...existing, status };
      setEnquiries((prev) => prev.map((e) => (e.id === enquiryId ? merged : e)));
      if (isAdmin) {
        try {
          await setDoc(doc(db, 'enquiries', enquiryId), merged);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `enquiries/${enquiryId}`);
        }
      }
      notify(`Enquiry marked ${status}.`, 'success');
    },
    [enquiries, isAdmin, notify]
  );

  const addMediaAsset = useCallback(
    async (asset: MediaAsset) => {
      setMediaLibrary((prev) => [asset, ...prev]);
      if (isAdmin) {
        try {
          await setDoc(doc(db, 'media', asset.id), asset);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `media/${asset.id}`);
        }
      }
    },
    [isAdmin]
  );

  const deleteMediaAsset = useCallback(
    async (assetId: string) => {
      setMediaLibrary((prev) => prev.filter((m) => m.id !== assetId));
      if (isAdmin) {
        try {
          await deleteDoc(doc(db, 'media', assetId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `media/${assetId}`);
        }
      }
      notify('Media item removed.', 'info');
    },
    [isAdmin, notify]
  );

  const seedDatabaseToFirestore = useCallback(async () => {
    if (!isAdmin) {
      notify('Please sign in with the authorized admin account first.', 'error');
      return;
    }
    try {
      const batch = writeBatch(db);
      for (const p of [...SEED_PRODUCTS, ...SEED_SAREES, ...SEED_CUSTOMIZED_PRODUCTS]) {
        batch.set(doc(db, 'products', p.id), { ...p, updatedAt: new Date().toISOString() });
      }
      for (const legacyId of LEGACY_SPLIT_CUSTOMIZED_IDS) {
        batch.delete(doc(db, 'products', legacyId));
      }
      for (const c of SEED_CATEGORIES) {
        batch.set(doc(db, 'categories', c.id), c);
      }
      batch.set(doc(db, 'settings', 'storefront'), {
        ...SEED_SETTINGS,
        updatedAt: new Date().toISOString(),
      });
      await batch.commit();
      setDbSeeded(true);
      notify('Catalog and settings synced to Firestore.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'seed_catalog');
    }
  }, [isAdmin, notify]);

  const syncMissingProductsToFirestore = useCallback(async () => {
    if (!isAdmin) {
      notify('Please sign in with the authorized admin account first.', 'error');
      return;
    }
    try {
      const [existingSnap, existingCatSnap] = await Promise.all([
        getDocs(query(collection(db, 'products'), limit(200))),
        getDocs(query(collection(db, 'categories'), limit(60))),
      ]);
      const existingIds = new Set(existingSnap.docs.map((d) => d.id));
      const existingCatIds = new Set(existingCatSnap.docs.map((d) => d.id));
      const allSeed = [...SEED_PRODUCTS, ...SEED_SAREES, ...SEED_CUSTOMIZED_PRODUCTS];
      const missing = allSeed.filter((p) => !existingIds.has(p.id));
      const missingCats = SEED_CATEGORIES.filter((c) => !existingCatIds.has(c.id));
      if (missing.length === 0 && missingCats.length === 0) {
        notify('All catalog products and categories are already in Firestore — nothing overwritten.', 'info');
        return;
      }
      const batch = writeBatch(db);
      for (const p of missing) {
        batch.set(doc(db, 'products', p.id), { ...p, updatedAt: new Date().toISOString() });
      }
      for (const c of missingCats) {
        batch.set(doc(db, 'categories', c.id), c);
      }
      await batch.commit();
      if (missing.length > 0) {
        setProducts((prev) => {
          const prevIds = new Set(prev.map((x) => x.id));
          const additions = missing.filter((m) => !prevIds.has(m.id));
          return [...prev, ...additions].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        });
      }
      if (missingCats.length > 0) {
        setCategories((prev) => {
          const prevIds = new Set(prev.map((x) => x.id));
          const additions = missingCats.filter((m) => !prevIds.has(m.id));
          return [...prev, ...additions].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        });
      }
      setDbSeeded(true);
      notify(`Added ${missing.length} new product(s) and ${missingCats.length} new categor(ies) to Firestore without touching existing items.`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'sync_missing_products');
    }
  }, [isAdmin, notify]);

  const cleanupNonAllowedProductsInFirestore = useCallback(async () => {
    if (!isAdmin) {
      notify('Please sign in with the authorized admin account first.', 'error');
      return;
    }
    try {
      const [prodSnap, mediaSnap] = await Promise.all([
        getDocs(query(collection(db, 'products'), limit(200))),
        getDocs(query(collection(db, 'media'), limit(300))),
      ]);
      const isAllowed = (id: string) =>
        !LEGACY_SPLIT_CUSTOMIZED_IDS.has(id) &&
        (ALLOWED_PRODUCT_IDS.has(id) ||
          ALLOWED_SAREE_IDS.has(id) ||
          ALLOWED_CUSTOMIZED_IDS.has(id) ||
          id.startsWith('saree-') ||
          id.startsWith('custom-'));
      const toDeleteProducts = prodSnap.docs.filter((d) => !isAllowed(d.id));
      const toDeleteMedia = mediaSnap.docs.filter((d) => {
        const m = d.data() as MediaAsset;
        return Boolean(m.productId && !isAllowed(m.productId)) || isRemovedBaselineImage(m.url);
      });
      if (toDeleteProducts.length === 0 && toDeleteMedia.length === 0) {
        setProducts((prev) => prev.filter((p) => isAllowed(p.id)));
        notify(`Database is already clean — only the ${SEED_PRODUCTS.length} approved DG SUIT products exist.`, 'info');
        return;
      }
      const batch = writeBatch(db);
      for (const d of toDeleteProducts) {
        batch.delete(doc(db, 'products', d.id));
      }
      for (const d of toDeleteMedia) {
        batch.delete(doc(db, 'media', d.id));
      }
      await batch.commit();
      setProducts((prev) => prev.filter((p) => isAllowed(p.id)));
      setMediaLibrary((prev) =>
        prev.filter((m) => (!m.productId || isAllowed(m.productId)) && !isRemovedBaselineImage(m.url))
      );
      setCart((prev) => prev.filter((i) => isAllowed(i.productId)));
      setWishlistIds((prev) => prev.filter((id) => isAllowed(id)));
      notify(
        `Removed ${toDeleteProducts.length} old product(s) from Firestore. All ${SEED_PRODUCTS.length} suits and uploaded sarees remain untouched.`,
        'success'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'cleanup_non_allowed_products');
    }
  }, [isAdmin, notify]);

  const activeProduct = useMemo(
    () => products.find((p) => p.id === activeProductId) || null,
    [products, activeProductId]
  );

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.quantity, 0), [cart]);
  const cartSubtotal = useMemo(() => cart.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0), [cart]);

  const value: StoreContextValue = {
    view,
    navigate,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    activeProductId,
    activeProduct,
    quickViewProduct,
    setQuickViewProduct,
    drawerOpen,
    setDrawerOpen,
    searchOpen,
    setSearchOpen,
    products,
    categories,
    settings,
    reviews,
    discounts,
    mediaLibrary,
    orders,
    enquiries,
    dbSeeded,
    loadingCatalog,
    user,
    authReady,
    isAdmin,
    userProfile,
    signInWithGoogle,
    signOutUser,
    saveUserProfile,
    cart,
    cartCount,
    cartSubtotal,
    checkoutMode,
    buyNowItem,
    buyNowModalOpen,
    openBuyNowModal,
    closeBuyNowModal,
    startBuyNow,
    updateBuyNowQty,
    startCartCheckout,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    wishlistIds,
    toggleWishlist,
    isWishlisted,
    placeOrder,
    submitOrderBackupEnquiry,
    requestOrderReturn,
    submitReview,
    submitEnquiry,
    saveProduct,
    deleteProduct,
    saveCategory,
    deleteCategory,
    saveSettings,
    updateOrderStatus,
    saveReviewStatus,
    deleteReview,
    saveDiscount,
    deleteDiscount,
    updateEnquiryStatus,
    addMediaAsset,
    deleteMediaAsset,
    seedDatabaseToFirestore,
    syncMissingProductsToFirestore,
    cleanupNonAllowedProductsInFirestore,
    refreshAdminData,
    toast,
    notify,
    dismissToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
