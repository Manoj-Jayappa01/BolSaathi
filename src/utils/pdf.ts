import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AppSettings, DailyInsightsResponse, LedgerRecord } from '../types';
import { computeLedgerAnalytics } from './analytics';
import { formatDeliveryDate, formatInr, formatIstDateTime, getPendingAmount } from './security';

function safePdfText(val: string): string {
  // jsPDF built-in fonts handle ASCII/Latin reliably; replace ₹ with Rs. so amounts never garble
  return (val || '').replace(/₹/g, 'Rs. ');
}

export function downloadLedgerPdfReport(
  records: LedgerRecord[],
  settings: AppSettings,
  insights: DailyInsightsResponse | null = null
): void {
  const analytics = computeLedgerAnalytics(records);
  const businessName = settings.businessName || 'Bolsaathi Store';
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Executive Header
  doc.setFillColor(11, 15, 23);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(212, 175, 55);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text(safePdfText(`${businessName} — Ledger & Daily Data Analysis`), 14, 13);

  doc.setTextColor(226, 232, 240);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Generated (IST): ${formatIstDateTime(new Date())}   |   Total Records: ${records.length}`,
    14,
    21
  );

  let yPos = 36;

  // KPI Summary Table
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Daily Financial Summary', 14, yPos);
  yPos += 4;

  autoTable(doc, {
    startY: yPos,
    head: [['Metric', 'Value']],
    body: [
      ["Today's Collected Revenue", `Rs. ${formatInr(analytics.todayRevenue)}`],
      ["Today's Pending Balance", `Rs. ${formatInr(analytics.todayUdhaar)}`],
      ["Today's Bills Count", `${analytics.todayCount}`],
      ['Overall Collected Revenue', `Rs. ${formatInr(analytics.allRevenue)}`],
      ['Overall Pending Balance', `Rs. ${formatInr(analytics.allUdhaar)}`],
      ['Collection Rate', `${analytics.collectionRatePct}%`],
      ['Average Bill Size', `Rs. ${formatInr(analytics.avgBillValue)}`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [19, 26, 38], textColor: [243, 229, 171], fontStyle: 'bold' },
    styles: { fontSize: 9.5, cellPadding: 2.5 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  yPos = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Insights Block (if generated)
  if (insights) {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Daily Data Insights', 14, yPos);
    yPos += 4;

    autoTable(doc, {
      startY: yPos,
      head: [['Insight Area', 'Details']],
      body: [
        ['Headline', safePdfText(insights.headline)],
        ['Highlights', safePdfText(insights.highlights.join(' | '))],
        ['Udhaar Alert', safePdfText(insights.udhaarAlert)],
        ['Recommendation', safePdfText(insights.recommendation)],
      ],
      theme: 'striped',
      headStyles: { fillColor: [19, 26, 38], textColor: [243, 229, 171] },
      styles: { fontSize: 9, cellPadding: 2.5 },
    });

    yPos = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  }

  // Top Items Table
  if (analytics.topItems.length > 0) {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Top Items Breakdown', 14, yPos);
    yPos += 4;

    autoTable(doc, {
      startY: yPos,
      head: [['Item', 'Orders', 'Revenue']],
      body: analytics.topItems.map((item) => [
        safePdfText(item.name),
        `${item.count}`,
        `Rs. ${formatInr(item.totalRevenue)}`,
      ]),
      theme: 'grid',
      headStyles: { fillColor: [19, 26, 38], textColor: [243, 229, 171] },
      styles: { fontSize: 9, cellPadding: 2.5 },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
    });

    yPos = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  }

  // Full Records Spreadsheet Table
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Full Records Ledger', 14, yPos);
  yPos += 4;

  autoTable(doc, {
    startY: yPos,
    head: [['Receipt ID', 'Customer', 'Items', 'Total', 'Advance', 'Pending', 'Delivery', 'Status']],
    body:
      records.length > 0
        ? records.map((r) => [
            r.receiptId,
            safePdfText(r.customerName),
            safePdfText(r.items.map((i) => `${i.name} (${i.qty})`).join(', ')),
            `Rs. ${formatInr(r.totalAmount)}`,
            `Rs. ${formatInr(Number(r.advancePaid) || 0)}`,
            `Rs. ${formatInr(getPendingAmount(r))}`,
            r.deliveryDate ? formatDeliveryDate(r.deliveryDate) : '-',
            r.paymentStatus,
          ])
        : [['-', 'No records recorded yet', '-', 'Rs. 0', 'Rs. 0', 'Rs. 0', '-', '-']],
    theme: 'striped',
    headStyles: { fillColor: [19, 26, 38], textColor: [243, 229, 171] },
    styles: { fontSize: 8, cellPadding: 2 },
    columnStyles: {
      3: { halign: 'right', fontStyle: 'bold' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
  });

  const safeName = businessName.replace(/[^a-z0-9]/gi, '_');
  doc.save(`${safeName}_Analysis_Report_${analytics.todayKey}.pdf`);
}

export function downloadReceiptPdf(record: LedgerRecord, settings: AppSettings): void {
  const businessName = settings.businessName || 'Bolsaathi Store';
  const upiId = settings.merchantUpiId || 'bolsaathi@upi';
  const advance = Number(record.advancePaid) || 0;
  const pending = getPendingAmount(record);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });

  doc.setFillColor(11, 15, 23);
  doc.rect(0, 0, 148, 26, 'F');
  doc.setTextColor(212, 175, 55);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(safePdfText(businessName), 12, 12);

  doc.setTextColor(226, 232, 240);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`${record.receiptId}   |   ${record.istDateTime}`, 12, 20);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(safePdfText(`Customer: ${record.customerName}`), 12, 35);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  let metaY = 41;
  if (record.phone) {
    doc.text(`Phone: ${record.phone}`, 12, metaY);
    metaY += 5.5;
  }
  doc.text(`Payment Status: ${record.paymentStatus}`, 12, metaY);
  metaY += 5.5;
  if (record.deliveryDate) {
    doc.text(`Delivery Date: ${formatDeliveryDate(record.deliveryDate)}`, 12, metaY);
    metaY += 5.5;
  }

  autoTable(doc, {
    startY: metaY + 2,
    head: [['Item', 'Qty', 'Amount']],
    body: record.items.map((item) => [
      safePdfText(item.name),
      safePdfText(item.qty),
      `Rs. ${formatInr(item.price)}`,
    ]),
    foot: [
      ['Grand Total', '', `Rs. ${formatInr(record.totalAmount)}`],
      ['Advance Paid', '', `Rs. ${formatInr(advance)}`],
      ['Pending Balance', '', `Rs. ${formatInr(pending)}`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [19, 26, 38], textColor: [243, 229, 171] },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 2.5 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
  });

  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Pay via UPI: ${upiId}`, 12, finalY);
  doc.text('Generated by Bolsaathi Voice Munshi', 12, finalY + 5);

  doc.save(`Bolsaathi_Receipt_${record.receiptId}.pdf`);
}
