import { Mic, BookOpen, BarChart3, TrendingUp } from 'lucide-react';
import { ActiveTab } from '../types';

interface BottomNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  ledgerCount: number;
}

export default function BottomNav({
  activeTab,
  onSelectTab,
  ledgerCount,
}: BottomNavProps) {
  const tabs: { id: ActiveTab; label: string; icon: typeof Mic; badge?: number }[] = [
    { id: 'voice', label: 'Voice Entry', icon: Mic },
    { id: 'ledger', label: 'Live Ledger', icon: BookOpen, badge: ledgerCount },
    { id: 'hisaab', label: 'Aaj Ka Hisaab', icon: BarChart3 },
    { id: 'insights', label: 'Insights', icon: TrendingUp },
  ];

  return (
    <nav
      aria-label="Primary Navigation"
      className="no-print fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-[#0B0F17]/95 backdrop-blur-xl border-t border-[#D4AF37]/20"
    >
      <div className="max-w-md lg:max-w-3xl mx-auto h-full grid grid-cols-4 items-center px-1 sm:px-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer relative ${
                active ? 'text-[#F3E5AB]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon className={`w-5 h-5 ${active ? 'text-[#D4AF37]' : ''}`} strokeWidth={active ? 2.3 : 1.8} />
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span className="ml-1 text-[10px] font-mono tabular-nums text-[#D4AF37]">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className={`text-[10px] sm:text-[11px] font-medium tracking-tight whitespace-nowrap ${active ? 'text-[#F3E5AB]' : ''}`}>
                {tab.label}
              </span>
              {active && (
                <span className="absolute top-0.5 w-8 h-0.5 rounded-full gold-gradient-bg" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
