import { BolsaathiExtraction, LineItem, PaymentStatus } from '../types';

/**
 * Prevents spreadsheet formula injection (=, +, -, @, tab, CR)
 * before sending or storing any text fields.
 */
export function sanitizeText(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }
  let cleaned = value.trim();
  while (/^[=+\-@\t\r]/.test(cleaned)) {
    cleaned = cleaned.slice(1).trimStart();
  }
  return cleaned;
}

export function sanitizeDeliveryDate(value: unknown): string {
  if (typeof value !== 'string') return '';
  const clean = sanitizeText(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return clean;
  }
  return '';
}

export function sanitizeItems(items: LineItem[]): LineItem[] {
  return items
    .map((item) => ({
      name: sanitizeText(item.name),
      qty: sanitizeText(item.qty) || '1',
      price: Number.isFinite(Number(item.price)) ? Math.max(0, Number(item.price)) : 0,
    }))
    .filter((item) => item.name.length > 0);
}

export function sanitizeDraft(draft: BolsaathiExtraction): BolsaathiExtraction {
  const cleanItems = sanitizeItems(draft.items || []);
  const computedSum = cleanItems.reduce((sum, item) => sum + item.price, 0);
  const totalAmount =
    computedSum > 0
      ? computedSum
      : Number.isFinite(Number(draft.totalAmount)) && Number(draft.totalAmount) > 0
        ? Number(draft.totalAmount)
        : 0;

  let normalizedItems = cleanItems;
  if (normalizedItems.length === 0 && totalAmount > 0) {
    normalizedItems = [{ name: 'General Item / Service', qty: '1', price: totalAmount }];
  } else if (normalizedItems.length === 1 && normalizedItems[0].price === 0 && totalAmount > 0) {
    normalizedItems = [{ ...normalizedItems[0], price: totalAmount }];
  }

  const roundedTotal = Math.round(totalAmount * 100) / 100;
  const rawAdvance = Number(draft.advancePaid);
  const advancePaid =
    Number.isFinite(rawAdvance) && rawAdvance > 0
      ? Math.min(roundedTotal > 0 ? roundedTotal : rawAdvance, Math.round(rawAdvance * 100) / 100)
      : 0;

  let paymentStatus: PaymentStatus =
    draft.paymentStatus === 'Pending (Udhaar)' ? 'Pending (Udhaar)' : 'Paid';
  if (advancePaid > 0 && roundedTotal > advancePaid) {
    paymentStatus = 'Pending (Udhaar)';
  }

  return {
    ...draft,
    customerName: sanitizeText(draft.customerName) || 'Walk-in Customer',
    phone: sanitizeText(draft.phone).replace(/[^0-9+\s-]/g, ''),
    items: normalizedItems,
    totalAmount: roundedTotal,
    advancePaid,
    deliveryDate: sanitizeDeliveryDate(draft.deliveryDate),
    paymentStatus,
    detectedLanguage: sanitizeText(draft.detectedLanguage) || 'Hinglish',
    spokenConfirmation: sanitizeText(draft.spokenConfirmation),
  };
}

export function isRecordValid(draft: Partial<BolsaathiExtraction> | null): boolean {
  if (!draft) return false;
  if (!Array.isArray(draft.items) || draft.items.length === 0) return false;
  const hasValidItem = draft.items.some(
    (item) =>
      sanitizeText(item.name).length > 0 &&
      Number.isFinite(Number(item.price)) &&
      Number(item.price) > 0
  );
  if (!hasValidItem) return false;
  if (!Number.isFinite(Number(draft.totalAmount)) || Number(draft.totalAmount) <= 0) {
    return false;
  }
  return true;
}

export function getPendingAmount(input: {
  totalAmount?: number;
  advancePaid?: number;
  paymentStatus?: PaymentStatus | string;
}): number {
  if (input.paymentStatus === 'Paid') return 0;
  const total = Math.max(0, Number(input.totalAmount) || 0);
  const advance = Math.max(0, Number(input.advancePaid) || 0);
  return Math.max(0, Math.round((total - advance) * 100) / 100);
}

export function getCollectedAmount(input: {
  totalAmount?: number;
  advancePaid?: number;
  paymentStatus?: PaymentStatus | string;
}): number {
  const total = Math.max(0, Number(input.totalAmount) || 0);
  if (input.paymentStatus === 'Paid') return total;
  const advance = Math.max(0, Number(input.advancePaid) || 0);
  return Math.min(total, Math.round(advance * 100) / 100);
}

export function isOrderOverdue(deliveryDate?: string, paymentStatus?: PaymentStatus | string): boolean {
  if (!deliveryDate || !/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate)) return false;
  if (paymentStatus === 'Paid') return false;
  return deliveryDate < getIstDateKey();
}

export function formatDeliveryDate(deliveryDate?: string): string {
  if (!deliveryDate || !/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate)) return '';
  const [y, m, d] = deliveryDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  if (Number.isNaN(dt.getTime())) return deliveryDate;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function generateReceiptId(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `BS-${num}`;
}

export function formatIstDateTime(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function getIstDateKey(isoString?: string): string {
  const d = isoString ? new Date(isoString) : new Date();
  if (Number.isNaN(d.getTime())) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  }
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}
