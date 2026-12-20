import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Product } from '../types/store';
import { ProductCard } from './ProductCard';

interface ProductGridSectionProps {
  products: Product[];
  gridClassName?: string;
  initialCount?: number;
  step?: number;
  resetKey?: string;
  loadMoreLabel?: string;
}

/**
 * Global reusable product grid enforcing a strict 6-product initial display limit
 * with an independent progressive "Load More" button per section.
 */
export function ProductGridSection({
  products,
  gridClassName = 'grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-7',
  initialCount = 6,
  step = 6,
  resetKey,
  loadMoreLabel = 'Load More',
}: ProductGridSectionProps) {
  const [visibleCount, setVisibleCount] = useState(initialCount);

  // Reset only when caller passes a changing filter/category/search key
  useEffect(() => {
    setVisibleCount(initialCount);
  }, [resetKey, initialCount]);

  // Deduplicate safely by id while preserving original ordering
  const uniqueProducts = products.filter(
    (item, idx, arr) => arr.findIndex((other) => other.id === item.id) === idx
  );

  const displayed = uniqueProducts.slice(0, visibleCount);
  const remaining = Math.max(0, uniqueProducts.length - displayed.length);

  if (uniqueProducts.length === 0) return null;

  return (
    <div>
      <div className={gridClassName}>
        {displayed.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      {remaining > 0 && (
        <div className="mt-10 sm:mt-12 flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + step)}
            className="inline-flex items-center justify-center gap-2.5 min-w-[220px] px-8 py-3.5 rounded-full bg-gradient-to-r from-[#3B211B] to-[#563026] text-[#FFE8D6] border border-[#2C1713] text-[15.5px] font-semibold tracking-[0.06em] uppercase shadow-[0_8px_20px_rgba(59,33,27,0.22)] hover:from-[#2E1914] hover:to-[#45251D] active:scale-[0.985] transition-all cursor-pointer"
          >
            <span>{loadMoreLabel}</span>
            <ChevronDown className="w-4 h-4 shrink-0" strokeWidth={2.25} />
          </button>
          <p className="text-[13.5px] font-medium text-[#543C34] tabular-nums tracking-[0.02em]">
            Showing {displayed.length} of {uniqueProducts.length} styles
          </p>
        </div>
      )}
    </div>
  );
}
