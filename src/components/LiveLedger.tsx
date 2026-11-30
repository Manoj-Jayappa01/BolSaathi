import { useMemo, useState } from 'react';
import {
  Search,
  Undo2,
  RefreshCw,
  CheckCircle2,
  Clock,
  CloudOff,
  FileText,
  FileSpreadsheet,
  FileDown,
  Volume2,
  Calendar,
  Pencil,
  AlertTriangle,
} from 'lucide-react';
import { AppSettings, LedgerRecord } from '../types';
import { exportLedgerToExcel } from '../utils/analytics';
import {
  formatDeliveryDate,
  formatInr,
  getPendingAmount,
  isOrderOverdue,
} from '../utils/security';

interface LiveLedgerProps {
  records: LedgerRecord[];
  settings: AppSettings;
  isLoading: boolean;
  isSyncing: boolean;
  queuedCount: number;
  onRefresh: () => void;
  onSyncQueue: () => void;
  onUndoLast: () => void;
  onSelectRecord: (record: LedgerRecord) => void;
  onReplayRecord: (record: LedgerRecord) => void;
  onTogglePaymentStatus: (record: LedgerRecord) => void;
  onEditRecord: (record: LedgerRecord) => void;
  onDownloadPdfReport: () => void;
}

type StatusFilter = 'All' | 'Paid' | 'Udhaar';

