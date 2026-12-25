import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { MARKET_BY_SYMBOL } from '../shared/markets';
import type { ClosedTrade, Language } from '../types/trading';
import { downloadCsv, formatCurrency, formatDateTime, formatPrice } from '../lib/format';
import { UI_TEXT } from '../lib/i18n';
import { MarketLogo } from './MarketLogo';

interface HistoryViewProps {
  history: ClosedTrade[];
  lang: Language;
  accentColor?: string;
  accentText?: string;
  surfaceDark?: string;
  borderDark?: string;
  theme?: 'dark' | 'light';
}

export function HistoryView({
  history,
  lang,
  accentColor = '#F0B90B',
  accentText = '#0B0E14',
  surfaceDark = '#121721',
  borderDark = '#1E2633',
  theme = 'dark',
}: HistoryViewProps) {
  const t = UI_TEXT[lang];
  const [filter, setFilter] = useState<'all' | 'profit' | 'loss'>('all');
  const cardStyle =
    theme === 'dark' ? { backgroundColor: surfaceDark, borderColor: borderDark } : undefined;

  const filtered = useMemo(() => {
    return history.filter((h) => {
      if (filter === 'profit') return h.pnl > 0;
      if (filter === 'loss') return h.pnl < 0;
      return true;
    });
  }, [history, filter]);

  const handleExport = () => {
    downloadCsv(
      'nirapodtrade-demo-history.csv',
      filtered.map((h) => ({
        symbol: h.symbol,
        mode: h.mode,
        side: h.side,
        amount_usd: h.amount,
        leverage: h.leverage,
        entry_price: h.entryPrice,
        exit_price: h.exitPrice,
        pnl_usd: h.pnl,
        reason: h.reason,
        closed_at: new Date(h.closedAt).toISOString(),
      })),
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#EAECEF]">
            {t.historyTitle}
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#848E9C] mt-1">
            {t.historySubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={filtered.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-slate-300 dark:border-[#2A3446] text-xs font-semibold text-slate-800 dark:text-[#EAECEF] hover:bg-slate-100 dark:hover:bg-white/5 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          {t.exportCsv}
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        {[
          { key: 'all' as const, label: t.filterAll },
          { key: 'profit' as const, label: t.filterProfit },
          { key: 'loss' as const, label: t.filterLoss },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilter(item.key)}
            style={
              filter === item.key
                ? { backgroundColor: accentColor, color: accentText }
                : cardStyle
            }
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
              filter === item.key
                ? ''
                : 'bg-white border border-slate-200 text-slate-600 dark:text-[#848E9C]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        style={cardStyle}
        className="bg-white border border-slate-200 rounded-lg overflow-hidden"
      >
        {filtered.length === 0 ? (
          <div className="py-12 px-4 text-center text-sm text-slate-500 dark:text-[#848E9C]">
            {t.noHistory}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-500 dark:text-[#848E9C] border-b border-slate-200 dark:border-[#1E2633]">
                  <th className="text-left font-medium py-3 px-4">{t.symbol}</th>
                  <th className="text-left font-medium py-3 px-3">{t.side}</th>
                  <th className="text-right font-medium py-3 px-3">{t.marginStake}</th>
                  <th className="text-right font-medium py-3 px-3">{t.entry}</th>
                  <th className="text-right font-medium py-3 px-3">{t.exit}</th>
                  <th className="text-right font-medium py-3 px-3">{t.reason}</th>
                  <th className="text-right font-medium py-3 px-4">{t.pnl}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1A212E]">
                {filtered.map((h) => {
                  const def = MARKET_BY_SYMBOL[h.symbol];
                  const dec = def?.decimals ?? 2;
                  const pos = h.pnl >= 0;
                  return (
                    <tr key={h.id}>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <MarketLogo symbol={h.symbol} size="sm" />
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-[#EAECEF]">
                              {def?.ticker ?? h.symbol}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-[#848E9C]">
                              {formatDateTime(h.closedAt)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-slate-700 dark:text-[#C5CBD6]">
                        {h.side.toUpperCase()} {h.mode === 'cfd' ? `· ${h.leverage}x` : '· OTC'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-[#EAECEF]">
                        {formatCurrency(h.amount)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-[#A0A8B5]">
                        {formatPrice(h.entryPrice, dec)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-[#EAECEF]">
                        {formatPrice(h.exitPrice, dec)}
                      </td>
                      <td className="py-3 px-3 text-right text-slate-500 dark:text-[#848E9C]">
                        {h.reason}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          pos ? 'text-[#0ECB81]' : 'text-[#F6465D]'
                        }`}
                      >
                        {formatCurrency(h.pnl, true)} ({pos ? '+' : ''}
                        {h.pnlPct.toFixed(1)}%)
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
