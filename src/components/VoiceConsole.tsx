import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Send,
  Volume2,
  VolumeX,
  RotateCcw,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Receipt,
  Pencil,
  Undo2,
  Clock,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import { BolsaathiExtraction, BusinessSector, LedgerRecord, LineItem, UiLanguage } from '../types';
import { getSectorConfig } from '../utils/sectors';
import {
  formatDeliveryDate,
  formatInr,
  getPendingAmount,
  isOrderOverdue,
  isRecordValid,
} from '../utils/security';

interface VoiceConsoleProps {
  uiLanguage: UiLanguage;
  sector?: BusinessSector;
  autoMode: boolean;
  onToggleAutoMode: (next: boolean) => void;
  draft: BolsaathiExtraction | null;
  onDraftChange: (next: BolsaathiExtraction | null) => void;
  lastTranscript: string;
  lastSavedRecord: LedgerRecord | null;
  onProcessInput: (payload: { audioBase64?: string; mimeType?: string; text?: string }) => Promise<void>;
  onConfirmSave: () => Promise<void>;
  onOpenReceipt: (record: LedgerRecord) => void;
  onUndoRecord: (receiptId: string) => void;
  onEditSavedRecord: (record: LedgerRecord) => void;
  onReplayRecord: (record: LedgerRecord) => void;
  isProcessing: boolean;
  isSaving: boolean;
  lastSpokenConfirmation: string;
  isMuted: boolean;
  onToggleMute: () => void;
  onReplaySpeech: () => void;
  errorMessage: string | null;
  summaryReply: string | null;
  onClearSummaryReply: () => void;
}

