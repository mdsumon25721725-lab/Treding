import { ArrowRight, ShieldCheck } from 'lucide-react';
import { PLATFORM_MODELS, type PlatformId, type PlatformModel } from '../shared/platforms';
import { MARKETS, type MarketQuote } from '../shared/markets';
import type { Language } from '../types/trading';
import { formatPrice } from '../lib/format';

interface PlatformLauncherProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  onSelectPlatform: (id: PlatformId) => void;
  currentPlatformId?: PlatformId | null;
  quotesMap: Record<string, MarketQuote>;
  onClose?: () => void;
}

function PlatformGlyph({ id, accent, ink }: { id: PlatformId; accent: string; ink: string }) {
  return (
    <div
      className="w-11 h-11 rounded-xl flex items-center justify-center font-mono font-bold text-base shrink-0 shadow-sm"
      style={{ backgroundColor: accent, color: ink }}
      aria-hidden="true"
    >
      {id === 'quotex' && 'QX'}
      {id === 'binance' && 'BN'}
      {id === 'exness' && 'EX'}
      {id === 'deriv' && 'DV'}
      {id === 'all' && 'ALL'}
    </div>
  );
}

export function PlatformLauncher({
  lang,
  onChangeLang,
  onSelectPlatform,
  currentPlatformId,
  quotesMap,
  onClose,
}: PlatformLauncherProps) {
  const countForModel = (model: PlatformModel) => {
    if (model.defaultCategory === 'all') return MARKETS.length;
    return MARKETS.filter((m) => m.category === model.defaultCategory).length;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] dark:bg-[#0B0E14] text-slate-900 dark:text-[#EAECEF]">
      {/* Minimal clean header */}
      <header className="border-b border-slate-200 dark:border-[#1E2633] bg-white/95 dark:bg-[#0E131B]/95">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <span className="text-lg font-bold tracking-tight whitespace-nowrap">
            NirapodTrade
          </span>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center rounded-md border border-slate-200 dark:border-[#1E2633] overflow-hidden">
              <button
                type="button"
                onClick={() => onChangeLang('bn')}
                className={`px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  lang === 'bn'
                    ? 'bg-slate-900 text-white dark:bg-[#F0B90B] dark:text-[#0B0E14]'
                    : 'text-slate-500 dark:text-[#848E9C]'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  lang === 'en'
                    ? 'bg-slate-900 text-white dark:bg-[#F0B90B] dark:text-[#0B0E14]'
                    : 'text-slate-500 dark:text-[#848E9C]'
                }`}
              >
                EN
              </button>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-[#2A3446] text-xs font-semibold hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
              >
                {lang === 'bn' ? 'ফিরে যান' : 'Back'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Selector */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8 sm:py-12 space-y-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B48A04] dark:text-[#F0B90B]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {lang === 'bn'
                ? 'কোনো জিমেইল বা লগইন নেই · শুধুমাত্র ঝুঁকিমুক্ত ডেমো'
                : 'No Gmail or Login · Risk-Free Demo Only'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-[#EAECEF]">
            {lang === 'bn'
              ? 'কোন ট্রেডিং মডেলে ঢুকতে চান?'
              : 'Choose Your Trading Platform Model'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#848E9C]">
            {lang === 'bn'
              ? 'যে মডেল নির্বাচন করবেন, সেই অনুযায়ী মার্কেট তালিকা, রঙ ও চার্ট-ট্রেড লেআউট চালু হবে। যেকোনো সময় পরিবর্তন করতে পারবেন।'
              : 'Each workspace loads its matching market priority, color accent, and compact chart-and-trade layout. Switch anytime.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {PLATFORM_MODELS.map((model) => {
            const q = quotesMap[model.defaultSymbol];
            const marketCount = countForModel(model);
            const active = currentPlatformId === model.id;

            return (
              <button
                key={model.id}
                type="button"
                onClick={() => onSelectPlatform(model.id)}
                className={`group text-left p-5 rounded-xl bg-white dark:bg-[#121721] border transition-all cursor-pointer flex flex-col justify-between gap-4 hover:-translate-y-0.5 ${
                  active
                    ? 'border-[#F0B90B] ring-1 ring-[#F0B90B]/40'
                    : 'border-slate-200 dark:border-[#1E2633] hover:border-slate-300 dark:hover:border-[#323E54]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <PlatformGlyph id={model.id} accent={model.accent} ink={model.accentText} />
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-[#848E9C]">
                      {marketCount} {lang === 'bn' ? 'মার্কেট' : 'markets'}
                    </span>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-[#EAECEF]">
                      {lang === 'bn' ? model.nameBn : model.nameEn}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-[#848E9C] mt-1 leading-relaxed">
                      {lang === 'bn' ? model.subtitleBn : model.subtitleEn}
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-[#1E2633]">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-600 dark:text-[#A0A8B5]">
                    <span>{model.defaultSymbol.replace('_', ' ')}</span>
                    {q ? (
                      <span className={q.changePct >= 0 ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>
                        {formatPrice(q.price, q.price > 100 ? 2 : q.price > 2 ? 3 : 5)}{' '}
                        ({q.changePct >= 0 ? '+' : ''}
                        {q.changePct.toFixed(2)}%)
                      </span>
                    ) : (
                      <span>{lang === 'bn' ? 'লাইভ' : 'Live'}</span>
                    )}
                  </div>

                  <div
                    className="w-full py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-between"
                    style={{ backgroundColor: model.accent, color: model.accentText }}
                  >
                    <span>
                      {lang === 'bn'
                        ? `${model.shortName} মডেলে ঢুকুন`
                        : `Enter ${model.shortName} Mode`}
                    </span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-slate-500 dark:text-[#6B7482] pt-2">
          {lang === 'bn'
            ? 'সকল মডেলই নিজস্ব ডেমো সিমুলেটর ইন্টারফেস (আসল কোম্পানির অফিসিয়াল অ্যাপ নয়)। রিয়েল লাইভ মার্কেট ডেটা দিয়ে ঝুঁকিমুক্ত প্র্যাকটিসের জন্য তৈরি।'
            : 'All modes are demo simulator interfaces for practicing against live market prices. Not affiliated with or connected to real brokerage accounts.'}
        </p>
      </main>
    </div>
  );
}
