import { useMemo, useState } from 'react';
import { Search, Star } from 'lucide-react';
import {
  CATEGORY_LABELS,
  MARKETS,
  type MarketCategory,
  type MarketQuote,
} from '../shared/markets';
import type { Language } from '../types/trading';
import { formatPrice } from '../lib/format';
import { UI_TEXT } from '../lib/i18n';
import { MarketLogo } from './MarketLogo';

interface MarketListProps {
  selectedSymbol: string;
  onSelect: (symbol: string) => void;
  quotesMap: Record<string, MarketQuote>;
  watchlist: string[];
  onToggleWatchlist: (symbol: string) => void;
  lang: Language;
  defaultCategory?: 'all' | MarketCategory;
  preferredOrder?: MarketCategory[];
  accentColor?: string;
  accentText?: string;
  surfaceDark?: string;
  borderDark?: string;
  theme?: 'dark' | 'light';
}

export function MarketList({
  selectedSymbol,
  onSelect,
  quotesMap,
  watchlist,
  onToggleWatchlist,
  lang,
  defaultCategory = 'all',
  preferredOrder,
  accentColor = '#F0B90B',
  accentText = '#0B0E14',
  surfaceDark = '#121721',
  borderDark = '#1E2633',
  theme = 'dark',
}: MarketListProps) {
  const t = UI_TEXT[lang];
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | 'watch' | MarketCategory>(defaultCategory);

  const orderedTabs = useMemo(() => {
    const order = preferredOrder?.length ? preferredOrder : (['crypto', 'commodities', 'forex', 'otc', 'stocks'] as MarketCategory[]);
    return ['all', 'watch', ...order] as Array<'all' | 'watch' | MarketCategory>;
  }, [preferredOrder]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const order = preferredOrder?.length ? preferredOrder : (['crypto', 'commodities', 'forex', 'otc', 'stocks'] as MarketCategory[]);
    return MARKETS.filter((m) => {
      if (category === 'watch' && !watchlist.includes(m.symbol)) return false;
      if (category !== 'all' && category !== 'watch' && m.category !== category) return false;
      if (!q) return true;
      return (
        m.ticker.toLowerCase().includes(q) ||
        m.symbol.toLowerCase().includes(q) ||
        m.nameEn.toLowerCase().includes(q) ||
        m.nameBn.toLowerCase().includes(q)
      );
    }).sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category));
  }, [query, category, watchlist, preferredOrder]);

  const cardStyle =
    theme === 'dark' ? { backgroundColor: surfaceDark, borderColor: borderDark } : undefined;

  return (
    <aside
      style={cardStyle}
      className="flex flex-col bg-white border border-slate-200 rounded-lg overflow-hidden h-[460px] lg:h-[calc(100vh-112px)] lg:sticky lg:top-[76px]"
    >
      <div
        style={theme === 'dark' ? { borderColor: borderDark } : undefined}
        className="p-3 border-b border-slate-200 space-y-2.5"
      >
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchMarket}
            className="w-full pl-8 pr-3 py-2 text-xs rounded-md bg-slate-100 dark:bg-[#0B0E14] text-slate-900 dark:text-[#EAECEF] placeholder:text-slate-400 dark:placeholder:text-[#636C79] border border-transparent focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
          {orderedTabs.map((cat) => {
            const label =
              cat === 'watch'
                ? lang === 'bn'
                  ? '★ প্রিয়'
                  : '★ Watch'
                : CATEGORY_LABELS[cat][lang];
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                style={active ? { backgroundColor: accentColor, color: accentText } : undefined}
                className={`px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? ''
                    : 'text-slate-600 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-[#EAECEF]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1A212E]">
        {filtered.map((m) => {
          const quote = quotesMap[m.symbol];
          const isSelected = m.symbol === selectedSymbol;
          const isFav = watchlist.includes(m.symbol);
          const positive = (quote?.changePct ?? 0) >= 0;

          return (
            <div
              key={m.symbol}
              onClick={() => onSelect(m.symbol)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(m.symbol);
                }
              }}
              style={isSelected ? { backgroundColor: `${accentColor}1C` } : undefined}
              className={`flex items-center justify-between gap-2 px-3 py-2.5 cursor-pointer transition-colors ${
                isSelected ? '' : 'hover:bg-slate-50 dark:hover:bg-white/[0.025]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleWatchlist(m.symbol);
                  }}
                  aria-label="Toggle watchlist"
                  className="text-slate-400 shrink-0 cursor-pointer"
                >
                  <Star
                    className="w-3.5 h-3.5"
                    style={isFav ? { fill: accentColor, color: accentColor } : undefined}
                  />
                </button>
                <MarketLogo symbol={m.symbol} size="sm" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-[#EAECEF] truncate">
                    {m.ticker}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#848E9C] truncate">
                    {lang === 'bn' ? m.nameBn : m.nameEn}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-[#EAECEF]">
                  {quote ? formatPrice(quote.price, m.decimals) : '—'}
                </div>
                <div
                  className={`font-mono text-[11px] tabular-nums ${
                    positive ? 'text-[#0ECB81]' : 'text-[#F6465D]'
                  }`}
                >
                  {quote ? `${positive ? '▲ +' : '▼ '}${Math.abs(quote.changePct).toFixed(2)}%` : '—'}
                </div>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-[#848E9C]">
            {lang === 'bn' ? 'কোনো মার্কেট পাওয়া যায়নি' : 'No matching markets'}
          </div>
        )}
      </div>
    </aside>
  );
}
