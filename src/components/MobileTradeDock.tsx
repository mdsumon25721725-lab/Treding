import { useState } from 'react';
import { Minus, Plus, SlidersHorizontal } from 'lucide-react';
import type { MarketDefinition, MarketQuote } from '../shared/markets';
import type { Language, ThemeMode } from '../types/trading';
import { formatCurrency, formatPrice } from '../lib/format';
import { UI_TEXT } from '../lib/i18n';

interface MobileTradeDockProps {
  market: MarketDefinition;
  quote?: MarketQuote;
  cashBalance: number;
  lang: Language;
  theme: ThemeMode;
  defaultLeverage: number;
  accentColor?: string;
  accentText?: string;
  surfaceDark?: string;
  borderDark?: string;
  onMarketOrder: (params: {
    symbol: string;
    side: 'long' | 'short';
    margin: number;
    leverage: number;
    stopLoss: number | null;
    takeProfit: number | null;
    successMsg: string;
    errorInsufficient: string;
    errorInvalid: string;
  }) => boolean;
  onLimitOrder: (params: {
    symbol: string;
    side: 'long' | 'short';
    margin: number;
    leverage: number;
    triggerPrice: number;
    stopLoss: number | null;
    takeProfit: number | null;
    successMsg: string;
    errorInsufficient: string;
    errorInvalid: string;
  }) => boolean;
}

const LEVERAGES = [1, 2, 5, 10, 20];

