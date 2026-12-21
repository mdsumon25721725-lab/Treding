import { MARKET_BY_SYMBOL, type MarketQuote } from '../shared/markets';
import { formatPrice } from '../lib/format';
import { MarketLogo } from './MarketLogo';

interface QuickMarketStripProps {
  selectedSymbol: string;
  onSelect: (symbol: string) => void;
  quotesMap: Record<string, MarketQuote>;
}

const FEATURED_SYMBOLS = [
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
}: QuickMarketStripProps) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 mb-3">
      {FEATURED_SYMBOLS.map((sym) => {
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
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'bg-[#F0B90B]/12 border-[#F0B90B]/60 text-slate-900 dark:text-[#EAECEF]'
                : 'bg-white dark:bg-[#121721] border-slate-200 dark:border-[#1E2633] text-slate-700 dark:text-[#C5CBD6] hover:border-slate-300 dark:hover:border-[#2C374A]'
            }`}
          >
            <MarketLogo symbol={sym} size="sm" />
            <span className="font-semibold">{m.ticker}</span>
            <span className="font-mono tabular-nums text-slate-900 dark:text-[#EAECEF]">
              {q ? formatPrice(q.price, m.decimals) : '—'}
            </span>
            {q && (
              <span
                className={`font-mono text-[11px] tabular-nums ${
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
