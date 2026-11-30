import { useState } from 'react';
import { Lock, Mail, Store, Phone, QrCode, Eye, EyeOff, Loader2, ShieldCheck, ArrowRight, Briefcase } from 'lucide-react';
import { BusinessSector, OwnerProfile } from '../types';
import { getSectorConfig, SECTORS } from '../utils/sectors';

interface OwnerAuthPanelProps {
  onAuthenticated: (owner: OwnerProfile, sessionToken: string) => void;
}

const DEMO_SECTORS = SECTORS.filter((s) => Boolean(s.demoAccount));

export default function OwnerAuthPanel({ onAuthenticated }: OwnerAuthPanelProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [sector, setSector] = useState<BusinessSector>('kirana');
  const [phone, setPhone] = useState('');
  const [merchantUpiId, setMerchantUpiId] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedSectorConfig = getSectorConfig(sector);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    if (mode === 'register') {
      if (!businessName.trim()) {
        setError('Please enter your business, clinic, or shop name.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email: email.trim(), password }
          : {
              businessName: businessName.trim(),
              sector,
              email: email.trim(),
              phone: phone.trim(),
              merchantUpiId: merchantUpiId.trim() || 'bolsaathi@upi',
              password,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed.');
      }

      onAuthenticated(data.owner as OwnerProfile, String(data.sessionToken || ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDemoLogin(demoEmail: string, demoPassword: string) {
    setError(null);
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          email: demoEmail,
          password: demoPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Demo login failed.');
      }
      onAuthenticated(data.owner as OwnerProfile, String(data.sessionToken || ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F8FAFC] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-lg space-y-5">
        {/* Brand Hero */}
        <div className="text-center space-y-2.5">
          <div className="w-14 h-14 mx-auto rounded-2xl gold-gradient-bg flex items-center justify-center shadow-lg shadow-[#D4AF37]/25">
            <svg
              viewBox="0 0 24 24"
              className="w-8 h-8 text-[#0B0F17]"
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
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight gold-gradient-text">
              Bolsaathi
            </h1>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              India Runs on Voice — Multi-Sector Owner Ledger &amp; Records Vault
            </p>
          </div>
        </div>

        {/* Multi-Sector Demo Accounts Quick Access */}
        <div className="rounded-2xl bg-[#131A26]/90 border border-[#D4AF37]/40 p-3.5 space-y-2.5 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
              Sector Demo Accounts (1-Click Login)
            </p>
            <span className="text-[11px] font-mono text-[#94A3B8]">pw: demo1234</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {DEMO_SECTORS.map((sec) => {
              const demo = sec.demoAccount!;
              return (
                <button
                  key={sec.id}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleDemoLogin(demo.email, demo.password)}
                  className="text-left rounded-xl bg-[#0B0F17]/90 border border-[#D4AF37]/25 hover:border-[#D4AF37]/60 hover:bg-[#0B0F17] px-3 py-2.5 transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#F3E5AB] truncate">{sec.shortLabel}</p>
                    <p className="text-[11px] text-[#CBD5E1] truncate">{demo.businessName}</p>
                    <p className="text-[10px] font-mono text-[#94A3B8] truncate">{demo.email}</p>
                  </div>
                  <span className="px-2 py-1 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#F3E5AB] text-[11px] font-bold shrink-0">
                    Login
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Auth Card */}
        <div className="obsidian-card rounded-3xl p-5 sm:p-6 space-y-5">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 bg-[#0B0F17] border border-[#D4AF37]/20 rounded-xl p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'gold-gradient-bg text-[#0B0F17]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Owner Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'gold-gradient-bg text-[#0B0F17]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <>
                <div>
                  <label
                    htmlFor="owner-sector-select"
                    className="block text-xs font-semibold text-[#F3E5AB] mb-1"
                  >
                    Business Sector
                  </label>
                  <div className="relative">
                    <Briefcase className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="owner-sector-select"
                      value={sector}
                      onChange={(e) => setSector(e.target.value as BusinessSector)}
                      className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-[#0B0F17] border border-[#D4AF37]/25 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4AF37]"
                    >
                      {SECTORS.map((sec) => (
                        <option key={sec.id} value={sec.id}>
                          {sec.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#F3E5AB] mb-1">
                    Business / Shop / Clinic Name
                  </label>
                  <div className="relative">
                    <Store className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder={selectedSectorConfig.businessPlaceholder}
                      required
                      className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-[#0B0F17] border border-[#D4AF37]/25 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#F3E5AB] mb-1">
                Owner Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@shop.in"
                  autoComplete="email"
                  required
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-[#0B0F17] border border-[#D4AF37]/25 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#F3E5AB] mb-1">
                    Phone (Optional)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9876543210"
                      className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-[#0B0F17] border border-[#D4AF37]/25 text-xs font-mono text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#F3E5AB] mb-1">
                    UPI ID (Optional)
                  </label>
                  <div className="relative">
                    <QrCode className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={merchantUpiId}
                      onChange={(e) => setMerchantUpiId(e.target.value)}
                      placeholder="shop@upi"
                      className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-[#0B0F17] border border-[#D4AF37]/25 text-xs font-mono text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#F3E5AB] mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  className="w-full min-h-[44px] pl-9 pr-10 rounded-xl bg-[#0B0F17] border border-[#D4AF37]/25 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#D4AF37]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] flex items-center justify-center text-[#94A3B8] hover:text-[#F3E5AB] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/35 px-3 py-2.5 text-xs text-[#F3E5AB]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[48px] rounded-xl gold-gradient-bg text-[#0B0F17] font-bold text-sm flex items-center justify-center gap-2 hover:brightness-105 disabled:opacity-55 cursor-pointer shadow-lg shadow-[#D4AF37]/15"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowRight className="w-4 h-4" />
              )}
              <span>
                {isSubmitting
                  ? mode === 'login'
                    ? 'Signing In...'
                    : 'Creating Owner Account...'
                  : mode === 'login'
                    ? 'Sign In to Owner Ledger'
                    : 'Create Owner Account'}
              </span>
            </button>
          </form>

          <div className="pt-2 border-t border-[#D4AF37]/15 flex items-center gap-2 text-[11px] text-[#94A3B8]">
            <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
            <span>
              Your ledger records are saved privately in the Bolsaathi SQLite database per owner account.
            </span>
          </div>
        </div>

        <p className="text-center text-[11px] text-[#94A3B8]">
          ⚡ Built hands-free with Wispr Flow | Powered by Gemini
        </p>
      </div>
    </div>
  );
}
