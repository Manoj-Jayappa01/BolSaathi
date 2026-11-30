import * as XLSX from 'xlsx';
import { AppSettings, LedgerRecord, UiLanguage } from '../types';
import {
  formatDeliveryDate,
  formatInr,
  formatIstDateTime,
  generateReceiptId,
  getCollectedAmount,
  getIstDateKey,
  getPendingAmount,
  sanitizeDeliveryDate,
  sanitizeText,
} from './security';

export interface DailyBucket {
  dateKey: string;
  label: string;
  paid: number;
  udhaar: number;
  total: number;
  count: number;
}

export interface ItemStat {
  name: string;
  totalRevenue: number;
  count: number;
}

export interface UdhaarCustomerStat {
  customerName: string;
  phone: string;
  pendingAmount: number;
  count: number;
  latestReceiptId: string;
}

export interface LedgerAnalytics {
  todayKey: string;
  todayRevenue: number;
  todayUdhaar: number;
  todayTotal: number;
  todayCount: number;
  allRevenue: number;
  allUdhaar: number;
  allTotal: number;
  allCount: number;
  collectionRatePct: number;
  avgBillValue: number;
  dailyTrend: DailyBucket[];
  topItems: ItemStat[];
  pendingCustomers: UdhaarCustomerStat[];
}

export function computeLedgerAnalytics(records: LedgerRecord[]): LedgerAnalytics {
  const todayKey = getIstDateKey();

  const todayRecords = records.filter((r) => getIstDateKey(r.createdAtIso) === todayKey);
  const todayRevenue = todayRecords.reduce((s, r) => s + getCollectedAmount(r), 0);
  const todayUdhaar = todayRecords.reduce((s, r) => s + getPendingAmount(r), 0);
  const todayTotal = todayRevenue + todayUdhaar;

  const allRevenue = records.reduce((s, r) => s + getCollectedAmount(r), 0);
  const allUdhaar = records.reduce((s, r) => s + getPendingAmount(r), 0);
  const allTotal = allRevenue + allUdhaar;

  const collectionRatePct = allTotal > 0 ? Math.round((allRevenue / allTotal) * 100) : 0;
  const avgBillValue = records.length > 0 ? Math.round((allTotal / records.length) * 100) / 100 : 0;

  // Last 7 IST days
  const dailyMap = new Map<string, DailyBucket>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = getIstDateKey(d.toISOString());
    const label = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
    }).format(d);
    dailyMap.set(key, { dateKey: key, label, paid: 0, udhaar: 0, total: 0, count: 0 });
  }

  for (const r of records) {
    const key = getIstDateKey(r.createdAtIso);
    const existing = dailyMap.get(key);
    if (existing) {
      const collected = getCollectedAmount(r);
      const pending = getPendingAmount(r);
      existing.paid += collected;
      existing.udhaar += pending;
      existing.total += collected + pending;
      existing.count += 1;
    }
  }

  // Top Items
  const itemMap = new Map<string, ItemStat>();
  for (const r of records) {
    for (const item of r.items) {
      const key = item.name.trim() || 'Item';
      const prev = itemMap.get(key) || { name: key, totalRevenue: 0, count: 0 };
      prev.totalRevenue += Number(item.price) || 0;
      prev.count += 1;
      itemMap.set(key, prev);
    }
  }
  const topItems = Array.from(itemMap.values())
    .sort((a, b) => b.totalRevenue - a.totalRevenue)
    .slice(0, 6);

  // Pending Udhaar Customers
  const udhaarMap = new Map<string, UdhaarCustomerStat>();
  for (const r of records) {
    const pending = getPendingAmount(r);
    if (pending <= 0) continue;
    const key = r.customerName.trim().toLowerCase();
    const prev = udhaarMap.get(key) || {
      customerName: r.customerName,
      phone: r.phone,
      pendingAmount: 0,
      count: 0,
      latestReceiptId: r.receiptId,
    };
    prev.pendingAmount += pending;
    prev.count += 1;
    if (!prev.phone && r.phone) prev.phone = r.phone;
    udhaarMap.set(key, prev);
  }
  const pendingCustomers = Array.from(udhaarMap.values())
    .sort((a, b) => b.pendingAmount - a.pendingAmount)
    .slice(0, 6);

  return {
    todayKey,
    todayRevenue,
    todayUdhaar,
    todayTotal,
    todayCount: todayRecords.length,
    allRevenue,
    allUdhaar,
    allTotal,
    allCount: records.length,
    collectionRatePct,
    avgBillValue,
    dailyTrend: Array.from(dailyMap.values()),
    topItems,
    pendingCustomers,
  };
}