export default function LiveLedger({
  records,
  settings,
  isLoading,
  isSyncing,
  queuedCount,
  onRefresh,
  onSyncQueue,
  onUndoLast,
  onSelectRecord,
  onReplayRecord,
  onTogglePaymentStatus,
  onEditRecord,
  onDownloadPdfReport,
}: LiveLedgerProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('All');

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      if (filter === 'Paid' && rec.paymentStatus !== 'Paid') return false;
      if (filter === 'Udhaar' && rec.paymentStatus !== 'Pending (Udhaar)') return false;
      if (!q) return true;
      const inItems = rec.items.some((i) => i.name.toLowerCase().includes(q));
      return (
        rec.customerName.toLowerCase().includes(q) ||
        rec.receiptId.toLowerCase().includes(q) ||
        rec.phone.includes(q) ||
        inItems
      );
    });
  }, [records, search, filter]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <section className="obsidian-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-[#F8FAFC]">Live Ledger</h1>
            <p className="text-xs text-[#94A3B8]">
              Connected to SQLite Database · All customer records saved &amp; Excel-ready
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">

            <button
              type="button"
              onClick={() => exportLedgerToExcel(records, settings)}
              className="min-h-[40px] px-3 rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 text-[#10B981] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#10B981]/25 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={onDownloadPdfReport}
              className="min-h-[40px] px-3 rounded-xl gold-gradient-bg text-[#0B0F17] text-xs font-bold flex items-center gap-1.5 hover:brightness-105 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>PDF Report</span>
            </button>

            {queuedCount > 0 && (
              <button
                type="button"
                onClick={onSyncQueue}
                disabled={isSyncing}
                className="min-h-[40px] px-3 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/35 text-[#F59E0B] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>Sync ({queuedCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              aria-label="Refresh ledger"
              className="min-h-[40px] min-w-[40px] px-3 rounded-xl bg-[#0B0F17] border border-[#D4AF37]/20 text-[#F3E5AB] text-xs font-medium flex items-center gap-1.5 hover:border-[#D4AF37]/45 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Search + Filter Bar + Undo Last */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer, item, or BS-ID..."
              className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#0B0F17] border border-[#D4AF37]/20 text-xs sm:text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center bg-[#0B0F17] border border-[#D4AF37]/20 rounded-xl p-1">
              {(['All', 'Paid', 'Udhaar'] as StatusFilter[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    filter === tab
                      ? 'gold-gradient-bg text-[#0B0F17]'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onUndoLast}
              disabled={records.length === 0}
              className="min-h-[42px] px-3 rounded-xl bg-[#0B0F17] border border-[#F59E0B]/30 text-[#F59E0B] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#F59E0B]/10 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo Last</span>
            </button>
          </div>
        </div>
      </section>

      {/* Ledger List */}
      {filteredRecords.length === 0 ? (
        <div className="obsidian-card rounded-2xl p-8 text-center space-y-2">
          <FileText className="w-8 h-8 text-[#D4AF37]/60 mx-auto" />
          <p className="text-sm font-semibold text-[#F8FAFC]">No ledger records found</p>
          <p className="text-xs text-[#94A3B8]">
            Speak a bill in Voice Entry or run one of the sample commands to populate your ledger.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredRecords.map((rec) => {
            const isPaid = rec.paymentStatus === 'Paid';
            const isQueued = rec.syncStatus === 'Queued Offline';
            const advance = Number(rec.advancePaid) || 0;
            const pending = getPendingAmount(rec);
            const overdue = isOrderOverdue(rec.deliveryDate, rec.paymentStatus);

            return (
              <div
                key={rec.receiptId}
                className={`obsidian-card rounded-2xl p-4 transition-colors space-y-2.5 ${
                  overdue
                    ? 'border-red-500/60 bg-red-950/15 hover:border-red-400'
                    : 'hover:border-[#D4AF37]/45'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectRecord(rec)}
                    className="min-w-0 flex-1 text-left space-y-1 cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8] font-mono tabular-nums">
                      <span className="text-[#D4AF37] font-semibold">{rec.receiptId}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{rec.istDateTime}</span>
                    </div>
                    <p className="text-sm font-bold text-[#F8FAFC] truncate">{rec.customerName}</p>
                    <p className="text-xs text-[#94A3B8] truncate">
                      {rec.items.map((i) => `${i.name} (${i.qty})`).join(', ')}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectRecord(rec)}
                    className="text-right space-y-0.5 cursor-pointer shrink-0"
                  >
                    <p className="text-base font-bold font-mono tabular-nums gold-gradient-text">
                      ₹{formatInr(rec.totalAmount)}
                    </p>
                    <div className="flex items-center justify-end gap-1.5 text-[11px] font-semibold">
                      {isQueued ? (
                        <span className="text-[#F59E0B] flex items-center gap-1">
                          <CloudOff className="w-3 h-3" />
                          Queued Offline
                        </span>
                      ) : isPaid ? (
                        <span className="text-[#10B981] flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Paid
                        </span>
                      ) : (
                        <span className="text-[#F59E0B] flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Pending ₹{formatInr(pending)}
                        </span>
                      )}
                    </div>
                  </button>
                </div>

                {/* Advance / Pending / Delivery Date Metadata + Action Row */}
                <div className="pt-2 border-t border-[#D4AF37]/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    {advance > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-[#0B0F17] border border-[#D4AF37]/20 text-[#CBD5E1] font-mono">
                        Adv: ₹{formatInr(advance)} · Bal: ₹{formatInr(pending)}
                      </span>
                    )}

                    {rec.deliveryDate && (
                      <span
                        className={`px-2 py-0.5 rounded-md border flex items-center gap-1 font-medium ${
                          overdue
                            ? 'bg-red-500/20 border-red-500/60 text-red-300 font-bold'
                            : 'bg-[#0B0F17] border-[#D4AF37]/20 text-[#F3E5AB]'
                        }`}
                      >
                        {overdue ? (
                          <AlertTriangle className="w-3 h-3 text-red-400" />
                        ) : (
                          <Calendar className="w-3 h-3 text-[#D4AF37]" />
                        )}
                        <span>
                          {overdue ? 'Overdue: ' : 'Delivery: '}
                          {formatDeliveryDate(rec.deliveryDate)}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => onTogglePaymentStatus(rec)}
                      className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                        isPaid
                          ? 'bg-[#F59E0B]/10 border-[#F59E0B]/35 text-[#F59E0B] hover:bg-[#F59E0B]/20'
                          : 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981] hover:bg-[#10B981]/25'
                      }`}
                    >
                      {isPaid ? (
                        <>
                          <Clock className="w-3 h-3" />
                          <span>Mark Pending</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Mark as Paid</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditRecord(rec)}
                      aria-label={`Edit order ${rec.receiptId}`}
                      title="Edit order"
                      className="min-h-[34px] px-2.5 rounded-lg bg-[#0B0F17] border border-[#D4AF37]/20 text-[#F3E5AB] text-[11px] font-semibold flex items-center gap-1 hover:border-[#D4AF37]/50 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onReplayRecord(rec)}
                      aria-label={`Replay voice entry for ${rec.customerName}`}
                      title="Replay voice confirmation"
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg bg-[#0B0F17] border border-[#D4AF37]/20 text-[#F3E5AB] hover:border-[#D4AF37]/50 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
