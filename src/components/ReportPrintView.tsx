import { AppSettings, DailyInsightsResponse, LedgerRecord } from '../types';
import { computeLedgerAnalytics } from '../utils/analytics';
import { formatInr, formatIstDateTime } from '../utils/security';

interface ReportPrintViewProps {
  active: boolean;
  records: LedgerRecord[];
  settings: AppSettings;
  insights: DailyInsightsResponse | null;
}

export default function ReportPrintView({
  active,
  records,
  settings,
  insights,
}: ReportPrintViewProps) {
  if (!active) return null;

  const analytics = computeLedgerAnalytics(records);
  const businessName = settings.businessName || 'Bolsaathi Store';

  return (
    <div className="hidden print-only-report">
      <div style={{ borderBottom: '2px solid #000', paddingBottom: '10px', marginBottom: '14px' }}>
        <h1 style={{ fontSize: '20px', fontWeight: 800, margin: 0 }}>
          {businessName} — Ledger Spreadsheet &amp; Daily Data Analysis
        </h1>
        <p style={{ fontSize: '11px', margin: '4px 0 0', fontFamily: 'monospace' }}>
          Generated (IST): {formatIstDateTime(new Date())} | Total Records: {records.length}
        </p>
      </div>

      {/* KPI Summary Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '8px',
          marginBottom: '14px',
        }}
      >
        <div style={{ border: '1px solid #000', padding: '8px' }}>
          <div style={{ fontSize: '10px' }}>Today&apos;s Revenue (Paid)</div>
          <div style={{ fontSize: '15px', fontWeight: 800, fontFamily: 'monospace' }}>
            ₹{formatInr(analytics.todayRevenue)}
          </div>
        </div>
        <div style={{ border: '1px solid #000', padding: '8px' }}>
          <div style={{ fontSize: '10px' }}>Pending Udhaar</div>
          <div style={{ fontSize: '15px', fontWeight: 800, fontFamily: 'monospace' }}>
            ₹{formatInr(analytics.allUdhaar)}
          </div>
        </div>
        <div style={{ border: '1px solid #000', padding: '8px' }}>
          <div style={{ fontSize: '10px' }}>Collection Rate</div>
          <div style={{ fontSize: '15px', fontWeight: 800, fontFamily: 'monospace' }}>
            {analytics.collectionRatePct}%
          </div>
        </div>
        <div style={{ border: '1px solid #000', padding: '8px' }}>
          <div style={{ fontSize: '10px' }}>Average Bill</div>
          <div style={{ fontSize: '15px', fontWeight: 800, fontFamily: 'monospace' }}>
            ₹{formatInr(analytics.avgBillValue)}
          </div>
        </div>
      </div>

      {/* AI Insights Block if generated */}
      {insights && (
        <div style={{ border: '1px solid #000', padding: '10px', marginBottom: '14px', fontSize: '11px' }}>
          <div style={{ fontWeight: 800, marginBottom: '4px' }}>AI Daily Insights: {insights.headline}</div>
          <ul style={{ margin: '4px 0', paddingLeft: '16px' }}>
            {insights.highlights.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
          <div>
            <strong>Udhaar Alert:</strong> {insights.udhaarAlert}
          </div>
          <div>
            <strong>Recommendation:</strong> {insights.recommendation}
          </div>
        </div>
      )}

      {/* Top Items Summary */}
      {analytics.topItems.length > 0 && (
        <div style={{ marginBottom: '14px' }}>
          <h2 style={{ fontSize: '13px', fontWeight: 700, margin: '0 0 6px' }}>Top Items Analysis</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
            <thead>
              <tr style={{ borderTop: '1px solid #000', borderBottom: '1px solid #000' }}>
                <th style={{ textAlign: 'left', padding: '4px' }}>Item</th>
                <th style={{ textAlign: 'right', padding: '4px' }}>Orders</th>
                <th style={{ textAlign: 'right', padding: '4px' }}>Revenue (INR)</th>
              </tr>
            </thead>
            <tbody>
              {analytics.topItems.map((item) => (
                <tr key={item.name} style={{ borderBottom: '1px solid #ccc' }}>
                  <td style={{ padding: '4px' }}>{item.name}</td>
                  <td style={{ textAlign: 'right', padding: '4px', fontFamily: 'monospace' }}>{item.count}</td>
                  <td style={{ textAlign: 'right', padding: '4px', fontFamily: 'monospace' }}>
                    ₹{formatInr(item.totalRevenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Full Records Spreadsheet Table */}
      <h2 style={{ fontSize: '13px', fontWeight: 700, margin: '0 0 6px' }}>Records Spreadsheet</h2>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px' }}>
        <thead>
          <tr style={{ borderTop: '1px solid #000', borderBottom: '1px solid #000' }}>
            <th style={{ textAlign: 'left', padding: '5px 4px' }}>ID</th>
            <th style={{ textAlign: 'left', padding: '5px 4px' }}>Date / Time</th>
            <th style={{ textAlign: 'left', padding: '5px 4px' }}>Customer</th>
            <th style={{ textAlign: 'left', padding: '5px 4px' }}>Items</th>
            <th style={{ textAlign: 'right', padding: '5px 4px' }}>Amount</th>
            <th style={{ textAlign: 'left', padding: '5px 4px' }}>Status</th>
          </tr>
        </thead>
        <tbody>
          {records.map((r) => (
            <tr key={r.receiptId} style={{ borderBottom: '1px solid #ddd' }}>
              <td style={{ padding: '5px 4px', fontFamily: 'monospace' }}>{r.receiptId}</td>
              <td style={{ padding: '5px 4px' }}>{r.istDateTime}</td>
              <td style={{ padding: '5px 4px', fontWeight: 600 }}>{r.customerName}</td>
              <td style={{ padding: '5px 4px' }}>
                {r.items.map((i) => `${i.name} (${i.qty})`).join(', ')}
              </td>
              <td style={{ textAlign: 'right', padding: '5px 4px', fontFamily: 'monospace' }}>
                ₹{formatInr(r.totalAmount)}
              </td>
              <td style={{ padding: '5px 4px' }}>{r.paymentStatus}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