export function buildRecordReplayText(record: LedgerRecord, uiLanguage: UiLanguage): string {
  const itemsText = record.items.map((i) => `${i.qty} ${i.name}`).join(', ');
  const advance = Number(record.advancePaid) || 0;
  const pending = getPendingAmount(record);
  const delivery = record.deliveryDate ? formatDeliveryDate(record.deliveryDate) : '';

  if (uiLanguage === 'मराठी') {
    const parts = [
      `${record.customerName} यांच्या नावावर ${itemsText}, एकूण ${formatInr(record.totalAmount)} रुपये`,
    ];
    if (advance > 0 && pending > 0) {
      parts.push(`अ‍ॅडव्हान्स ${formatInr(advance)} रुपये, बाकी ${formatInr(pending)} रुपये`);
    } else {
      parts.push(record.paymentStatus === 'Paid' ? 'पैसे मिळाले' : `उधारी बाकी ${formatInr(pending)} रुपये`);
    }
    if (delivery) {
      parts.push(`डिलिव्हरी ${delivery}`);
    }
    return `${parts.join(', ')}.`;
  }
  if (uiLanguage === 'हिंदी') {
    const parts = [
      `${record.customerName} के नाम पर ${itemsText}, कुल ${formatInr(record.totalAmount)} रुपये`,
    ];
    if (advance > 0 && pending > 0) {
      parts.push(`एडवांस ${formatInr(advance)} रुपये, बाकी ${formatInr(pending)} रुपये`);
    } else {
      parts.push(record.paymentStatus === 'Paid' ? 'जमा हो गया' : `उधार बाकी ${formatInr(pending)} रुपये`);
    }
    if (delivery) {
      parts.push(`डिलीवरी ${delivery}`);
    }
    return `${parts.join(', ')}।`;
  }
  const parts = [
    `Record ${record.receiptId} for ${record.customerName}: ${itemsText}, total ₹${formatInr(
      record.totalAmount
    )}`,
  ];
  if (advance > 0) {
    parts.push(`advance ₹${formatInr(advance)}, pending ₹${formatInr(pending)}`);
  } else {
    parts.push(`status ${record.paymentStatus}`);
  }
  if (delivery) {
    parts.push(`delivery ${delivery}`);
  }
  return `${parts.join(', ')}.`;
}

