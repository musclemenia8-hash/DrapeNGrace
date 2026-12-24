export type ProductStatus = 'active' | 'draft' | 'archived';

export interface ProductVideo {
  id: string;
  url: string;
  posterUrl?: string;
  title: string;
  productId: string;
  sortOrder: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  tags: string[];
  description: string;
  sellingPrice: number;
  originalPrice: number | null;
  images: string[];
  primaryImage: string;
  videos: ProductVideo[];
  sizes: string[];
  colors: string[];
  fabric: string;
  occasion: string;
  pattern: string;
  stock: number;
  available: boolean;
  status: ProductStatus;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isTrending: boolean;
  isDemoPrice: boolean;
  pricePending?: boolean;
  sizePending?: boolean;
  sizeStock?: Record<string, number>;
  batchNumber?: string;
  productType?: string;
  shortDescription?: string;
  subcategories?: string[];
  workDetails?: string;
  style?: string;
  neckline?: string;
  sleeves?: string;
  bottomDetail?: string;
  dupattaDetail?: string;
  borderDetail?: string;
  blouseDetail?: string;
  careInstructions?: string;
  packageContents?: string;
  seoTitle?: string;
  seoDescription?: string;
  imageAlt?: string;
  popularityScore?: number;
  uploadStatus?: string;
  uploadedAt?: string;
  storageFolder?: string;
  sortOrder: number;
  priceRevision?: string;
  updatedAt?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  image: string;
  description: string;
  visible: boolean;
  sortOrder: number;
}

export interface HeroSlide {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaCategory: string;
  videoUrl: string;
  posterUrl: string;
  durationSec: number;
}

export interface PromoBanner {
  enabled: boolean;
  imageUrl: string;
  kicker: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaCategory: string;
}

export interface ShippingConfig {
  headline: string;
  flatCharge: number;
  freeAbove: number | null;
  methods: string;
  estimateNote: string;
  trackingNote: string;
}

export interface ReturnPolicyConfig {
  headline: string;
  windowDays: number;
  eligibility: string;
  conditions: string;
  exchangeProcedure: string;
  refundRules: string;
}

export interface HomepageSectionVisibility {
  heroVideo: boolean;
  categories: boolean;
  featured: boolean;
  newArrivals: boolean;
  promoBanner: boolean;
  bestSellers: boolean;
  trending: boolean;
  productVideos: boolean;
  brandIntro: boolean;
  reviews: boolean;
}

export interface StorefrontSettings {
  brandName: string;
  logoUrl: string;
  whatsappNumber: string;
  contactPhone: string;
  contactEmail: string;
  businessAddress: string;
  facebookName: string;
  facebookUrl: string;
  instagramName: string;
  instagramUrl: string;
  announcements: string[];
  heroSlides: HeroSlide[];
  promoBanner: PromoBanner;
  shippingConfig: ShippingConfig;
  returnPolicy: ReturnPolicyConfig;
  homepageSections: HomepageSectionVisibility;
  aboutStory: string;
  ownerIntroImageUrl?: string;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  image: string;
  size: string;
  color: string;
  unitPrice: number;
  quantity: number;
}

export interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  mobile: string;
  addressLine: string;
  city: string;
  state: string;
  pinCode: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  addresses: SavedAddress[];
}

export type OrderStatus =
  | 'pending_payment'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'return_requested'
  | 'cancelled';

export type PaymentStatus =
  | 'awaiting_gateway_setup'
  | 'pending_verification'
  | 'paid'
  | 'failed'
  | 'refunded';

export type PaymentMethod = 'prepaid_whatsapp';

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  mobile: string;
  email: string;
  addressLine: string;
  landmark?: string;
  city: string;
  state: string;
  pinCode: string;
  items: CartItem[];
  subtotal: number;
  discountCode: string;
  discountAmount: number;
  shippingCharge: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  orderSource?: 'buy_now' | 'cart';
  trackingNote: string;
  returnReason?: string;
  createdAt: string;
}

export interface CustomerReview {
  id: string;
  productId: string;
  userId: string;
  customerName: string;
  rating: number;
  comment: string;
  status: 'pending' | 'approved' | 'hidden';
  createdAt: string;
}

export interface DiscountCode {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrder: number;
  active: boolean;
  description: string;
}

export interface CustomerEnquiry {
  id: string;
  name: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'replied' | 'closed';
  createdAt: string;
}

export interface MediaAsset {
  id: string;
  url: string;
  type: 'image' | 'video';
  label: string;
  productId: string;
  slot: string;
  createdAt?: string;
}

export type AppView =
  | 'home'
  | 'shop'
  | 'product'
  | 'cart'
  | 'wishlist'
  | 'checkout'
  | 'account'
  | 'about'
  | 'contact'
  | 'shipping'
  | 'returns'
  | 'privacy'
  | 'admin';
