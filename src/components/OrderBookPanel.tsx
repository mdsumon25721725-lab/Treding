import { useMemo, useState } from 'react';
import type { MarketDefinition, MarketQuote } from '../shared/markets';
import type { Language } from '../types/trading';
import { formatPrice, formatTimeShort } from '../lib/format';
import { UI_TEXT } from '../lib/i18n';
import { MarketLogo } from './MarketLogo';

interface OrderBookPanelProps {
  market: MarketDefinition;
  quote?: MarketQuote;
  lang: Language;
  onPickPrice?: (price: number) => void;
  accentColor?: string;
  surfaceDark?: string;
  borderDark?: string;
  theme?: 'dark' | 'light';
}

function pseudo(seed: number): number {
  const x = Math.sin(seed * 91.345 + 17.13) * 47453.5453;
  return x - Math.floor(x);
}

export function OrderBookPanel({
  market,
  quote,
  lang,
  onPickPrice,
  accentColor = '#F0B90B',
  surfaceDark = '#121721',
  borderDark = '#1E2633',
  theme = 'dark',
}: OrderBookPanelProps) {
  const t = UI_TEXT[lang];
  const [subTab, setSubTab] = useState<'book' | 'trades'>('book');
  const mid = quote?.price ?? market.referencePrice;
  const tickStep = Math.pow(10, -market.decimals) * (mid > 1000 ? 18 : mid > 10 ? 5 : 2);
  const pulseBucket = Math.floor((quote?.updatedAt ?? Date.now()) / 1200) + Math.round(mid * 1000);

  const { asks, bids, spread, spreadPct, maxAskCum, maxBidCum, trades } = useMemo(() => {
    const askRows: Array<{ price: number; size: number; cum: number }> = [];
    const bidRows: Array<{ price: number; size: number; cum: number }> = [];
    let aCum = 0;
    let bCum = 0;

    for (let i = 1; i <= 7; i++) {
      const aPrice = mid + tickStep * i;
      const aSize = Number((0.18 + pseudo(pulseBucket + i * 3.1) * 2.9).toFixed(market.decimals > 2 ? 2 : 3));
      aCum += aSize;
      askRows.push({ price: aPrice, size: aSize, cum: aCum });

      const bPrice = Math.max(tickStep, mid - tickStep * i);
      const bSize = Number((0.18 + pseudo(pulseBucket + i * 7.7 + 9) * 2.9).toFixed(market.decimals > 2 ? 2 : 3));
      bCum += bSize;
      bidRows.push({ price: bPrice, size: bSize, cum: bCum });
    }

    const bestAsk = askRows[0].price;
    const bestBid = bidRows[0].price;
    const sp = Math.max(0, bestAsk - bestBid);
    const spPct = mid > 0 ? (sp / mid) * 100 : 0;

    const now = Date.now();
    const recentList = Array.from({ length: 12 }, (_, idx) => {
      const isBuy = pseudo(pulseBucket + idx * 5.3) > 0.46;
      const drift = (pseudo(pulseBucket + idx * 2.9 + 1) - 0.5) * tickStep * 3.2;
      return {
        id: idx,
        price: Math.max(tickStep, mid + drift),
        size: Number((0.08 + pseudo(pulseBucket + idx * 11.4) * 1.9).toFixed(3)),
        isBuy,
        time: now - idx * 2400,
      };
    });

    return {
      asks: askRows.reverse(), // highest ask on top
      bids: bidRows,
      spread: sp,
      spreadPct: spPct,
      maxAskCum: aCum,
      maxBidCum: bCum,
      trades: recentList,
    };
  }, [mid, tickStep, pulseBucket, market.decimals]);

  const positive = (quote?.changePct ?? 0) >= 0;

  const cardStyle =
    theme === 'dark' ? { backgroundColor: surfaceDark, borderColor: borderDark } : undefined;

  return (
    <section
      style={cardStyle}
      className="flex flex-col bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      <div
        style={theme === 'dark' ? { borderColor: borderDark } : undefined}
        className="flex items-center justify-between px-3 border-b border-slate-200"
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSubTab('book')}
            style={
              subTab === 'book'
                ? { borderBottomColor: accentColor, color: accentColor }
                : undefined
            }
            className={`py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'book'
                ? ''
                : 'border-transparent text-slate-500 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-[#EAECEF]'
            }`}
          >
            {t.orderBook}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('trades')}
            style={
              subTab === 'trades'
                ? { borderBottomColor: accentColor, color: accentColor }
                : undefined
            }
            className={`py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'trades'
                ? ''
                : 'border-transparent text-slate-500 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-[#EAECEF]'
            }`}
          >
            {t.recentTrades}
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-[#848E9C]">
          <MarketLogo symbol={market.symbol} size="sm" />
          <span className="hidden sm:inline">{market.ticker}</span>
        </div>
      </div>

      {subTab === 'book' ? (
        <div className="p-2.5 text-[11px] font-mono tabular-nums space-y-1">
          <div className="grid grid-cols-3 px-1.5 pb-1 text-slate-500 dark:text-[#848E9C] font-sans">
            <span>{t.priceCol}</span>
            <span className="text-right">{t.sizeCol}</span>
            <span className="text-right">Total</span>
          </div>

          {/* Ask Ladder (Sells) */}
          <div className="space-y-0.5">
            {asks.map((row, idx) => {
              const widthPct = Math.min(100, (row.cum / maxAskCum) * 100);
              return (
                <button
                  key={`a-${idx}`}
                  type="button"
                  onClick={() => onPickPrice?.(Number(row.price.toFixed(market.decimals)))}
                  className="relative w-full grid grid-cols-3 px-1.5 py-0.5 rounded-xs overflow-hidden text-left hover:bg-[#F6465D]/15 cursor-pointer"
                >
                  <span
                    className="absolute inset-y-0 right-0 bg-[#F6465D]/12 pointer-events-none"
                    style={{ width: `${widthPct}%` }}
                    aria-hidden="true"
                  />
                  <span className="relative text-[#F6465D] font-medium">
                    {formatPrice(row.price, market.decimals)}
                  </span>
                  <span className="relative text-right text-slate-700 dark:text-[#C5CBD6]">
                    {row.size.toFixed(2)}
                  </span>
                  <span className="relative text-right text-slate-500 dark:text-[#848E9C]">
                    {row.cum.toFixed(2)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Spread Mid Bar */}
          <div className="flex items-center justify-between px-2 py-1.5 my-1 rounded bg-slate-100 dark:bg-[#0B0E14]">
            <span className={`text-xs font-bold ${positive ? 'text-[#0ECB81]' : 'text-[#F6465D]'}`}>
              {formatPrice(mid, market.decimals)} {positive ? '▲' : '▼'}
            </span>
            <span className="text-[10px] text-slate-500 dark:text-[#848E9C]">
              {t.spread}: {formatPrice(spread, market.decimals)} ({spreadPct.toFixed(3)}%)
            </span>
          </div>

          {/* Bid Ladder (Buys) */}
          <div className="space-y-0.5">
            {bids.map((row, idx) => {
              const widthPct = Math.min(100, (row.cum / maxBidCum) * 100);
              return (
                <button
                  key={`b-${idx}`}
                  type="button"
                  onClick={() => onPickPrice?.(Number(row.price.toFixed(market.decimals)))}
                  className="relative w-full grid grid-cols-3 px-1.5 py-0.5 rounded-xs overflow-hidden text-left hover:bg-[#0ECB81]/15 cursor-pointer"
                >
                  <span
                    className="absolute inset-y-0 right-0 bg-[#0ECB81]/12 pointer-events-none"
                    style={{ width: `${widthPct}%` }}
                    aria-hidden="true"
                  />
                  <span className="relative text-[#0ECB81] font-medium">
                    {formatPrice(row.price, market.decimals)}
                  </span>
                  <span className="relative text-right text-slate-700 dark:text-[#C5CBD6]">
                    {row.size.toFixed(2)}
                  </span>
                  <span className="relative text-right text-slate-500 dark:text-[#848E9C]">
                    {row.cum.toFixed(2)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="p-2.5 text-[11px] font-mono tabular-nums space-y-0.5 max-h-[285px] overflow-y-auto">
          <div className="grid grid-cols-3 px-1.5 pb-1 text-slate-500 dark:text-[#848E9C] font-sans">
            <span>{t.priceCol}</span>
            <span className="text-right">{t.sizeCol}</span>
            <span className="text-right">Time</span>
          </div>
          {trades.map((tr) => (
            <div key={tr.id} className="grid grid-cols-3 px-1.5 py-0.5">
              <span className={tr.isBuy ? 'text-[#0ECB81]' : 'text-[#F6465D]'}>
                {formatPrice(tr.price, market.decimals)}
              </span>
              <span className="text-right text-slate-700 dark:text-[#C5CBD6]">
                {tr.size.toFixed(3)}
              </span>
              <span className="text-right text-slate-500 dark:text-[#848E9C]">
                {formatTimeShort(tr.time)}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
