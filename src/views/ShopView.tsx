import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductGridSection } from '../components/ProductGridSection';

type SortOption = 'featured' | 'popularity' | 'newest' | 'price_asc' | 'price_desc' | 'name';

const COLOR_BUCKETS = [
  'Black',
  'Blue',
  'Brown',
  'Green',
  'Grey',
  'Ivory / White',
  'Maroon / Wine',
  'Pink / Rose',
  'Purple / Violet',
  'Red',
  'Teal',
  'Yellow / Mustard',
] as const;

function matchesColorBucket(colors: string[], bucket: string): boolean {
  const hay = colors.join(' ').toLowerCase();
  switch (bucket) {
    case 'Black':
      return hay.includes('black') || hay.includes('noir') || hay.includes('obsidian');
    case 'Blue':
      return hay.includes('blue') || hay.includes('cobalt') || hay.includes('indigo') || hay.includes('navy') || hay.includes('turquoise');
    case 'Brown':
      return hay.includes('brown') || hay.includes('mocha') || hay.includes('espresso') || hay.includes('cocoa') || hay.includes('taupe');
    case 'Green':
      return hay.includes('green') || hay.includes('sage') || hay.includes('olive') || hay.includes('lime');
    case 'Grey':
      return hay.includes('grey') || hay.includes('gray') || hay.includes('slate') || hay.includes('steel');
    case 'Ivory / White':
      return hay.includes('ivory') || hay.includes('white') || hay.includes('cream');
    case 'Maroon / Wine':
      return hay.includes('maroon') || hay.includes('wine') || hay.includes('plum');
    case 'Pink / Rose':
      return hay.includes('pink') || hay.includes('rose') || hay.includes('mauve') || hay.includes('magenta');
    case 'Purple / Violet':
      return hay.includes('purple') || hay.includes('violet') || hay.includes('plum');
    case 'Red':
      return hay.includes('red') || hay.includes('crimson') || hay.includes('scarlet');
    case 'Teal':
      return hay.includes('teal') || hay.includes('peacock');
    case 'Yellow / Mustard':
      return hay.includes('yellow') || hay.includes('lemon') || hay.includes('mustard') || hay.includes('ochre') || hay.includes('marigold') || hay.includes('turmeric');
    default:
      return false;
  }
}

const DESIGN_STYLES = [
  { label: 'Embroidered', keys: ['embroid', 'appliqu', 'zari'] },
  { label: 'Scalloped Border', keys: ['scallop'] },
  { label: 'Floral Motif', keys: ['floral', 'daisy', 'lotus', 'botanical', 'leaf', 'dahlia'] },
  { label: 'Bandhani / Leheriya', keys: ['bandhani', 'leheriya', 'shibori', 'tie-dye', 'chevron'] },
  { label: 'Ombre / Gradient', keys: ['ombre', 'gradient'] },
  { label: 'Printed / Block Print', keys: ['print', 'kalamkari', 'mandala', 'ajrakh', 'geometric'] },
  { label: 'Pearl / Mirror / Tassel', keys: ['pearl', 'mirror', 'tassel', 'stone', 'sequin'] },
] as const;

function matchesDesignStyle(text: string, keys: readonly string[]): boolean {
  const hay = text.toLowerCase();
  return keys.some((k) => hay.includes(k));
}

