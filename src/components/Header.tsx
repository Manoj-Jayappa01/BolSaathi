import { CloudOff, CloudCheck, RefreshCw, Info, Settings, LogOut } from 'lucide-react';
import { OwnerProfile, UiLanguage } from '../types';
import { getSectorConfig } from '../utils/sectors';

interface HeaderProps {
  language: UiLanguage;
  onLanguageChange: (lang: UiLanguage) => void;
  isOnline: boolean;
  queuedCount: number;
  isSyncing: boolean;
  onSyncQueue: () => void;
  onOpenInfo: () => void;
  onOpenSettings: () => void;
  owner?: OwnerProfile | null;
  onLogout?: () => void;
}

const LANGUAGES: { value: UiLanguage; short: string }[] = [
  { value: 'English', short: 'EN' },
  { value: 'हिंदी', short: 'हिंदी' },
  { value: 'मराठी', short: 'मराठी' },
];

export default function Header({
  language,
  onLanguageChange,
  isOnline,
  queuedCount,
  isSyncing,
  onSyncQueue,
  onOpenInfo,
  onOpenSettings,
  owner,
  onLogout,
}: HeaderProps) {
  return (
    <header className="no-print sticky top-0 z-30 h-14 bg-[#0B0F17]/90 backdrop-blur-xl border-b border-[#D4AF37]/20">
      <div className="max-w-5xl mx-auto h-full px-3 sm:px-5 flex items-center justify-between gap-2">
        {/* Brand Emblem + Wordmark */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg gold-gradient-bg flex items-center justify-center shadow-sm shadow-[#D4AF37]/20">
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5 text-[#0B0F17]"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M19 10v1a7 7 0 0 1-14 0v-1" />
              <path d="M12 18v4" />
              <path d="M8 22h8" />
            </svg>
          </div>
          <span className="text-base sm:text-lg font-bold tracking-tight gold-gradient-text whitespace-nowrap">
            Bolsaathi
          </span>
          {owner && (
            <span className="hidden lg:inline-block px-2 py-0.5 rounded-md bg-[#131A26] border border-[#D4AF37]/25 text-[10px] font-semibold text-[#F3E5AB] whitespace-nowrap">
              {getSectorConfig(owner.sector).shortLabel}
            </span>
          )}
        </div>

        {/* Language Switcher */}
        <div
          role="group"
          aria-label="Select Language"
          className="flex items-center bg-[#131A26] border border-[#D4AF37]/20 rounded-lg p-0.5 shrink-0"
        >
          {LANGUAGES.map((lang) => {
            const active = language === lang.value;
            return (
              <button
                key={lang.value}
                type="button"
                onClick={() => onLanguageChange(lang.value)}
                className={`px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'gold-gradient-bg text-[#0B0F17] font-semibold'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                <span className="sm:hidden">{lang.short}</span>
                <span className="hidden sm:inline">{lang.value}</span>
              </button>
            );
          })}
        </div>

        {/* Sync Indicator + Info + Settings */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={queuedCount > 0 && isOnline ? onSyncQueue : undefined}
            title={
              !isOnline
                ? 'Offline mode — records queue locally'
                : queuedCount > 0
                  ? 'Click to sync queued offline records'
                  : 'Connected and online'
            }
            className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 border transition-colors ${
              !isOnline || queuedCount > 0
                ? 'bg-[#F59E0B]/10 border-[#F59E0B]/30 text-[#F59E0B] cursor-pointer hover:bg-[#F59E0B]/15'
                : 'bg-[#10B981]/10 border-[#10B981]/25 text-[#10B981]'
            }`}
          >
            {isSyncing ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : !isOnline ? (
              <CloudOff className="w-3.5 h-3.5" />
            ) : queuedCount > 0 ? (
              <RefreshCw className="w-3.5 h-3.5" />
            ) : (
              <CloudCheck className="w-3.5 h-3.5" />
            )}
            <span className="hidden xs:inline sm:inline">
              {isSyncing
                ? 'Syncing'
                : !isOnline
                  ? queuedCount > 0
                    ? `Offline (${queuedCount})`
                    : 'Offline'
                  : queuedCount > 0
                    ? `Sync ${queuedCount}`
                    : 'Online'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenInfo}
            aria-label="How Bolsaathi Was Built"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#F3E5AB] hover:bg-[#131A26] transition-colors cursor-pointer"
          >
            <Info className="w-4.5 h-4.5" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Store and Database Settings"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#F3E5AB] hover:bg-[#131A26] transition-colors cursor-pointer"
          >
            <Settings className="w-4.5 h-4.5" />
          </button>

          {owner && onLogout && (
            <button
              type="button"
              onClick={onLogout}
              title={`Signed in as ${owner.businessName} · ${getSectorConfig(owner.sector).shortLabel} (${owner.email}) — Sign Out`}
              aria-label="Sign Out"
              className="min-h-[40px] px-2 flex items-center gap-1.5 rounded-lg text-[#94A3B8] hover:text-[#F59E0B] hover:bg-[#131A26] transition-colors cursor-pointer shrink-0"
            >
              <span className="hidden md:inline max-w-[120px] truncate text-[11px] font-medium text-[#F3E5AB]">
                {owner.businessName}
              </span>
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
