import { useMemo, useState } from 'react';
import { CheckCircle2, CloudUpload, RefreshCw, AlertCircle } from 'lucide-react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { db, storage } from '../../lib/firebase';
import { SAREE_TARGET_TOTAL, SEED_SAREES } from '../../data/sareeSeed';
import { SEED_CATEGORIES } from '../../data/seedCatalog';
import type { Product } from '../../types/store';

interface ImageProgress {
  localPath: string;
  filename: string;
  progress: number;
  status: 'idle' | 'uploading' | 'done' | 'failed';
  downloadUrl?: string;
  error?: string;
}

interface SareeUploadState {
  sareeId: string;
  sku: string;
  status: 'idle' | 'skipped_existing' | 'uploading' | 'uploaded' | 'partial_failed' | 'failed';
  message?: string;
  images: ImageProgress[];
}

function extractFilename(path: string): string {
  const parts = path.split('/');
  return parts[parts.length - 1] || `image-${Date.now()}.png`;
}

function buildInitialState(sarees: Product[]): Record<string, SareeUploadState> {
  const map: Record<string, SareeUploadState> = {};
  for (const s of sarees) {
    map[s.id] = {
      sareeId: s.id,
      sku: s.sku,
      status: 'idle',
      images: s.images.map((localPath) => ({
        localPath,
        filename: extractFilename(localPath),
        progress: 0,
        status: 'idle',
      })),
    };
  }
  return map;
}

interface SareeBatchUploaderProps {
  onSynced: () => Promise<void> | void;
}

