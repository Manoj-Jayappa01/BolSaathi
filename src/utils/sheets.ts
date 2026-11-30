import { AppSettings, LedgerRecord, PaymentStatus } from '../types';
import { sanitizeDeliveryDate, sanitizeItems, sanitizeText } from './security';

const SETTINGS_KEY = 'bolsaathi_settings';
export const OFFLINE_QUEUE_KEY = 'bolsaathi_offline_queue';
const LOCAL_RECORDS_KEY = 'bolsaathi_local_records';

export const DEFAULT_SETTINGS: AppSettings = {
  merchantUpiId: 'bolsaathi@upi',
  businessName: 'Bolsaathi Store',
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      merchantUpiId:
        typeof parsed.merchantUpiId === 'string' && parsed.merchantUpiId.trim()
          ? parsed.merchantUpiId.trim()
          : 'bolsaathi@upi',
      businessName:
        typeof parsed.businessName === 'string' && parsed.businessName.trim()
          ? parsed.businessName.trim()
          : 'Bolsaathi Store',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadOfflineQueue(): LedgerRecord[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(records: LedgerRecord[]): void {
  localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(records));
}

export function enqueueOfflineRecord(record: LedgerRecord): LedgerRecord[] {
  const current = loadOfflineQueue();
  const next: LedgerRecord[] = [
    { ...record, syncStatus: 'Queued Offline', source: 'queue' },
    ...current.filter((r) => r.receiptId !== record.receiptId),
  ];
  saveOfflineQueue(next);
  return next;
}

export function loadLocalRecords(): LedgerRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_RECORDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalRecords(records: LedgerRecord[]): void {
  localStorage.setItem(LOCAL_RECORDS_KEY, JSON.stringify(records));
}

export function upsertLocalRecord(record: LedgerRecord): LedgerRecord[] {
  const current = loadLocalRecords();
  const next = [record, ...current.filter((r) => r.receiptId !== record.receiptId)];
  saveLocalRecords(next);
  return next;
}

export function removeLocalOrQueuedRecord(receiptId: string): void {
  const local = loadLocalRecords().filter((r) => r.receiptId !== receiptId);
  saveLocalRecords(local);
  const queue = loadOfflineQueue().filter((r) => r.receiptId !== receiptId);
  saveOfflineQueue(queue);
}

function buildAuthHeaders(
  sessionToken?: string | null,
  extra?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    ...extra,
  };
  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }
  return headers;
}

export async function fetchDbRecords(
  sessionToken?: string | null
): Promise<{ records: LedgerRecord[]; error?: string }> {
  try {
    const response = await fetch('/api/records', {
      credentials: 'include',
      headers: buildAuthHeaders(sessionToken),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return { records: [], error: errData.error || `HTTP ${response.status}` };
    }
    const data = await response.json();
    const records = Array.isArray(data.records)
      ? data.records.map((r: LedgerRecord) => ({
          ...r,
          advancePaid: Number(r.advancePaid) || 0,
          deliveryDate: r.deliveryDate || '',
        }))
      : [];
    return { records };
  } catch (err) {
    return { records: [], error: err instanceof Error ? err.message : 'Database unreachable' };
  }
}

export async function saveDbRecord(
  record: LedgerRecord,
  sessionToken?: string | null
): Promise<{ ok: boolean; customerId?: string; error?: string }> {
  try {
    const response = await fetch('/api/records', {
      method: 'POST',
      credentials: 'include',
      headers: buildAuthHeaders(sessionToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        record: {
          ...record,
          customerName: sanitizeText(record.customerName),
          phone: sanitizeText(record.phone),
          advancePaid: Math.max(0, Number(record.advancePaid) || 0),
          deliveryDate: sanitizeDeliveryDate(record.deliveryDate),
          items: sanitizeItems(record.items),
        },
      }),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return { ok: false, error: errData.error || `HTTP ${response.status}` };
    }
    const data = await response.json().catch(() => ({}));
    return { ok: true, customerId: typeof data.customerId === 'string' ? data.customerId : undefined };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Database save failed' };
  }
}

export async function updateDbRecordStatus(
  receiptId: string,
  paymentStatus: PaymentStatus,
  sessionToken?: string | null
): Promise<{ ok: boolean; error?: string }> {
  try {
    const response = await fetch(`/api/records/${encodeURIComponent(receiptId)}/status`, {
      method: 'PATCH',
      credentials: 'include',
      headers: buildAuthHeaders(sessionToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ paymentStatus }),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return { ok: false, error: errData.error || `HTTP ${response.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Status update failed' };
  }
}

export async function saveDbRecordsBulk(
  records: LedgerRecord[],
  sessionToken?: string | null
): Promise<{ ok: boolean; count?: number; error?: string }> {
  try {
    const response = await fetch('/api/records/bulk', {
      method: 'POST',
      credentials: 'include',
      headers: buildAuthHeaders(sessionToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        records: records.map((r) => ({
          ...r,
          customerName: sanitizeText(r.customerName),
          phone: sanitizeText(r.phone),
          advancePaid: Math.max(0, Number(r.advancePaid) || 0),
          deliveryDate: sanitizeDeliveryDate(r.deliveryDate),
          items: sanitizeItems(r.items),
        })),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { ok: false, error: data.error || `HTTP ${response.status}` };
    }
    return { ok: true, count: Number(data.count) || records.length };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Bulk database save failed' };
  }
}

export async function deleteDbRecord(
  receiptId: string,
  sessionToken?: string | null
): Promise<{ ok: boolean; error?: string }> {
  try {
    const response = await fetch(`/api/records/${encodeURIComponent(receiptId)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: buildAuthHeaders(sessionToken),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return { ok: false, error: errData.error || `HTTP ${response.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Database delete failed' };
  }
}
