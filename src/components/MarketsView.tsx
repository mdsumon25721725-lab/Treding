import { useMemo, useState } from 'react';
import { Search, Star } from 'lucide-react';
import {
  CATEGORY_LABELS,
  MARKETS,
  type MarketCategory,
  type MarketQuote,
} from '../shared/markets';
import type { Language } from '../types/trading';
import { formatCompactVolume, formatPrice, getSourceLabel } from '../lib/format';
import { UI_TEXT } from '../lib/i18n';
import { MarketLogo } from './MarketLogo';
import { Sparkline } from './Sparkline';

interface MarketsViewProps {
  quotesMap: Record<string, MarketQuote>;
  watchlist: string[];
  onToggleWatchlist: (symbol: string) => void;
  onTradeSymbol: (symbol: string) => void;
  lang: Language;
  defaultCategory?: 'all' | MarketCategory;
  preferredOrder?: MarketCategory[];
  accentColor?: string;
  accentText?: string;
  surfaceDark?: string;
  borderDark?: string;
  theme?: 'dark' | 'light';
}

const CAT_LIST: Array<'all' | MarketCategory> = [
  'all',
  'crypto',
  'commodities',
  'forex',
  'otc',
  'stocks',
];

export function MarketsView({
  quotesMap,
  watchlist,
  onToggleWatchlist,
  onTradeSymbol,
  lang,
  defaultCategory = 'all',
  preferredOrder,
  accentColor = '#F0B90B',
  accentText = '#0B0E14',
  surfaceDark = '#121721',
  borderDark = '#1E2633',
  theme = 'dark',
}: MarketsViewProps) {
  const t = UI_TEXT[lang];
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | MarketCategory>(defaultCategory);

  const orderedCats = useMemo(() => {
    if (!preferredOrder?.length) return CAT_LIST;
    return ['all' as const, ...preferredOrder];
  }, [preferredOrder]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const orderRank = (cat: MarketCategory) => {
      if (!preferredOrder?.length) return 0;
      const idx = preferredOrder.indexOf(cat);
      return idx === -1 ? 99 : idx;
    };
    return MARKETS.filter((m) => {
      if (category !== 'all' && m.category !== category) return false;
      if (!q) return true;
      return (
        m.ticker.toLowerCase().includes(q) ||
        m.nameEn.toLowerCase().includes(q) ||
        m.nameBn.toLowerCase().includes(q)
      );
    }).sort((a, b) => orderRank(a.category) - orderRank(b.category));
  }, [query, category, preferredOrder]);

  const cardStyle =
    theme === 'dark' ? { backgroundColor: surfaceDark, borderColor: borderDark } : undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#EAECEF]">
            {t.allMarketsTitle}
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#848E9C] mt-1">
            {t.allMarketsSubtitle}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchMarket}
            style={cardStyle}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-md bg-white border border-slate-200 text-slate-900 dark:text-[#EAECEF] focus:outline-none"
          />
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {orderedCats.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            style={
              category === cat
                ? { backgroundColor: accentColor, color: accentText }
                : cardStyle
            }
            className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              category === cat
                ? ''
                : 'bg-white border border-slate-200 text-slate-600 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-[#EAECEF]'
            }`}
          >
            {CATEGORY_LABELS[cat][lang]}
          </button>
        ))}
      </div>

      {/* Full market directory table */}
      <div
        style={cardStyle}
        className="bg-white border border-slate-200 rounded-lg overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-slate-500 dark:text-[#848E9C] border-b border-slate-200 dark:border-[#1E2633]">
                <th className="text-left font-medium py-3 px-4">{t.symbol}</th>
                <th className="text-right font-medium py-3 px-3">{t.current}</th>
                <th className="text-right font-medium py-3 px-3">{t.change24h}</th>
                <th className="hidden md:table-cell text-right font-medium py-3 px-3">{t.high24h} / {t.low24h}</th>
                <th className="hidden lg:table-cell text-right font-medium py-3 px-3">{t.volume24h}</th>
                <th className="hidden sm:table-cell text-center font-medium py-3 px-3">{t.trend7d}</th>
                <th className="text-right font-medium py-3 px-3">{t.leverage}</th>
                <th className="text-right font-medium py-3 px-4">{t.action}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1A212E]">
              {rows.map((m) => {
                const q = quotesMap[m.symbol];
                const positive = (q?.changePct ?? 0) >= 0;
                const fav = watchlist.includes(m.symbol);

                return (
                  <tr
                    key={m.symbol}
                    onClick={() => onTradeSymbol(m.symbol)}
                    className="hover:bg-slate-50 dark:hover:bg-white/[0.025] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleWatchlist(m.symbol);
                          }}
                          className="text-slate-400 cursor-pointer"
                          aria-label="Favorite"
                        >
                          <Star
                            className="w-3.5 h-3.5"
                            style={fav ? { fill: accentColor, color: accentColor } : undefined}
                          />
                        </button>
                        <MarketLogo symbol={m.symbol} size="md" />
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-[#EAECEF] whitespace-nowrap">
                            {m.ticker}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-[#848E9C] whitespace-nowrap">
                            {lang === 'bn' ? m.nameBn : m.nameEn}
                            {q && (
                              <>
                                {' · '}
                                <span>{getSourceLabel(q.source, lang)}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-[#EAECEF] whitespace-nowrap">
                      {q ? formatPrice(q.price, m.decimals) : '—'}
                    </td>

                    <td
                      className={`py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        positive ? 'text-[#0ECB81]' : 'text-[#F6465D]'
                      }`}
                    >
                      {q ? `${positive ? '▲ +' : '▼ '}${Math.abs(q.changePct).toFixed(2)}%` : '—'}
                    </td>

                    <td className="hidden md:table-cell py-3 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-[#848E9C] whitespace-nowrap">
                      {q ? `${formatPrice(q.high24h, m.decimals)} / ${formatPrice(q.low24h, m.decimals)}` : '—'}
                    </td>

                    <td className="hidden lg:table-cell py-3 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-[#848E9C] whitespace-nowrap">
                      {q ? formatCompactVolume(q.volume24h) : '—'}
                    </td>

                    <td className="hidden sm:table-cell py-3 px-3">
                      <div className="flex justify-center">
                        <Sparkline data={q?.sparkline ?? []} positive={positive} />
                      </div>
                    </td>

                    <td
                      className="py-3 px-3 text-right font-mono font-semibold tabular-nums"
                      style={{ color: accentColor }}
                    >
                      {m.maxLeverage}x
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTradeSymbol(m.symbol);
                        }}
                        style={{ backgroundColor: accentColor, color: accentText }}
                        className="px-3 py-1.5 rounded-md font-semibold transition-opacity hover:opacity-90 cursor-pointer"
                      >
                        {t.tradeNow}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