export default function VoiceConsole({
  uiLanguage,
  sector,
  autoMode,
  onToggleAutoMode,
  draft,
  onDraftChange,
  lastTranscript,
  lastSavedRecord,
  onProcessInput,
  onConfirmSave,
  onOpenReceipt,
  onUndoRecord,
  onEditSavedRecord,
  onReplayRecord,
  isProcessing,
  isSaving,
  lastSpokenConfirmation,
  isMuted,
  onToggleMute,
  onReplaySpeech,
  errorMessage,
  summaryReply,
  onClearSummaryReply,
}: VoiceConsoleProps) {
  const sectorCfg = getSectorConfig(sector);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [dictateText, setDictateText] = useState('');
  const [autoDictatePending, setAutoDictatePending] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const speechRecRef = useRef<{ stop?: () => void } | null>(null);
  const speechTranscriptRef = useRef<string>('');
  const speechEndResolveRef = useRef<(() => void) | null>(null);
  const speechEndPromiseRef = useRef<Promise<void> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const draftCardRef = useRef<HTMLElement | null>(null);
  const autoDictateTimerRef = useRef<number | null>(null);
  const autoModeRef = useRef<boolean>(autoMode);

  useEffect(() => {
    autoModeRef.current = autoMode;
  }, [autoMode]);

  // Populate Wispr Flow Quick-Dictate Box whenever spoken or sample transcript arrives
  useEffect(() => {
    if (lastTranscript) {
      setDictateText(lastTranscript);
    }
  }, [lastTranscript]);

  // Auto-expand Wispr Flow Quick-Dictate textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [dictateText]);

  // Smoothly scroll newly created draft into view on smaller viewports
  useEffect(() => {
    if (draft && draftCardRef.current) {
      draftCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [draft?.customerName, draft?.totalAmount, draft?.items.length]);

  // Cleanup media resources on unmount
  useEffect(() => {
    return () => {
      cleanupAudio();
      if (autoDictateTimerRef.current) {
        window.clearTimeout(autoDictateTimerRef.current);
      }
    };
  }, []);

  function cleanupAudio() {
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop?.();
      } catch {
        // ignore Web Speech stop failure
      }
      speechRecRef.current = null;
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setAudioLevel(0);
  }

  function stopRecording() {
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop?.();
      } catch {
        // ignore
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }

  async function startRecording() {
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicError('Microphone recording is not supported in this browser. Use the Quick-Dictate Box below.');
      return;
    }

    // Clear old box text so newly spoken transcript appears clearly when done
    setDictateText('');
    speechTranscriptRef.current = '';

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      // Also start browser Web Speech API (Chrome/Edge) in parallel so mic captures full word-for-word speech
      try {
        const SpeechRecognitionCtor =
          (window as unknown as { SpeechRecognition?: new () => Record<string, unknown> })
            .SpeechRecognition ||
          (window as unknown as { webkitSpeechRecognition?: new () => Record<string, unknown> })
            .webkitSpeechRecognition;

        if (SpeechRecognitionCtor) {
          speechEndPromiseRef.current = new Promise<void>((resolve) => {
            speechEndResolveRef.current = resolve;
          });
          const rec = new SpeechRecognitionCtor() as {
            lang: string;
            continuous: boolean;
            interimResults: boolean;
            onresult: ((ev: { results: ArrayLike<{ isFinal?: boolean; 0?: { transcript?: string } }> }) => void) | null;
            onend: (() => void) | null;
            onerror: (() => void) | null;
            start: () => void;
            stop: () => void;
          };
          rec.lang = uiLanguage === 'मराठी' ? 'mr-IN' : uiLanguage === 'हिंदी' ? 'hi-IN' : 'en-IN';
          rec.continuous = true;
          rec.interimResults = true;
          rec.onresult = (ev) => {
            const finalParts: string[] = [];
            const interimParts: string[] = [];
            for (let i = 0; i < ev.results.length; i++) {
              const item = ev.results[i];
              const t = (item?.[0]?.transcript || '').trim();
              if (!t) continue;
              if (item.isFinal) {
                finalParts.push(t);
              } else {
                interimParts.push(t);
              }
            }
            const joined = [...finalParts, ...interimParts].join(' ').replace(/\s+/g, ' ').trim();
            if (joined) {
              speechTranscriptRef.current = joined;
              setDictateText(joined);
            }
          };
          rec.onend = () => {
            speechEndResolveRef.current?.();
            speechEndResolveRef.current = null;
          };
          rec.onerror = () => {
            speechEndResolveRef.current?.();
            speechEndResolveRef.current = null;
          };
          rec.start();
          speechRecRef.current = rec;
        }
      } catch {
        // Ignore if Web Speech API unavailable
      }

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const chosenMime = preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) || '';
      const recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const finalMime = recorder.mimeType || chosenMime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });

        // Wait briefly for Web Speech API to emit its final word-for-word result after stop()
        if (speechEndPromiseRef.current) {
          await Promise.race([
            speechEndPromiseRef.current,
            new Promise<void>((resolve) => window.setTimeout(resolve, 480)),
          ]);
          speechEndPromiseRef.current = null;
          speechEndResolveRef.current = null;
        }

        const spokenHint = speechTranscriptRef.current.trim();
        cleanupAudio();
        if (blob.size < 250 && !spokenHint) {
          setMicError('Recording was too short. Please speak clearly or use the Quick-Dictate Box.');
          return;
        }
        const reader = new FileReader();
        reader.onloadend = async () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          const base64 = result.includes(',') ? result.split(',')[1] : result;
          if (base64 || spokenHint) {
            await onProcessInput({
              audioBase64: base64 || undefined,
              mimeType: base64 ? finalMime.split(';')[0] : undefined,
              text: spokenHint || undefined,
            });
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);

      // Setup Web Audio API analyser for live waveform rings + automatic silence stop
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const startedAt = Date.now();
        let speechFrames = 0;
        let lastSoundAt = Date.now();
        let stoppedByVad = false;

        const tick = () => {
          analyser.getByteFrequencyData(dataArray);
          const avg = dataArray.reduce((sum, v) => sum + v, 0) / (dataArray.length || 1);
          setAudioLevel(Math.min(1, avg / 90));

          if (avg >= 12) {
            speechFrames += 1;
            lastSoundAt = Date.now();
          }

          const elapsed = Date.now() - startedAt;
          const silenceDuration = Date.now() - lastSoundAt;

          // Auto-stop after 2.6s pause once user has spoken clearly so multi-part orders aren't cut off
          if (
            autoModeRef.current &&
            !stoppedByVad &&
            elapsed > 1600 &&
            speechFrames >= 6 &&
            silenceDuration > 2600
          ) {
            stoppedByVad = true;
            stopRecording();
            return;
          }

          rafRef.current = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        // Fallback if Web Audio visualizer unavailable
      }
    } catch (err) {
      cleanupAudio();
      const msg = err instanceof Error ? err.message : 'Microphone permission denied.';
      setMicError(`Microphone unavailable (${msg}). You can dictate directly using Wispr Flow below.`);
    }
  }

  async function processDictateText(textToRun: string) {
    const trimmed = textToRun.trim();
    if (!trimmed || isProcessing) return;
    if (autoDictateTimerRef.current) {
      window.clearTimeout(autoDictateTimerRef.current);
      autoDictateTimerRef.current = null;
    }
    setAutoDictatePending(false);
    await onProcessInput({ text: trimmed });
  }

  function handleDictateChange(nextValue: string) {
    const delta = nextValue.length - dictateText.length;
    setDictateText(nextValue);

    if (autoDictateTimerRef.current) {
      window.clearTimeout(autoDictateTimerRef.current);
      autoDictateTimerRef.current = null;
      setAutoDictatePending(false);
    }

    // Detect Wispr Flow desktop dictation burst or paste (>= 12 chars inserted at once)
    if (autoMode && delta >= 12 && nextValue.trim().length >= 8 && !isProcessing) {
      setAutoDictatePending(true);
      autoDictateTimerRef.current = window.setTimeout(() => {
        processDictateText(nextValue);
      }, 650);
    }
  }

  async function handleDictateSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault();
    await processDictateText(dictateText);
  }

  function updateDraftItem(index: number, patch: Partial<LineItem>) {
    if (!draft) return;
    const nextItems = draft.items.map((item, idx) => (idx === index ? { ...item, ...patch } : item));
    const recomputedTotal = nextItems.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
    onDraftChange({
      ...draft,
      items: nextItems,
      totalAmount: Math.round(recomputedTotal * 100) / 100,
    });
  }

  function addDraftItem() {
    if (!draft) return;
    const nextItems = [...draft.items, { name: '', qty: '1', price: 0 }];
    onDraftChange({ ...draft, items: nextItems });
  }

  function removeDraftItem(index: number) {
    if (!draft) return;
    const nextItems = draft.items.filter((_, idx) => idx !== index);
    const recomputedTotal = nextItems.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
    onDraftChange({
      ...draft,
      items: nextItems,
      totalAmount: Math.round(recomputedTotal * 100) / 100,
    });
  }

  const ringScale1 = 1 + audioLevel * 0.28;
  const ringScale2 = 1 + audioLevel * 0.5;
  const ringScale3 = 1 + audioLevel * 0.72;
  const validDraft = isRecordValid(draft);
  const showSideCard = Boolean(draft || lastSavedRecord);

  const formattedTimer = `${String(Math.floor(recordingSeconds / 60)).padStart(2, '0')}:${String(
    recordingSeconds % 60
  ).padStart(2, '0')}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Hero Microphone Card */}
      <section
        className={`${
          showSideCard ? 'lg:col-span-6' : 'lg:col-span-8 lg:col-start-3'
        } obsidian-card rounded-3xl p-5 sm:p-6 text-center relative overflow-hidden`}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              'radial-gradient(circle at 50% 25%, rgba(212, 175, 55, 0.16) 0%, rgba(19, 26, 38, 0) 65%)',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col items-center">
          {/* Top Row: Tagline + Auto/Review Mode Switch */}
          <div className="w-full flex items-center justify-between gap-2 mb-2">
            <p className="text-xs font-medium tracking-wide text-[#D4AF37]">
              India Runs on Voice
            </p>
            <div
              role="group"
              aria-label="Processing Mode"
              className="flex items-center bg-[#0B0F17] border border-[#D4AF37]/20 rounded-lg p-0.5"
            >
              <button
                type="button"
                onClick={() => onToggleAutoMode(true)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  autoMode ? 'gold-gradient-bg text-[#0B0F17]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                Auto-Record
              </button>
              <button
                type="button"
                onClick={() => onToggleAutoMode(false)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  !autoMode ? 'gold-gradient-bg text-[#0B0F17]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                Review Draft
              </button>
            </div>
          </div>

          <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC] text-balance">
            {draft
              ? 'Speak to Update Current Draft'
              : uiLanguage === 'हिंदी'
                ? 'बोलकर बिल या हिसाब लिखें'
                : uiLanguage === 'मराठी'
                  ? 'बोलून बिल किंवा हिशोब नोंदवा'
                  : 'Tap & Speak Your Bill or Record'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#94A3B8] max-w-sm">
            {autoMode
              ? 'Speaks, transcribes, extracts & records automatically in Hindi, Marathi, Hinglish & English.'
              : 'Draft mode active — review or edit items by voice before saving.'}
          </p>

          {/* Tactile Pulsing Champagne Gold Mic Button + Waveform Rings */}
          <div className="my-6 relative flex items-center justify-center w-44 h-44">
            <div
              className={`absolute inset-0 rounded-full border transition-transform duration-75 ${
                isRecording ? 'border-[#D4AF37]/40 opacity-100' : 'border-[#D4AF37]/15 opacity-60 scale-95'
              }`}
              style={{ transform: isRecording ? `scale(${ringScale3})` : undefined }}
              aria-hidden="true"
            />
            <div
              className={`absolute inset-4 rounded-full border transition-transform duration-75 ${
                isRecording ? 'border-[#F3E5AB]/55 opacity-100' : 'border-[#D4AF37]/20 opacity-70'
              }`}
              style={{ transform: isRecording ? `scale(${ringScale2})` : undefined }}
              aria-hidden="true"
            />
            <div
              className={`absolute inset-8 rounded-full transition-transform duration-75 ${
                isRecording ? 'bg-[#D4AF37]/20' : 'bg-[#D4AF37]/10'
              }`}
              style={{ transform: isRecording ? `scale(${ringScale1})` : undefined }}
              aria-hidden="true"
            />

            <button
              type="button"
              onClick={isRecording ? stopRecording : startRecording}
              disabled={isProcessing || isSaving}
              aria-label={isRecording ? 'Stop Voice Recording' : 'Start Voice Recording'}
              className={`relative z-10 w-28 h-28 rounded-full flex flex-col items-center justify-center shadow-2xl transition-transform duration-150 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3E5AB] focus-visible:ring-offset-4 focus-visible:ring-offset-[#0B0F17] ${
                isRecording
                  ? 'bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-[#0B0F17] shadow-[#F59E0B]/30'
                  : 'gold-gradient-bg text-[#0B0F17] shadow-[#D4AF37]/30 hover:brightness-105'
              } ${isProcessing || isSaving ? 'opacity-70 cursor-wait' : ''}`}
            >
              {isProcessing || isSaving ? (
                <Loader2 className="w-9 h-9 animate-spin" />
              ) : isRecording ? (
                <Square className="w-8 h-8 fill-current" />
              ) : (
                <Mic className="w-10 h-10" strokeWidth={2.2} />
              )}
            </button>
          </div>

          <div className="flex flex-col items-center gap-2 text-xs font-medium w-full max-w-xs">
            {isRecording ? (
              <>
                <span className="font-mono tabular-nums text-[#F59E0B]">
                  Listening · {formattedTimer} · {autoMode ? 'Auto-stops on pause' : 'Tap to Stop'}
                </span>
                <div className="w-full h-1.5 rounded-full bg-[#0B0F17] border border-[#D4AF37]/20 overflow-hidden">
                  <div
                    className="h-full gold-gradient-bg transition-all duration-75"
                    style={{ width: `${Math.max(6, Math.round(audioLevel * 100))}%` }}
                  />
                </div>
              </>
            ) : isProcessing ? (
              <span className="text-[#F3E5AB]">Processing order...</span>
            ) : isSaving ? (
              <span className="text-[#10B981]">Saving to SQLite ledger...</span>
            ) : (
              <span className="text-[#94A3B8]">
                {autoMode
                  ? 'Tap mic & speak — records automatically'
                  : draft
                    ? 'Say "Yes" / "होय" or tap Confirm & Save'
                    : 'Tap mic & speak, then confirm with Yes'}
              </span>
            )}
          </div>

          {/* Spoken Confirmation Read-back & Mute/Replay Controls */}
          {lastSpokenConfirmation && (
            <div className="mt-4 w-full rounded-2xl bg-[#0B0F17]/75 border border-[#D4AF37]/20 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left">
              <p className="text-xs text-[#F8FAFC] leading-relaxed line-clamp-2">
                {lastSpokenConfirmation}
              </p>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onReplaySpeech}
                  aria-label="Replay spoken confirmation"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#F3E5AB] hover:bg-[#131A26] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={isMuted ? 'Unmute voice read-back' : 'Mute voice read-back'}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#131A26] transition-colors cursor-pointer"
                >
                  {isMuted ? (
                    <VolumeX className="w-4 h-4 text-[#F59E0B]" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-[#10B981]" />
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Voice Query Answer Banner */}
          {summaryReply && (
            <div className="mt-3 w-full rounded-2xl bg-[#10B981]/10 border border-[#10B981]/30 px-3.5 py-3 flex items-start justify-between gap-3 text-left">
              <div>
                <p className="text-[11px] font-semibold text-[#10B981]">Aaj Ka Hisaab Reply</p>
                <p className="text-xs sm:text-sm text-[#F8FAFC] mt-0.5">{summaryReply}</p>
              </div>
              <button
                type="button"
                onClick={onClearSummaryReply}
                aria-label="Dismiss summary reply"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {(micError || errorMessage) && (
            <div className="mt-3 w-full rounded-2xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 px-3.5 py-2.5 flex items-start gap-2 text-left">
              <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
              <p className="text-xs text-[#F3E5AB]">{micError || errorMessage}</p>
            </div>
          )}
        </div>
      </section>

      {/* Auto-Recorded Confirmation Card OR Editable Draft Review Card */}
      {draft ? (
        <section
          ref={draftCardRef}
          className="lg:col-span-6 lg:col-start-7 lg:row-start-1 lg:row-span-2 obsidian-card rounded-3xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#D4AF37]/15 pb-3">
            <div>
              <h2 className="text-base font-bold text-[#F3E5AB]">
                {draft.editingReceiptId
                  ? `Editing ${draft.editingReceiptId}`
                  : draft.intent === 'UPDATE_DRAFT'
                    ? 'Updated Bill Draft'
                    : 'Extracted Bill Draft'}
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Detected: {draft.detectedLanguage} · Say &ldquo;Yes&rdquo; / &ldquo;होय&rdquo; or tap Confirm to save
              </p>
            </div>
            <button
              type="button"
              onClick={() => onDraftChange(null)}
              className="min-h-[40px] px-3 rounded-lg text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#0B0F17] transition-colors cursor-pointer"
            >
              Discard
            </button>
          </div>

          {draft.transcript && (
            <div className="rounded-xl bg-[#0B0F17]/70 px-3 py-2 text-xs text-[#94A3B8]">
              <span className="text-[#D4AF37] font-medium">Heard: </span>
              <span>“{draft.transcript}”</span>
            </div>
          )}

          {/* Customer & Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                {sectorCfg.partyLabel}
              </label>
              <input
                type="text"
                value={draft.customerName}
                onChange={(e) => onDraftChange({ ...draft, customerName: e.target.value })}
                className="w-full min-h-[44px] rounded-xl bg-[#0B0F17] border border-[#D4AF37]/20 px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                Phone (Optional)
              </label>
              <input
                type="tel"
                value={draft.phone}
                placeholder="98XXXXXXXX"
                onChange={(e) => onDraftChange({ ...draft, phone: e.target.value })}
                className="w-full min-h-[44px] rounded-xl bg-[#0B0F17] border border-[#D4AF37]/20 px-3 text-sm font-mono tabular-nums text-[#F8FAFC] placeholder:text-[#475569] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          {/* Advance Paid & Delivery Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                Advance Paid (₹)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={draft.advancePaid ?? 0}
                onChange={(e) => {
                  const adv = Math.max(0, Number(e.target.value) || 0);
                  const nextStatus =
                    adv > 0 && draft.totalAmount > adv ? 'Pending (Udhaar)' : draft.paymentStatus;
                  onDraftChange({ ...draft, advancePaid: adv, paymentStatus: nextStatus });
                }}
                className="w-full min-h-[44px] rounded-xl bg-[#0B0F17] border border-[#D4AF37]/20 px-3 text-sm font-mono tabular-nums text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                {sectorCfg.dateLabel}
              </label>
              <input
                type="date"
                value={draft.deliveryDate || ''}
                onChange={(e) => onDraftChange({ ...draft, deliveryDate: e.target.value })}
                className="w-full min-h-[44px] rounded-xl bg-[#0B0F17] border border-[#D4AF37]/20 px-3 text-sm font-mono text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          {/* Payment Status Segmented Control */}
          <div>
            <span className="block text-[11px] font-medium text-[#94A3B8] mb-1.5">
              Payment Status
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0B0F17] border border-[#D4AF37]/15">
              <button
                type="button"
                onClick={() => onDraftChange({ ...draft, paymentStatus: 'Paid' })}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  draft.paymentStatus === 'Paid'
                    ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                Paid
              </button>
              <button
                type="button"
                onClick={() => onDraftChange({ ...draft, paymentStatus: 'Pending (Udhaar)' })}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  draft.paymentStatus === 'Pending (Udhaar)'
                    ? 'bg-[#F59E0B]/20 text-[#F59E0B] border border-[#F59E0B]/40'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                Pending (Udhaar)
              </button>
            </div>
          </div>

          {/* Itemized Rows */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#94A3B8]">Items</span>
              <button
                type="button"
                onClick={addDraftItem}
                className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-[#F3E5AB] hover:bg-[#0B0F17] flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Item</span>
              </button>
            </div>

            <div className="space-y-2">
              {draft.items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={item.name}
                    placeholder="Item"
                    onChange={(e) => updateDraftItem(idx, { name: e.target.value })}
                    className="col-span-5 min-h-[42px] rounded-xl bg-[#0B0F17] border border-[#D4AF37]/20 px-2.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
                  />
                  <input
                    type="text"
                    value={item.qty}
                    placeholder="Qty"
                    onChange={(e) => updateDraftItem(idx, { qty: e.target.value })}
                    className="col-span-3 min-h-[42px] rounded-xl bg-[#0B0F17] border border-[#D4AF37]/20 px-2.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.price}
                    placeholder="₹"
                    onChange={(e) => updateDraftItem(idx, { price: Number(e.target.value) || 0 })}
                    className="col-span-3 min-h-[42px] rounded-xl bg-[#0B0F17] border border-[#D4AF37]/20 px-2.5 text-xs font-mono tabular-nums text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="button"
                    onClick={() => removeDraftItem(idx)}
                    aria-label="Remove item"
                    className="col-span-1 min-h-[42px] flex items-center justify-center text-[#94A3B8] hover:text-[#F59E0B] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#D4AF37]/15 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#94A3B8]">Total Amount</span>
              <span className="text-2xl font-bold font-mono tabular-nums gold-gradient-text">
                ₹{formatInr(draft.totalAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#94A3B8]">
                Advance: <strong className="text-[#10B981] font-mono">₹{formatInr(draft.advancePaid || 0)}</strong>
              </span>
              <span className="text-[#94A3B8]">
                Pending (Total - Adv):{' '}
                <strong className="text-[#F59E0B] font-mono">
                  ₹{formatInr(getPendingAmount(draft))}
                </strong>
              </span>
            </div>
          </div>

          {!validDraft && (
            <p className="text-xs text-[#F59E0B]">
              Add at least one named item with a positive ₹ amount before saving.
            </p>
          )}

          <button
            type="button"
            disabled={!validDraft || isSaving}
            onClick={onConfirmSave}
            className="w-full min-h-[48px] rounded-xl gold-gradient-bg text-[#0B0F17] font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed hover:brightness-105 transition-all cursor-pointer shadow-lg shadow-[#D4AF37]/20"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>
              {isSaving
                ? 'Saving Order...'
                : draft.editingReceiptId
                  ? `Update Order (${draft.editingReceiptId})`
                  : 'Confirm & Save Order'}
            </span>
          </button>
        </section>
      ) : lastSavedRecord ? (
        <section
          className={`lg:col-span-6 lg:col-start-7 lg:row-start-1 lg:row-span-2 obsidian-card rounded-3xl p-5 space-y-4 ${
            isOrderOverdue(lastSavedRecord.deliveryDate, lastSavedRecord.paymentStatus)
              ? 'border-red-500/60'
              : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#D4AF37]/15 pb-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#10B981]">
                <CheckCircle2 className="w-4 h-4" />
                <span>Saved · {lastSavedRecord.syncStatus}</span>
              </div>
              <p className="text-xs font-mono tabular-nums text-[#94A3B8] mt-0.5">
                {lastSavedRecord.receiptId} · {lastSavedRecord.istDateTime}
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border ${
                lastSavedRecord.paymentStatus === 'Paid'
                  ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/35'
                  : 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/35'
              }`}
            >
              {lastSavedRecord.paymentStatus === 'Paid' ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <Clock className="w-3 h-3" />
              )}
              {lastSavedRecord.paymentStatus}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-[#94A3B8]">{sectorCfg.partyLabel}</p>
              <p className="text-base font-bold text-[#F8FAFC] truncate">
                {lastSavedRecord.customerName}
              </p>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums gold-gradient-text shrink-0">
              ₹{formatInr(lastSavedRecord.totalAmount)}
            </p>
          </div>

          {(lastSavedRecord.advancePaid > 0 || lastSavedRecord.deliveryDate) && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-[#0B0F17] border border-[#D4AF37]/20 text-[#CBD5E1] font-mono">
                Adv: ₹{formatInr(lastSavedRecord.advancePaid || 0)} · Pending: ₹
                {formatInr(getPendingAmount(lastSavedRecord))}
              </span>
              {lastSavedRecord.deliveryDate && (
                <span
                  className={`px-2.5 py-1 rounded-lg border flex items-center gap-1 font-medium ${
                    isOrderOverdue(lastSavedRecord.deliveryDate, lastSavedRecord.paymentStatus)
                      ? 'bg-red-500/20 border-red-500/60 text-red-300 font-bold'
                      : 'bg-[#0B0F17] border-[#D4AF37]/20 text-[#F3E5AB]'
                  }`}
                >
                  {isOrderOverdue(lastSavedRecord.deliveryDate, lastSavedRecord.paymentStatus) ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                  ) : (
                    <Calendar className="w-3.5 h-3.5 text-[#D4AF37]" />
                  )}
                  <span>
                    {isOrderOverdue(lastSavedRecord.deliveryDate, lastSavedRecord.paymentStatus)
                      ? 'Overdue: '
                      : 'Delivery: '}
                    {formatDeliveryDate(lastSavedRecord.deliveryDate)}
                  </span>
                </span>
              )}
            </div>
          )}

          <div className="rounded-2xl bg-[#0B0F17]/75 border border-[#D4AF37]/15 divide-y divide-[#D4AF37]/10">
            {lastSavedRecord.items.map((item, idx) => (
              <div
                key={idx}
                className="px-3.5 py-2 flex items-center justify-between text-xs"
              >
                <span className="text-[#F8FAFC] font-medium">
                  {item.name} <span className="text-[#94A3B8]">({item.qty})</span>
                </span>
                <span className="font-mono tabular-nums text-[#F3E5AB]">
                  ₹{formatInr(item.price)}
                </span>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-[#94A3B8]">
            Tap Edit to update this same order without creating duplicates.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => onOpenReceipt(lastSavedRecord)}
              className="min-h-[44px] px-2.5 rounded-xl gold-gradient-bg text-[#0B0F17] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Receipt</span>
            </button>
            <button
              type="button"
              onClick={() => onReplayRecord(lastSavedRecord)}
              className="min-h-[44px] px-2.5 rounded-xl bg-[#0B0F17] border border-[#10B981]/30 text-[#10B981] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#10B981]/10 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Replay</span>
            </button>
            <button
              type="button"
              onClick={() => onEditSavedRecord(lastSavedRecord)}
              className="min-h-[44px] px-2.5 rounded-xl bg-[#0B0F17] border border-[#D4AF37]/25 text-[#F3E5AB] text-xs font-semibold flex items-center justify-center gap-1.5 hover:border-[#D4AF37]/50 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => onUndoRecord(lastSavedRecord.receiptId)}
              className="min-h-[44px] px-2.5 rounded-xl bg-[#0B0F17] border border-[#F59E0B]/30 text-[#F59E0B] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#F59E0B]/10 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
          </div>
        </section>
      ) : null}

      {/* Wispr Flow Quick-Dictate Box + Sample Chips */}
      <div className={`${showSideCard ? 'lg:col-span-6' : 'lg:col-span-8 lg:col-start-3'} space-y-5`}>
        <section className="obsidian-card rounded-2xl p-4">
          <form onSubmit={handleDictateSubmit} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="wispr-dictate-box" className="text-xs font-semibold text-[#F3E5AB]">
                Wispr Flow Quick-Dictate Box
              </label>
              <div className="flex items-center gap-2">
                {autoDictatePending && (
                  <span className="text-[11px] text-[#10B981]">Auto-processing...</span>
                )}
                {dictateText && (
                  <button
                    type="button"
                    onClick={() => setDictateText('')}
                    className="text-[11px] text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <textarea
              ref={textareaRef}
              id="wispr-dictate-box"
              rows={2}
              value={dictateText}
              onChange={(e) => handleDictateChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleDictateSubmit();
                }
              }}
              placeholder={sectorCfg.dictatePlaceholder}
              className="w-full rounded-xl bg-[#0B0F17] border border-[#D4AF37]/20 px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#D4AF37] resize-none leading-relaxed"
            />

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#94A3B8]">
                {autoMode
                  ? 'Auto-records pasted/dictated phrases or press Enter'
                  : 'Creates or updates draft'}
              </span>
              <button
                type="submit"
                disabled={!dictateText.trim() || isProcessing || isSaving}
                className="min-h-[44px] px-4 py-2 rounded-xl gold-gradient-bg text-[#0B0F17] text-xs sm:text-sm font-semibold flex items-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed hover:brightness-105 transition-all cursor-pointer whitespace-nowrap"
              >
                {isProcessing || isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>Process Dictated Text</span>
              </button>
            </div>
          </form>
        </section>

        {/* Sector Sample Voice Commands */}
        <section className="space-y-2">
          <p className="text-xs font-medium text-[#94A3B8] px-1">
            {sectorCfg.shortLabel} Sample Voice Commands
          </p>
          <div className="flex flex-col gap-2">
            {sectorCfg.sampleChips.map((chip) => (
              <button
                key={chip.shortLabel}
                type="button"
                disabled={isProcessing || isSaving}
                onClick={() => {
                  setDictateText(chip.prompt);
                  onProcessInput({ text: chip.prompt });
                }}
                className="min-h-[44px] w-full text-left px-3.5 py-2.5 rounded-xl bg-[#131A26]/90 border border-[#D4AF37]/20 hover:border-[#D4AF37]/50 hover:bg-[#131A26] text-xs text-[#F8FAFC] transition-colors flex items-center justify-between gap-2 cursor-pointer disabled:opacity-50"
              >
                <span className="leading-snug">{chip.shortLabel}</span>
                <span className="text-[11px] font-medium text-[#D4AF37] shrink-0 whitespace-nowrap">
                  Run
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
