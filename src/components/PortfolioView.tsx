import { PlusCircle, ShieldCheck } from 'lucide-react';
import { MARKET_BY_SYMBOL, type MarketQuote } from '../shared/markets';
import type { CfdPosition, ClosedTrade, DemoAccount, Language, PendingLimitOrder } from '../types/trading';
import { calcUnrealizedPnl, formatCurrency, formatPrice } from '../lib/format';
import { UI_TEXT } from '../lib/i18n';
import { MarketLogo } from './MarketLogo';

interface PortfolioViewProps {
  account: DemoAccount;
  metrics: {
    cashBalance: number;
    totalLocked: number;
    unrealizedPnl: number;
    realizedPnl: number;
    winRate: number;
    wins: number;
    totalTrades: number;
    equity: number;
  };
  positions: CfdPosition[];
  pendingOrders: PendingLimitOrder[];
  history: ClosedTrade[];
  equitySnapshots: Array<{ time: number; equity: number }>;
  quotesMap: Record<string, MarketQuote>;
  lang: Language;
  onOpenAccountModal: () => void;
  onTradeSymbol: (symbol: string) => void;
  onClosePosition: (id: string, msg: string) => void;
  onCancelOrder: (id: string) => void;
  accentColor?: string;
  accentText?: string;
  surfaceDark?: string;
  borderDark?: string;
  theme?: 'dark' | 'light';
}