export function exportLedgerToExcel(records: LedgerRecord[], settings: AppSettings): void {
  const analytics = computeLedgerAnalytics(records);
  const workbook = XLSX.utils.book_new();

  // Sheet 1: Full Records Spreadsheet
  const ledgerRows = records.map((r) => ({
    'Receipt ID': r.receiptId,
    'IST Date & Time': r.istDateTime,
    'Customer Name': r.customerName,
    Phone: r.phone || '-',
    Items: r.items.map((i) => `${i.name} (${i.qty}) - ₹${i.price}`).join('; '),
    'Total Amount (INR)': r.totalAmount,
    'Advance Paid (INR)': Number(r.advancePaid) || 0,
    'Pending Balance (INR)': getPendingAmount(r),
    'Delivery Date': r.deliveryDate || '-',
    'Payment Status': r.paymentStatus,
    Language: r.detectedLanguage,
    'Sync Status': r.syncStatus,
  }));

  const ledgerSheet = XLSX.utils.json_to_sheet(
    ledgerRows.length > 0
      ? ledgerRows
      : [{ Info: 'No records recorded yet.' }]
  );
  ledgerSheet['!cols'] = [
    { wch: 14 },
    { wch: 22 },
    { wch: 22 },
    { wch: 15 },
    { wch: 42 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 14 },
    { wch: 18 },
    { wch: 14 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(workbook, ledgerSheet, 'Records Ledger');

  // Sheet 2: Daily Data Analysis & Summary
  const summaryRows: Array<Record<string, string | number>> = [
    { Metric: 'Business Name', Value: settings.businessName || 'Bolsaathi Store' },
    { Metric: 'Report Date (IST)', Value: analytics.todayKey },
    { Metric: "Today's Collected Revenue (INR)", Value: analytics.todayRevenue },
    { Metric: "Today's Pending Balance (INR)", Value: analytics.todayUdhaar },
    { Metric: "Today's Total Billed (INR)", Value: analytics.todayTotal },
    { Metric: "Today's Bills Count", Value: analytics.todayCount },
    { Metric: 'Overall Collected Revenue (INR)', Value: analytics.allRevenue },
    { Metric: 'Overall Pending Balance (INR)', Value: analytics.allUdhaar },
    { Metric: 'Overall Collection Rate (%)', Value: `${analytics.collectionRatePct}%` },
    { Metric: 'Average Bill Value (INR)', Value: analytics.avgBillValue },
    { Metric: '', Value: '' },
    { Metric: '--- 7-Day Daily Breakdown ---', Value: 'Collected / Pending / Bills' },
    ...analytics.dailyTrend.map((d) => ({
      Metric: `${d.label} (${d.dateKey})`,
      Value: `Collected ₹${d.paid} | Pending ₹${d.udhaar} | Bills: ${d.count}`,
    })),
    { Metric: '', Value: '' },
    { Metric: '--- Top Items by Revenue ---', Value: 'Revenue / Orders' },
    ...analytics.topItems.map((item) => ({
      Metric: item.name,
      Value: `₹${item.totalRevenue} (${item.count} orders)`,
    })),
  ];

  const analysisSheet = XLSX.utils.json_to_sheet(summaryRows);
  analysisSheet['!cols'] = [{ wch: 34 }, { wch: 38 }];
  XLSX.utils.book_append_sheet(workbook, analysisSheet, 'Daily Data Analysis');

  // Sheet 3: Per-Customer Totals (mirrors SQLite customers table)
  const customerAgg = new Map<
    string,
    { name: string; phone: string; bills: number; paid: number; udhaar: number; total: number }
  >();
  for (const r of records) {
    const key = r.customerName.trim().toLowerCase() || 'walk-in';
    const prev = customerAgg.get(key) || {
      name: r.customerName,
      phone: r.phone || '-',
      bills: 0,
      paid: 0,
      udhaar: 0,
      total: 0,
    };
    prev.bills += 1;
    prev.paid += getCollectedAmount(r);
    prev.udhaar += getPendingAmount(r);
    prev.total += r.totalAmount;
    if ((!prev.phone || prev.phone === '-') && r.phone) prev.phone = r.phone;
    customerAgg.set(key, prev);
  }
  const customerRows = Array.from(customerAgg.values()).map((c) => ({
    'Customer Name': c.name,
    Phone: c.phone,
    'Total Bills': c.bills,
    'Collected (INR)': c.paid,
    'Pending Balance (INR)': c.udhaar,
    'Total Billed (INR)': c.total,
  }));
  const customerSheet = XLSX.utils.json_to_sheet(
    customerRows.length > 0 ? customerRows : [{ Info: 'No customer data recorded yet.' }]
  );
  customerSheet['!cols'] = [
    { wch: 24 },
    { wch: 15 },
    { wch: 12 },
    { wch: 15 },
    { wch: 20 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(workbook, customerSheet, 'Customer Totals');

  const safeName = (settings.businessName || 'Bolsaathi').replace(/[^a-z0-9]/gi, '_');
  XLSX.writeFile(workbook, `${safeName}_Records_Analysis_${analytics.todayKey}.xlsx`);
}

export async function parseExcelToRecords(file: File): Promise<LedgerRecord[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const results: LedgerRecord[] = [];
  for (const row of rawRows) {
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      normalized[k.trim().toLowerCase()] = v;
    }

    const customerName = sanitizeText(
      normalized['customer name'] ?? normalized['customer'] ?? normalized['name'] ?? ''
    );
    const itemsRaw = sanitizeText(
      normalized['items'] ?? normalized['item'] ?? normalized['description'] ?? ''
    );
    const amountRaw =
      normalized['total amount (inr)'] ??
      normalized['total amount'] ??
      normalized['total'] ??
      normalized['amount'] ??
      0;
    const totalAmount = Number(String(amountRaw).replace(/[^0-9.-]/g, '')) || 0;

    if (!customerName && !itemsRaw && totalAmount <= 0) continue;

    const advanceRaw =
      normalized['advance paid (inr)'] ?? normalized['advance paid'] ?? normalized['advance'] ?? 0;
    const advancePaid = Math.max(0, Number(String(advanceRaw).replace(/[^0-9.-]/g, '')) || 0);
    const deliveryDate = sanitizeDeliveryDate(
      String(normalized['delivery date'] ?? normalized['delivery'] ?? '')
    );

    const phone = sanitizeText(normalized['phone'] ?? normalized['mobile'] ?? '');
    const receiptId = sanitizeText(normalized['receipt id'] ?? normalized['receiptid'] ?? '') || generateReceiptId();
    const istDateTime = sanitizeText(normalized['ist date & time'] ?? normalized['date'] ?? '') || formatIstDateTime(new Date());
    const statusRaw = sanitizeText(normalized['payment status'] ?? normalized['status'] ?? '').toLowerCase();
    const paymentStatus =
      statusRaw.includes('pending') || statusRaw.includes('udhaar') || statusRaw.includes('due')
        ? 'Pending (Udhaar)'
        : 'Paid';
    const detectedLanguage = sanitizeText(normalized['language'] ?? '') || 'English';

    const parsedItems = itemsRaw
      ? itemsRaw.split(';').map((seg) => {
          const cleanSeg = seg.trim();
          const match = cleanSeg.match(/^(.+?)\s*\(([^)]+)\)\s*(?:-\s*₹?\s*([0-9.]+))?$/);
          if (match) {
            return {
              name: sanitizeText(match[1]),
              qty: sanitizeText(match[2]) || '1',
              price: Number(match[3]) || 0,
            };
          }
          return { name: cleanSeg, qty: '1', price: totalAmount };
        })
      : [{ name: 'Imported Entry', qty: '1', price: totalAmount }];

    const finalTotal =
      totalAmount > 0
        ? totalAmount
        : parsedItems.reduce((sum, i) => sum + (Number(i.price) || 0), 0);

    results.push({
      receiptId,
      createdAtIso: new Date().toISOString(),
      istDateTime,
      customerName: customerName || 'Walk-in Customer',
      phone: phone === '-' ? '' : phone,
      items: parsedItems,
      totalAmount: finalTotal,
      advancePaid,
      deliveryDate: deliveryDate === '-' ? '' : deliveryDate,
      paymentStatus,
      detectedLanguage,
      syncStatus: 'Saved in Database',
      source: 'db',
    });
  }

  return results;
}
