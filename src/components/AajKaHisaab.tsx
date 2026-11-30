import { Volume2, IndianRupee, Clock, ReceiptText, CheckCircle2 } from 'lucide-react';
import { LedgerRecord, UiLanguage } from '../types';
import { formatInr, getCollectedAmount, getIstDateKey, getPendingAmount } from '../utils/security';

interface AajKaHisaabProps {
  records: LedgerRecord[];
  uiLanguage: UiLanguage;
  onSpeakSummary: (summaryText: string) => void;
  onSelectRecord: (record: LedgerRecord) => void;
}

export default function AajKaHisaab({
  records,
  uiLanguage,
  onSpeakSummary,
  onSelectRecord,
}: AajKaHisaabProps) {
  const todayKey = getIstDateKey();
  const todaysRecords = records.filter((r) => getIstDateKey(r.createdAtIso) === todayKey);

  const totalRevenuePaid = todaysRecords.reduce((sum, r) => sum + getCollectedAmount(r), 0);

  const totalUdhaarPending = todaysRecords.reduce((sum, r) => sum + getPendingAmount(r), 0);

  const totalBilled = totalRevenuePaid + totalUdhaarPending;
  const paidPercent = totalBilled > 0 ? Math.round((totalRevenuePaid / totalBilled) * 100) : 0;

  function buildLocalizedSummary(): string {
    if (uiLanguage === 'मराठी') {
      return `आजचा एकूण हिशोब: ${todaysRecords.length} नोंदी झाल्या आहेत. रोख व UPI मिळालेली रक्कम ${formatInr(
        totalRevenuePaid
      )} रुपये आणि उधारी बाकी ${formatInr(totalUdhaarPending)} रुपये आहे.`;
    }
    if (uiLanguage === 'हिंदी') {
      return `आज का कुल हिसाब: ${todaysRecords.length} बिल दर्ज हुए हैं। प्राप्त कमाई ${formatInr(
        totalRevenuePaid
      )} रुपये है और उधार बाकी ${formatInr(totalUdhaarPending)} रुपये है।`;
    }
    return `Today's summary: ${todaysRecords.length} records logged. Total revenue collected is ₹${formatInr(
      totalRevenuePaid
    )}, and pending Udhaar is ₹${formatInr(totalUdhaarPending)}.`;
  }

  return (
    <div className="space-y-5">
      {/* Summary Header + Read Aloud CTA */}
      <section className="obsidian-card rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#D4AF37]">IST Today · {todayKey}</p>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Aaj Ka Hisaab</h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Live daily totals calculated from synced and queued records.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSpeakSummary(buildLocalizedSummary())}
          className="min-h-[46px] px-4 py-2.5 rounded-xl gold-gradient-bg text-[#0B0F17] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 hover:brightness-105 transition-all cursor-pointer shrink-0"
        >
          <Volume2 className="w-4 h-4" />
          <span>Read Summary Aloud</span>
        </button>
      </section>

      {/* Luxury KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="obsidian-card rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Total Today&apos;s Revenue</span>
            <IndianRupee className="w-4 h-4 text-[#10B981]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#10B981]">
            ₹{formatInr(totalRevenuePaid)}
          </p>
          <p className="text-[11px] text-[#94A3B8]">Collected via Cash / UPI</p>
        </div>

        <div className="obsidian-card rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Total Udhaar Pending</span>
            <Clock className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#F59E0B]">
            ₹{formatInr(totalUdhaarPending)}
          </p>
          <p className="text-[11px] text-[#94A3B8]">Credit to be collected</p>
        </div>

        <div className="obsidian-card rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Total Records Count</span>
            <ReceiptText className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums gold-gradient-text">
            {todaysRecords.length}
          </p>
          <p className="text-[11px] text-[#94A3B8]">Total billed: ₹{formatInr(totalBilled)}</p>
        </div>
      </div>

      {/* Collection Ratio Bar */}
      <section className="obsidian-card rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#F8FAFC]">Collection Split</span>
          <span className="font-mono tabular-nums text-[#F3E5AB]">{paidPercent}% Paid</span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-[#0B0F17] overflow-hidden border border-[#D4AF37]/15">
          <div
            className="h-full bg-[#10B981] transition-all duration-300"
            style={{ width: `${paidPercent}%` }}
          />
        </div>
      </section>

      {/* Today's Entries Breakdown */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold text-[#94A3B8] px-1">Today&apos;s Entries</h2>
        {todaysRecords.length === 0 ? (
          <div className="obsidian-card rounded-2xl p-6 text-center text-xs text-[#94A3B8]">
            No entries recorded today yet. Use Voice Entry to record your first bill.
          </div>
        ) : (
          <div className="space-y-2">
            {todaysRecords.map((rec) => {
              const isPaid = rec.paymentStatus === 'Paid';
              return (
                <button
                  key={rec.receiptId}
                  type="button"
                  onClick={() => onSelectRecord(rec)}
                  className="w-full text-left obsidian-card rounded-2xl px-4 py-3 flex items-center justify-between gap-3 hover:border-[#D4AF37]/45 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F8FAFC] truncate">
                      {rec.customerName}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-[#94A3B8]">
                      {rec.receiptId} · {rec.istDateTime}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold font-mono tabular-nums text-[#F3E5AB]">
                      ₹{formatInr(rec.totalAmount)}
                    </p>
                    <p
                      className={`text-[11px] font-semibold flex items-center justify-end gap-1 ${
                        isPaid ? 'text-[#10B981]' : 'text-[#F59E0B]'
                      }`}
                    >
                      {isPaid ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      {rec.paymentStatus}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
