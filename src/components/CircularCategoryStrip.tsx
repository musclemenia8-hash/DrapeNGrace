import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';

/**
 * Mandatory single-row circular category strip.
 * Exactly 4 circular categories fit in the initial visible row on both desktop and mobile.
 * Never wraps to a second row; additional categories slide horizontally.
 */
export function CircularCategoryStrip() {
  const { categories, navigate } = useStore();
  const trackRef = useRef<HTMLDivElement | null>(null);

  const visibleCats = [...categories]
    .filter((c) => c.visible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  if (visibleCats.length === 0) return null;

  const scrollByStep = (direction: 'left' | 'right') => {
    const el = trackRef.current;
    if (!el) return;
    const distance = el.clientWidth * 0.5;
    el.scrollBy({ left: direction === 'left' ? -distance : distance, behavior: 'smooth' });
  };

  return (
    <section
      aria-label="Shop by category"
      className="w-full bg-[#B8988E]/45 border-b border-[#A6847A]/55 py-8 sm:py-10"
    >
      <div className="max-w-5xl mx-auto px-3 sm:px-6">
        <div className="flex items-center justify-between mb-5 px-1">
          <h2 className="font-serif text-[32px] sm:text-[42px] font-bold text-[#2E1E19] leading-tight">
            Explore Categories
          </h2>
          {visibleCats.length > 4 && (
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollByStep('left')}
                aria-label="Scroll categories left"
                className="w-9 h-9 rounded-full border border-[#B8988E] text-[#49352F] hover:bg-[#D8C5A7] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollByStep('right')}
                aria-label="Scroll categories right"
                className="w-9 h-9 rounded-full border border-[#B8988E] text-[#49352F] hover:bg-[#D8C5A7] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Strict single horizontal row: 4 items visible initially */}
        <div
          ref={trackRef}
          className="flex flex-nowrap overflow-x-auto no-scrollbar snap-x snap-mandatory gap-3 sm:gap-6 pb-1"
        >
          {visibleCats.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate('shop', { category: cat.slug, search: '' })}
              className="group shrink-0 snap-start flex flex-col items-center text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#49352F] rounded-2xl w-[calc((100%-2.25rem)/4)] sm:w-[calc((100%-4.5rem)/4)] min-w-[74px]"
            >
              <div className="w-full max-w-[148px] aspect-square rounded-full p-1 sm:p-1.5 bg-[#E8DCC7] border-2 border-[#967268]/60 group-hover:border-[#49352F]/70 transition-all shadow-[0_6px_16px_rgba(73,53,47,0.12)]">
                <div className="w-full h-full rounded-full overflow-hidden bg-[#B8988E]/50">
                  <img
                    src={cat.image}
                    alt={cat.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                </div>
              </div>
              <span className="mt-2.5 px-3 py-0.5 rounded-full bg-[#F5EBDC]/95 text-[13.5px] sm:text-[16px] font-semibold text-[#2E1E19] leading-snug line-clamp-1 max-w-full shadow-[0_2px_6px_rgba(46,30,25,0.12)]">
                {cat.name}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
