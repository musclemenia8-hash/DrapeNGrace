import { ChangeEvent, useState } from 'react';
import { AlertTriangle, Check, Loader2, Sparkles, Upload } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { fileToDataUrl, safeId, uploadMediaFile } from '../../lib/format';
import type { Product } from '../../types/store';

interface AnalyzedGroup {
  suggestedSku: string;
  name: string;
  category: string;
  description: string;
  visibleColors: string[];
  pattern: string;
  occasion: string;
  fabricNote: string;
  suggestedDemoPrice: number;
  imageIndices: number[];
  confidence: 'high' | 'medium' | 'low';
  needsConfirmation: boolean;
  notes?: string;
}

interface PendingFile {
  file: File;
  preview: string;
}

export function ProductAnalyzerPanel({ onPublished }: { onPublished: () => void }) {
  const { products, saveProduct, addMediaAsset, notify } = useStore();
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [publishing, setPublishing] = useState<Record<number, boolean>>({});
  const [groups, setGroups] = useState<AnalyzedGroup[]>([]);
  const [publishedIdx, setPublishedIdx] = useState<Record<number, boolean>>({});

  const handleSelectFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []).slice(0, 12);
    if (picked.length === 0) return;
    const loaded: PendingFile[] = [];
    for (const file of picked) {
      const preview = await fileToDataUrl(file);
      loaded.push({ file, preview });
    }
    setFiles(loaded);
    setGroups([]);
    setPublishedIdx({});
  };

  const handleAnalyze = async () => {
    if (files.length === 0) return;
    setAnalyzing(true);
    try {
      const res = await fetch('/api/admin/analyze-products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          images: files.map((f) => ({ dataUrl: f.preview, name: f.file.name })),
          existingNames: products.map((p) => p.name),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'AI analysis failed.');
      }
      setGroups(Array.isArray(data.groups) ? data.groups : []);
      notify(`Identified ${data.groups?.length || 0} product group(s). Review before publishing.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Analysis failed.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const updateGroup = (idx: number, patch: Partial<AnalyzedGroup>) => {
    setGroups((prev) => prev.map((g, i) => (i === idx ? { ...g, ...patch } : g)));
  };

  const handlePublishGroup = async (idx: number) => {
    const group = groups[idx];
    if (!group) return;
    setPublishing((p) => ({ ...p, [idx]: true }));
    try {
      const uploadedUrls: string[] = [];
      for (const imgIdx of group.imageIndices) {
        const pf = files[imgIdx];
        if (!pf) continue;
        const url = await uploadMediaFile(pf.file, 'image');
        uploadedUrls.push(url);
      }
      if (uploadedUrls.length === 0) {
        throw new Error('No images mapped to this group.');
      }
      const id = safeId(group.suggestedSku || group.name);
      const product: Product = {
        id,
        sku: (group.suggestedSku || id).toUpperCase().slice(0, 32),
        name: group.name.trim(),
        category: group.category || 'Ethnic Wear',
        tags: [...(group.visibleColors || []), group.category].map((s) => s.toLowerCase()),
        description: group.description.trim(),
        sellingPrice: Math.min(500000, Math.max(100, Number(group.suggestedDemoPrice) || 1299)),
        originalPrice: null,
        images: uploadedUrls,
        primaryImage: uploadedUrls[0],
        videos: [],
        sizes: ['S', 'M', 'L', 'XL', 'XXL'],
        colors: group.visibleColors?.length ? group.visibleColors : ['Configurable'],
        fabric: group.fabricNote || 'Configurable in Admin',
        occasion: group.occasion || 'Festive & Ethnic Wear',
        pattern: group.pattern || 'Configurable in Admin',
        stock: 10,
        available: true,
        status: 'active',
        isFeatured: true,
        isNewArrival: true,
        isBestSeller: false,
        isTrending: false,
        isDemoPrice: true,
        sortOrder: products.length + idx + 1,
      };
      await saveProduct(product);
      for (let i = 0; i < uploadedUrls.length; i++) {
        await addMediaAsset({
          id: `media-${id}-${i + 1}-${Date.now()}`,
          url: uploadedUrls[i],
          type: 'image',
          label: `${product.name} — Photo ${i + 1}`,
          productId: id,
          slot: i === 0 ? 'primary' : 'gallery',
        });
      }
      setPublishedIdx((prev) => ({ ...prev, [idx]: true }));
      onPublished();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not publish product group.', 'error');
    } finally {
      setPublishing((p) => ({ ...p, [idx]: false }));
    }
  };

  return (
    <div className="rounded-3xl bg-[#FAF4EA] border border-[#C9B393] p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-2xl font-semibold text-[#49352F] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#967268]" />
            <span>AI-Assisted Product Grouping &amp; Analysis</span>
          </h3>
          <p className="text-[13.5px] text-[#6B524A] mt-0.5">
            Upload up to 12 product photographs. Photos of the same garment are grouped for your review — uncertain groupings are flagged for confirmation before publishing.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 px-5 h-10 rounded-full bg-[#E8DCC7] hover:bg-[#D8C5A7] border border-[#BFA886] text-[#49352F] text-sm font-medium cursor-pointer whitespace-nowrap shrink-0">
          <Upload className="w-4 h-4" />
          <span>Select Photos</span>
          <input type="file" accept="image/*" multiple onChange={handleSelectFiles} className="hidden" />
        </label>
      </div>

      {files.length > 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2.5">
            {files.map((pf, idx) => (
              <div key={idx} className="relative aspect-[3/4] rounded-xl overflow-hidden bg-[#E8DCC7] border border-[#C9B393]">
                <img src={pf.preview} alt={`Upload preview ${idx}`} className="w-full h-full object-cover object-top" />
                <span className="absolute top-1 left-1 w-5 h-5 rounded-full bg-[#49352F] text-[#F3E8D5] text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {idx}
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={analyzing}
            onClick={handleAnalyze}
            className="inline-flex items-center gap-2 px-6 h-11 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold hover:bg-[#3A2924] cursor-pointer disabled:opacity-50"
          >
            {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{analyzing ? 'Analyzing Garments...' : `Analyze ${files.length} Photo(s)`}</span>
          </button>
        </div>
      )}

      {groups.length > 0 && (
        <div className="space-y-4 pt-3 border-t border-[#E8DCC7]">
          {groups.map((g, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-[#F3E8D5] border border-[#C9B393] p-5 space-y-4"
            >
              {g.needsConfirmation && (
                <div className="flex items-start gap-2 text-[13px] text-[#7A352C] bg-[#FAF4EA] border border-[#B8988E] rounded-xl p-3">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    <strong>Confirmation required:</strong> {g.notes || 'Verify that all assigned photos belong to the exact same garment before publishing.'}
                  </span>
                </div>
              )}

              <div className="flex gap-2 overflow-x-auto no-scrollbar">
                {g.imageIndices.map((imgIdx) =>
                  files[imgIdx] ? (
                    <img
                      key={imgIdx}
                      src={files[imgIdx].preview}
                      alt={`Group ${idx + 1} image ${imgIdx}`}
                      className="w-20 h-24 rounded-lg object-cover object-top border border-[#49352F]/40 shrink-0"
                    />
                  ) : null
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  value={g.suggestedSku}
                  onChange={(e) => updateGroup(idx, { suggestedSku: e.target.value })}
                  placeholder="Product ID"
                  className="h-10 px-3 rounded-xl bg-[#FAF4EA] border border-[#C9B393] text-sm tabular-nums"
                />
                <input
                  value={g.name}
                  onChange={(e) => updateGroup(idx, { name: e.target.value })}
                  placeholder="Product Name"
                  className="h-10 px-3 rounded-xl bg-[#FAF4EA] border border-[#C9B393] text-sm"
                />
                <input
                  type="number"
                  value={g.suggestedDemoPrice}
                  onChange={(e) => updateGroup(idx, { suggestedDemoPrice: Number(e.target.value) })}
                  placeholder="Price (INR)"
                  className="h-10 px-3 rounded-xl bg-[#FAF4EA] border border-[#C9B393] text-sm tabular-nums"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={g.category}
                  onChange={(e) => updateGroup(idx, { category: e.target.value })}
                  className="h-10 px-3 rounded-xl bg-[#FAF4EA] border border-[#C9B393] text-sm"
                >
                  <option value="Kurtis">Kurtis</option>
                  <option value="Ethnic Wear">Ethnic Wear</option>
                  <option value="New Arrivals">New Arrivals</option>
                  <option value="Trending Collection">Trending Collection</option>
                </select>
                <input
                  value={g.fabricNote}
                  onChange={(e) => updateGroup(idx, { fabricNote: e.target.value })}
                  placeholder="Fabric (leave configurable if unverified)"
                  className="h-10 px-3 rounded-xl bg-[#FAF4EA] border border-[#C9B393] text-sm"
                />
              </div>

              <textarea
                rows={2}
                value={g.description}
                onChange={(e) => updateGroup(idx, { description: e.target.value })}
                className="w-full p-3 rounded-xl bg-[#FAF4EA] border border-[#C9B393] text-sm"
              />

              <div className="flex items-center justify-between gap-3">
                <p className="text-[12.5px] text-[#6B524A]">
                  Confidence: {g.confidence} · {g.imageIndices.length} photo(s) assigned
                </p>
                {publishedIdx[idx] ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0E3B20]">
                    <Check className="w-4 h-4" />
                    <span>Published to Catalog</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={publishing[idx]}
                    onClick={() => handlePublishGroup(idx)}
                    className="px-5 h-10 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {publishing[idx] ? 'Uploading & Saving...' : 'Confirm & Publish Product'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
