import { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  FileDown,
  Sparkles,
  Volume2,
  Loader2,
  TrendingUp,
  IndianRupee,
  Percent,
  ShoppingBag,
  AlertCircle,
  MessageCircle,
  RotateCcw,
} from 'lucide-react';
import { AppSettings, DailyInsightsResponse, LedgerRecord, UiLanguage } from '../types';
import { computeLedgerAnalytics, exportLedgerToExcel } from '../utils/analytics';
import { formatInr } from '../utils/security';

interface InsightsSectionProps {
  records: LedgerRecord[];
  settings: AppSettings;
  uiLanguage: UiLanguage;
  sessionToken?: string | null;
  onDownloadPdfReport: (insights: DailyInsightsResponse | null) => void;
  onSpeakText: (text: string) => void;
}

export default function InsightsSection({
  records,
  settings,
  uiLanguage,
  sessionToken,
  onDownloadPdfReport,
  onSpeakText,
}: InsightsSectionProps) {
  const analytics = useMemo(() => computeLedgerAnalytics(records), [records]);
  const [insights, setInsights] = useState<DailyInsightsResponse | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxDayTotal = useMemo(
    () => Math.max(1, ...analytics.dailyTrend.map((d) => d.total)),
    [analytics.dailyTrend]
  );

  async function handleGenerateInsights() {
    setError(null);
    setIsGenerating(true);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (sessionToken) {
        headers.Authorization = `Bearer ${sessionToken}`;
      }
      const response = await fetch('/api/gemini/insights', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          analytics: {
            todayKey: analytics.todayKey,
            todayRevenue: analytics.todayRevenue,
            todayUdhaar: analytics.todayUdhaar,
            todayCount: analytics.todayCount,
            allRevenue: analytics.allRevenue,
            allUdhaar: analytics.allUdhaar,
            allCount: analytics.allCount,
            collectionRatePct: analytics.collectionRatePct,
            avgBillValue: analytics.avgBillValue,
            topItems: analytics.topItems,
            pendingCustomers: analytics.pendingCustomers,
            dailyTrend: analytics.dailyTrend,
          },
          recordsSummary: records.slice(0, 20).map((r) => ({
            receiptId: r.receiptId,
            istDateTime: r.istDateTime,
            customerName: r.customerName,
            totalAmount: r.totalAmount,
            paymentStatus: r.paymentStatus,
            items: r.items,
          })),
          uiLanguage,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate AI insights.');
      }

      const parsed = data as DailyInsightsResponse;
      setInsights(parsed);
      if (parsed.spokenSummary) {
        onSpeakText(parsed.spokenSummary);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze daily data.');
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header + Excel & PDF Export Bar */}
      <section className="obsidian-card rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#D4AF37]">Daily Data Analysis &amp; Spreadsheets</p>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Business Insights</h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Analyze daily revenue, Udhaar recovery, top items, and export Excel or PDF reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => exportLedgerToExcel(records, settings)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 text-[#10B981] text-xs font-bold flex items-center gap-1.5 hover:bg-[#10B981]/25 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={() => onDownloadPdfReport(insights)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl gold-gradient-bg text-[#0B0F17] text-xs font-bold flex items-center gap-1.5 hover:brightness-105 transition-all cursor-pointer whitespace-nowrap"
          >
            <FileDown className="w-4 h-4" />
            <span>Download PDF + Analysis</span>
          </button>
        </div>
      </section>

      {/* 4 Executive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="obsidian-card rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Today Revenue</span>
            <IndianRupee className="w-4 h-4 text-[#10B981]" />
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-[#10B981]">
            ₹{formatInr(analytics.todayRevenue)}
          </p>
          <p className="text-[11px] text-[#94A3B8]">{analytics.todayCount} bills today</p>
        </div>

        <div className="obsidian-card rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Total Udhaar</span>
            <TrendingUp className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-[#F59E0B]">
            ₹{formatInr(analytics.allUdhaar)}
          </p>
          <p className="text-[11px] text-[#94A3B8]">
            {analytics.pendingCustomers.length} pending accounts
          </p>
        </div>

        <div className="obsidian-card rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Collection Rate</span>
            <Percent className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-xl font-bold font-mono tabular-nums gold-gradient-text">
            {analytics.collectionRatePct}%
          </p>
          <p className="text-[11px] text-[#94A3B8]">
            ₹{formatInr(analytics.allRevenue)} collected
          </p>
        </div>

        <div className="obsidian-card rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Avg Bill Size</span>
            <ShoppingBag className="w-4 h-4 text-[#F3E5AB]" />
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-[#F8FAFC]">
            ₹{formatInr(analytics.avgBillValue)}
          </p>
          <p className="text-[11px] text-[#94A3B8]">{analytics.allCount} total records</p>
        </div>
      </div>

      {/* Gemini AI Daily Insights Card */}
      <section className="obsidian-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D4AF37]/15 pb-3">
          <div>
            <h2 className="text-base font-bold text-[#F3E5AB] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D4AF37]" />
              <span>AI Daily Insights ({uiLanguage})</span>
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Intelligent analysis of your live sales, Udhaar risk &amp; top items in {uiLanguage}.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {insights?.spokenSummary && (
              <button
                type="button"
                onClick={() => onSpeakText(insights.spokenSummary)}
                className="min-h-[42px] px-3 rounded-xl bg-[#0B0F17] border border-[#D4AF37]/30 text-[#F3E5AB] text-xs font-semibold flex items-center gap-1.5 hover:border-[#D4AF37]/60 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay</span>
              </button>
            )}

            <button
              type="button"
              disabled={isGenerating || records.length === 0}
              onClick={handleGenerateInsights}
              className="min-h-[42px] px-4 rounded-xl gold-gradient-bg text-[#0B0F17] text-xs font-bold flex items-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed hover:brightness-105 cursor-pointer"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{isGenerating ? 'Analyzing...' : insights ? 'Refresh Insights' : 'Analyze Daily Data'}</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#F3E5AB]">
            <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {records.length === 0 ? (
          <p className="text-xs text-[#94A3B8]">
            Record at least one entry in Voice Entry to generate daily insights.
          </p>
        ) : insights ? (
          <div className="space-y-3">
            <div className="rounded-2xl bg-[#0B0F17]/75 border border-[#D4AF37]/20 p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-bold text-[#F8FAFC]">{insights.headline}</p>
                <button
                  type="button"
                  onClick={() => onSpeakText(insights.spokenSummary)}
                  aria-label="Speak daily insights"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#10B981] hover:bg-[#131A26] cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              <ul className="space-y-1.5 text-xs text-[#CBD5E1] list-disc pl-4">
                {insights.highlights.map((pt, idx) => (
                  <li key={idx}>{pt}</li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#F59E0B]/10 border border-[#F59E0B]/25 p-3.5 space-y-1">
                <p className="text-[11px] font-semibold text-[#F59E0B]">Udhaar Follow-Up Alert</p>
                <p className="text-xs text-[#F8FAFC] leading-relaxed">{insights.udhaarAlert}</p>
              </div>
              <div className="rounded-2xl bg-[#10B981]/10 border border-[#10B981]/25 p-3.5 space-y-1">
                <p className="text-[11px] font-semibold text-[#10B981]">Tomorrow&apos;s Action Tip</p>
                <p className="text-xs text-[#F8FAFC] leading-relaxed">{insights.recommendation}</p>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#94A3B8]">
            Click <strong className="text-[#F3E5AB]">Analyze Daily Data</strong> to get AI-powered highlights, Udhaar alerts, and a spoken briefing in {uiLanguage}.
          </p>
        )}
      </section>

      {/* 7-Day Revenue & Udhaar Chart */}
      <section className="obsidian-card rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#F8FAFC]">7-Day Revenue &amp; Udhaar Trend</h2>
            <p className="text-[11px] text-[#94A3B8]">Paid vs Pending credit across the last 7 IST days</p>
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="text-[#10B981] font-medium">Paid</span>
            <span className="text-[#F59E0B] font-medium">Udhaar</span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 items-end h-36 pt-2">
          {analytics.dailyTrend.map((day) => {
            const paidHeight = Math.round((day.paid / maxDayTotal) * 100);
            const udhaarHeight = Math.round((day.udhaar / maxDayTotal) * 100);
            return (
              <div key={day.dateKey} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <span className="text-[10px] font-mono tabular-nums text-[#94A3B8]">
                  {day.total > 0 ? `₹${formatInr(day.total)}` : '0'}
                </span>
                <div className="w-full max-w-[32px] h-20 rounded-lg bg-[#0B0F17] border border-[#D4AF37]/15 flex flex-col justify-end overflow-hidden p-0.5 gap-0.5">
                  {udhaarHeight > 0 && (
                    <div
                      className="w-full bg-[#F59E0B] rounded-sm transition-all"
                      style={{ height: `${Math.max(8, udhaarHeight)}%` }}
                      title={`Udhaar: ₹${formatInr(day.udhaar)}`}
                    />
                  )}
                  {paidHeight > 0 && (
                    <div
                      className="w-full bg-[#10B981] rounded-sm transition-all"
                      style={{ height: `${Math.max(8, paidHeight)}%` }}
                      title={`Paid: ₹${formatInr(day.paid)}`}
                    />
                  )}
                </div>
                <span className="text-[10px] text-[#94A3B8] whitespace-nowrap">{day.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Top Items & Pending Udhaar Follow-ups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="obsidian-card rounded-2xl p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#F3E5AB]">Top Items by Revenue</h2>
          {analytics.topItems.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">No items recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {analytics.topItems.map((item) => {
                const pct =
                  analytics.allTotal > 0
                    ? Math.min(100, Math.round((item.totalRevenue / analytics.allTotal) * 100))
                    : 0;
                return (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#F8FAFC] font-medium truncate">
                        {item.name} · <span className="text-[#94A3B8]">{item.count}x</span>
                      </span>
                      <span className="font-mono tabular-nums text-[#F3E5AB] font-semibold">
                        ₹{formatInr(item.totalRevenue)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#0B0F17] overflow-hidden">
                      <div className="h-full gold-gradient-bg" style={{ width: `${Math.max(6, pct)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="obsidian-card rounded-2xl p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#F59E0B]">Pending Udhaar Follow-Ups</h2>
          {analytics.pendingCustomers.length === 0 ? (
            <p className="text-xs text-[#10B981]">All recorded bills are Paid. Zero Udhaar pending.</p>
          ) : (
            <div className="space-y-2">
              {analytics.pendingCustomers.map((cust) => {
                const reminderText = `Namaste ${cust.customerName}, gentle reminder for pending balance of ₹${formatInr(
                  cust.pendingAmount
                )} at ${settings.businessName || 'Bolsaathi Store'}. UPI: ${
                  settings.merchantUpiId || 'bolsaathi@upi'
                }`;
                return (
                  <div
                    key={cust.customerName}
                    className="rounded-xl bg-[#0B0F17]/75 border border-[#D4AF37]/15 px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#F8FAFC] truncate">{cust.customerName}</p>
                      <p className="text-[11px] text-[#94A3B8]">
                        {cust.count} pending bill{cust.count > 1 ? 's' : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-bold font-mono tabular-nums text-[#F59E0B]">
                        ₹{formatInr(cust.pendingAmount)}
                      </span>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(reminderText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Send WhatsApp reminder to ${cust.customerName}`}
                        className="min-h-[34px] px-2.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 text-[#10B981] text-[11px] font-semibold flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Remind</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
