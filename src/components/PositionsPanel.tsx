import { useState } from 'react';
import { MARKET_BY_SYMBOL, type MarketQuote } from '../shared/markets';
import type {
  CfdPosition,
  ClosedTrade,
  Language,
  PendingLimitOrder,
} from '../types/trading';
import {
  calcUnrealizedPnl,
  formatCurrency,
  formatDateTime,
  formatPrice,
} from '../lib/format';
import { UI_TEXT } from '../lib/i18n';
import { MarketLogo } from './MarketLogo';

interface PositionsPanelProps {
  positions: CfdPosition[];
  pendingOrders: PendingLimitOrder[];
  history: ClosedTrade[];
  quotesMap: Record<string, MarketQuote>;
  lang: Language;
  onClosePosition: (id: string, msg: string) => void;
  onCancelOrder: (id: string) => void;
  onUpdateSlTp: (id: string, sl: number | null, tp: number | null) => void;
  onSelectSymbol: (symbol: string) => void;
  accentColor?: string;
  accentText?: string;
  surfaceDark?: string;
  borderDark?: string;
  theme?: 'dark' | 'light';
}

type BottomTab = 'positions' | 'pending' | 'history';

export function PositionsPanel({
  positions,
  pendingOrders,
  history,
  quotesMap,
  lang,
  onClosePosition,
  onCancelOrder,
  onUpdateSlTp,
  onSelectSymbol,
  accentColor = '#F0B90B',
  accentText = '#0B0E14',
  surfaceDark = '#121721',
  borderDark = '#1E2633',
  theme = 'dark',
}: PositionsPanelProps) {
  const t = UI_TEXT[lang];
  const [tab, setTab] = useState<BottomTab>('positions');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slInput, setSlInput] = useState('');
  const [tpInput, setTpInput] = useState('');

  const startEdit = (pos: CfdPosition) => {
    setEditingId(pos.id);
    setSlInput(pos.stopLoss != null ? String(pos.stopLoss) : '');
    setTpInput(pos.takeProfit != null ? String(pos.takeProfit) : '');
  };

  const saveEdit = (posId: string) => {
    const sl = slInput.trim() ? Number(slInput) : null;
    const tp = tpInput.trim() ? Number(tpInput) : null;
    onUpdateSlTp(posId, sl && Number.isFinite(sl) ? sl : null, tp && Number.isFinite(tp) ? tp : null);
    setEditingId(null);
  };

  const reasonLabel = (reason: ClosedTrade['reason']) => {
    switch (reason) {
      case 'tp':
        return 'TP';
      case 'sl':
        return 'SL';
      case 'liquidated':
        return lang === 'bn' ? 'লিকুইডেশন' : 'Liquidated';
      case 'fixed_win':
      case 'fixed_loss':
      case 'fixed_draw':
        return lang === 'bn' ? 'বন্ধ' : 'Closed';
      default:
        return lang === 'bn' ? 'ম্যানুয়াল' : 'Manual';
    }
  };

  const cardStyle =
    theme === 'dark' ? { backgroundColor: surfaceDark, borderColor: borderDark } : undefined;

  return (
    <section
      style={cardStyle}
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Tabs */}
      <div
        style={theme === 'dark' ? { borderColor: borderDark } : undefined}
        className="flex items-center gap-1 px-3 border-b border-slate-200 overflow-x-auto no-scrollbar"
      >
        {[
          { key: 'positions' as BottomTab, label: t.openPositionsTab, count: positions.length },
          { key: 'pending' as BottomTab, label: t.pendingOrdersTab, count: pendingOrders.length },
          { key: 'history' as BottomTab, label: t.recentHistoryTab, count: Math.min(history.length, 20) },
        ].map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              style={
                active
                  ? { borderBottomColor: accentColor, color: accentColor }
                  : undefined
              }
              className={`px-3 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                active
                  ? ''
                  : 'border-transparent text-slate-500 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-[#EAECEF]'
              }`}
            >
              {item.label}
              {item.count > 0 && (
                <span className="ml-1.5 font-mono text-[11px] opacity-75">({item.count})</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Table bodies */}
      <div className="overflow-x-auto">
        {tab === 'positions' && (
          positions.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-slate-500 dark:text-[#848E9C]">
              {t.noPositions}
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-500 dark:text-[#848E9C] border-b border-slate-100 dark:border-[#1A212E]">
                  <th className="text-left font-medium py-2.5 px-4">{t.symbol}</th>
                  <th className="text-left font-medium py-2.5 px-3">{t.side}</th>
                  <th className="text-right font-medium py-2.5 px-3">{t.marginStake}</th>
                  <th className="text-right font-medium py-2.5 px-3">{t.entry}</th>
                  <th className="text-right font-medium py-2.5 px-3">{t.current}</th>
                  <th className="text-right font-medium py-2.5 px-3">SL / TP</th>
                  <th className="text-right font-medium py-2.5 px-3">{t.pnl}</th>
                  <th className="text-right font-medium py-2.5 px-4">{t.action}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1A212E]">
                {positions.map((pos) => {
                  const def = MARKET_BY_SYMBOL[pos.symbol];
                  const q = quotesMap[pos.symbol];
                  const curPrice = q?.price ?? pos.entryPrice;
                  const pnl = calcUnrealizedPnl(pos.side, pos.entryPrice, curPrice, pos.qty);
                  const pnlPct = pos.margin > 0 ? (pnl / pos.margin) * 100 : 0;
                  const posColor = pnl >= 0 ? 'text-[#0ECB81]' : 'text-[#F6465D]';
                  const decimals = def?.decimals ?? 2;
                  const isEditing = editingId === pos.id;

                  return (
                    <tr key={pos.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02]">
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-[#EAECEF] whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectSymbol(pos.symbol)}
                          className="inline-flex items-center gap-2 hover:opacity-80 cursor-pointer"
                        >
                          <MarketLogo symbol={pos.symbol} size="sm" />
                          <span>{def?.ticker ?? pos.symbol}</span>
                        </button>
                      </td>
                      <td
                        className={`py-2.5 px-3 font-medium whitespace-nowrap ${
                          pos.side === 'long' ? 'text-[#0ECB81]' : 'text-[#F6465D]'
                        }`}
                      >
                        {pos.side === 'long' ? '▲ Long' : '▼ Short'} · {pos.leverage}x
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-[#EAECEF]">
                        {formatCurrency(pos.margin)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-[#A0A8B5]">
                        {formatPrice(pos.entryPrice, decimals)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-[#EAECEF]">
                        {formatPrice(curPrice, decimals)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              step="any"
                              value={slInput}
                              onChange={(e) => setSlInput(e.target.value)}
                              placeholder="SL"
                              className="w-16 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#2B3548] text-[11px]"
                            />
                            <input
                              type="number"
                              step="any"
                              value={tpInput}
                              onChange={(e) => setTpInput(e.target.value)}
                              placeholder="TP"
                              className="w-16 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#2B3548] text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() => saveEdit(pos.id)}
                              style={{ backgroundColor: accentColor, color: accentText }}
                              className="px-1.5 py-0.5 rounded font-semibold text-[11px] cursor-pointer"
                            >
                              {t.save}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-500 dark:text-[#848E9C]">
                            <span className="text-[#F6465D]">{pos.stopLoss ? formatPrice(pos.stopLoss, decimals) : '—'}</span>
                            {' / '}
                            <span className="text-[#0ECB81]">{pos.takeProfit ? formatPrice(pos.takeProfit, decimals) : '—'}</span>
                          </span>
                        )}
                      </td>
                      <td className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${posColor}`}>
                        {formatCurrency(pnl, true)} ({pnlPct >= 0 ? '+' : ''}
                        {pnlPct.toFixed(1)}%)
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => startEdit(pos)}
                            className="text-slate-500 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          >
                            {t.editSlTp}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onClosePosition(pos.id, t.positionClosed)}
                          className="px-2.5 py-1 rounded bg-slate-100 dark:bg-[#1E2633] hover:bg-[#F6465D] hover:text-white text-slate-800 dark:text-[#EAECEF] font-medium transition-colors cursor-pointer"
                        >
                          {t.closeBtn}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )
        )}

        {tab === 'pending' && (
          pendingOrders.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-slate-500 dark:text-[#848E9C]">
              {t.noPending}
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-500 dark:text-[#848E9C] border-b border-slate-100 dark:border-[#1A212E]">
                  <th className="text-left font-medium py-2.5 px-4">{t.symbol}</th>
                  <th className="text-left font-medium py-2.5 px-3">{t.side}</th>
                  <th className="text-right font-medium py-2.5 px-3">{t.marginStake}</th>
                  <th className="text-right font-medium py-2.5 px-3">{t.entryPriceLabel}</th>
                  <th className="text-right font-medium py-2.5 px-3">SL / TP</th>
                  <th className="text-right font-medium py-2.5 px-4">{t.action}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1A212E]">
                {pendingOrders.map((order) => {
                  const def = MARKET_BY_SYMBOL[order.symbol];
                  const dec = def?.decimals ?? 2;
                  return (
                    <tr key={order.id}>
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-[#EAECEF]">
                        <button
                          type="button"
                          onClick={() => onSelectSymbol(order.symbol)}
                          className="inline-flex items-center gap-2 hover:opacity-80 cursor-pointer"
                        >
                          <MarketLogo symbol={order.symbol} size="sm" />
                          <span>{def?.ticker ?? order.symbol}</span>
                        </button>
                      </td>
                      <td
                        className={`py-2.5 px-3 font-medium ${
                          order.side === 'long' ? 'text-[#0ECB81]' : 'text-[#F6465D]'
                        }`}
                      >
                        {order.side === 'long' ? '▲ Long' : '▼ Short'} · {order.leverage}x
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-[#EAECEF]">
                        {formatCurrency(order.margin)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-[#EAECEF]">
                        {formatPrice(order.triggerPrice, dec)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-[#848E9C]">
                        {order.stopLoss ? formatPrice(order.stopLoss, dec) : '—'} /{' '}
                        {order.takeProfit ? formatPrice(order.takeProfit, dec) : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onCancelOrder(order.id)}
                          className="px-2.5 py-1 rounded bg-slate-100 dark:bg-[#1E2633] hover:bg-[#F6465D] hover:text-white text-slate-700 dark:text-[#EAECEF] cursor-pointer"
                        >
                          {t.cancelBtn}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )
        )}

        {tab === 'history' && (
          history.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-slate-500 dark:text-[#848E9C]">
              {t.noHistory}
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-500 dark:text-[#848E9C] border-b border-slate-100 dark:border-[#1A212E]">
                  <th className="text-left font-medium py-2.5 px-4">{t.symbol}</th>
                  <th className="text-left font-medium py-2.5 px-3">{t.side}</th>
                  <th className="text-right font-medium py-2.5 px-3">{t.entry}</th>
                  <th className="text-right font-medium py-2.5 px-3">{t.exit}</th>
                  <th className="text-right font-medium py-2.5 px-3">{t.reason}</th>
                  <th className="text-right font-medium py-2.5 px-4">{t.pnl}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1A212E]">
                {history.slice(0, 15).map((h) => {
                  const def = MARKET_BY_SYMBOL[h.symbol];
                  const dec = def?.decimals ?? 2;
                  const pos = h.pnl >= 0;
                  return (
                    <tr key={h.id}>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <MarketLogo symbol={h.symbol} size="sm" />
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-[#EAECEF]">
                              {def?.ticker ?? h.symbol}
                            </div>
                            <div className="text-[11px] font-normal text-slate-400">
                              {formatDateTime(h.closedAt)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-[#C5CBD6] whitespace-nowrap">
                        {h.side.toUpperCase()} {h.mode === 'cfd' ? `· ${h.leverage}x` : ''}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-[#A0A8B5]">
                        {formatPrice(h.entryPrice, dec)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-[#EAECEF]">
                        {formatPrice(h.exitPrice, dec)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-500 dark:text-[#848E9C] whitespace-nowrap">
                        {reasonLabel(h.reason)}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          pos ? 'text-[#0ECB81]' : 'text-[#F6465D]'
                        }`}
                      >
                        {formatCurrency(h.pnl, true)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )
        )}
      </div>
    </section>
  );
}