export function ShopView() {
  const { products, categories, selectedCategory, setSelectedCategory, searchQuery, setSearchQuery } = useStore();
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('All');
  const [selectedColor, setSelectedColor] = useState<string>('All');
  const [selectedDesign, setSelectedDesign] = useState<string>('All');
  const [selectedFabric, setSelectedFabric] = useState<string>('All');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeProducts = useMemo(() => products.filter((p) => p.status === 'active'), [products]);

  const filterTabs = useMemo(() => {
    const names = ['All', ...categories.filter((c) => c.visible && c.slug !== 'All').map((c) => c.slug)];
    return Array.from(new Set(names));
  }, [categories]);

  // Scoped base list for category tab so subcategories remain relevant
  const categoryScopedProducts = useMemo(() => {
    return activeProducts.filter((p) => {
      if (selectedCategory === 'All') return true;
      if (selectedCategory === 'New Arrivals') return p.isNewArrival || p.category === 'New Arrivals';
      if (selectedCategory === 'Best Sellers') return p.isBestSeller || p.category === 'Best Sellers';
      if (selectedCategory === 'Trending Collection') return p.isTrending || p.category === 'Trending Collection';
      return p.category.toLowerCase() === selectedCategory.toLowerCase();
    });
  }, [activeProducts, selectedCategory]);

  // Populate dynamic facets ONLY from real product data
  const availableSubcategories = useMemo(() => {
    const set = new Set<string>();
    categoryScopedProducts.forEach((p) => (p.subcategories || []).forEach((sub) => set.add(sub)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [categoryScopedProducts]);

  const availableColors = useMemo(() => {
    return COLOR_BUCKETS.filter((bucket) =>
      categoryScopedProducts.some((p) => matchesColorBucket(p.colors, bucket))
    );
  }, [categoryScopedProducts]);

  const availableFabrics = useMemo(() => {
    const set = new Set<string>();
    categoryScopedProducts.forEach((p) => {
      const f = (p.fabric || '').trim();
      if (f && !f.toLowerCase().includes('unverified') && !f.toLowerCase().includes('not specified') && !f.toLowerCase().includes('configurable')) {
        set.add(f);
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [categoryScopedProducts]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = categoryScopedProducts
      .filter((p) => {
        if (selectedSubcategory === 'All') return true;
        return (p.subcategories || []).includes(selectedSubcategory);
      })
      .filter((p) => {
        if (selectedColor === 'All') return true;
        return matchesColorBucket(p.colors, selectedColor);
      })
      .filter((p) => {
        if (selectedDesign === 'All') return true;
        const spec = DESIGN_STYLES.find((d) => d.label === selectedDesign);
        if (!spec) return true;
        const hay = [p.name, p.pattern, p.workDetails || '', p.description, ...(p.subcategories || []), ...p.tags].join(' ');
        return matchesDesignStyle(hay, spec.keys);
      })
      .filter((p) => {
        if (selectedFabric === 'All') return true;
        return (p.fabric || '').trim().toLowerCase() === selectedFabric.toLowerCase();
      })
      .filter((p) => {
        if (!q) return true;
        const hay = [
          p.name,
          p.sku,
          p.id,
          p.productType || '',
          p.category,
          ...(p.subcategories || []),
          p.pattern,
          p.workDetails || '',
          p.occasion,
          p.shortDescription || '',
          ...p.tags,
          ...p.colors,
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => {
        const ap = a.sellingPrice > 0 ? a.sellingPrice : Number.MAX_SAFE_INTEGER;
        const bp = b.sellingPrice > 0 ? b.sellingPrice : Number.MAX_SAFE_INTEGER;
        return ap - bp;
      });
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.sellingPrice - a.sellingPrice);
    }
    if (sortBy === 'popularity') {
      return [...list].sort((a, b) => (b.popularityScore ?? 0) - (a.popularityScore ?? 0));
    }
    if (sortBy === 'newest') {
      return [...list].sort((a, b) => {
        const ad = a.uploadedAt || '';
        const bd = b.uploadedAt || '';
        if (ad !== bd) return bd.localeCompare(ad);
        return (b.sortOrder ?? 0) - (a.sortOrder ?? 0);
      });
    }
    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return [...list].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }, [categoryScopedProducts, selectedSubcategory, selectedColor, selectedDesign, selectedFabric, searchQuery, sortBy]);

  const activeFilterCount =
    (selectedSubcategory !== 'All' ? 1 : 0) +
    (selectedColor !== 'All' ? 1 : 0) +
    (selectedDesign !== 'All' ? 1 : 0) +
    (selectedFabric !== 'All' ? 1 : 0);

  const resetAllFilters = () => {
    setSelectedCategory('All');
    setSelectedSubcategory('All');
    setSelectedColor('All');
    setSelectedDesign('All');
    setSelectedFabric('All');
    setSearchQuery('');
    setSortBy('featured');
  };

  return (
    <div className="w-full bg-transparent min-h-[70vh] py-9 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="mb-7">
          <p className="text-[13.5px] tracking-[0.16em] uppercase text-[#5F3A3A] font-bold mb-1.5">
            DRAPE N GRACE Catalogue
          </p>
          <h1 className="font-serif text-[38px] sm:text-[54px] font-bold text-[#2E1E19] leading-tight">
            {selectedCategory === 'All' ? 'All Products' : selectedCategory}
          </h1>
          <p className="text-[15px] sm:text-[15.5px] font-medium text-[#543C34] mt-1.5 tabular-nums">
            Showing {filtered.length} of {activeProducts.length} styles · Flat ₹100 delivery · Prepaid orders via WhatsApp
          </p>
        </div>

        {/* Search + Filter toggle + Sort bar */}
        <div className="flex flex-col md:flex-row gap-3 mb-5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6B524A] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search suits, sarees, colours, designs, or ID (DG-SUIT-..., SAREE-...)"
              className="w-full h-11 pl-11 pr-10 rounded-full bg-[#FAF4EA] border border-[#C9B393] text-[#49352F] placeholder:text-[#6B524A]/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#5F3A3A]/35"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#6B524A] hover:bg-[#E8DCC7] absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setFiltersOpen((o) => !o)}
              aria-expanded={filtersOpen}
              className={`h-11 px-4 rounded-full border text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                filtersOpen || activeFilterCount > 0
                  ? 'bg-[#F4DFE1] border-[#D7AEB5] text-[#2A1813]'
                  : 'bg-[#FAF4EA] border-[#C9B393] text-[#49352F] hover:bg-[#E8DCC7]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
              {filtersOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            <label htmlFor="shop-sort" className="sr-only">
              Sort products
            </label>
            <select
              id="shop-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-11 px-4 rounded-full bg-[#FAF4EA] border border-[#C9B393] text-[#49352F] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#5F3A3A]/35 cursor-pointer"
            >
              <option value="featured">Sort: Featured</option>
              <option value="popularity">Sort: Popularity</option>
              <option value="newest">Sort: Newest Arrivals</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name">Name: A to Z</option>
            </select>
          </div>
        </div>

        {/* Interactive Category Tabs */}
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-2 pb-4 mb-5 border-b border-[#D8C5A7]">
          {filterTabs.map((tab) => {
            const active = selectedCategory.toLowerCase() === tab.toLowerCase();
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setSelectedCategory(tab);
                  setSelectedSubcategory('All');
                }}
                className={`px-5 py-2.5 min-h-[42px] rounded-full text-[14px] sm:text-[14.5px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#3A2223] text-[#FBECEF]'
                    : 'bg-[#E8DCC7] text-[#2E1E19] hover:bg-[#F4DFE1]'
                }`}
              >
                {tab === 'All' ? 'All Products' : tab}
              </button>
            );
          })}
        </div>

        {/* Collapsible Faceted Filter Drawer */}
        {filtersOpen && (
          <div className="mb-7 rounded-2xl bg-[#FBECEF] border border-[#D7AEB5] p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-xl font-bold text-[#2A1813]">Refine Collection</h2>
              {(activeFilterCount > 0 || searchQuery || selectedCategory !== 'All') && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs font-semibold text-[#5F3A3A] hover:text-[#2A1813] underline underline-offset-2 cursor-pointer"
                >
                  Clear All Filters
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Subcategory */}
              <div>
                <label htmlFor="filter-subcat" className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5F3A3A] mb-1.5">
                  Subcategory / Style
                </label>
                <select
                  id="filter-subcat"
                  value={selectedSubcategory}
                  onChange={(e) => setSelectedSubcategory(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#FAF4EA] border border-[#D7AEB5] text-sm text-[#2A1813] focus:outline-none focus:ring-2 focus:ring-[#5F3A3A]/30"
                >
                  <option value="All">All Styles</option>
                  {availableSubcategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>

              {/* Color */}
              <div>
                <label htmlFor="filter-color" className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5F3A3A] mb-1.5">
                  Colour Family
                </label>
                <select
                  id="filter-color"
                  value={selectedColor}
                  onChange={(e) => setSelectedColor(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#FAF4EA] border border-[#D7AEB5] text-sm text-[#2A1813] focus:outline-none focus:ring-2 focus:ring-[#5F3A3A]/30"
                >
                  <option value="All">All Colours</option>
                  {availableColors.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              </div>

              {/* Design / Pattern */}
              <div>
                <label htmlFor="filter-design" className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5F3A3A] mb-1.5">
                  Design &amp; Work
                </label>
                <select
                  id="filter-design"
                  value={selectedDesign}
                  onChange={(e) => setSelectedDesign(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#FAF4EA] border border-[#D7AEB5] text-sm text-[#2A1813] focus:outline-none focus:ring-2 focus:ring-[#5F3A3A]/30"
                >
                  <option value="All">All Designs</option>
                  {DESIGN_STYLES.map((d) => (
                    <option key={d.label} value={d.label}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Verified Fabric (only populated if products have verified fabric!) */}
              <div>
                <label htmlFor="filter-fabric" className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5F3A3A] mb-1.5">
                  Verified Fabric
                </label>
                <select
                  id="filter-fabric"
                  value={selectedFabric}
                  disabled={availableFabrics.length === 0}
                  onChange={(e) => setSelectedFabric(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#FAF4EA] border border-[#D7AEB5] text-sm text-[#2A1813] focus:outline-none focus:ring-2 focus:ring-[#5F3A3A]/30 disabled:opacity-65"
                >
                  {availableFabrics.length === 0 ? (
                    <option value="All">Awaiting verification</option>
                  ) : (
                    <>
                      <option value="All">All Fabrics</option>
                      {availableFabrics.map((fab) => (
                        <option key={fab} value={fab}>
                          {fab}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Active filter summary pills */}
        {activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-6">
            {selectedSubcategory !== 'All' && (
              <button
                type="button"
                onClick={() => setSelectedSubcategory('All')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8C5C9] text-[#2A1813] text-xs font-semibold cursor-pointer"
              >
                <span>Style: {selectedSubcategory}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {selectedColor !== 'All' && (
              <button
                type="button"
                onClick={() => setSelectedColor('All')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8C5C9] text-[#2A1813] text-xs font-semibold cursor-pointer"
              >
                <span>Colour: {selectedColor}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {selectedDesign !== 'All' && (
              <button
                type="button"
                onClick={() => setSelectedDesign('All')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8C5C9] text-[#2A1813] text-xs font-semibold cursor-pointer"
              >
                <span>Design: {selectedDesign}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {selectedFabric !== 'All' && (
              <button
                type="button"
                onClick={() => setSelectedFabric('All')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8C5C9] text-[#2A1813] text-xs font-semibold cursor-pointer"
              >
                <span>Fabric: {selectedFabric}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {filtered.length === 0 ? (
          selectedCategory.toLowerCase() === 'customized products' && activeFilterCount === 0 && !searchQuery ? (
            <div className="rounded-3xl bg-gradient-to-br from-[#FBECEF] via-[#F4DFE1] to-[#EBD2D5] border border-[#D7AEB5] p-10 sm:p-14 text-center space-y-4">
              <p className="text-[12.5px] font-bold uppercase tracking-[0.18em] text-[#5F3A3A]">
                Dedicated Category · ₹2,100 Each (+ ₹100 Delivery)
              </p>
              <h2 className="font-serif text-[32px] sm:text-[42px] font-bold text-[#1D0F0C] leading-tight">
                CUSTOMIZED PRODUCTS
              </h2>
              <p className="text-[15.5px] text-[#3C2324] max-w-xl mx-auto leading-relaxed">
                Customized pieces appear here as individual listings at ₹2,100 each.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-7 py-2.5 rounded-full bg-[#3A2223] text-[#FBECEF] text-sm font-semibold cursor-pointer hover:bg-[#2A1617]"
              >
                Explore Available Styles
              </button>
            </div>
          ) : (
            <div className="rounded-3xl bg-[#FBECEF] border border-[#D7AEB5] p-12 text-center">
              <h2 className="font-serif text-3xl font-semibold text-[#2A1813] mb-2">
                No matching styles found
              </h2>
              <p className="text-[15px] text-[#543436] mb-6">
                Try clearing your search or adjusting your selected style, colour, or design filters.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-6 py-2.5 rounded-full bg-[#3A2223] text-[#FBECEF] text-sm font-semibold cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          )
        ) : (
          <ProductGridSection
            products={filtered}
            resetKey={`${selectedCategory}|${selectedSubcategory}|${selectedColor}|${selectedDesign}|${selectedFabric}|${searchQuery}|${sortBy}`}
            gridClassName="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-7"
            initialCount={6}
            step={6}
            prioritizeFirstRow
            loadMoreLabel="Load More Products"
          />
        )}
      </div>
    </div>
  );
}
