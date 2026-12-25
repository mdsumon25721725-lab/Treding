import { MARKET_BY_SYMBOL, type MarketQuote } from '../shared/markets';
import { formatPrice } from '../lib/format';
import { MarketLogo } from './MarketLogo';

interface QuickMarketStripProps {
  selectedSymbol: string;
  onSelect: (symbol: string) => void;
  quotesMap: Record<string, MarketQuote>;
  featuredSymbols?: string[];
  accentColor?: string;
  surfaceDark?: string;
  borderDark?: string;
  theme?: 'dark' | 'light';
}

const DEFAULT_FEATURED = [
  'BTCUSDT',
  'ETHUSDT',
  'XAUUSD',
  'PAXGUSDT',
  'EURUSD',
  'USDBDT',
  'EURUSD_OTC',
  'AAPL',
];

export function QuickMarketStrip({
  selectedSymbol,
  onSelect,
  quotesMap,
  featuredSymbols,
  accentColor = '#F0B90B',
  surfaceDark = '#121721',
  borderDark = '#1E2633',
  theme = 'dark',
}: QuickMarketStripProps) {
  const list = featuredSymbols?.length ? featuredSymbols : DEFAULT_FEATURED;

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 mb-2">
      {list.map((sym) => {
        const m = MARKET_BY_SYMBOL[sym];
        if (!m) return null;
        const q = quotesMap[sym];
        const positive = (q?.changePct ?? 0) >= 0;
        const active = sym === selectedSymbol;

        return (
          <button
            key={sym}
            type="button"
            onClick={() => onSelect(sym)}
            style={
              active
                ? { borderColor: accentColor, backgroundColor: `${accentColor}1E` }
                : theme === 'dark'
                  ? { backgroundColor: surfaceDark, borderColor: borderDark }
                  : undefined
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'text-slate-900 dark:text-[#EAECEF]'
                : 'bg-white border-slate-200 text-slate-700 dark:text-[#C5CBD6] hover:border-slate-300 dark:hover:border-white/25'
            }`}
          >
            <MarketLogo symbol={sym} size="sm" />
            <span className="font-semibold text-[11px] sm:text-xs">{m.ticker}</span>
            <span className="font-mono tabular-nums text-[11px] sm:text-xs text-slate-900 dark:text-[#EAECEF]">
              {q ? formatPrice(q.price, m.decimals) : '—'}
            </span>
            {q && (
              <span
                className={`font-mono text-[10px] tabular-nums hidden sm:inline ${
                  positive ? 'text-[#0ECB81]' : 'text-[#F6465D]'
                }`}
              >
                {positive ? '+' : ''}
                {q.changePct.toFixed(2)}%
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
