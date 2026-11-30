import { X, Mic, Sparkles, Sheet, ShieldCheck } from 'lucide-react';

interface HowBuiltModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function HowBuiltModal({ isOpen, onClose }: HowBuiltModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="How Bolsaathi Was Built"
    >
      <div className="w-full max-w-md obsidian-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-3">
          <div>
            <h2 className="text-base font-bold gold-gradient-text">How It Was Built</h2>
            <p className="text-xs text-[#94A3B8]">Scaler × Wispr Flow Hackathon Showcase</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#0B0F17] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs sm:text-sm text-[#F8FAFC] leading-relaxed">
          <div className="rounded-2xl bg-[#0B0F17]/75 border border-[#D4AF37]/15 p-3.5 flex gap-3">
            <Mic className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#F3E5AB]">1. Hands-Free Spec &amp; Dictation with Wispr Flow</p>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Architected and prompted hands-free using Wispr Flow voice dictation, plus a built-in Quick-Dictate Box so desktop judges can dictate directly with Wispr Flow.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#0B0F17]/75 border border-[#D4AF37]/15 p-3.5 flex gap-3">
            <Sparkles className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#F3E5AB]">2. Multimodal Extraction via Gemini</p>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Native audio and text pass directly through a server-side Gemini pipeline with strict JSON schema, code-switching across Hindi, Marathi, Hinglish, and Indian English, and live draft corrections.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#0B0F17]/75 border border-[#D4AF37]/15 p-3.5 flex gap-3">
            <Sheet className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#F3E5AB]">3. SQLite Database, Excel &amp; PDF Sync</p>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                All customer records save directly to your owner SQLite database, queue safely when offline, export cleanly to Excel &amp; PDF reports, and generate instant UPI QR receipts.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#0B0F17]/75 border border-[#D4AF37]/15 p-3.5 flex gap-3">
            <ShieldCheck className="w-5 h-5 text-[#F3E5AB] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#F3E5AB]">4. Built in Google AI Studio</p>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Full-stack Express + React + Tailwind TypeScript architecture with server-side Gemini calls and zero exposed API keys.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl gold-gradient-bg text-[#0B0F17] text-sm font-bold cursor-pointer"
        >
          Got It
        </button>
      </div>
    </div>
  );
}