export function MobileTradeDock({
  market,
  quote,
  cashBalance,
  lang,
  theme,
  defaultLeverage,
  accentColor = '#F0B90B',
  surfaceDark = '#121721',
  borderDark = '#1E2633',
  onMarketOrder,
  onLimitOrder,
}: MobileTradeDockProps) {
  const t = UI_TEXT[lang];
  const [amount, setAmount] = useState<number>(market.defaultOrderAmount);
  const [leverage, setLeverage] = useState<number>(Math.min(defaultLeverage, market.maxLeverage));
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [orderType, setOrderType] = useState<'market' | 'limit'>('market');
  const [triggerStr, setTriggerStr] = useState('');
  const [slStr, setSlStr] = useState('');
  const [tpStr, setTpStr] = useState('');

  const livePrice = quote?.price ?? market.referencePrice;
  const spreadHalf = Math.pow(10, -market.decimals) * (livePrice > 1000 ? 6 : 1);
  const bidPrice = Math.max(0, livePrice - spreadHalf);
  const askPrice = livePrice + spreadHalf;
  const effLeverage = Math.min(leverage, market.maxLeverage);
  const allowedLevs = LEVERAGES.filter((l) => l <= market.maxLeverage);

  const adjustAmount = (delta: number) => {
    setAmount((prev) => Math.max(10, Math.round(prev + delta)));
  };

  const applyRr = (side: 'long' | 'short', mult = 2) => {
    const base = orderType === 'limit' && Number(triggerStr) > 0 ? Number(triggerStr) : livePrice;
    const risk = base * 0.008;
    const sl = side === 'long' ? base - risk : base + risk;
    const tp = side === 'long' ? base + risk * mult : base - risk * mult;
    setSlStr(sl.toFixed(market.decimals));
    setTpStr(tp.toFixed(market.decimals));
  };

  const execute = (side: 'long' | 'short') => {
    const slNum = slStr.trim() ? Number(slStr) : null;
    const tpNum = tpStr.trim() ? Number(tpStr) : null;

    if (orderType === 'limit' && Number(triggerStr) > 0) {
      onLimitOrder({
        symbol: market.symbol,
        side,
        margin: amount,
        leverage: effLeverage,
        triggerPrice: Number(triggerStr),
        stopLoss: slNum && Number.isFinite(slNum) ? slNum : null,
        takeProfit: tpNum && Number.isFinite(tpNum) ? tpNum : null,
        successMsg: t.limitPlaced,
        errorInsufficient: t.insufficientBalance,
        errorInvalid: t.invalidAmount,
      });
    } else {
      onMarketOrder({
        symbol: market.symbol,
        side,
        margin: amount,
        leverage: effLeverage,
        stopLoss: slNum && Number.isFinite(slNum) ? slNum : null,
        takeProfit: tpNum && Number.isFinite(tpNum) ? tpNum : null,
        successMsg: t.orderPlaced,
        errorInsufficient: t.insufficientBalance,
        errorInvalid: t.invalidAmount,
      });
    }
  };

  const cardStyle =
    theme === 'dark' ? { backgroundColor: surfaceDark, borderColor: borderDark } : undefined;

  return (
    <section
      style={cardStyle}
      className="lg:hidden bg-white border border-slate-200 rounded-lg p-3 space-y-2.5"
    >
      {/* Row 1: Amount Stepper + Quick SL/TP Toggle (zero horizontal clipping) */}
      <div className="flex items-center justify-between gap-2">
        <div
          style={theme === 'dark' ? { borderColor: borderDark } : undefined}
          className="flex flex-1 items-center justify-between rounded-md bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 overflow-hidden"
        >
          <button
            type="button"
            onClick={() => adjustAmount(-25)}
            className="w-9 h-9 flex items-center justify-center text-slate-600 dark:text-[#A0A8B5] active:bg-slate-200 dark:active:bg-white/10 cursor-pointer shrink-0"
            aria-label="Decrease amount"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <div className="flex items-center justify-center px-1 min-w-0">
            <span className="font-mono text-xs text-slate-400 mr-0.5">$</span>
            <input
              type="number"
              min="10"
              value={amount}
              onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
              className="w-16 text-center font-mono text-sm font-bold tabular-nums bg-transparent text-slate-900 dark:text-[#EAECEF] focus:outline-none"
              aria-label="Trade amount"
            />
          </div>
          <button
            type="button"
            onClick={() => adjustAmount(25)}
            className="w-9 h-9 flex items-center justify-center text-slate-600 dark:text-[#A0A8B5] active:bg-slate-200 dark:active:bg-white/10 cursor-pointer shrink-0"
            aria-label="Increase amount"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          style={
            showAdvanced || slStr || tpStr || orderType === 'limit'
              ? { borderColor: accentColor, color: accentColor, backgroundColor: `${accentColor}1A` }
              : theme === 'dark'
                ? { borderColor: borderDark }
                : undefined
          }
          className="h-9 px-3 rounded-md border border-slate-200 text-slate-600 dark:text-[#A0A8B5] inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>SL / TP</span>
        </button>
      </div>

      {/* Row 2: Full-width evenly spaced Leverage selector (NO scrollbars, ZERO clipped text!) */}
      <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${allowedLevs.length}, minmax(0, 1fr))` }}
      >
        {allowedLevs.map((lev) => {
          const active = effLeverage === lev;
          return (
            <button
              key={lev}
              type="button"
              onClick={() => setLeverage(lev)}
              style={
                active
                  ? { backgroundColor: `${accentColor}26`, color: accentColor, borderColor: `${accentColor}66` }
                  : theme === 'dark'
                    ? { borderColor: borderDark }
                    : undefined
              }
              className={`h-8 rounded-md border font-mono text-xs font-semibold tabular-nums cursor-pointer whitespace-nowrap transition-colors ${
                active
                  ? ''
                  : 'bg-slate-100 dark:bg-[#0B0E14] border-slate-200 text-slate-600 dark:text-[#848E9C]'
              }`}
            >
              {lev}x
            </button>
          );
        })}
      </div>

      {/* Expandable SL/TP & Limit Options */}
      {showAdvanced && (
        <div
          style={theme === 'dark' ? { borderColor: borderDark } : undefined}
          className="p-2.5 rounded-md bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 space-y-2 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setOrderType('market')}
                style={
                  orderType === 'market'
                    ? { backgroundColor: `${accentColor}26`, color: accentColor }
                    : undefined
                }
                className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                  orderType === 'market' ? '' : 'text-slate-500 dark:text-[#848E9C]'
                }`}
              >
                {t.marketOrder}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOrderType('limit');
                  if (!triggerStr) setTriggerStr(livePrice.toFixed(market.decimals));
                }}
                style={
                  orderType === 'limit'
                    ? { backgroundColor: `${accentColor}26`, color: accentColor }
                    : undefined
                }
                className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                  orderType === 'limit' ? '' : 'text-slate-500 dark:text-[#848E9C]'
                }`}
              >
                {t.limitOrder}
              </button>
            </div>
            <div className="flex items-center gap-1 text-[11px]">
              <button
                type="button"
                onClick={() => applyRr('long', 2)}
                className="px-1.5 py-0.5 rounded bg-[#0ECB81]/15 text-[#0ECB81] font-mono cursor-pointer"
              >
                Long 1:2
              </button>
              <button
                type="button"
                onClick={() => applyRr('short', 2)}
                className="px-1.5 py-0.5 rounded bg-[#F6465D]/15 text-[#F6465D] font-mono cursor-pointer"
              >
                Short 1:2
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="any"
              value={slStr}
              onChange={(e) => setSlStr(e.target.value)}
              placeholder={t.stopLoss}
              className="w-full px-2.5 py-1.5 rounded font-mono text-xs bg-white dark:bg-[#121721] border border-slate-200 dark:border-[#1E2633] text-slate-900 dark:text-[#EAECEF] focus:border-[#F6465D] focus:outline-none"
            />
            <input
              type="number"
              step="any"
              value={tpStr}
              onChange={(e) => setTpStr(e.target.value)}
              placeholder={t.takeProfit}
              className="w-full px-2.5 py-1.5 rounded font-mono text-xs bg-white dark:bg-[#121721] border border-slate-200 dark:border-[#1E2633] text-slate-900 dark:text-[#EAECEF] focus:border-[#0ECB81] focus:outline-none"
            />
          </div>

          {orderType === 'limit' && (
            <input
              type="number"
              step="any"
              value={triggerStr}
              onChange={(e) => setTriggerStr(e.target.value)}
              placeholder={t.entryPriceLabel}
              className="w-full px-2.5 py-1.5 rounded font-mono text-xs bg-white dark:bg-[#121721] border border-slate-200 dark:border-[#1E2633] text-slate-900 dark:text-[#EAECEF] focus:outline-none"
            />
          )}
        </div>
      )}

      {/* Row 3: Direct side-by-side SELL / BUY buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => execute('short')}
          className="h-12 rounded-lg bg-[#F6465D] active:bg-[#d9394f] text-white px-3 flex flex-col items-center justify-center leading-tight cursor-pointer transition-transform active:scale-[0.98]"
        >
          <span className="text-xs font-bold">{t.sellShort}</span>
          <span className="font-mono text-[11px] opacity-90 tabular-nums">
            {formatPrice(bidPrice, market.decimals)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => execute('long')}
          className="h-12 rounded-lg bg-[#0ECB81] active:bg-[#0ab371] text-[#0B0E14] px-3 flex flex-col items-center justify-center leading-tight cursor-pointer transition-transform active:scale-[0.98]"
        >
          <span className="text-xs font-bold">{t.buyLong}</span>
          <span className="font-mono text-[11px] opacity-90 tabular-nums">
            {formatPrice(askPrice, market.decimals)}
          </span>
        </button>
      </div>

      {/* Tiny 1-line summary */}
      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-[#848E9C] px-0.5">
        <span>
          {lang === 'bn' ? 'ব্যালেন্স' : 'Bal'}: {formatCurrency(cashBalance)}
        </span>
        <span>
          {orderType === 'limit' ? t.limitOrder : t.marketOrder} · Notional {formatCurrency(amount * effLeverage)}
        </span>
      </div>
    </section>
  );
}
