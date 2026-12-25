import { useEffect, useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { MarketDefinition, MarketQuote } from '../shared/markets';
import type { Language } from '../types/trading';
import { calcRiskRewardRatio, formatCurrency, formatPrice } from '../lib/format';
import { UI_TEXT } from '../lib/i18n';
import { MarketLogo } from './MarketLogo';

interface OrderPanelProps {
  market: MarketDefinition;
  quote?: MarketQuote;
  cashBalance: number;
  lang: Language;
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
  onOpenAccountModal: () => void;
  pickedLimitPrice?: { price: number; seq: number } | null;
  accentColor?: string;
  surfaceDark?: string;
  borderDark?: string;
  theme?: 'dark' | 'light';
}

const QUICK_AMOUNTS = [25, 50, 100, 250, 500];
const LEVERAGES = [1, 2, 5, 10, 20];

export function OrderPanel({
  market,
  quote,
  cashBalance,
  lang,
  onMarketOrder,
  onLimitOrder,
  onOpenAccountModal,
  pickedLimitPrice,
  accentColor = '#F0B90B',
  surfaceDark = '#121721',
  borderDark = '#1E2633',
  theme = 'dark',
}: OrderPanelProps) {
  const t = UI_TEXT[lang];
  const [orderType, setOrderType] = useState<'market' | 'limit'>('market');
  const [side, setSide] = useState<'long' | 'short'>('long');
  const [amountStr, setAmountStr] = useState(String(market.defaultOrderAmount));
  const [leverage, setLeverage] = useState(5);
  const [triggerPriceStr, setTriggerPriceStr] = useState('');
  const [slStr, setSlStr] = useState('');
  const [tpStr, setTpStr] = useState('');

  const livePrice = quote?.price ?? market.referencePrice;

  // Apply price picked from Order Book ladder
  useEffect(() => {
    if (pickedLimitPrice && pickedLimitPrice.price > 0) {
      setOrderType('limit');
      setTriggerPriceStr(pickedLimitPrice.price.toFixed(market.decimals));
    }
  }, [pickedLimitPrice, market.decimals]);

  // Reset per-symbol presets cleanly when user switches assets
  useEffect(() => {
    setLeverage((prev) => Math.min(prev, market.maxLeverage));
    setTriggerPriceStr('');
    setSlStr('');
    setTpStr('');
    setAmountStr(String(market.defaultOrderAmount));
  }, [market.symbol, market.maxLeverage, market.defaultOrderAmount]);

  const amountNum = Number(amountStr) || 0;
  const triggerNum = orderType === 'limit' ? Number(triggerPriceStr) || livePrice : livePrice;
  const slNum = slStr.trim() ? Number(slStr) : null;
  const tpNum = tpStr.trim() ? Number(tpStr) : null;

  const notional = amountNum * leverage;
  const qty = triggerNum > 0 ? notional / triggerNum : 0;

  const rrStats = useMemo(() => {
    const ratio = calcRiskRewardRatio(side, triggerNum, slNum, tpNum);
    const estRisk =
      slNum && qty > 0
        ? Math.max(0, side === 'long' ? (triggerNum - slNum) * qty : (slNum - triggerNum) * qty)
        : amountNum;
    const estProfit =
      tpNum && qty > 0
        ? Math.max(0, side === 'long' ? (tpNum - triggerNum) * qty : (triggerNum - tpNum) * qty)
        : null;
    return { ratio, estRisk, estProfit };
  }, [side, triggerNum, slNum, tpNum, qty, amountNum]);

  const applyRrPreset = (multiplier: number) => {
    const riskPct = 0.008;
    const riskDist = triggerNum * riskPct;
    const rewardDist = riskDist * multiplier;
    const nextSl = side === 'long' ? triggerNum - riskDist : triggerNum + riskDist;
    const nextTp = side === 'long' ? triggerNum + rewardDist : triggerNum - rewardDist;
    setSlStr(nextSl.toFixed(market.decimals));
    setTpStr(nextTp.toFixed(market.decimals));
  };

  const handleCfdSubmit = () => {
    if (orderType === 'market') {
      onMarketOrder({
        symbol: market.symbol,
        side,
        margin: amountNum,
        leverage,
        stopLoss: slNum && Number.isFinite(slNum) ? slNum : null,
        takeProfit: tpNum && Number.isFinite(tpNum) ? tpNum : null,
        successMsg: t.orderPlaced,
        errorInsufficient: t.insufficientBalance,
        errorInvalid: t.invalidAmount,
      });
    } else {
      onLimitOrder({
        symbol: market.symbol,
        side,
        margin: amountNum,
        leverage,
        triggerPrice: triggerNum,
        stopLoss: slNum && Number.isFinite(slNum) ? slNum : null,
        takeProfit: tpNum && Number.isFinite(tpNum) ? tpNum : null,
        successMsg: t.limitPlaced,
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
      className="flex flex-col bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Active Market Logo Header */}
      <div
        style={theme === 'dark' ? { borderColor: borderDark } : undefined}
        className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <MarketLogo symbol={market.symbol} size="md" />
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 dark:text-[#EAECEF] truncate">
              {market.ticker}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-[#848E9C] truncate">
              {t.cfdTab}
            </div>
          </div>
        </div>
        <div className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-[#EAECEF] shrink-0">
          {formatPrice(livePrice, market.decimals)}
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Available Demo Balance row */}
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-[#848E9C]">{t.demoBalance}</span>
          <button
            type="button"
            onClick={onOpenAccountModal}
            className="font-mono font-semibold tabular-nums text-slate-900 dark:text-[#EAECEF] hover:opacity-80 cursor-pointer"
          >
            {formatCurrency(cashBalance)}
          </button>
        </div>

        {/* Buy/Long vs Sell/Short segmented toggle */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-slate-100 dark:bg-[#0B0E14]">
          <button
            type="button"
            onClick={() => setSide('long')}
            className={`py-2.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              side === 'long'
                ? 'bg-[#0ECB81] text-[#0B0E14]'
                : 'text-slate-600 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-[#EAECEF]'
            }`}
          >
            {t.buyLong}
          </button>
          <button
            type="button"
            onClick={() => setSide('short')}
            className={`py-2.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              side === 'short'
                ? 'bg-[#F6465D] text-white'
                : 'text-slate-600 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-[#EAECEF]'
            }`}
          >
            {t.sellShort}
          </button>
        </div>

        {/* Order Type + Leverage */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#0B0E14] p-0.5 rounded">
            <button
              type="button"
              onClick={() => setOrderType('market')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                orderType === 'market'
                  ? 'bg-white dark:bg-[#1E2633] text-slate-900 dark:text-[#EAECEF]'
                  : 'text-slate-500 dark:text-[#848E9C]'
              }`}
            >
              {t.marketOrder}
            </button>
            <button
              type="button"
              onClick={() => {
                setOrderType('limit');
                if (!triggerPriceStr) setTriggerPriceStr(livePrice.toFixed(market.decimals));
              }}
              className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                orderType === 'limit'
                  ? 'bg-white dark:bg-[#1E2633] text-slate-900 dark:text-[#EAECEF]'
                  : 'text-slate-500 dark:text-[#848E9C]'
              }`}
            >
              {t.limitOrder}
            </button>
          </div>
              <div className="flex items-center gap-1">
                {LEVERAGES.filter((l) => l <= market.maxLeverage).map((lev) => (
                  <button
                    key={lev}
                    type="button"
                    onClick={() => setLeverage(lev)}
                    style={
                      leverage === lev
                        ? { backgroundColor: `${accentColor}26`, color: accentColor }
                        : undefined
                    }
                    className={`px-1.5 py-1 rounded text-[11px] font-mono tabular-nums cursor-pointer ${
                      leverage === lev
                        ? 'font-semibold'
                        : 'text-slate-500 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-[#EAECEF]'
                    }`}
                  >
                    {lev}x
                  </button>
                ))}
              </div>
        </div>

        {/* Amount input */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-600 dark:text-[#A0A8B5]">
            {t.amountUsd}
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-slate-400">$</span>
            <input
              type="number"
              min="10"
              step="10"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="w-full pl-7 pr-3 py-2.5 rounded-md font-mono text-sm font-semibold tabular-nums bg-slate-100 dark:bg-[#0B0E14] text-slate-900 dark:text-[#EAECEF] border border-slate-200 dark:border-[#1E2633] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-5 gap-1">
            {QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setAmountStr(String(amt))}
                style={
                  amountNum === amt
                    ? { backgroundColor: `${accentColor}26`, color: accentColor }
                    : undefined
                }
                className={`py-1 rounded text-[11px] font-mono tabular-nums cursor-pointer transition-colors ${
                  amountNum === amt
                    ? 'font-semibold'
                    : 'bg-slate-100 dark:bg-[#0B0E14] text-slate-600 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-[#EAECEF]'
                }`}
              >
                ${amt}
              </button>
            ))}
          </div>
        </div>

        {/* Limit Trigger Price */}
        {orderType === 'limit' && (
          <div className="space-y-1">
            <label className="block text-xs text-slate-500 dark:text-[#848E9C]">
              {t.entryPriceLabel}
            </label>
            <input
              type="number"
              step="any"
              value={triggerPriceStr}
              onChange={(e) => setTriggerPriceStr(e.target.value)}
              placeholder={formatPrice(livePrice, market.decimals)}
              className="w-full px-3 py-2 rounded-md font-mono text-xs tabular-nums bg-slate-100 dark:bg-[#0B0E14] text-slate-900 dark:text-[#EAECEF] border border-slate-200 dark:border-[#1E2633] focus:outline-none"
            />
          </div>
        )}

        {/* SL / TP & Quick R:R presets */}
        <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-[#1A212E]">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-500 dark:text-[#848E9C] font-medium">
              {t.riskReward}
            </span>
            <div className="flex items-center gap-1">
              {[1.5, 2, 3].map((mult) => (
                <button
                  key={mult}
                  type="button"
                  onClick={() => applyRrPreset(mult)}
                  className="px-1.5 py-0.5 rounded font-mono bg-slate-100 dark:bg-[#0B0E14] text-slate-600 dark:text-[#A0A8B5] hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  1:{mult}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-[#F6465D] mb-1">
                {t.stopLoss}
              </label>
              <input
                type="number"
                step="any"
                value={slStr}
                onChange={(e) => setSlStr(e.target.value)}
                placeholder={t.optional}
                className="w-full px-2.5 py-1.5 rounded font-mono text-xs tabular-nums bg-slate-100 dark:bg-[#0B0E14] text-slate-900 dark:text-[#EAECEF] border border-slate-200 dark:border-[#1E2633] focus:border-[#F6465D] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#0ECB81] mb-1">
                {t.takeProfit}
              </label>
              <input
                type="number"
                step="any"
                value={tpStr}
                onChange={(e) => setTpStr(e.target.value)}
                placeholder={t.optional}
                className="w-full px-2.5 py-1.5 rounded font-mono text-xs tabular-nums bg-slate-100 dark:bg-[#0B0E14] text-slate-900 dark:text-[#EAECEF] border border-slate-200 dark:border-[#1E2633] focus:border-[#0ECB81] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Calculation summary */}
        <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-[#1A212E] text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500 dark:text-[#848E9C]">{t.entry}</span>
            <span className="font-mono tabular-nums text-slate-900 dark:text-[#EAECEF]">
              {formatPrice(triggerNum, market.decimals)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500 dark:text-[#848E9C]">Notional ({leverage}x)</span>
            <span className="font-mono tabular-nums text-slate-900 dark:text-[#EAECEF]">
              {formatCurrency(notional)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500 dark:text-[#848E9C]">{t.estRisk}</span>
            <span className="font-mono tabular-nums text-[#F6465D]">
              -{formatCurrency(rrStats.estRisk)}
            </span>
          </div>
          {rrStats.estProfit != null && (
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#848E9C]">{t.estProfit}</span>
              <span className="font-mono tabular-nums text-[#0ECB81]">
                +{formatCurrency(rrStats.estProfit)}
                {rrStats.ratio ? ` (1:${rrStats.ratio.toFixed(1)})` : ''}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleCfdSubmit}
          className={`w-full py-3 rounded-md text-sm font-bold transition-transform active:scale-[0.99] cursor-pointer ${
            side === 'long'
              ? 'bg-[#0ECB81] hover:bg-[#0cb874] text-[#0B0E14]'
              : 'bg-[#F6465D] hover:bg-[#e13c52] text-white'
          }`}
        >
          {side === 'long' ? t.openLongAction : t.openShortAction}
        </button>

        {/* Quiet risk-free demo safeguard footer */}
        <div className="flex items-center justify-center gap-1.5 pt-2 border-t border-slate-100 dark:border-[#1A212E] text-[11px] text-slate-500 dark:text-[#848E9C]">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: accentColor }} />
          <span className="truncate">
            {lang === 'bn' ? '১০০% ডেমো ফান্ড · আসল টাকার ঝুঁকি নেই' : '100% Virtual Demo · Zero Real Risk'}
          </span>
        </div>
      </div>
    </section>
  );
}