export function PortfolioView({
  account,
  metrics,
  positions,
  pendingOrders,
  equitySnapshots,
  quotesMap,
  lang,
  onOpenAccountModal,
  onTradeSymbol,
  onClosePosition,
  onCancelOrder,
  accentColor = '#F0B90B',
  accentText = '#0B0E14',
  surfaceDark = '#121721',
  borderDark = '#1E2633',
  theme = 'dark',
}: PortfolioViewProps) {
  const t = UI_TEXT[lang];
  const cardStyle =
    theme === 'dark' ? { backgroundColor: surfaceDark, borderColor: borderDark } : undefined;

  const curvePoints = equitySnapshots.length >= 2
    ? equitySnapshots.map((s) => s.equity)
    : [account.startingBalance, metrics.equity];
  const minEq = Math.min(...curvePoints);
  const maxEq = Math.max(...curvePoints);
  const range = maxEq - minEq || 100;
  const W = 720;
  const H = 180;
  const svgPoints = curvePoints
    .map((val, i) => {
      const x = (i / Math.max(1, curvePoints.length - 1)) * W;
      const y = H - 16 - ((val - minEq) / range) * (H - 32);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const positiveCurve = metrics.equity >= account.startingBalance;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#EAECEF]">
            {t.portfolioTitle}
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#848E9C] mt-1">
            {t.portfolioSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAccountModal}
          style={{ backgroundColor: accentColor, color: accentText }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md hover:opacity-90 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          {t.demoModeBtn}
        </button>
      </div>

      {/* 4 Key KPI Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: t.equity,
            value: formatCurrency(metrics.equity),
            sub: `${t.freeMargin}: ${formatCurrency(metrics.cashBalance)}`,
            tone: 'text-slate-900 dark:text-[#EAECEF]',
          },
          {
            label: t.unrealizedPnl,
            value: formatCurrency(metrics.unrealizedPnl, true),
            sub: `${t.usedMargin}: ${formatCurrency(metrics.totalLocked)}`,
            tone: metrics.unrealizedPnl >= 0 ? 'text-[#0ECB81]' : 'text-[#F6465D]',
          },
          {
            label: t.realizedPnl,
            value: formatCurrency(metrics.realizedPnl, true),
            sub: `${t.totalTrades}: ${metrics.totalTrades}`,
            tone: metrics.realizedPnl >= 0 ? 'text-[#0ECB81]' : 'text-[#F6465D]',
          },
          {
            label: t.winRate,
            value: `${metrics.winRate.toFixed(1)}%`,
            sub: `${metrics.wins} / ${metrics.totalTrades} ${lang === 'bn' ? 'জয়' : 'wins'}`,
            tone: '',
            color: accentColor,
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            style={cardStyle}
            className="p-4 rounded-lg bg-white border border-slate-200"
          >
            <div className="text-xs text-slate-500 dark:text-[#848E9C]">{kpi.label}</div>
            <div
              className={`font-mono text-2xl font-bold tabular-nums mt-1 ${kpi.tone}`}
              style={'color' in kpi && kpi.color ? { color: kpi.color } : undefined}
            >
              {kpi.value}
            </div>
            <div className="text-xs text-slate-500 dark:text-[#848E9C] font-mono tabular-nums mt-1">
              {kpi.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Equity Curve */}
      <div
        style={cardStyle}
        className="p-5 rounded-lg bg-white border border-slate-200"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#EAECEF]">
            <ShieldCheck className="w-4 h-4" style={{ color: accentColor }} />
            <span>{lang === 'bn' ? 'ডেমো ইকুইটি গ্রাফ' : 'Demo Equity Curve'}</span>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-[#848E9C]">
            {lang === 'bn' ? 'শুরু' : 'Start'}: {formatCurrency(account.startingBalance)}
          </span>
        </div>
        <div className="w-full h-48">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-full">
            <polyline
              fill="none"
              stroke={positiveCurve ? '#0ECB81' : '#F6465D'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={svgPoints}
            />
          </svg>
        </div>
      </div>

      {/* Open positions & pending limit orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div
          style={cardStyle}
          className="p-4 rounded-lg bg-white border border-slate-200"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#EAECEF] mb-3">
            {t.openPositionsTab} ({positions.length})
          </h2>
          {positions.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 dark:text-[#848E9C]">
              {t.noPositions}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#1A212E]">
              {positions.map((pos) => {
                const def = MARKET_BY_SYMBOL[pos.symbol];
                const q = quotesMap[pos.symbol];
                const cur = q?.price ?? pos.entryPrice;
                const pnl = calcUnrealizedPnl(pos.side, pos.entryPrice, cur, pos.qty);
                return (
                  <div key={pos.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div className="flex items-center gap-2.5">
                      <MarketLogo symbol={pos.symbol} size="sm" />
                      <div>
                        <button
                          type="button"
                          onClick={() => onTradeSymbol(pos.symbol)}
                          className="font-semibold text-slate-900 dark:text-[#EAECEF] hover:opacity-80 cursor-pointer"
                        >
                          {def?.ticker ?? pos.symbol}
                        </button>
                        <div className="text-[11px] text-slate-500 dark:text-[#848E9C]">
                          {pos.side.toUpperCase()} {pos.leverage}x · {formatCurrency(pos.margin)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          pnl >= 0 ? 'text-[#0ECB81]' : 'text-[#F6465D]'
                        }`}
                      >
                        {formatCurrency(pnl, true)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onClosePosition(pos.id, t.positionClosed)}
                        className="px-2 py-1 rounded bg-slate-100 dark:bg-[#1E2633] text-slate-800 dark:text-[#EAECEF] hover:bg-[#F6465D] hover:text-white cursor-pointer"
                      >
                        {t.closeBtn}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div
          style={cardStyle}
          className="p-4 rounded-lg bg-white border border-slate-200"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#EAECEF] mb-3">
            {t.pendingOrdersTab} ({pendingOrders.length})
          </h2>
          {pendingOrders.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 dark:text-[#848E9C]">
              {t.noPending}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#1A212E]">
              {pendingOrders.map((order) => {
                const def = MARKET_BY_SYMBOL[order.symbol];
                return (
                  <div key={order.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div className="flex items-center gap-2.5">
                      <MarketLogo symbol={order.symbol} size="sm" />
                      <div>
                        <button
                          type="button"
                          onClick={() => onTradeSymbol(order.symbol)}
                          className="font-semibold text-slate-900 dark:text-[#EAECEF] hover:opacity-80 cursor-pointer"
                        >
                          {def?.ticker ?? order.symbol}
                        </button>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-[#848E9C]">
                          {order.side.toUpperCase()} {order.leverage}x · {formatPrice(order.triggerPrice, def?.decimals ?? 2)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCancelOrder(order.id)}
                      className="px-2.5 py-1 rounded bg-slate-100 dark:bg-[#1E2633] text-slate-800 dark:text-[#EAECEF] hover:bg-[#F6465D] hover:text-white cursor-pointer"
                    >
                      {t.cancelBtn}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
