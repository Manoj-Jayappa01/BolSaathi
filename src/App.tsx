import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import Header from './components/Header';
import BottomNav from './components/BottomNav';
import VoiceConsole from './components/VoiceConsole';
import LiveLedger from './components/LiveLedger';
import AajKaHisaab from './components/AajKaHisaab';
import InsightsSection from './components/InsightsSection';
import ReportPrintView from './components/ReportPrintView';
import ReceiptModal from './components/ReceiptModal';
import SettingsDrawer from './components/SettingsDrawer';
import HowBuiltModal from './components/HowBuiltModal';
import OwnerAuthPanel from './components/OwnerAuthPanel';
import {
  ActiveTab,
  AppSettings,
  BolsaathiExtraction,
  BusinessSector,
  DailyInsightsResponse,
  LedgerRecord,
  OwnerProfile,
  UiLanguage,
} from './types';
import { buildRecordReplayText } from './utils/analytics';
import { downloadLedgerPdfReport } from './utils/pdf';
import {
  formatIstDateTime,
  generateReceiptId,
  getCollectedAmount,
  getIstDateKey,
  getPendingAmount,
  isRecordValid,
  sanitizeDraft,
} from './utils/security';
import { speakConfirmationText } from './utils/speech';
import {
  deleteDbRecord,
  enqueueOfflineRecord,
  fetchDbRecords,
  loadLocalRecords,
  loadOfflineQueue,
  loadSettings,
  removeLocalOrQueuedRecord,
  saveDbRecord,
  saveLocalRecords,
  saveOfflineQueue,
  saveSettings,
  updateDbRecordStatus,
  upsertLocalRecord,
} from './utils/sheets';

