export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function normalizeWhatsAppDigits(input: string): string {
  const digits = (input || '').replace(/[^\d]/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits || '918368928480';
}

export function buildWhatsAppLink(phoneInput: string, message: string): string {
  const digits = normalizeWhatsAppDigits(phoneInput);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function safeExternalUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function safeId(input: string): string {
  return (input || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56) || `item-${Date.now()}`;
}

export function calculateDiscountPercent(originalPrice: number | null, sellingPrice: number): number | null {
  if (!originalPrice || originalPrice <= sellingPrice || sellingPrice <= 0) return null;
  return Math.round(((originalPrice - sellingPrice) / originalPrice) * 100);
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadMediaFile(file: File, kind: 'image' | 'video'): Promise<string> {
  const dataUrl = await fileToDataUrl(file);
  const res = await fetch('/api/admin/upload-media', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl, filename: file.name, kind }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Upload failed.');
  }
  return data.url;
}
