import { useEffect, useMemo, useState } from 'react';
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
  prioritizeFirstRow?: boolean;
}

/**
 * Global reusable product grid enforcing a clean initial display limit
 * with an independent progressive "Load More" button per section.
 */
export function ProductGridSection({
  products,
  gridClassName = 'grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-7',
  initialCount = 6,
  step = 6,
  resetKey,
  loadMoreLabel = 'Load More',
  prioritizeFirstRow = false,
}: ProductGridSectionProps) {
  const [visibleCount, setVisibleCount] = useState(initialCount);

  useEffect(() => {
    setVisibleCount(initialCount);
  }, [resetKey, initialCount]);

  // Deduplicate safely by id while preserving original ordering
  const uniqueProducts = useMemo(() => {
    const seen = new Set<string>();
    return products.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [products]);

  const displayed = uniqueProducts.slice(0, visibleCount);
  const remaining = Math.max(0, uniqueProducts.length - displayed.length);

  if (uniqueProducts.length === 0) return null;

  return (
    <div>
      <div className={gridClassName}>
        {displayed.map((product, idx) => (
          <ProductCard key={product.id} product={product} priority={prioritizeFirstRow && idx < 3} />
        ))}
      </div>

      {remaining > 0 && (
        <div className="mt-10 sm:mt-12 flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + step)}
            className="inline-flex items-center justify-center gap-2.5 min-w-[220px] min-h-[48px] px-8 py-3.5 rounded-full bg-gradient-to-r from-[#3A2223] to-[#5F3A3A] text-[#FBECEF] border border-[#2C1718] text-[14.5px] sm:text-[15.5px] font-semibold tracking-[0.06em] uppercase shadow-[0_8px_20px_rgba(74,43,44,0.22)] hover:from-[#2C191A] hover:to-[#4A2B2C] active:scale-[0.985] transition-all cursor-pointer"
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
