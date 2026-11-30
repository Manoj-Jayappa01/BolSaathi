import { QRCodeSVG } from 'qrcode.react';
import {
  Printer,
  Share2,
  X,
  CheckCircle2,
  Clock,
  Volume2,
  FileDown,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import { AppSettings, LedgerRecord } from '../types';
import { downloadReceiptPdf } from '../utils/pdf';
import {
  formatDeliveryDate,
  formatInr,
  getPendingAmount,
  isOrderOverdue,
} from '../utils/security';

interface ReceiptModalProps {
  record: LedgerRecord | null;
  settings: AppSettings;
  onClose: () => void;
  onReplayRecord: (record: LedgerRecord) => void;
  isPrintingReport: boolean;
}

export default function ReceiptModal({
  record,
  settings,
  onClose,
  onReplayRecord,
  isPrintingReport,
}: ReceiptModalProps) {
  if (!record) return null;

  const upiId = settings.merchantUpiId || 'bolsaathi@upi';
  const businessName = settings.businessName || 'Bolsaathi';
  const advance = Number(record.advancePaid) || 0;
  const pending = getPendingAmount(record);
  const overdue = isOrderOverdue(record.deliveryDate, record.paymentStatus);
  const formattedDelivery = record.deliveryDate ? formatDeliveryDate(record.deliveryDate) : '';
  const qrAmount = pending > 0 ? pending : record.totalAmount;

  const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    businessName
  )}&am=${encodeURIComponent(String(qrAmount))}&cu=INR`;

  const itemsText = record.items
    .map((item) => `• ${item.name} (${item.qty}) — ₹${formatInr(item.price)}`)
    .join('\n');

  const whatsappMessage = [
    `*${businessName} — Digital Receipt*`,
    `Receipt ID: ${record.receiptId}`,
    `Date: ${record.istDateTime}`,
    `Customer: ${record.customerName}`,
    formattedDelivery ? `Delivery Date: ${formattedDelivery}` : '',
    '',
    itemsText,
    '',
    `*Total: ₹${formatInr(record.totalAmount)}*`,
    advance > 0 ? `Advance Paid: ₹${formatInr(advance)}` : '',
    `Pending Balance: ₹${formatInr(pending)}`,
    `Status: ${record.paymentStatus}`,
    `Pay via UPI: ${upiId}`,
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(whatsappMessage)}`;
  const isPaid = record.paymentStatus === 'Paid';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Digital Receipt"
    >
      {/* Interactive Luxury Dark Modal (hidden during print) */}
      <div className="no-print w-full max-w-md obsidian-card rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2 border-b border-[#D4AF37]/20 pb-3">
          <div>
            <h2 className="text-base font-bold gold-gradient-text">{businessName} Receipt</h2>
            <p className="text-xs font-mono tabular-nums text-[#94A3B8]">
              {record.receiptId} · {record.istDateTime}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onReplayRecord(record)}
              aria-label="Replay voice confirmation"
              className="min-h-[40px] px-2.5 flex items-center gap-1.5 rounded-xl bg-[#0B0F17] border border-[#D4AF37]/25 text-xs font-semibold text-[#F3E5AB] hover:border-[#D4AF37]/50 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>Replay</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#0B0F17] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Customer & Status */}
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#0B0F17]/80 border border-[#D4AF37]/15 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs text-[#94A3B8]">Billed To</p>
            <p className="text-sm font-semibold text-[#F8FAFC] truncate">{record.customerName}</p>
            {record.phone && (
              <p className="text-xs font-mono tabular-nums text-[#94A3B8]">{record.phone}</p>
            )}
          </div>
          <div
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 border ${
              isPaid
                ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/35'
                : 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/35'
            }`}
          >
            {isPaid ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
            <span>{record.paymentStatus}</span>
          </div>
        </div>

        {/* Delivery Date Banner */}
        {formattedDelivery && (
          <div
            className={`rounded-2xl px-4 py-2.5 border flex items-center justify-between gap-2 text-xs ${
              overdue
                ? 'bg-red-500/15 border-red-500/50 text-red-300'
                : 'bg-[#0B0F17]/80 border-[#D4AF37]/20 text-[#F3E5AB]'
            }`}
          >
            <span className="flex items-center gap-1.5 font-semibold">
              {overdue ? (
                <AlertTriangle className="w-4 h-4 text-red-400" />
              ) : (
                <Calendar className="w-4 h-4 text-[#D4AF37]" />
              )}
              <span>{overdue ? 'Delivery Overdue' : 'Delivery Date'}</span>
            </span>
            <span className="font-mono font-bold">{formattedDelivery}</span>
          </div>
        )}

        {/* Itemized Table */}
        <div className="rounded-2xl bg-[#0B0F17]/60 border border-[#D4AF37]/15 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#D4AF37]/15 text-[11px] font-medium text-[#94A3B8]">
                <th className="py-2.5 px-3.5">Item</th>
                <th className="py-2.5 px-2 text-right">Qty</th>
                <th className="py-2.5 px-3.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4AF37]/10 text-xs sm:text-sm">
              {record.items.map((item, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 px-3.5 text-[#F8FAFC] font-medium">{item.name}</td>
                  <td className="py-2.5 px-2 text-right text-[#94A3B8]">{item.qty}</td>
                  <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-[#F8FAFC]">
                    ₹{formatInr(item.price)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-[#D4AF37]/25 bg-[#131A26]/70">
                <td colSpan={2} className="py-2.5 px-3.5 text-xs font-semibold text-[#CBD5E1]">
                  Grand Total
                </td>
                <td className="py-2.5 px-3.5 text-right text-base font-bold font-mono tabular-nums gold-gradient-text">
                  ₹{formatInr(record.totalAmount)}
                </td>
              </tr>
              <tr className="border-t border-[#D4AF37]/10 bg-[#131A26]/40">
                <td colSpan={2} className="py-2 px-3.5 text-xs text-[#94A3B8]">
                  Advance Paid
                </td>
                <td className="py-2 px-3.5 text-right text-xs font-semibold font-mono tabular-nums text-[#10B981]">
                  ₹{formatInr(advance)}
                </td>
              </tr>
              <tr className="border-t border-[#D4AF37]/15 bg-[#131A26]/80">
                <td colSpan={2} className="py-2.5 px-3.5 text-sm font-semibold text-[#F3E5AB]">
                  Pending Balance
                </td>
                <td
                  className={`py-2.5 px-3.5 text-right text-base font-bold font-mono tabular-nums ${
                    pending > 0 ? 'text-[#F59E0B]' : 'text-[#10B981]'
                  }`}
                >
                  ₹{formatInr(pending)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Dynamic UPI Payment QR Code */}
        <div className="rounded-2xl bg-[#0B0F17]/80 border border-[#D4AF37]/20 p-4 flex items-center gap-4">
          <div className="p-2 rounded-xl bg-white shrink-0">
            <QRCodeSVG value={upiUri} size={88} level="M" />
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-semibold text-[#F3E5AB]">Scan &amp; Pay via UPI</p>
            <p className="text-xs font-mono text-[#94A3B8] truncate">{upiId}</p>
            <p className="text-[11px] text-[#64748B]">
              Pre-filled for ₹{formatInr(qrAmount)} · Sync: {record.syncStatus}
            </p>
          </div>
        </div>

        {/* Receipt Action Buttons */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={() => downloadReceiptPdf(record, settings)}
            className="w-full min-h-[46px] rounded-xl gold-gradient-bg text-[#0B0F17] font-bold text-sm flex items-center justify-center gap-2 hover:brightness-105 transition-all cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            <span>Download Receipt PDF</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] px-3 rounded-xl bg-[#131A26] border border-[#D4AF37]/25 text-[#F3E5AB] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#1a2436] transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>Print Receipt</span>
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3 rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 text-[#10B981] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#10B981]/25 transition-colors text-center"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>Share WhatsApp</span>
            </a>
          </div>
        </div>
      </div>

      {/* Crisp Black-on-White Thermal / A4 Print Layout */}
      {!isPrintingReport && (
        <div className="hidden print-only-sheet">
          <div style={{ textAlign: 'center', borderBottom: '1px dashed #000', paddingBottom: '10px', marginBottom: '10px' }}>
            <h1 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>{businessName}</h1>
            <p style={{ fontSize: '11px', margin: '3px 0 0' }}>Bolsaathi Voice Munshi Receipt</p>
            <p style={{ fontSize: '11px', margin: '2px 0 0', fontFamily: 'monospace' }}>
              {record.receiptId} | {record.istDateTime}
            </p>
          </div>

          <div style={{ fontSize: '12px', marginBottom: '10px' }}>
            <div>
              <strong>Customer:</strong> {record.customerName}
            </div>
            {record.phone && (
              <div>
                <strong>Phone:</strong> {record.phone}
              </div>
            )}
            {formattedDelivery && (
              <div>
                <strong>Delivery Date:</strong> {formattedDelivery}
              </div>
            )}
            <div>
              <strong>Status:</strong> {record.paymentStatus.toUpperCase()}
            </div>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', marginBottom: '10px' }}>
            <thead>
              <tr style={{ borderTop: '1px solid #000', borderBottom: '1px solid #000' }}>
                <th style={{ textAlign: 'left', padding: '5px 0' }}>Item</th>
                <th style={{ textAlign: 'right', padding: '5px 4px' }}>Qty</th>
                <th style={{ textAlign: 'right', padding: '5px 0' }}>INR</th>
              </tr>
            </thead>
            <tbody>
              {record.items.map((item, idx) => (
                <tr key={idx} style={{ borderBottom: '1px dotted #999' }}>
                  <td style={{ padding: '5px 0' }}>{item.name}</td>
                  <td style={{ textAlign: 'right', padding: '5px 4px' }}>{item.qty}</td>
                  <td style={{ textAlign: 'right', padding: '5px 0', fontFamily: 'monospace' }}>
                    ₹{formatInr(item.price)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div
            style={{
              fontSize: '13px',
              borderTop: '1px solid #000',
              borderBottom: '1px solid #000',
              padding: '7px 0',
              marginBottom: '12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
              <span>TOTAL</span>
              <span style={{ fontFamily: 'monospace' }}>₹{formatInr(record.totalAmount)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '3px' }}>
              <span>ADVANCE PAID</span>
              <span style={{ fontFamily: 'monospace' }}>₹{formatInr(advance)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, marginTop: '3px' }}>
              <span>PENDING BALANCE</span>
              <span style={{ fontFamily: 'monospace' }}>₹{formatInr(pending)}</span>
            </div>
          </div>

          <div style={{ textAlign: 'center' }}>
            <div style={{ display: 'inline-block', padding: '6px', border: '1px solid #000' }}>
              <QRCodeSVG value={upiUri} size={96} level="M" />
            </div>
            <p style={{ fontSize: '11px', margin: '6px 0 0', fontFamily: 'monospace' }}>UPI: {upiId}</p>
            <p style={{ fontSize: '10px', margin: '4px 0 0' }}>Thank you for your business!</p>
          </div>
        </div>
      )}
    </div>
  );
}
