import { useEffect, useState } from 'react';
import { X, Save, ShieldCheck, Database } from 'lucide-react';
import { AppSettings, BusinessSector } from '../types';
import { SECTORS } from '../utils/sectors';

interface SettingsDrawerProps {
  isOpen: boolean;
  settings: AppSettings;
  sector?: BusinessSector;
  onSave: (next: AppSettings, nextSector?: BusinessSector) => void;
  onClose: () => void;
}

export default function SettingsDrawer({
  isOpen,
  settings,
  sector = 'kirana',
  onSave,
  onClose,
}: SettingsDrawerProps) {
  const [form, setForm] = useState<AppSettings>(settings);
  const [selectedSector, setSelectedSector] = useState<BusinessSector>(sector);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    setSelectedSector(sector);
  }, [sector]);

  if (!isOpen) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave(
      {
        merchantUpiId: form.merchantUpiId.trim() || 'bolsaathi@upi',
        businessName: form.businessName.trim() || 'Bolsaathi Store',
      },
      selectedSector
    );
    onClose();
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Store & UPI Settings"
    >
      <div className="w-full max-w-md h-full bg-[#0B0F17] border-l border-[#D4AF37]/25 p-5 sm:p-6 overflow-y-auto space-y-5">
        <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#D4AF37]" />
            <h2 className="text-base font-bold gold-gradient-text">
              Store &amp; Database Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#131A26] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Built-in Database Status */}
        <div className="obsidian-card rounded-2xl p-4 space-y-2 border-[#10B981]/30">
          <div className="flex items-center gap-2 text-xs font-bold text-[#10B981]">
            <Database className="w-4 h-4" />
            <span>SQLite Database Connected</span>
          </div>
          <p className="text-[11px] text-[#CBD5E1] leading-relaxed">
            Every customer bill, phone number, item breakdown, advance, delivery date, and payment status is automatically saved in your private owner SQLite database and exported cleanly to Excel and PDF reports.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="settings-sector-select"
              className="block text-xs font-semibold text-[#F3E5AB] mb-1"
            >
              Business Sector
            </label>
            <select
              id="settings-sector-select"
              value={selectedSector}
              onChange={(e) => setSelectedSector(e.target.value as BusinessSector)}
              className="w-full min-h-[44px] rounded-xl bg-[#131A26] border border-[#D4AF37]/25 px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
            >
              {SECTORS.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#F3E5AB] mb-1">
              Business / Clinic Display Name
            </label>
            <input
              type="text"
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              placeholder="Bolsaathi Store"
              className="w-full min-h-[44px] rounded-xl bg-[#131A26] border border-[#D4AF37]/25 px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#F3E5AB] mb-1">
              Merchant UPI ID (for Receipt QR Codes)
            </label>
            <input
              type="text"
              value={form.merchantUpiId}
              onChange={(e) => setForm({ ...form, merchantUpiId: e.target.value })}
              placeholder="bolsaathi@upi"
              className="w-full min-h-[44px] rounded-xl bg-[#131A26] border border-[#D4AF37]/25 px-3 text-xs font-mono text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl gold-gradient-bg text-[#0B0F17] text-sm font-bold flex items-center justify-center gap-2 hover:brightness-105 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Settings</span>
          </button>
        </form>
      </div>
    </div>
  );
}