export function SareeBatchUploader({ onSynced }: SareeBatchUploaderProps) {
  const [items, setItems] = useState<Record<string, SareeUploadState>>(() =>
    buildInitialState(SEED_SAREES)
  );
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);

  const stats = useMemo(() => {
    const list = Object.values(items);
    const uploadedCount = list.filter((x) => x.status === 'uploaded').length;
    const skippedCount = list.filter((x) => x.status === 'skipped_existing').length;
    const failedImgCount = list.reduce(
      (sum, x) => sum + x.images.filter((img) => img.status === 'failed').length,
      0
    );
    const doneImgCount = list.reduce(
      (sum, x) => sum + x.images.filter((img) => img.status === 'done').length,
      0
    );
    return { uploadedCount, skippedCount, failedImgCount, doneImgCount };
  }, [items]);

  const updateImageState = (
    sareeId: string,
    localPath: string,
    patch: Partial<ImageProgress>
  ) => {
    setItems((prev) => {
      const current = prev[sareeId];
      if (!current) return prev;
      return {
        ...prev,
        [sareeId]: {
          ...current,
          images: current.images.map((img) =>
            img.localPath === localPath ? { ...img, ...patch } : img
          ),
        },
      };
    });
  };

  const uploadSingleImageResumable = async (
    saree: Product,
    localPath: string
  ): Promise<string> => {
    const filename = extractFilename(localPath);
    const storagePath = `products/sarees/${saree.sku}/${filename}`;

    const res = await fetch(localPath);
    if (!res.ok) {
      throw new Error(`Could not read ${filename} (${res.status})`);
    }
    const blob = await res.blob();
    const storageRef = ref(storage, storagePath);

    return await new Promise<string>((resolve, reject) => {
      const task = uploadBytesResumable(storageRef, blob, {
        contentType: blob.type || 'image/png',
      });
      task.on(
        'state_changed',
        (snap) => {
          const pct = snap.totalBytes > 0
            ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100)
            : 0;
          updateImageState(saree.id, localPath, { status: 'uploading', progress: pct, error: undefined });
        },
        (err) => {
          reject(err);
        },
        async () => {
          try {
            const url = await getDownloadURL(task.snapshot.ref);
            resolve(url);
          } catch (err) {
            reject(err);
          }
        }
      );
    });
  };

  const runUpload = async (onlyFailed: boolean) => {
    if (running) return;
    setRunning(true);
    setSummary(null);

    let created = 0;
    let skipped = 0;
    let okImages = 0;
    let failImages = 0;

    try {
      const sareeCategory = SEED_CATEGORIES.find((c) => c.id === 'sarees');
      if (sareeCategory) {
        const catRef = doc(db, 'categories', sareeCategory.id);
        const catSnap = await getDoc(catRef);
        if (!catSnap.exists()) {
          await setDoc(catRef, sareeCategory);
        }
      }

      for (const saree of SEED_SAREES) {
        const current = items[saree.id];
        if (onlyFailed && current && current.status !== 'partial_failed' && current.status !== 'failed') {
          continue;
        }

        const prodRef = doc(db, 'products', saree.id);
        let existingUrls: string[] = [];
        let docExists = false;

        try {
          const snap = await getDoc(prodRef);
          if (snap.exists()) {
            docExists = true;
            const existing = snap.data() as Product;
            existingUrls = Array.isArray(existing.images) ? existing.images : [];
            const allFirebaseUrls =
              existingUrls.length >= saree.images.length &&
              existingUrls.every((u) => u.startsWith('https://'));
            if (allFirebaseUrls && existing.uploadStatus === 'uploaded') {
              skipped += 1;
              setItems((prev) => ({
                ...prev,
                [saree.id]: {
                  ...prev[saree.id],
                  status: 'skipped_existing',
                  message: 'Already uploaded in Firebase — skipped to prevent duplicates.',
                  images: prev[saree.id].images.map((img, i) => ({
                    ...img,
                    status: 'done',
                    progress: 100,
                    downloadUrl: existingUrls[i],
                  })),
                },
              }));
              continue;
            }
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          setItems((prev) => ({
            ...prev,
            [saree.id]: { ...prev[saree.id], status: 'failed', message: `Firestore check failed: ${msg}` },
          }));
          failImages += saree.images.length;
          continue;
        }

        setItems((prev) => ({
          ...prev,
          [saree.id]: { ...prev[saree.id], status: 'uploading', message: 'Uploading to Firebase Storage...' },
        }));

        const finalUrls: string[] = [];
        let sareeFailed = 0;

        for (let idx = 0; idx < saree.images.length; idx++) {
          const localPath = saree.images[idx];
          const prevImg = items[saree.id]?.images.find((x) => x.localPath === localPath);

          if (prevImg?.status === 'done' && prevImg.downloadUrl) {
            finalUrls.push(prevImg.downloadUrl);
            okImages += 1;
            continue;
          }

          if (existingUrls[idx] && existingUrls[idx].startsWith('https://')) {
            finalUrls.push(existingUrls[idx]);
            updateImageState(saree.id, localPath, {
              status: 'done',
              progress: 100,
              downloadUrl: existingUrls[idx],
              error: undefined,
            });
            okImages += 1;
            continue;
          }

          try {
            const url = await uploadSingleImageResumable(saree, localPath);
            finalUrls.push(url);
            updateImageState(saree.id, localPath, {
              status: 'done',
              progress: 100,
              downloadUrl: url,
              error: undefined,
            });
            okImages += 1;
          } catch (err) {
            sareeFailed += 1;
            failImages += 1;
            const msg = err instanceof Error ? err.message : 'Upload failed';
            updateImageState(saree.id, localPath, { status: 'failed', error: msg });
          }
        }

        if (finalUrls.length > 0) {
          const uploadStatus = sareeFailed === 0 ? 'uploaded' : 'partial_failed';
          const record: Product = {
            ...saree,
            images: finalUrls,
            primaryImage: finalUrls[0],
            status: 'active',
            uploadStatus,
            updatedAt: new Date().toISOString(),
          };
          try {
            await setDoc(prodRef, record, { merge: docExists });
            if (!docExists || uploadStatus === 'uploaded') created += 1;
            setItems((prev) => ({
              ...prev,
              [saree.id]: {
                ...prev[saree.id],
                status: uploadStatus,
                message:
                  sareeFailed === 0
                    ? `Saved in Firestore (active · SAREES) with ${finalUrls.length} Storage URL(s).`
                    : `${finalUrls.length} saved, ${sareeFailed} failed — click Retry Failed.`,
              },
            }));
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            setItems((prev) => ({
              ...prev,
              [saree.id]: { ...prev[saree.id], status: 'failed', message: `Firestore save failed: ${msg}` },
            }));
          }
        } else {
          setItems((prev) => ({
            ...prev,
            [saree.id]: {
              ...prev[saree.id],
              status: 'failed',
              message: 'No images uploaded. Check Firebase Storage rules/connection and retry.',
            },
          }));
        }
      }

      setSummary(
        `Saved/updated: ${created} · Skipped existing: ${skipped} · Images OK: ${okImages} · Images failed: ${failImages}`
      );
      await onSynced();
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="rounded-3xl bg-[#FAF4EA] border border-[#D8C5A7] p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11.5px] uppercase tracking-[0.14em] text-[#6B524A] font-medium">
            Saree Bulk Upload · SAREES Category
          </p>
          <h3 className="font-serif text-2xl font-semibold text-[#49352F]">
            Staged Sarees: {SEED_SAREES.length} / {SAREE_TARGET_TOTAL} ({SAREE_TARGET_TOTAL - SEED_SAREES.length} remaining)
          </h3>
          <p className="text-[13px] text-[#6B524A] mt-0.5">
            Uploads original photos to Firebase Storage (<code className="text-[12px]">products/sarees/SAREE-XXX/</code>) and saves active D&amp;G Saree records to Firestore under the <strong>SAREES</strong> category without altering suits or existing categories.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          {stats.failedImgCount > 0 && (
            <button
              type="button"
              disabled={running}
              onClick={() => runUpload(true)}
              className="inline-flex items-center gap-1.5 px-4 h-10 rounded-full border border-[#8B2E2E] text-[#8B2E2E] text-sm font-medium hover:bg-[#8B2E2E]/10 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry Failed ({stats.failedImgCount})</span>
            </button>
          )}
          <button
            type="button"
            disabled={running}
            onClick={() => runUpload(false)}
            className="inline-flex items-center gap-1.5 px-5 h-10 rounded-full bg-[#49352F] text-[#F3E8D5] text-sm font-medium hover:bg-[#3A2924] disabled:opacity-50 cursor-pointer"
          >
            <CloudUpload className="w-4 h-4" />
            <span>{running ? 'Uploading...' : 'Upload Sarees to Firebase'}</span>
          </button>
        </div>
      </div>

      {summary && (
        <div className="rounded-xl bg-[#F3E8D5] border border-[#C9B393] px-4 py-2.5 text-[13px] text-[#49352F] font-medium">
          {summary}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {SEED_SAREES.map((s) => {
          const st = items[s.id];
          return (
            <div key={s.id} className="rounded-2xl bg-[#F3E8D5] border border-[#D8C5A7] p-3.5 space-y-2">
              <div className="flex items-center gap-3">
                <img
                  src={s.primaryImage}
                  alt={s.sku}
                  className="w-12 h-16 rounded-lg object-cover object-top bg-[#E8DCC7] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm text-[#49352F]">{s.name}</p>
                    {st?.status === 'uploaded' || st?.status === 'skipped_existing' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2E5D3B]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {st.status === 'skipped_existing' ? 'Existing' : 'Saved'}
                      </span>
                    ) : st?.status === 'failed' || st?.status === 'partial_failed' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8B2E2E]">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Retry Needed
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#6B524A]">Active · {s.images.length} photos</span>
                    )}
                  </div>
                  <p className="text-[11.5px] text-[#6B524A] truncate">{s.sku} · {s.storageFolder}</p>
                  {st?.message && <p className="text-[11.5px] text-[#5C453D] mt-0.5">{st.message}</p>}
                </div>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {st?.images.map((img) => (
                  <div key={img.localPath} className="space-y-1">
                    <div className="h-1.5 rounded-full bg-[#DFD2BC] overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          img.status === 'failed'
                            ? 'bg-[#8B2E2E]'
                            : img.status === 'done'
                              ? 'bg-[#2E5D3B]'
                              : 'bg-[#49352F]'
                        }`}
                        style={{ width: `${img.status === 'failed' ? 100 : img.progress}%` }}
                      />
                    </div>
                    <p
                      title={img.error || img.filename}
                      className="text-[10px] text-[#6B524A] tabular-nums text-center truncate"
                    >
                      {img.status === 'failed' ? 'ERR' : `${img.progress}%`}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-[12px] text-[#6B524A]">
        Active counts: {stats.doneImgCount} image(s) confirmed · {stats.uploadedCount} saved · {stats.skippedCount} skipped existing.
      </p>
    </div>
  );
}
