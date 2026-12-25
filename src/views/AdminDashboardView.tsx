import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  MessageSquare,
  Package,
  Percent,
  PlaySquare,
  Plus,
  RefreshCw,
  Settings as SettingsIcon,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR, safeId, uploadMediaFile } from '../lib/format';
import { ProductAnalyzerPanel } from '../components/admin/ProductAnalyzerPanel';
import { SareeBatchUploader } from '../components/admin/SareeBatchUploader';
import { ADMIN_EMAIL, ALLOWED_PRODUCT_IDS } from '../data/seedCatalog';
import { ALLOWED_SAREE_IDS } from '../data/sareeSeed';
import type { Category, DiscountCode, OrderStatus, PaymentStatus, Product, StorefrontSettings } from '../types/store';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'images'
  | 'videos'
  | 'media'
  | 'orders'
  | 'customers'
  | 'payments'
  | 'inventory'
  | 'discounts'
  | 'reviews'
  | 'homepage'
  | 'hero'
  | 'settings';

const NAV_ITEMS: { id: AdminTab; label: string; icon: typeof BarChart3 }[] = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'categories', label: 'Categories', icon: Layers },
  { id: 'images', label: 'Product Images', icon: ImageIcon },
  { id: 'videos', label: 'Product Videos', icon: PlaySquare },
  { id: 'media', label: 'Media Library', icon: FolderOpen },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'payments', label: 'Payments', icon: Wallet },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'discounts', label: 'Discounts', icon: Percent },
  { id: 'reviews', label: 'Reviews', icon: Star },
  { id: 'homepage', label: 'Homepage', icon: LayoutTemplate },
  { id: 'hero', label: 'Hero Banner', icon: PlaySquare },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export function AdminDashboardView() {
  const {
    user,
    isAdmin,
    signInWithGoogle,
    products,
    categories,
    settings,
    orders,
    reviews,
    discounts,
    enquiries,
    mediaLibrary,
    dbSeeded,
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
    notify,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingSizesText, setEditingSizesText] = useState('');
  const [draftSettings, setDraftSettings] = useState<StorefrontSettings>(settings);
  const [announcementText, setAnnouncementText] = useState(settings.announcements.join('\n'));
  const [selectedProdId, setSelectedProdId] = useState<string>(products[0]?.id || '');
  const [newCatName, setNewCatName] = useState('');
  const [newCatImg, setNewCatImg] = useState('');
  const [newDiscount, setNewDiscount] = useState<Omit<DiscountCode, 'id'>>({
    code: '',
    type: 'percent',
    value: 10,
    minOrder: 0,
    active: true,
    description: '',
  });
  const [videoTitle, setVideoTitle] = useState('');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [confirmCleanup, setConfirmCleanup] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<{ deliveryCharge: number } | null>(null);
  const nonAllowedCount = useMemo(
    () =>
      products.filter(
        (p) =>
          !ALLOWED_PRODUCT_IDS.has(p.id) &&
          !ALLOWED_SAREE_IDS.has(p.id) &&
          !p.id.startsWith('saree-') &&
          !p.id.startsWith('custom-')
      ).length,
    [products]
  );

  useEffect(() => {
    setDraftSettings(settings);
    setAnnouncementText(settings.announcements.join('\n'));
  }, [settings]);

  useEffect(() => {
    fetch('/api/payments/status')
      .then((r) => r.json())
      .then((d) => setPaymentStatus({ deliveryCharge: Number(d?.deliveryCharge ?? 100) }))
      .catch(() => null);
  }, []);

  const customers = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; email: string; orders: number; total: number }>();
    orders.forEach((o) => {
      const key = o.mobile || o.email || o.customerName;
      const prev = map.get(key) || { name: o.customerName, phone: o.mobile, email: o.email, orders: 0, total: 0 };
      prev.orders += 1;
      prev.total += o.totalAmount;
      map.set(key, prev);
    });
    return Array.from(map.values());
  }, [orders]);

  // Strict authorization gate
  if (!user || !isAdmin) {
    return (
      <div className="w-full bg-[#F3E8D5] min-h-[70vh] flex items-center justify-center px-5 py-16">
        <div className="max-w-md w-full rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-9 text-center space-y-5">
          <ShieldCheck className="w-12 h-12 text-[#967268] mx-auto" strokeWidth={1.5} />
          <h1 className="font-serif text-3xl font-semibold text-[#49352F]">Admin Dashboard</h1>
          <p className="text-[14.5px] text-[#6B524A] leading-relaxed">
            {user
              ? `Signed in as ${user.email}. Only the authorized store administrator (${ADMIN_EMAIL}) can access inventory, media, orders, and website settings.`
              : `Sign in with the authorized Google administrator account (${ADMIN_EMAIL}) to manage products, hero videos, orders, and website settings.`}
          </p>
          <button
            type="button"
            onClick={signInWithGoogle}
            className="w-full h-12 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold hover:bg-[#3A2924] cursor-pointer"
          >
            {user ? 'Switch Account' : 'Sign in as Administrator'}
          </button>
        </div>
      </div>
    );
  }

  const handleUploadProductImage = async (e: ChangeEvent<HTMLInputElement>, productId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadMediaFile(file, 'image');
      const prod = products.find((p) => p.id === productId);
      if (prod) {
        const nextImgs = [...prod.images, url];
        await saveProduct({ ...prod, images: nextImgs, primaryImage: prod.primaryImage || url });
        await addMediaAsset({
          id: `media-${Date.now()}`,
          url,
          type: 'image',
          label: `${prod.name} — Photo ${nextImgs.length}`,
          productId,
          slot: 'gallery',
        });
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleUploadProductVideo = async (e: ChangeEvent<HTMLInputElement>, productId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadMediaFile(file, 'video');
      const prod = products.find((p) => p.id === productId);
      if (prod) {
        const vid = {
          id: `vid-${Date.now()}`,
          url,
          posterUrl: prod.primaryImage,
          title: videoTitle.trim() || `${prod.name} Video`,
          productId,
          sortOrder: (prod.videos?.length || 0) + 1,
        };
        await saveProduct({ ...prod, videos: [...(prod.videos || []), vid] });
        await addMediaAsset({ id: vid.id, url, type: 'video', label: vid.title, productId, slot: 'product-video' });
        setVideoTitle('');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Video upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleAddProductVideoByUrl = async (productId: string) => {
    if (!videoUrlInput.trim()) return;
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    const vid = {
      id: `vid-${Date.now()}`,
      url: videoUrlInput.trim(),
      posterUrl: prod.primaryImage,
      title: videoTitle.trim() || `${prod.name} Video`,
      productId,
      sortOrder: (prod.videos?.length || 0) + 1,
    };
    await saveProduct({ ...prod, videos: [...(prod.videos || []), vid] });
    setVideoUrlInput('');
    setVideoTitle('');
  };

  const handleHeroFileUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    slideIdx: number,
    kind: 'video' | 'image'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadMediaFile(file, kind);
      const nextSlides = [...draftSettings.heroSlides];
      nextSlides[slideIdx] = {
        ...nextSlides[slideIdx],
        ...(kind === 'video' ? { videoUrl: url } : { posterUrl: url }),
      };
      const updated = { ...draftSettings, heroSlides: nextSlides };
      setDraftSettings(updated);
      await saveSettings(updated);
      await addMediaAsset({
        id: `hero-${slideIdx + 1}-${Date.now()}`,
        url,
        type: kind,
        label: `Hero Slide ${slideIdx + 1} ${kind}`,
        productId: '',
        slot: `hero-${slideIdx + 1}`,
      });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Hero upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleOwnerIntroUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadMediaFile(file, 'image');
      const updated = { ...draftSettings, ownerIntroImageUrl: url };
      setDraftSettings(updated);
      await saveSettings(updated);
      notify('Owner hero introduction photograph updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Owner photo upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadMediaFile(file, 'image');
      const updated = { ...draftSettings, logoUrl: url };
      setDraftSettings(updated);
      await saveSettings(updated);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Logo upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveSettingsForm = async (e: FormEvent) => {
    e.preventDefault();
    const lines = announcementText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    await saveSettings({ ...draftSettings, announcements: lines });
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const cat: Category = {
      id: safeId(newCatName),
      name: newCatName.trim(),
      slug: newCatName.trim(),
      image: newCatImg.trim() || products[0]?.primaryImage || '',
      description: '',
      visible: true,
      sortOrder: categories.length + 1,
    };
    await saveCategory(cat);
    setNewCatName('');
    setNewCatImg('');
  };

  const handleAddDiscount = async (e: FormEvent) => {
    e.preventDefault();
    if (!newDiscount.code.trim()) return;
    await saveDiscount({ id: safeId(`disc-${newDiscount.code}`), ...newDiscount });
    setNewDiscount({ code: '', type: 'percent', value: 10, minOrder: 0, active: true, description: '' });
  };

  const selectedProduct = products.find((p) => p.id === selectedProdId) || products[0];

  return (
    <div className="w-full bg-[#F3E8D5] min-h-screen py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#D8C5A7]">
          <div>
            <p className="text-[12px] tracking-[0.14em] uppercase text-[#6B524A] font-medium">
              DRAPE N GRACE Control Panel
            </p>
            <h1 className="font-serif text-[34px] sm:text-[42px] font-semibold text-[#49352F] leading-tight">
              Admin Dashboard
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!dbSeeded && (
              <button
                type="button"
                onClick={seedDatabaseToFirestore}
                className="px-4 h-10 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium cursor-pointer"
              >
                Sync Initial Catalog to Database
              </button>
            )}
            <button
              type="button"
              onClick={refreshAdminData}
              className="inline-flex items-center gap-1.5 px-4 h-10 rounded-full border border-[#B8988E] text-[#49352F] text-sm font-medium hover:bg-[#E8DCC7] cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sidebar */}
          <aside className="lg:col-span-3 flex lg:flex-col overflow-x-auto no-scrollbar gap-1.5 pb-2 lg:pb-0">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#49352F] text-[#F3E8D5]'
                      : 'bg-[#FAF4EA] text-[#49352F] hover:bg-[#E8DCC7] border border-[#E8DCC7]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </aside>

          {/* Content */}
          <main className="lg:col-span-9 space-y-6">
            {/* 1. OVERVIEW */}
            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    { label: 'Active Products', val: products.filter((p) => p.status === 'active').length },
                    { label: 'Orders', val: orders.length },
                    { label: 'Categories', val: categories.length },
                    { label: 'Pending Reviews', val: reviews.filter((r) => r.status === 'pending').length },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-2xl bg-[#FAF4EA] border border-[#D8C5A7] p-5">
                      <p className="text-[12.5px] text-[#6B524A]">{stat.label}</p>
                      <p className="font-serif text-4xl font-semibold text-[#49352F] tabular-nums mt-1">
                        {stat.val}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-3">
                  <h2 className="font-serif text-2xl font-semibold">Recent Contact Enquiries ({enquiries.length})</h2>
                  {enquiries.length === 0 ? (
                    <p className="text-[14px] text-[#6B524A]">No customer enquiries yet.</p>
                  ) : (
                    enquiries.slice(0, 5).map((enq) => (
                      <div key={enq.id} className="p-4 rounded-2xl bg-[#F3E8D5] border border-[#D8C5A7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-[13.5px]">
                          <p className="font-semibold flex items-center gap-2">
                            <MessageSquare className="w-3.5 h-3.5 text-[#967268]" />
                            <span>{enq.name} · {enq.phone}</span>
                          </p>
                          <p className="text-[#5C453D] mt-1">{enq.message}</p>
                        </div>
                        <select
                          value={enq.status}
                          onChange={(e) => updateEnquiryStatus(enq.id, e.target.value as 'new' | 'replied' | 'closed')}
                          className="h-9 px-3 rounded-lg bg-[#FAF4EA] border border-[#C9B393] text-xs shrink-0"
                        >
                          <option value="new">New</option>
                          <option value="replied">Replied</option>
                          <option value="closed">Closed</option>
                        </select>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 2. PRODUCTS + AI ANALYZER */}
            {tab === 'products' && (
              <div className="space-y-6">
                <SareeBatchUploader onSynced={() => refreshAdminData()} />
                <ProductAnalyzerPanel onPublished={() => refreshAdminData()} />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-serif text-2xl font-semibold">Catalogue Products ({products.length})</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    {nonAllowedCount > 0 && !confirmCleanup && (
                      <button
                        type="button"
                        onClick={() => setConfirmCleanup(true)}
                        className="inline-flex items-center gap-1.5 px-4 h-10 rounded-full border border-[#8B2E2E] text-[#8B2E2E] text-sm font-medium hover:bg-[#8B2E2E]/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Remove {nonAllowedCount} Old Product(s)</span>
                      </button>
                    )}
                    {confirmCleanup && (
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#8B2E2E]/10 border border-[#8B2E2E]/40 text-xs">
                        <span className="font-semibold text-[#6E1F1F]">Delete {nonAllowedCount} non-DG-SUIT item(s)?</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await cleanupNonAllowedProductsInFirestore();
                            setConfirmCleanup(false);
                          }}
                          className="px-3 h-7 rounded-full bg-[#8B2E2E] text-[#FFF7EC] font-semibold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCleanup(false)}
                          className="px-2.5 h-7 rounded-full border border-[#6B524A]/40 text-[#49352F] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={syncMissingProductsToFirestore}
                      className="inline-flex items-center gap-1.5 px-4 h-10 rounded-full border border-[#49352F] text-[#49352F] text-sm font-medium hover:bg-[#E8DCC7] cursor-pointer"
                    >
                      <span>Sync New Batch to Firestore</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSizesText('');
                        setEditingProduct({
                          id: `dg-suit-${Date.now().toString().slice(-4)}`,
                          sku: `DG-SUIT-${Date.now().toString().slice(-4)}`,
                          name: '',
                          category: 'Kurtis',
                          tags: [],
                          description: '',
                          sellingPrice: 0,
                          originalPrice: null,
                          images: [],
                          primaryImage: '',
                          videos: [],
                          sizes: [],
                          colors: [''],
                          fabric: 'Configurable in Admin',
                          occasion: 'Festive & Ethnic Wear',
                          pattern: '',
                          stock: 0,
                          available: false,
                          status: 'active',
                          isFeatured: false,
                          isNewArrival: true,
                          isBestSeller: false,
                          isTrending: false,
                          isDemoPrice: false,
                          pricePending: true,
                          sizePending: true,
                          sortOrder: products.length + 1,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-4 h-10 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Product</span>
                    </button>
                  </div>
                </div>

                {editingProduct && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const parsedSizes = editingSizesText
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      const hasPrice = editingProduct.sellingPrice > 0;
                      const hasSizes = parsedSizes.length > 0;
                      await saveProduct({
                        ...editingProduct,
                        sizes: parsedSizes,
                        pricePending: !hasPrice,
                        sizePending: !hasSizes,
                        isDemoPrice: false,
                      });
                      setEditingProduct(null);
                      setEditingSizesText('');
                    }}
                    className="rounded-3xl bg-[#FAF4EA] border border-[#49352F] p-6 space-y-4"
                  >
                    <h3 className="font-serif text-2xl font-semibold">Edit Product: {editingProduct.sku}</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input required value={editingProduct.sku} onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })} placeholder="Product ID / SKU" className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                      <input required value={editingProduct.name} onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })} placeholder="Product Name" className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm sm:col-span-2" />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <input required type="number" min={0} value={editingProduct.sellingPrice} onChange={(e) => setEditingProduct({ ...editingProduct, sellingPrice: Number(e.target.value), isDemoPrice: false })} placeholder="Selling Price (0 = Pending)" className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm tabular-nums" />
                      <input type="number" min={0} value={editingProduct.originalPrice ?? ''} onChange={(e) => setEditingProduct({ ...editingProduct, originalPrice: e.target.value ? Number(e.target.value) : null })} placeholder="MRP (optional)" className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm tabular-nums" />
                      <input type="number" min={0} value={editingProduct.stock} onChange={(e) => setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })} placeholder="Total Stock" className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm tabular-nums" />
                      <select
                        value={editingProduct.category}
                        onChange={(e) => {
                          const nextCat = e.target.value;
                          const isCustomCat = nextCat.toUpperCase() === 'CUSTOMIZED PRODUCTS';
                          setEditingProduct({
                            ...editingProduct,
                            category: nextCat,
                            sellingPrice: isCustomCat && editingProduct.sellingPrice <= 0 ? 2100 : editingProduct.sellingPrice,
                          });
                          if (isCustomCat && !editingSizesText.trim()) {
                            setEditingSizesText('Free Size');
                          }
                        }}
                        className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm"
                      >
                        {categories
                          .filter((c) => c.slug !== 'All')
                          .map((c) => (
                            <option key={c.id} value={c.slug}>{c.name}</option>
                          ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input value={editingSizesText} onChange={(e) => setEditingSizesText(e.target.value)} placeholder="Sizes (e.g. S, M, L, XL, XXL)" className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                      <input value={editingProduct.fabric} onChange={(e) => setEditingProduct({ ...editingProduct, fabric: e.target.value })} placeholder="Fabric details" className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                      <input value={editingProduct.pattern} onChange={(e) => setEditingProduct({ ...editingProduct, pattern: e.target.value })} placeholder="Pattern / Detail" className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                    </div>
                    <textarea rows={3} value={editingProduct.description} onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })} placeholder="Product description" className="w-full p-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                    <div className="flex flex-wrap gap-4 text-[13.5px]">
                      {(['isFeatured', 'isNewArrival', 'isBestSeller', 'isTrending', 'available'] as const).map((flag) => (
                        <label key={flag} className="inline-flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" checked={editingProduct[flag]} onChange={(e) => setEditingProduct({ ...editingProduct, [flag]: e.target.checked })} className="accent-[#49352F]" />
                          <span>{flag.replace('is', '')}</span>
                        </label>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <button type="submit" className="px-6 h-10 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold cursor-pointer">Save Product</button>
                      <button type="button" onClick={() => { setEditingProduct(null); setEditingSizesText(''); }} className="px-5 h-10 rounded-full border border-[#B8988E] text-sm cursor-pointer">Cancel</button>
                    </div>
                  </form>
                )}

                <div className="space-y-3">
                  {products.map((p) => {
                    const isPending = Boolean(p.pricePending) || p.sellingPrice <= 0 || Boolean(p.sizePending) || p.sizes.length === 0;
                    return (
                    <div key={p.id} className="rounded-2xl bg-[#FAF4EA] border border-[#D8C5A7] p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                      <img src={p.primaryImage} alt={p.name} className="w-16 h-20 rounded-xl object-cover object-top bg-[#E8DCC7] shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] text-[#6B524A] tabular-nums">
                          {p.sku} · {p.category} · {p.images.length} photo(s){p.batchNumber ? ` · ${p.batchNumber}` : ''}
                        </p>
                        <h3 className="font-serif text-xl font-semibold truncate">{p.name}</h3>
                        <p className="text-[14px] font-semibold tabular-nums">
                          {isPending ? (
                            <span className="text-[#6E3B2B]">Price Pending · Size Pending · Stock: {p.stock}</span>
                          ) : (
                            `${formatINR(p.sellingPrice)} · Sizes: ${p.sizes.join(', ')} · Stock: ${p.stock}`
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(p);
                            setEditingSizesText(p.sizes.join(', '));
                          }}
                          className="px-4 h-9 rounded-full border border-[#49352F] text-xs font-medium cursor-pointer"
                        >
                          Edit
                        </button>
                        <button type="button" onClick={() => deleteProduct(p.id)} aria-label="Delete product" className="w-9 h-9 rounded-full border border-[#B8988E] flex items-center justify-center text-[#7A352C] cursor-pointer">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3. CATEGORIES */}
            {tab === 'categories' && (
              <div className="space-y-5">
                <form onSubmit={handleAddCategory} className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-5 flex flex-col sm:flex-row gap-3">
                  <input required value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="New category name" className="flex-1 h-10 px-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  <input value={newCatImg} onChange={(e) => setNewCatImg(e.target.value)} placeholder="Image URL (optional)" className="flex-1 h-10 px-3.5 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  <button type="submit" className="px-5 h-10 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium cursor-pointer">Add Category</button>
                </form>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {categories.map((cat) => (
                    <div key={cat.id} className="rounded-2xl bg-[#FAF4EA] border border-[#D8C5A7] p-4 flex items-center gap-4">
                      <img src={cat.image} alt={cat.name} className="w-16 h-16 rounded-full object-cover object-top bg-[#E8DCC7] shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-serif text-xl font-semibold truncate">{cat.name}</p>
                        <label className="inline-flex items-center gap-2 text-xs text-[#6B524A] mt-1 cursor-pointer">
                          <input type="checkbox" checked={cat.visible} onChange={(e) => saveCategory({ ...cat, visible: e.target.checked })} className="accent-[#49352F]" />
                          <span>Visible on storefront</span>
                        </label>
                      </div>
                      <button type="button" onClick={() => deleteCategory(cat.id)} className="p-2 text-[#7A352C] cursor-pointer" aria-label="Delete category">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. PRODUCT IMAGES */}
            {tab === 'images' && selectedProduct && (
              <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <select value={selectedProduct.id} onChange={(e) => setSelectedProdId(e.target.value)} className="h-10 px-4 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm font-medium">
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>
                    ))}
                  </select>
                  <label className="inline-flex items-center gap-2 px-5 h-10 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>{uploading ? 'Uploading...' : 'Add Photo'}</span>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadProductImage(e, selectedProduct.id)} />
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {selectedProduct.images.map((url, idx) => (
                    <div key={`${url}-${idx}`} className="rounded-2xl overflow-hidden border border-[#C9B393] bg-[#F3E8D5] flex flex-col">
                      <img src={url} alt={`${selectedProduct.name} ${idx + 1}`} className="aspect-[3/4] w-full object-cover object-top" />
                      <div className="p-2 flex items-center justify-between gap-1 text-xs">
                        <button
                          type="button"
                          onClick={() => saveProduct({ ...selectedProduct, primaryImage: url })}
                          className={`px-2 py-1 rounded-md cursor-pointer ${selectedProduct.primaryImage === url ? 'bg-[#49352F] text-[#F3E8D5]' : 'hover:bg-[#E8DCC7]'}`}
                        >
                          {selectedProduct.primaryImage === url ? 'Primary' : 'Set Primary'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = selectedProduct.images.filter((_, i) => i !== idx);
                            saveProduct({ ...selectedProduct, images: next, primaryImage: next[0] || '' });
                          }}
                          className="p-1 text-[#7A352C] cursor-pointer"
                          aria-label="Remove image"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 5. PRODUCT VIDEOS */}
            {tab === 'videos' && selectedProduct && (
              <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-5">
                <h2 className="font-serif text-2xl font-semibold">Assign Videos Strictly by Product ID</h2>
                <select value={selectedProduct.id} onChange={(e) => setSelectedProdId(e.target.value)} className="w-full sm:w-auto h-10 px-4 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm font-medium">
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>
                  ))}
                </select>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input value={videoTitle} onChange={(e) => setVideoTitle(e.target.value)} placeholder="Video title" className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  <input value={videoUrlInput} onChange={(e) => setVideoUrlInput(e.target.value)} placeholder="Video URL (MP4/WebM)" className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  <button type="button" onClick={() => handleAddProductVideoByUrl(selectedProduct.id)} className="h-10 rounded-full border border-[#49352F] text-sm font-medium cursor-pointer">Attach Video URL</button>
                </div>

                <label className="inline-flex items-center gap-2 px-5 h-10 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{uploading ? 'Uploading Video...' : 'Upload Video File (MP4/WebM)'}</span>
                  <input type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={(e) => handleUploadProductVideo(e, selectedProduct.id)} />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  {(selectedProduct.videos || []).length === 0 ? (
                    <p className="text-sm text-[#6B524A]">No video linked to {selectedProduct.sku} yet.</p>
                  ) : (
                    selectedProduct.videos.map((v) => (
                      <div key={v.id} className="rounded-2xl overflow-hidden border border-[#C9B393] bg-[#F3E8D5]">
                        <video src={v.url} poster={v.posterUrl || selectedProduct.primaryImage} controls className="w-full aspect-video bg-[#2E201C]" />
                        <div className="p-3 flex items-center justify-between">
                          <span className="text-sm font-medium truncate">{v.title}</span>
                          <button type="button" onClick={() => saveProduct({ ...selectedProduct, videos: selectedProduct.videos.filter((x) => x.id !== v.id) })} className="text-[#7A352C] p-1 cursor-pointer">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 6. MEDIA LIBRARY */}
            {tab === 'media' && (
              <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-4">
                <h2 className="font-serif text-2xl font-semibold">Brand Media Library ({mediaLibrary.length})</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  {mediaLibrary.map((m) => (
                    <div key={m.id} className="rounded-xl overflow-hidden border border-[#D8C5A7] bg-[#F3E8D5] flex flex-col">
                      {m.type === 'video' ? (
                        <video src={m.url} className="aspect-square w-full object-cover bg-[#2E201C]" muted />
                      ) : (
                        <img src={m.url} alt={m.label} className="aspect-square w-full object-cover object-top" />
                      )}
                      <div className="p-2 flex items-center justify-between gap-1">
                        <span className="text-[11px] truncate">{m.label}</span>
                        <button type="button" onClick={() => deleteMediaAsset(m.id)} className="text-[#7A352C] shrink-0 cursor-pointer" aria-label="Remove media">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 7. ORDERS */}
            {tab === 'orders' && (
              <div className="space-y-4">
                <h2 className="font-serif text-2xl font-semibold">Orders ({orders.length})</h2>
                {orders.length === 0 ? (
                  <p className="rounded-2xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 text-sm text-[#6B524A]">No customer orders received yet.</p>
                ) : (
                  orders.map((ord) => (
                    <div key={ord.id} className="rounded-2xl bg-[#FAF4EA] border border-[#D8C5A7] p-5 space-y-3">
                      <div className="flex flex-wrap justify-between gap-3">
                        <div>
                          <p className="font-semibold tabular-nums">#{ord.orderNumber} — {ord.customerName} ({ord.mobile})</p>
                          <p className="text-xs text-[#6B524A]">{ord.addressLine}, {ord.city}, {ord.state} — {ord.pinCode}</p>
                        </div>
                        <p className="font-semibold tabular-nums">{formatINR(ord.totalAmount)}</p>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <select value={ord.orderStatus} onChange={(e) => updateOrderStatus(ord.id, { orderStatus: e.target.value as OrderStatus })} className="h-9 px-3 rounded-lg bg-[#F3E8D5] border border-[#C9B393] text-xs">
                          <option value="pending_payment">Pending Payment</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="packed">Packed</option>
                          <option value="shipped">Shipped</option>
                          <option value="delivered">Delivered</option>
                          <option value="return_requested">Return Requested</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                        <select value={ord.paymentStatus} onChange={(e) => updateOrderStatus(ord.id, { paymentStatus: e.target.value as PaymentStatus })} className="h-9 px-3 rounded-lg bg-[#F3E8D5] border border-[#C9B393] text-xs">
                          <option value="awaiting_gateway_setup">Awaiting Gateway Setup</option>
                          <option value="pending_verification">Pending Verification</option>
                          <option value="paid">Paid (Verified)</option>
                          <option value="failed">Failed</option>
                          <option value="refunded">Refunded</option>
                        </select>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* 8. CUSTOMERS */}
            {tab === 'customers' && (
              <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-4">
                <h2 className="font-serif text-2xl font-semibold">Customers ({customers.length})</h2>
                {customers.length === 0 ? (
                  <p className="text-sm text-[#6B524A]">Customer records appear automatically once orders are placed.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-[#D8C5A7] text-[#6B524A]">
                          <th className="py-2 pr-4">Name</th>
                          <th className="py-2 pr-4">Phone</th>
                          <th className="py-2 pr-4">Orders</th>
                          <th className="py-2">Total Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        {customers.map((c, i) => (
                          <tr key={i} className="border-b border-[#E8DCC7]">
                            <td className="py-2.5 pr-4 font-medium">{c.name}</td>
                            <td className="py-2.5 pr-4 tabular-nums">{c.phone}</td>
                            <td className="py-2.5 pr-4 tabular-nums">{c.orders}</td>
                            <td className="py-2.5 tabular-nums font-semibold">{formatINR(c.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* 9. PAYMENTS */}
            {tab === 'payments' && (
              <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-4">
                <h2 className="font-serif text-2xl font-semibold">Prepaid Order Booking (WhatsApp)</h2>
                <p className="text-sm text-[#543C34] leading-relaxed">
                  Orders are booked directly through WhatsApp as <strong>Prepaid Orders</strong> with a fixed{' '}
                  <strong>₹{paymentStatus?.deliveryCharge ?? 100} delivery charge</strong> added once per order. Payment instructions are shared directly with customers on WhatsApp after they send their booking message.
                </p>
                <div className="max-w-md p-4 rounded-2xl bg-gradient-to-r from-[#FBECEF] to-[#EED4D7] border border-[#D7AEB5] space-y-1">
                  <p className="font-bold text-[#1D0F0C]">Configured Business WhatsApp</p>
                  <p className="text-[#3C2324] text-sm tabular-nums">
                    {settings.whatsappNumber || 'Not configured yet — update in Website Settings'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('settings')}
                  className="px-5 h-10 rounded-full bg-[#3A2223] text-[#FBECEF] text-sm font-semibold cursor-pointer hover:bg-[#2A1617]"
                >
                  Edit WhatsApp Number in Website Settings
                </button>
              </div>
            )}

            {/* 10. INVENTORY */}
            {tab === 'inventory' && (
              <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-3">
                <h2 className="font-serif text-2xl font-semibold">Inventory Management</h2>
                {products.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-[#E8DCC7]">
                    <div>
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-[#6B524A] tabular-nums">{p.sku}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => saveProduct({ ...p, stock: Math.max(0, p.stock - 1) })} className="w-8 h-8 rounded-full border border-[#B8988E] cursor-pointer">-</button>
                      <span className="w-10 text-center font-semibold tabular-nums">{p.stock}</span>
                      <button type="button" onClick={() => saveProduct({ ...p, stock: p.stock + 1 })} className="w-8 h-8 rounded-full border border-[#B8988E] cursor-pointer">+</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 11. DISCOUNTS */}
            {tab === 'discounts' && (
              <div className="space-y-5">
                <form onSubmit={handleAddDiscount} className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-5 grid grid-cols-1 sm:grid-cols-5 gap-3">
                  <input required value={newDiscount.code} onChange={(e) => setNewDiscount({ ...newDiscount, code: e.target.value })} placeholder="CODE" className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm uppercase" />
                  <select value={newDiscount.type} onChange={(e) => setNewDiscount({ ...newDiscount, type: e.target.value as 'percent' | 'fixed' })} className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm">
                    <option value="percent">% Off</option>
                    <option value="fixed">₹ Flat Off</option>
                  </select>
                  <input required type="number" value={newDiscount.value} onChange={(e) => setNewDiscount({ ...newDiscount, value: Number(e.target.value) })} placeholder="Value" className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm tabular-nums" />
                  <input type="number" value={newDiscount.minOrder} onChange={(e) => setNewDiscount({ ...newDiscount, minOrder: Number(e.target.value) })} placeholder="Min Order" className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm tabular-nums" />
                  <button type="submit" className="h-10 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium cursor-pointer">Save Code</button>
                </form>
                <div className="space-y-2.5">
                  {discounts.map((d) => (
                    <div key={d.id} className="rounded-2xl bg-[#FAF4EA] border border-[#D8C5A7] p-4 flex items-center justify-between">
                      <p className="text-sm font-medium tabular-nums">
                        <strong>{d.code}</strong> · {d.type === 'percent' ? `${d.value}% off` : `₹${d.value} off`} · Min ₹{d.minOrder}
                      </p>
                      <button type="button" onClick={() => deleteDiscount(d.id)} className="text-[#7A352C] cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 12. REVIEWS */}
            {tab === 'reviews' && (
              <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-4">
                <h2 className="font-serif text-2xl font-semibold">Review Moderation ({reviews.length})</h2>
                {reviews.length === 0 ? (
                  <p className="text-sm text-[#6B524A]">No customer reviews submitted yet.</p>
                ) : (
                  reviews.map((r) => (
                    <div key={r.id} className="p-4 rounded-2xl bg-[#F3E8D5] border border-[#D8C5A7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-sm">
                        <p className="font-semibold">{r.customerName} · {r.rating}/5 · ({r.status})</p>
                        <p className="text-[#5C453D] mt-1">{r.comment}</p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button type="button" onClick={() => saveReviewStatus(r.id, 'approved')} className="px-3 h-8 rounded-full bg-[#49352F] text-[#F3E8D5] text-xs cursor-pointer">Approve</button>
                        <button type="button" onClick={() => saveReviewStatus(r.id, 'hidden')} className="px-3 h-8 rounded-full border border-[#B8988E] text-xs cursor-pointer">Hide</button>
                        <button type="button" onClick={() => deleteReview(r.id)} className="p-1.5 text-[#7A352C] cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* 13. HOMEPAGE MANAGEMENT */}
            {tab === 'homepage' && (
              <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-6">
                <h2 className="font-serif text-2xl font-semibold">Homepage Sections Visibility</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                  {Object.entries(draftSettings.homepageSections).map(([key, val]) => (
                    <label key={key} className="flex items-center gap-2 p-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={val}
                        onChange={(e) => {
                          const next = {
                            ...draftSettings,
                            homepageSections: { ...draftSettings.homepageSections, [key]: e.target.checked },
                          };
                          setDraftSettings(next);
                        }}
                        className="accent-[#49352F]"
                      />
                      <span className="capitalize">{key.replace(/([A-Z])/g, ' $1')}</span>
                    </label>
                  ))}
                </div>
                <div className="space-y-3 pt-4 border-t border-[#E8DCC7]">
                  <h3 className="font-serif text-xl font-semibold">Promotional Banner</h3>
                  <input value={draftSettings.promoBanner.title} onChange={(e) => setDraftSettings({ ...draftSettings, promoBanner: { ...draftSettings.promoBanner, title: e.target.value } })} placeholder="Banner title" className="w-full h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  <input value={draftSettings.promoBanner.subtitle} onChange={(e) => setDraftSettings({ ...draftSettings, promoBanner: { ...draftSettings.promoBanner, subtitle: e.target.value } })} placeholder="Banner subtitle" className="w-full h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                </div>
                <button type="button" onClick={() => saveSettings(draftSettings)} className="px-6 h-10 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold cursor-pointer">
                  Save Homepage Layout
                </button>
              </div>
            )}

            {/* 14. HERO BANNER MANAGEMENT (EXACTLY 3 VIDEO SLOTS) */}
            {tab === 'hero' && (
              <div className="space-y-5">
                <div className="rounded-2xl bg-[#E8DCC7] border border-[#BFA886] p-4 text-sm text-[#49352F]">
                  Upload your <strong>3 promotional hero videos</strong> below (Video 1, Video 2, Video 3). Sharp poster images load immediately on slow internet while videos load progressively.
                </div>

                {/* Owner 6-Second Hero Introduction Photo Slot */}
                <div className="rounded-3xl bg-[#F7EAEA] border border-[#CE9FA1] p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-serif text-2xl font-semibold text-[#2A1617]">
                        Owner Introduction Photograph (6-Second Hero Cycle)
                      </h3>
                      <p className="text-xs sm:text-sm text-[#5F3A3A] mt-0.5">
                        Your authentic widescreen owner introduction portrait plays cinematically for 6 seconds before the hero promotional video begins.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <label className="px-4 py-2 rounded-full bg-[#3A2223] text-[#FBECEF] text-xs font-semibold cursor-pointer">
                        {draftSettings.ownerIntroImageUrl ? 'Replace Photo' : 'Upload Owner Photo'}
                        <input type="file" accept="image/*" className="hidden" onChange={handleOwnerIntroUpload} />
                      </label>
                      {draftSettings.ownerIntroImageUrl && (
                        <button
                          type="button"
                          onClick={async () => {
                            const updated = { ...draftSettings, ownerIntroImageUrl: '' };
                            setDraftSettings(updated);
                            await saveSettings(updated);
                          }}
                          className="px-4 py-2 rounded-full border border-[#5F3A3A] text-[#2A1617] text-xs font-semibold cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                  {draftSettings.ownerIntroImageUrl && (
                    <div className="w-36 aspect-[3/4] rounded-2xl overflow-hidden bg-[#FAF4EA] border border-[#CE9FA1]">
                      <img
                        src={draftSettings.ownerIntroImageUrl}
                        alt="Owner intro preview"
                        className="w-full h-full object-contain object-bottom"
                      />
                    </div>
                  )}
                </div>

                {draftSettings.heroSlides.slice(0, 3).map((slide, idx) => (
                  <div key={slide.id} className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-4">
                    <h3 className="font-serif text-2xl font-semibold">Hero Slide {idx + 1}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                      <div className="space-y-2">
                        {slide.videoUrl ? (
                          <video src={slide.videoUrl} poster={slide.posterUrl} controls className="w-full aspect-video rounded-xl object-cover bg-[#2E201C]" />
                        ) : (
                          <img src={slide.posterUrl} alt={slide.title} className="w-full aspect-video rounded-xl object-cover object-top bg-[#E8DCC7]" />
                        )}
                        <div className="flex flex-wrap gap-2">
                          <label className="px-3 py-1.5 rounded-full bg-[#49352F] text-[#F3E8D5] text-xs font-medium cursor-pointer">
                            Upload Video
                            <input type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={(e) => handleHeroFileUpload(e, idx, 'video')} />
                          </label>
                          <label className="px-3 py-1.5 rounded-full border border-[#49352F] text-xs font-medium cursor-pointer">
                            Upload Poster
                            <input type="file" accept="image/*" className="hidden" onChange={(e) => handleHeroFileUpload(e, idx, 'image')} />
                          </label>
                        </div>
                      </div>
                      <div className="md:col-span-2 space-y-3">
                        <input value={slide.title} onChange={(e) => { const next = [...draftSettings.heroSlides]; next[idx] = { ...slide, title: e.target.value }; setDraftSettings({ ...draftSettings, heroSlides: next }); }} placeholder="Headline" className="w-full h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                        <input value={slide.subtitle} onChange={(e) => { const next = [...draftSettings.heroSlides]; next[idx] = { ...slide, subtitle: e.target.value }; setDraftSettings({ ...draftSettings, heroSlides: next }); }} placeholder="Subtitle" className="w-full h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                        <div className="grid grid-cols-2 gap-3">
                          <input value={slide.videoUrl} onChange={(e) => { const next = [...draftSettings.heroSlides]; next[idx] = { ...slide, videoUrl: e.target.value }; setDraftSettings({ ...draftSettings, heroSlides: next }); }} placeholder="Video URL (optional)" className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                          <input type="number" min={4} max={20} value={slide.durationSec} onChange={(e) => { const next = [...draftSettings.heroSlides]; next[idx] = { ...slide, durationSec: Number(e.target.value) }; setDraftSettings({ ...draftSettings, heroSlides: next }); }} placeholder="Seconds" className="h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm tabular-nums" />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                <button type="button" onClick={() => saveSettings(draftSettings)} className="px-7 h-11 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold cursor-pointer">
                  Save Hero Banner Settings
                </button>
              </div>
            )}

            {/* 15. WEBSITE SETTINGS */}
            {tab === 'settings' && (
              <form onSubmit={handleSaveSettingsForm} className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-6 space-y-5">
                <h2 className="font-serif text-2xl font-semibold">Website Settings</h2>

                <div className="flex items-center gap-4">
                  <img src={draftSettings.logoUrl} alt="Logo preview" className="w-16 h-16 rounded-full object-contain bg-[#F3E8D5] border border-[#C9B393]" />
                  <label className="px-4 h-10 rounded-full border border-[#49352F] text-sm font-medium inline-flex items-center cursor-pointer">
                    Replace Brand Logo
                    <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Brand Name</label>
                    <input value={draftSettings.brandName} onChange={(e) => setDraftSettings({ ...draftSettings, brandName: e.target.value })} className="w-full h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">WhatsApp Business Number</label>
                    <input value={draftSettings.whatsappNumber} onChange={(e) => setDraftSettings({ ...draftSettings, whatsappNumber: e.target.value })} className="w-full h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Facebook Page URL</label>
                    <input value={draftSettings.facebookUrl} onChange={(e) => setDraftSettings({ ...draftSettings, facebookUrl: e.target.value })} placeholder="https://facebook.com/..." className="w-full h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Instagram Page URL</label>
                    <input value={draftSettings.instagramUrl} onChange={(e) => setDraftSettings({ ...draftSettings, instagramUrl: e.target.value })} placeholder="https://instagram.com/..." className="w-full h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Business Contact Email</label>
                    <input type="email" value={draftSettings.contactEmail} onChange={(e) => setDraftSettings({ ...draftSettings, contactEmail: e.target.value })} placeholder="drapengrace2026@gmail.com" className="w-full h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Business Address (optional)</label>
                    <input value={draftSettings.businessAddress} onChange={(e) => setDraftSettings({ ...draftSettings, businessAddress: e.target.value })} className="w-full h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Announcement Strip Messages (one per line, scrolls LEFT → RIGHT)</label>
                  <textarea rows={4} value={announcementText} onChange={(e) => setAnnouncementText(e.target.value)} className="w-full p-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Flat Shipping Charge (₹)</label>
                    <input type="number" value={draftSettings.shippingConfig.flatCharge} onChange={(e) => setDraftSettings({ ...draftSettings, shippingConfig: { ...draftSettings.shippingConfig, flatCharge: Number(e.target.value) } })} className="w-full h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm tabular-nums" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Return &amp; Exchange Window (Days)</label>
                    <input type="number" value={draftSettings.returnPolicy.windowDays} onChange={(e) => setDraftSettings({ ...draftSettings, returnPolicy: { ...draftSettings.returnPolicy, windowDays: Number(e.target.value) } })} className="w-full h-10 px-3 rounded-xl bg-[#F3E8D5] border border-[#C9B393] text-sm tabular-nums" />
                  </div>
                </div>

                <button type="submit" className="px-7 h-11 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold cursor-pointer">
                  Save Website Settings
                </button>
              </form>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
