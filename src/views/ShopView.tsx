import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductGridSection } from '../components/ProductGridSection';

export function ShopView() {
  const { products, categories, selectedCategory, setSelectedCategory, searchQuery, setSearchQuery } = useStore();
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'name'>('featured');

  const filterTabs = useMemo(() => {
    const names = ['All', ...categories.filter((c) => c.visible && c.slug !== 'All').map((c) => c.slug)];
    return Array.from(new Set(names));
  }, [categories]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products
      .filter((p) => p.status === 'active')
      .filter((p) => {
        if (selectedCategory === 'All') return true;
        if (selectedCategory === 'New Arrivals') return p.isNewArrival || p.category === 'New Arrivals';
        if (selectedCategory === 'Best Sellers') return p.isBestSeller || p.category === 'Best Sellers';
        if (selectedCategory === 'Trending Collection') return p.isTrending || p.category === 'Trending Collection';
        return p.category.toLowerCase() === selectedCategory.toLowerCase();
      })
      .filter((p) => {
        if (!q) return true;
        const hay = [p.name, p.sku, p.id, p.category, p.pattern, p.occasion, ...p.tags, ...p.colors]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });

    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.sellingPrice - b.sellingPrice);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.sellingPrice - a.sellingPrice);
    if (sortBy === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return [...list].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }, [products, selectedCategory, searchQuery, sortBy]);

  return (
    <div className="w-full bg-[#F3E8D5] min-h-[70vh] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="mb-8">
          <p className="text-[14px] tracking-[0.16em] uppercase text-[#5F3A3A] font-bold mb-1.5">
            DRAPE N GRACE Catalogue
          </p>
          <h1 className="font-serif text-[40px] sm:text-[54px] font-bold text-[#2E1E19] leading-tight">
            {selectedCategory === 'All' ? 'All Products' : selectedCategory}
          </h1>
          <p className="text-[15.5px] font-medium text-[#543C34] mt-1.5 tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'style' : 'styles'} available · Pan India delivery · Prepaid via WESTRO only
          </p>
        </div>

        {/* Search + Sort bar */}
        <div className="flex flex-col md:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6B524A] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by product name, ID (DG-SUIT-...), category, or keyword"
              className="w-full h-11 pl-11 pr-10 rounded-full bg-[#FAF4EA] border border-[#C9B393] text-[#49352F] placeholder:text-[#6B524A]/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#49352F]/35"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="w-7 h-7 rounded-full flex items-center justify-center text-[#6B524A] hover:bg-[#E8DCC7] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <SlidersHorizontal className="w-4 h-4 text-[#6B524A]" />
            <label htmlFor="shop-sort" className="sr-only">
              Sort products
            </label>
            <select
              id="shop-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="h-11 px-4 rounded-full bg-[#FAF4EA] border border-[#C9B393] text-[#49352F] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#49352F]/35 cursor-pointer"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name">Name: A to Z</option>
            </select>
          </div>
        </div>

        {/* Interactive Category Tabs */}
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-2 pb-4 mb-6 border-b border-[#D8C5A7]">
          {filterTabs.map((tab) => {
            const active = selectedCategory.toLowerCase() === tab.toLowerCase();
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setSelectedCategory(tab)}
                className={`px-5 py-2.5 rounded-full text-[14.5px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#3B211B] text-[#FFF4EA]'
                    : 'bg-[#E8DCC7] text-[#2E1E19] hover:bg-[#D8C5A7]'
                }`}
              >
                {tab === 'All' ? 'All Products' : tab}
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-12 text-center">
            <h2 className="font-serif text-3xl font-semibold text-[#49352F] mb-2">
              No matching styles found
            </h2>
            <p className="text-[15px] text-[#6B524A] mb-6">
              Try clearing your search or choosing another collection category.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
              }}
              className="px-6 py-2.5 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <ProductGridSection
            products={filtered}
            resetKey={`${selectedCategory}|${searchQuery}|${sortBy}`}
            gridClassName="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-7"
            initialCount={6}
            step={6}
            loadMoreLabel="Load More Products"
          />
        )}
      </div>
    </div>
  );
}