export default function App() {
  const [owner, setOwner] = useState<OwnerProfile | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<ActiveTab>('voice');
  const [uiLanguage, setUiLanguage] = useState<UiLanguage>('मराठी');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineQueue, setOfflineQueue] = useState<LedgerRecord[]>(() => loadOfflineQueue());
  const [localRecords, setLocalRecords] = useState<LedgerRecord[]>(() => loadLocalRecords());
  const [dbRecords, setDbRecords] = useState<LedgerRecord[]>([]);

  const [autoMode, setAutoMode] = useState<boolean>(false);
  const [draft, setDraft] = useState<BolsaathiExtraction | null>(null);
  const [lastSavedRecord, setLastSavedRecord] = useState<LedgerRecord | null>(null);
  const [lastTranscript, setLastTranscript] = useState<string>('');
  const [selectedReceipt, setSelectedReceipt] = useState<LedgerRecord | null>(null);

  const [isPrintingReport, setIsPrintingReport] = useState(false);
  const [reportInsights, setReportInsights] = useState<DailyInsightsResponse | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingLedger, setIsLoadingLedger] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const [isMuted, setIsMuted] = useState(false);
  const [lastSpokenConfirmation, setLastSpokenConfirmation] = useState('');
  const [summaryReply, setSummaryReply] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);

  // Merge offline queue, SQLite DB records, and local cache cleanly without duplicates
  const allRecords = useMemo(() => {
    const map = new Map<string, LedgerRecord>();
    for (const r of localRecords) {
      map.set(r.receiptId, r);
    }
    for (const r of dbRecords) {
      map.set(r.receiptId, r);
    }
    for (const r of offlineQueue) {
      map.set(r.receiptId, r);
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime()
    );
  }, [localRecords, dbRecords, offlineQueue]);

  // Compute today's IST KPIs for Gemini/local voice query context
  const todayStats = useMemo(() => {
    const todayKey = getIstDateKey();
    const todayItems = allRecords.filter((r) => getIstDateKey(r.createdAtIso) === todayKey);
    const totalRevenue = todayItems.reduce((s, r) => s + getCollectedAmount(r), 0);
    const totalUdhaar = todayItems.reduce((s, r) => s + getPendingAmount(r), 0);
    return {
      totalRevenue,
      totalUdhaar,
      recordCount: todayItems.length,
    };
  }, [allRecords]);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((curr) => (curr === msg ? null : curr));
    }, 4500);
  }, []);

  // Verify existing owner session cookie on mount
  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', {
      credentials: 'include',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json();
        return data.owner as OwnerProfile;
      })
      .then((loadedOwner) => {
        if (active && loadedOwner) {
          setOwner(loadedOwner);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load owner-scoped SQLite records upon sign-in
  const refreshDbRecords = useCallback(async () => {
    if (!owner) return;
    setIsLoadingLedger(true);
    try {
      const recRes = await fetchDbRecords(sessionToken);
      if (!recRes.error) {
        setDbRecords(recRes.records);
      }
    } finally {
      setIsLoadingLedger(false);
    }
  }, [owner, sessionToken]);

  useEffect(() => {
    if (!owner) return;
    setSettings({
      businessName: owner.businessName || 'Bolsaathi Store',
      merchantUpiId: owner.merchantUpiId || 'bolsaathi@upi',
    });
    saveSettings({
      businessName: owner.businessName || 'Bolsaathi Store',
      merchantUpiId: owner.merchantUpiId || 'bolsaathi@upi',
    });
    refreshDbRecords();
  }, [owner, refreshDbRecords]);

  const syncOfflineQueue = useCallback(async () => {
    const queue = loadOfflineQueue();
    if (!owner || queue.length === 0 || !navigator.onLine) {
      return;
    }

    setIsSyncing(true);
    const remaining: LedgerRecord[] = [];
    let syncedCount = 0;

    for (const rec of [...queue].reverse()) {
      try {
        const syncedRec: LedgerRecord = {
          ...rec,
          syncStatus: 'Saved in Database',
          source: 'db',
        };
        const dbRes = await saveDbRecord(syncedRec, sessionToken);
        if (!dbRes.ok) {
          remaining.unshift(rec);
          continue;
        }
        syncedCount += 1;
        setLocalRecords(upsertLocalRecord(syncedRec));
        setDbRecords((prev) => [
          syncedRec,
          ...prev.filter((r) => r.receiptId !== syncedRec.receiptId),
        ]);
      } catch {
        remaining.unshift(rec);
      }
    }

    saveOfflineQueue(remaining);
    setOfflineQueue(remaining);
    setIsSyncing(false);

    if (syncedCount > 0) {
      showNotice(`Synced ${syncedCount} offline record${syncedCount > 1 ? 's' : ''} to SQLite Database.`);
      refreshDbRecords();
    }
  }, [owner, sessionToken, showNotice, refreshDbRecords]);

  // Listen to browser online/offline transitions
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      syncOfflineQueue();
    };
    const onOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [syncOfflineQueue]);

  // Reset report print flag after browser print dialog closes
  useEffect(() => {
    const onAfterPrint = () => {
      setIsPrintingReport(false);
    };
    window.addEventListener('afterprint', onAfterPrint);
    return () => window.removeEventListener('afterprint', onAfterPrint);
  }, []);

  // Auto-sync offline queue on mount when online
  useEffect(() => {
    if (owner && isOnline) {
      syncOfflineQueue();
    }
  }, [owner, isOnline, syncOfflineQueue]);

  const removeRecordById = useCallback(
    async (receiptId: string, customerLabel?: string) => {
      removeLocalOrQueuedRecord(receiptId);
      setLocalRecords(loadLocalRecords());
      setOfflineQueue(loadOfflineQueue());
      setDbRecords((prev) => prev.filter((r) => r.receiptId !== receiptId));
      setLastSavedRecord((prev) => (prev?.receiptId === receiptId ? null : prev));

      if (owner && isOnline) {
        await deleteDbRecord(receiptId, sessionToken).catch(() => {});
      }

      showNotice(
        `Removed entry (${receiptId}${customerLabel ? ` · ${customerLabel}` : ''}).`
      );
    },
    [owner, sessionToken, isOnline, showNotice]
  );

  const handleUndoLast = useCallback(async () => {
    const latest = allRecords[0];
    if (!latest) return;
    await removeRecordById(latest.receiptId, latest.customerName);
  }, [allRecords, removeRecordById]);

  const handleReplayRecord = useCallback(
    (record: LedgerRecord) => {
      const replayText = buildRecordReplayText(record, uiLanguage);
      setLastSpokenConfirmation(replayText);
      speakConfirmationText(replayText, { uiLanguage, muted: false });
    },
    [uiLanguage]
  );

  const handleDownloadPdfReport = useCallback(
    (insights: DailyInsightsResponse | null = null) => {
      setReportInsights(insights);
      try {
        downloadLedgerPdfReport(allRecords, settings, insights);
        showNotice('Downloaded PDF report & data analysis.');
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to generate PDF report.');
      }
    },
    [allRecords, settings, showNotice]
  );

  const saveDraftRecord = useCallback(
    async (
      targetDraft: BolsaathiExtraction,
      options?: { openModal?: boolean; reuseReceiptId?: string }
    ): Promise<LedgerRecord | null> => {
      if (!isRecordValid(targetDraft)) return null;
      setIsSaving(true);
      setErrorMessage(null);

      try {
        const clean = sanitizeDraft(targetDraft);
        const resolvedReceiptId =
          options?.reuseReceiptId || targetDraft.editingReceiptId || generateReceiptId();
        const existingRecord = allRecords.find((r) => r.receiptId === resolvedReceiptId);
        const now = new Date();

        const baseRecord: LedgerRecord = {
          receiptId: resolvedReceiptId,
          customerId: existingRecord?.customerId,
          createdAtIso: existingRecord?.createdAtIso || now.toISOString(),
          istDateTime: existingRecord?.istDateTime || formatIstDateTime(now),
          customerName: clean.customerName,
          phone: clean.phone,
          items: clean.items,
          totalAmount: clean.totalAmount,
          advancePaid: clean.advancePaid || 0,
          deliveryDate: clean.deliveryDate || '',
          paymentStatus: clean.paymentStatus,
          detectedLanguage: clean.detectedLanguage,
          spokenConfirmation: clean.spokenConfirmation,
          uiLanguage,
          syncStatus: 'Saved in Database',
          source: 'db',
        };

        let finalRecord: LedgerRecord = baseRecord;

        if (isOnline) {
          const dbRes = await saveDbRecord(finalRecord, sessionToken);
          if (!dbRes.ok) {
            finalRecord = { ...baseRecord, syncStatus: 'Queued Offline', source: 'queue' };
            setOfflineQueue(enqueueOfflineRecord(finalRecord));
            showNotice(`Offline queue saved ${finalRecord.receiptId} (${dbRes.error}).`);
          } else {
            if (dbRes.customerId) {
              finalRecord = { ...finalRecord, customerId: dbRes.customerId };
            }
            setDbRecords((prev) => [
              finalRecord,
              ...prev.filter((r) => r.receiptId !== finalRecord.receiptId),
            ]);
            setLocalRecords(upsertLocalRecord(finalRecord));
            showNotice(
              existingRecord
                ? `Updated ${finalRecord.receiptId} in Database (${finalRecord.customerName} · ₹${finalRecord.totalAmount}).`
                : `Saved ${finalRecord.receiptId} to Database (${finalRecord.customerName} · ₹${finalRecord.totalAmount}).`
            );
          }
        } else {
          finalRecord = { ...baseRecord, syncStatus: 'Queued Offline', source: 'queue' };
          setOfflineQueue(enqueueOfflineRecord(finalRecord));
          showNotice(`Offline — recorded ${finalRecord.receiptId} in offline queue.`);
        }

        setDraft(null);
        setLastSavedRecord(finalRecord);
        if (options?.openModal) {
          setSelectedReceipt(finalRecord);
        }
        return finalRecord;
      } finally {
        setIsSaving(false);
      }
    },
    [allRecords, isOnline, sessionToken, showNotice, uiLanguage]
  );

  const handleTogglePaymentStatus = useCallback(
    async (record: LedgerRecord) => {
      const nextStatus = record.paymentStatus === 'Paid' ? 'Pending (Udhaar)' : 'Paid';
      const updatedRecord: LedgerRecord = {
        ...record,
        paymentStatus: nextStatus,
      };

      setDbRecords((prev) =>
        prev.map((r) => (r.receiptId === record.receiptId ? updatedRecord : r))
      );
      setLocalRecords(upsertLocalRecord(updatedRecord));
      setLastSavedRecord((prev) =>
        prev?.receiptId === record.receiptId ? updatedRecord : prev
      );
      setSelectedReceipt((prev) =>
        prev?.receiptId === record.receiptId ? updatedRecord : prev
      );

      if (isOnline && record.syncStatus !== 'Queued Offline') {
        const res = await updateDbRecordStatus(record.receiptId, nextStatus, sessionToken);
        if (!res.ok) {
          showNotice(`Updated locally — sync pending (${res.error}).`);
          return;
        }
      } else {
        setOfflineQueue(enqueueOfflineRecord(updatedRecord));
      }

      showNotice(
        `${record.receiptId} (${record.customerName}) marked as ${nextStatus}.`
      );
    },
    [isOnline, sessionToken, showNotice]
  );

  async function handleProcessInput(payload: {
    audioBase64?: string;
    mimeType?: string;
    text?: string;
  }) {
    setErrorMessage(null);
    setIsProcessing(true);

    if (payload.text) {
      setLastTranscript(payload.text);
    }

    const contextDraft: BolsaathiExtraction | null = draft;

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (sessionToken) {
        headers.Authorization = `Bearer ${sessionToken}`;
      }
      const response = await fetch('/api/gemini/extract', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          ...payload,
          existingDraft: contextDraft,
          uiLanguage,
          todayStats,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not understand the order. Please type it in the box.');
      }

      const extracted = data as BolsaathiExtraction;
      if (extracted.notice) {
        showNotice(extracted.notice);
      }

      const heardText = (payload.text || extracted.transcript || '').trim();
      if (heardText) {
        setLastTranscript(heardText);
      }

      const confirmation = extracted.spokenConfirmation || 'Done.';
      setLastSpokenConfirmation(confirmation);

      speakConfirmationText(confirmation, {
        uiLanguage,
        detectedLanguage: extracted.detectedLanguage,
        muted: isMuted,
      });

      if (extracted.intent === 'DELETE_LAST') {
        await handleUndoLast();
        return;
      }

      if (extracted.intent === 'DAILY_SUMMARY') {
        setSummaryReply(confirmation);
        return;
      }

      const cleanDraft: BolsaathiExtraction = {
        ...sanitizeDraft(extracted),
        editingReceiptId: extracted.editingReceiptId || draft?.editingReceiptId,
      };
      if (cleanDraft.items.length === 0 && cleanDraft.totalAmount <= 0) {
        setErrorMessage(
          extracted.spokenConfirmation ||
            'Could not catch items or amount. Please speak clearly or type in the box below.'
        );
        return;
      }

      if (autoMode && isRecordValid(cleanDraft)) {
        let reuseId = cleanDraft.editingReceiptId;
        if (!reuseId && extracted.intent === 'UPDATE_DRAFT' && !draft && lastSavedRecord) {
          reuseId = lastSavedRecord.receiptId;
        }

        await saveDraftRecord(cleanDraft, {
          openModal: Boolean(extracted.confirmSave),
          reuseReceiptId: reuseId,
        });
        return;
      }

      if (extracted.confirmSave && isRecordValid(cleanDraft)) {
        await saveDraftRecord(cleanDraft, {
          openModal: true,
          reuseReceiptId: cleanDraft.editingReceiptId,
        });
        return;
      }

      setDraft(cleanDraft);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to process voice input.';
      setErrorMessage(msg);
    } finally {
      setIsProcessing(false);
    }
  }

  function handleEditSavedRecord(record: LedgerRecord) {
    setLastSavedRecord(null);
    setAutoMode(false);
    setActiveTab('voice');
    setDraft({
      intent: 'UPDATE_DRAFT',
      editingReceiptId: record.receiptId,
      customerName: record.customerName,
      phone: record.phone,
      items: record.items,
      totalAmount: record.totalAmount,
      advancePaid: record.advancePaid || 0,
      deliveryDate: record.deliveryDate || '',
      paymentStatus: record.paymentStatus,
      detectedLanguage: record.detectedLanguage,
      spokenConfirmation: record.spokenConfirmation || '',
    });
    showNotice(`Editing order ${record.receiptId} — save will update this same receipt.`);
  }

  async function handleSaveSettings(next: AppSettings, nextSector?: BusinessSector) {
    setSettings(next);
    saveSettings(next);

    if (owner && nextSector && nextSector !== owner.sector) {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        };
        if (sessionToken) {
          headers.Authorization = `Bearer ${sessionToken}`;
        }
        const res = await fetch('/api/auth/sector', {
          method: 'PATCH',
          credentials: 'include',
          headers,
          body: JSON.stringify({ sector: nextSector }),
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data.owner) {
            setOwner(data.owner as OwnerProfile);
          } else {
            setOwner({ ...owner, sector: nextSector });
          }
        }
      } catch {
        // Keep local settings saved even if sector patch fails offline
      }
    }

    showNotice('Settings saved securely.');
  }

  async function handleLogout() {
    try {
      const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
      if (sessionToken) {
        headers.Authorization = `Bearer ${sessionToken}`;
      }
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers,
      });
    } catch {
      // ignore network error on logout
    }
    saveLocalRecords([]);
    setLocalRecords([]);
    setOwner(null);
    setSessionToken(null);
    setDbRecords([]);
    setDraft(null);
    setLastSavedRecord(null);
    setLastTranscript('');
    setLastSpokenConfirmation('');
    setSummaryReply(null);
    setErrorMessage(null);
    setSelectedReceipt(null);
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0B0F17] text-[#F8FAFC] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-[#D4AF37] animate-spin" />
        <p className="text-xs text-[#94A3B8]">Connecting to Bolsaathi Owner Vault...</p>
      </div>
    );
  }

  if (!owner) {
    return (
      <OwnerAuthPanel
        onAuthenticated={(loggedInOwner, token) => {
          saveLocalRecords([]);
          setLocalRecords([]);
          setDraft(null);
          setLastSavedRecord(null);
          setLastTranscript('');
          setLastSpokenConfirmation('');
          setSummaryReply(null);
          setErrorMessage(null);
          setOwner(loggedInOwner);
          setSessionToken(token || null);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F8FAFC] flex flex-col">
      {/* Sticky Glass Header */}
      <Header
        language={uiLanguage}
        onLanguageChange={setUiLanguage}
        isOnline={isOnline}
        queuedCount={offlineQueue.length}
        isSyncing={isSyncing}
        onSyncQueue={syncOfflineQueue}
        onOpenInfo={() => setIsInfoOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        owner={owner}
        onLogout={handleLogout}
      />

      {/* Main Responsive App Shell */}
      <main className="no-print flex-1 w-full max-w-md md:max-w-2xl lg:max-w-5xl mx-auto px-4 pt-5 pb-24 space-y-5">
        {statusNotice && (
          <div
            role="status"
            className="rounded-2xl bg-[#131A26] border border-[#D4AF37]/35 px-4 py-2.5 text-xs font-medium text-[#F3E5AB] text-center shadow-lg"
          >
            {statusNotice}
          </div>
        )}

        {activeTab === 'voice' && (
          <VoiceConsole
            uiLanguage={uiLanguage}
            sector={owner.sector}
            autoMode={autoMode}
            onToggleAutoMode={setAutoMode}
            draft={draft}
            onDraftChange={setDraft}
            lastTranscript={lastTranscript}
            lastSavedRecord={lastSavedRecord}
            onProcessInput={handleProcessInput}
            onConfirmSave={() => {
              if (draft) {
                return saveDraftRecord(draft, { openModal: true }).then(() => undefined);
              }
              return Promise.resolve();
            }}
            onOpenReceipt={setSelectedReceipt}
            onUndoRecord={(id) => removeRecordById(id)}
            onEditSavedRecord={handleEditSavedRecord}
            onReplayRecord={handleReplayRecord}
            isProcessing={isProcessing}
            isSaving={isSaving}
            lastSpokenConfirmation={lastSpokenConfirmation}
            isMuted={isMuted}
            onToggleMute={() => setIsMuted((m) => !m)}
            onReplaySpeech={() =>
              speakConfirmationText(lastSpokenConfirmation, {
                uiLanguage,
                muted: false,
              })
            }
            errorMessage={errorMessage}
            summaryReply={summaryReply}
            onClearSummaryReply={() => setSummaryReply(null)}
          />
        )}

        {activeTab === 'ledger' && (
          <LiveLedger
            records={allRecords}
            settings={settings}
            isLoading={isLoadingLedger}
            isSyncing={isSyncing}
            queuedCount={offlineQueue.length}
            onRefresh={refreshDbRecords}
            onSyncQueue={syncOfflineQueue}
            onUndoLast={handleUndoLast}
            onSelectRecord={setSelectedReceipt}
            onReplayRecord={handleReplayRecord}
            onTogglePaymentStatus={handleTogglePaymentStatus}
            onEditRecord={handleEditSavedRecord}
            onDownloadPdfReport={() => handleDownloadPdfReport(reportInsights)}
          />
        )}

        {activeTab === 'hisaab' && (
          <AajKaHisaab
            records={allRecords}
            uiLanguage={uiLanguage}
            onSpeakSummary={(txt) => {
              setLastSpokenConfirmation(txt);
              speakConfirmationText(txt, { uiLanguage, muted: false });
            }}
            onSelectRecord={setSelectedReceipt}
          />
        )}

        {activeTab === 'insights' && (
          <InsightsSection
            records={allRecords}
            settings={settings}
            uiLanguage={uiLanguage}
            sessionToken={sessionToken}
            onDownloadPdfReport={handleDownloadPdfReport}
            onSpeakText={(txt) => {
              setLastSpokenConfirmation(txt);
              speakConfirmationText(txt, { uiLanguage, muted: false });
            }}
          />
        )}

        {/* Subtle Luxury Gold-Bordered Wispr Flow Hackathon Showcase Footer Badge */}
        <footer className="pt-2 pb-2 flex justify-center">
          <button
            type="button"
            onClick={() => setIsInfoOpen(true)}
            className="px-4 py-2 rounded-full bg-[#131A26]/80 border border-[#D4AF37]/35 text-[11px] sm:text-xs font-medium text-[#F3E5AB] hover:border-[#D4AF37]/65 transition-colors cursor-pointer"
          >
            ⚡ Built hands-free with Wispr Flow | Powered by Gemini
          </button>
        </footer>
      </main>

      {/* Bottom Navigation Bar */}
      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        ledgerCount={allRecords.length}
      />

      {/* Luxury Receipt & UPI QR Modal (+ Dedicated Print Sheet) */}
      <ReceiptModal
        record={selectedReceipt}
        settings={settings}
        onClose={() => setSelectedReceipt(null)}
        onReplayRecord={handleReplayRecord}
        isPrintingReport={isPrintingReport}
      />

      {/* Dedicated Printable Spreadsheet + Daily Data Analysis PDF Report */}
      <ReportPrintView
        active={isPrintingReport}
        records={allRecords}
        settings={settings}
        insights={reportInsights}
      />

      {/* Store & UPI Settings Drawer */}
      <SettingsDrawer
        isOpen={isSettingsOpen}
        settings={settings}
        sector={owner.sector}
        onSave={handleSaveSettings}
        onClose={() => setIsSettingsOpen(false)}
      />

      {/* How It Was Built Modal */}
      <HowBuiltModal isOpen={isInfoOpen} onClose={() => setIsInfoOpen(false)} />
    </div>
  );
}
