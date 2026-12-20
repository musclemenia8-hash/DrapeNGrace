import { X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function Toast() {
  const { toast, dismissToast } = useStore();
  if (!toast) return null;

  const tone =
    toast.kind === 'error'
      ? 'bg-[#7A352C] text-[#FAF4EA]'
      : toast.kind === 'success'
      ? 'bg-[#49352F] text-[#F3E8D5]'
      : 'bg-[#3D2E29] text-[#F3E8D5]';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md pointer-events-none"
      style={{ bottom: 'calc(8.2rem + env(safe-area-inset-bottom, 0px))' }}
    >
      <div
        className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-2xl shadow-xl border border-[#D8C5A7]/30 ${tone}`}
      >
        <p className="text-[14px] leading-snug">{toast.text}</p>
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Dismiss notification"
          className="p-1 rounded-full hover:bg-white/15 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
