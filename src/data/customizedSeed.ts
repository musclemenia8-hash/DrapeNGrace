import type { Product } from '../types/store';

export const CUSTOMIZED_CATEGORY_NAME = 'CUSTOMIZED PRODUCTS';
export const CUSTOMIZED_DEFAULT_PRICE = 2100;
export const CUSTOMIZED_PRICE_REVISION = '2026-12-24-custom-v2';

interface CustomizedSeedGroup {
  id: string;
  sku: string;
  name: string;
  images: string[];
  sortOrder: number;
  popularityScore: number;
}

/**
 * Dedicated CUSTOMIZED PRODUCTS catalog — strictly FOUR unique physical products.
 * Each product groups all uploaded photographs belonging to that exact garment:
 * - CUST-001 (2 photos): Crimson embroidered blouse with ivory floral skirt & dupatta
 * - CUST-002 (3 photos): White multicolour floral blouse with sheer red floral saree
 * - CUST-003 (3 photos): Teal multicolour patchwork blouse with soft pink saree & gold tassels
 * - CUST-004 (2 photos): Red multicolour Kalamkari/patchwork blouse with lime green saree
 * Total: 10 original uploaded photographs preserved with zero deletions and zero mixing.
 */
const CUSTOMIZED_PRODUCT_GROUPS: CustomizedSeedGroup[] = [
  {
    id: 'custom-01',
    sku: 'CUST-001',
    name: 'Customized Product 01',
    images: [
      '/assets/aistudio/1798120808529_f44c8149.png',
      '/assets/aistudio/1798120808546_34ed5c95.png',
    ],
    sortOrder: 201,
    popularityScore: 90,
  },
  {
    id: 'custom-02',
    sku: 'CUST-002',
    name: 'Customized Product 02',
    images: [
      '/assets/aistudio/1798120808513_1d2c1e57.png',
      '/assets/aistudio/1798120808497_0791463c.png',
      '/assets/aistudio/1798120808481_29286c90.png',
    ],
    sortOrder: 202,
    popularityScore: 89,
  },
  {
    id: 'custom-03',
    sku: 'CUST-003',
    name: 'Customized Product 03',
    images: [
      '/assets/aistudio/1798120808446_3edfcd87.png',
      '/assets/aistudio/1798120808463_159bcd44.png',
      '/assets/aistudio/1798120808408_0ae166a8.png',
    ],
    sortOrder: 203,
    popularityScore: 88,
  },
  {
    id: 'custom-04',
    sku: 'CUST-004',
    name: 'Customized Product 04',
    images: [
      '/assets/aistudio/1798120808428_671de24b.png',
      '/assets/aistudio/1798120808391_07a3030b.png',
    ],
    sortOrder: 204,
    popularityScore: 87,
  },
];

export const SEED_CUSTOMIZED_PRODUCTS: Product[] = CUSTOMIZED_PRODUCT_GROUPS.map((group) => ({
  id: group.id,
  sku: group.sku,
  name: group.name,
  productType: 'Customized Product',
  category: CUSTOMIZED_CATEGORY_NAME,
  subcategories: [],
  tags: ['customized', 'customized products', group.sku.toLowerCase()],
  shortDescription: '',
  description: `${group.name} (${group.sku}). Enquire on WhatsApp for order confirmation.`,
  sellingPrice: CUSTOMIZED_DEFAULT_PRICE,
  originalPrice: null,
  images: group.images,
  primaryImage: group.images[0],
  videos: [],
  sizes: ['Free Size'],
  colors: [],
  fabric: 'Not specified (awaiting verification)',
  occasion: '',
  pattern: '',
  stock: 5,
  available: true,
  status: 'active',
  isFeatured: false,
  isNewArrival: true,
  isBestSeller: false,
  isTrending: false,
  isDemoPrice: false,
  pricePending: false,
  sizePending: false,
  sizeStock: {},
  popularityScore: group.popularityScore,
  batchNumber: 'Customized Batch 01',
  uploadStatus: 'pending_firebase_sync',
  uploadedAt: '2026-12-24T06:37:11-08:00',
  storageFolder: `products/customized/${group.sku}/`,
  sortOrder: group.sortOrder,
  priceRevision: CUSTOMIZED_PRICE_REVISION,
  seoTitle: `${group.name} (${group.sku}) | DRAPE N GRACE`,
  seoDescription: `${group.name} priced at ₹2,100. Available in the CUSTOMIZED PRODUCTS category.`,
  imageAlt: group.name,
}));

export const ALLOWED_CUSTOMIZED_IDS = new Set<string>(SEED_CUSTOMIZED_PRODUCTS.map((p) => p.id));

/**
 * Legacy IDs created when each photograph was mistakenly listed as a separate product.
 * Excluded from storefront rendering and purged cleanly during admin sync/cleanup.
 * Original image files on disk are NEVER deleted.
 */
export const LEGACY_SPLIT_CUSTOMIZED_IDS = new Set<string>([
  'custom-05',
  'custom-06',
  'custom-07',
  'custom-08',
  'custom-09',
  'custom-10',
]);
