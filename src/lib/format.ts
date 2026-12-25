import type { CartItem } from '../types/store';

export const FIXED_DELIVERY_CHARGE = 100;

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

/**
 * Normalizes a configured WhatsApp Business number strictly from settings/input.
 * Never invents or substitutes a phone number when empty.
 */
export function normalizeWhatsAppDigits(input: string): string {
  const digits = (input || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppLink(phoneInput: string, message: string): string {
  const digits = normalizeWhatsAppDigits(phoneInput);
  if (!digits) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export interface WhatsAppOrderMessageInput {
  orderNumber?: string;
  orderDateTime?: string;
  customerName: string;
  mobile: string;
  addressLine: string;
  city?: string;
  state?: string;
  pinCode?: string;
  landmark?: string;
  items: CartItem[];
  subtotal: number;
  deliveryCharge: number;
  totalAmount: number;
}

export function buildWhatsAppOrderMessage(input: WhatsAppOrderMessageInput): string {
  const lines: string[] = [
    'Hello! I want to place an order.',
    '',
    'ORDER BOOKING DETAILS',
    ...(input.orderNumber ? [`Order ID: ${input.orderNumber}`] : []),
    ...(input.orderDateTime ? [`Order Date & Time: ${input.orderDateTime}`] : []),
    'Order Type: Prepaid',
    '',
    'CUSTOMER DETAILS',
    `Name: ${input.customerName.trim()}`,
    `Phone: ${input.mobile.trim()}`,
    `Address: ${input.addressLine.trim()}`,
    ...(input.city?.trim() ? [`City: ${input.city.trim()}`] : []),
    ...(input.state?.trim() ? [`State: ${input.state.trim()}`] : []),
    ...(input.pinCode?.trim() ? [`PIN Code: ${input.pinCode.trim()}`] : []),
    ...(input.landmark?.trim() ? [`Landmark: ${input.landmark.trim()}`] : []),
    '',
    'PRODUCT DETAILS',
  ];

  if (input.items.length === 1) {
    const item = input.items[0];
    const variant = [item.size, item.color].filter(Boolean).join(' / ');
    lines.push(
      `Product: ${item.name}`,
      `Product ID: ${item.sku || item.productId}`,
      ...(variant ? [`Variant: ${variant}`] : []),
      `Quantity: ${item.quantity}`,
      `Product Price: ${formatINR(item.unitPrice)}`,
      ...(item.quantity > 1 ? [`Subtotal: ${formatINR(input.subtotal)}`] : []),
      `Delivery Charge: ${formatINR(input.deliveryCharge)}`,
      `Total Payable: ${formatINR(input.totalAmount)}`
    );
  } else {
    input.items.forEach((item, idx) => {
      const variant = [item.size, item.color].filter(Boolean).join(' / ');
      lines.push(
        `${idx + 1}. ${item.name}`,
        `   Product ID: ${item.sku || item.productId}`,
        ...(variant ? [`   Variant: ${variant}`] : []),
        `   Quantity: ${item.quantity} × ${formatINR(item.unitPrice)} = ${formatINR(item.unitPrice * item.quantity)}`
      );
    });
    lines.push(
      '',
      `Subtotal: ${formatINR(input.subtotal)}`,
      `Delivery Charge: ${formatINR(input.deliveryCharge)}`,
      `Total Payable: ${formatINR(input.totalAmount)}`
    );
  }

  lines.push(
    '',
    'Payment Method: Prepaid',
    '',
    'Please confirm my order and share the payment instructions.',
    '',
    'Thank you!'
  );

  return lines.join('\n');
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
