import { useState } from 'react';
import { Lock, PlusCircle, RotateCcw, ShieldCheck, X } from 'lucide-react';
import type { DemoAccount, Language } from '../types/trading';
import { formatCurrency } from '../lib/format';
import { UI_TEXT } from '../lib/i18n';

interface DemoAccountModalProps {
  open: boolean;
  onClose: () => void;
  account: DemoAccount;
  equity: number;
  lang: Language;
  onTopUp: (amount: number, msg: string) => void;
  onReset: (name: string, email: string, balance: number, msg: string) => void;
  onRealLockedClick: () => void;
  accentColor?: string;
  accentText?: string;
  surfaceDark?: string;
  borderDark?: string;
  theme?: 'dark' | 'light';
}

const START_BALANCES = [1000, 10000, 50000, 100000];

export function DemoAccountModal({
  open,
  onClose,
  account,
  equity,
  lang,
  onTopUp,
  onReset,
  onRealLockedClick,
  accentColor = '#F0B90B',
  accentText = '#0B0E14',
  surfaceDark = '#121721',
  borderDark = '#1E2633',
  theme = 'dark',
}: DemoAccountModalProps) {
  const t = UI_TEXT[lang];
  const [name, setName] = useState(account.name);
  const [startBalance, setStartBalance] = useState(account.startingBalance || 10000);
  const [showCreateForm, setShowCreateForm] = useState(false);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onReset(name.trim() || 'ডেমো ট্রেডার', '', startBalance, t.demoResetDone);
    setShowCreateForm(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
      <div
        role="dialog"
        aria-modal="true"
        style={theme === 'dark' ? { backgroundColor: surfaceDark, borderColor: borderDark } : undefined}
        className="w-full max-w-lg rounded-xl bg-white border border-slate-200 overflow-hidden shadow-2xl"
      >
        <div
          style={theme === 'dark' ? { borderColor: borderDark } : undefined}
          className="flex items-center justify-between px-5 py-4 border-b border-slate-200"
        >
          <h3 className="text-base font-bold text-slate-900 dark:text-[#EAECEF]">
            {t.accountModalTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Active Demo Account vs Locked Real Account */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              style={{ borderColor: `${accentColor}99`, backgroundColor: `${accentColor}1A` }}
              className="p-4 rounded-lg border space-y-1"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: accentColor }}>
                <ShieldCheck className="w-4 h-4" />
                <span>{lang === 'bn' ? 'ডেমো একাউন্ট (সক্রিয়)' : 'Demo Account (Active)'}</span>
              </div>
              <div className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-[#EAECEF]">
                {formatCurrency(equity)}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#A0A8B5] truncate">
                {account.name} · {lang === 'bn' ? 'লগইন ছাড়াই চালু' : 'No login needed'}
              </div>
            </div>

            <button
              type="button"
              onClick={onRealLockedClick}
              className="text-left p-4 rounded-lg border border-slate-200 dark:border-[#242D3D] bg-slate-100/70 dark:bg-[#0B0E14] opacity-75 hover:opacity-95 transition-opacity space-y-1 cursor-not-allowed"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-[#848E9C]">
                <Lock className="w-4 h-4" />
                <span>{t.realLockedShort}</span>
              </div>
              <div className="font-mono text-lg font-bold text-slate-400 dark:text-[#5B6472]">
                $0.00
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#6B7482]">
                {lang === 'bn' ? 'আসল টাকা জমা/উত্তোলন বন্ধ' : 'Deposits disabled'}
              </div>
            </button>
          </div>

          {/* Safety Explanation */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2633] text-xs leading-relaxed text-slate-600 dark:text-[#A0A8B5]">
            <p className="font-semibold text-slate-900 dark:text-[#EAECEF] mb-1">
              {t.realAccountWarningTitle}
            </p>
            <p>{t.realAccountWarningBody}</p>
            <p className="mt-1.5 font-medium" style={{ color: accentColor }}>
              {lang === 'bn'
                ? 'কোনো জিমেইল বা লগইন লাগে না — সরাসরি ডেমো ট্রেডিং শুরু করুন।'
                : 'No Gmail or sign-in required — trade immediately with virtual funds.'}
            </p>
          </div>

          {!showCreateForm ? (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => onTopUp(10000, t.topUpDone)}
                style={{ backgroundColor: accentColor, color: accentText }}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-md hover:opacity-90 text-xs font-bold cursor-pointer transition-opacity"
              >
                <PlusCircle className="w-4 h-4" />
                {t.topUpDemo}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateForm(true)}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-md border border-slate-300 dark:border-[#2A3446] text-slate-800 dark:text-[#EAECEF] hover:bg-slate-100 dark:hover:bg-white/5 text-xs font-semibold cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                {t.openNewDemo}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-3 pt-2 border-t border-slate-200 dark:border-[#1E2633]">
              <div>
                <label className="block text-xs text-slate-600 dark:text-[#A0A8B5] mb-1">
                  {t.nameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-md text-xs bg-slate-100 dark:bg-[#0B0E14] text-slate-900 dark:text-[#EAECEF] border border-slate-200 dark:border-[#1E2633] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-600 dark:text-[#A0A8B5] mb-1.5">
                  {t.startBalanceLabel}
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {START_BALANCES.map((bal) => (
                    <button
                      key={bal}
                      type="button"
                      onClick={() => setStartBalance(bal)}
                      style={
                        startBalance === bal
                          ? { backgroundColor: accentColor, color: accentText }
                          : undefined
                      }
                      className={`py-2 rounded-md font-mono text-xs font-semibold tabular-nums cursor-pointer ${
                        startBalance === bal
                          ? ''
                          : 'bg-slate-100 dark:bg-[#0B0E14] text-slate-600 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      ${bal.toLocaleString('en-US')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="px-4 py-2 rounded-md text-xs font-medium text-slate-600 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-md bg-[#0ECB81] hover:bg-[#0cb874] text-[#0B0E14] text-xs font-bold cursor-pointer"
                >
                  {t.saveDemoBtn}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
