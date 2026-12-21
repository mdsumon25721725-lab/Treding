import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MARKET_BY_SYMBOL, MARKETS, type MarketQuote } from '../shared/markets';
import type {
  CfdPosition,
  ClosedTrade,
  DemoAccount,
  DemoStoreState,
  FixedTimeTrade,
  PendingLimitOrder,
  ToastMessage,
} from '../types/trading';
import { calcUnrealizedPnl } from './format';
import { fetchDirectQuotes } from './directFeeds';

const STORAGE_KEY = 'nirapod_trade_demo_v1';

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function createInitialAccount(name = 'ডেমো ট্রেডার', email = '', startingBalance = 10000): DemoAccount {
  return {
    id: uid('demo'),
    name,
    email,
    startingBalance,
    cashBalance: startingBalance,
    createdAt: Date.now(),
    topUpCount: 0,
    isDemo: true,
  };
}

function loadInitialState(): DemoStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoStoreState;
      if (parsed?.account?.isDemo && typeof parsed.account.cashBalance === 'number') {
        return {
          account: parsed.account,
          positions: Array.isArray(parsed.positions) ? parsed.positions : [],
          pendingOrders: Array.isArray(parsed.pendingOrders) ? parsed.pendingOrders : [],
          fixedTrades: Array.isArray(parsed.fixedTrades) ? parsed.fixedTrades : [],
          history: Array.isArray(parsed.history) ? parsed.history : [],
          watchlist:
            Array.isArray(parsed.watchlist) && parsed.watchlist.length > 0
              ? parsed.watchlist
              : ['BTCUSDT', 'XAUUSD', 'PAXGUSDT', 'EURUSD', 'EURUSD_OTC', 'USDBDT_OTC'],
          equitySnapshots: Array.isArray(parsed.equitySnapshots) ? parsed.equitySnapshots : [],
        };
      }
    }
  } catch {
    // Corrupted storage falls back cleanly
  }
  const account = createInitialAccount();
  return {
    account,
    positions: [],
    pendingOrders: [],
    fixedTrades: [],
    history: [],
    watchlist: ['BTCUSDT', 'XAUUSD', 'PAXGUSDT', 'EURUSD', 'EURUSD_OTC', 'USDBDT_OTC'],
    equitySnapshots: [{ time: Date.now(), equity: account.startingBalance }],
  };
}

function roundTo(val: number, decimals: number): number {
  const f = Math.pow(10, decimals);
  return Math.round(val * f) / f;
}

export function useDemoStore() {
  const [store, setStore] = useState<DemoStoreState>(loadInitialState);
  const [quotesMap, setQuotesMap] = useState<Record<string, MarketQuote>>({});
  const [marketsLoading, setMarketsLoading] = useState(true);
  const [marketsError, setMarketsError] = useState<string | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<number>(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [nowTs, setNowTs] = useState<number>(() => Date.now());

  // Server-anchored prices so micro-ticks never drift away from real market
  const serverAnchorsRef = useRef<Record<string, MarketQuote>>({});

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = uid('t');
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore quota errors
    }
  }, [store]);

  // Fetch real live quotes from our backend API (with direct feed fallback for standalone APK)
  const fetchQuotes = useCallback(async () => {
    try {
      let quotes: MarketQuote[] = [];
      try {
        const res = await fetch('/api/markets', { cache: 'no-store' });
        if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
          const json = await res.json();
          if (Array.isArray(json?.quotes) && json.quotes.length > 0) {
            quotes = json.quotes;
          }
        }
      } catch {
        // Standalone APK / static host has no Express server
      }
      if (quotes.length === 0) {
        quotes = await fetchDirectQuotes();
      }
      if (quotes.length === 0) throw new Error('Empty quotes response');

      const map: Record<string, MarketQuote> = {};
      for (const q of quotes) {
        map[q.symbol] = q;
        serverAnchorsRef.current[q.symbol] = q;
      }
      setQuotesMap(map);
      setMarketsError(null);
      setMarketsLoading(false);
      setLastSyncAt(Date.now());
    } catch (err) {
      setMarketsError(err instanceof Error ? err.message : 'Unable to sync markets');
      setMarketsLoading(false);
    }
  }, []);

  // Poll server quotes every 5s
  useEffect(() => {
    fetchQuotes();
    const id = setInterval(fetchQuotes, 5000);
    return () => clearInterval(id);
  }, [fetchQuotes]);

  // Subtle live tick loop (1s) to drive countdown timers & OTC live micro-flicker anchored to real quotes
  useEffect(() => {
    const tick = setInterval(() => {
      setNowTs(Date.now());
      const anchors = serverAnchorsRef.current;
      if (Object.keys(anchors).length === 0) return;

      setQuotesMap((prev) => {
        const next: Record<string, MarketQuote> = { ...prev };
        for (const m of MARKETS) {
          const anchor = anchors[m.symbol];
          const current = prev[m.symbol] || anchor;
          if (!anchor || !current) continue;

          // Keep non-OTC real markets super tightly pinned to real upstream anchor;
          // OTC 24/7 markets get slightly livelier micro-movement around their real anchor.
          const isOtc = m.category === 'otc';
          const stepScale = isOtc ? m.volatility * 0.55 : m.volatility * 0.12;
          const randomStep = (Math.random() - 0.5) * 2 * stepScale;
          const meanPull = ((anchor.price - current.price) / Math.max(anchor.price, 1e-6)) * (isOtc ? 0.18 : 0.45);
          const newPrice = roundTo(Math.max(anchor.price * 0.9, current.price * (1 + randomStep + meanPull)), m.decimals);
          const change = roundTo(newPrice - anchor.prevClose, m.decimals);
          const changePct = anchor.prevClose > 0 ? roundTo((change / anchor.prevClose) * 100, 2) : 0;

          next[m.symbol] = {
            ...current,
            price: newPrice,
            change,
            changePct,
            high24h: Math.max(current.high24h, newPrice),
            low24h: Math.min(current.low24h, newPrice),
          };
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  // Execution Engine: Check Pending Limit Orders, CFD SL/TP/Liquidation, Fixed-Time expiries
  useEffect(() => {
    if (Object.keys(quotesMap).length === 0) return;

    setStore((prev) => {
      let cash = prev.account.cashBalance;
      let changed = false;

      // 1. Check Pending Limit Orders
      const remainingOrders: PendingLimitOrder[] = [];
      const newlyOpened: CfdPosition[] = [];
      for (const order of prev.pendingOrders) {
        const q = quotesMap[order.symbol];
        if (!q) {
          remainingOrders.push(order);
          continue;
        }
        const triggered =
          (order.side === 'long' && q.price <= order.triggerPrice) ||
          (order.side === 'short' && q.price >= order.triggerPrice);
        if (triggered) {
          const entryPrice = q.price;
          const notional = order.margin * order.leverage;
          newlyOpened.push({
            id: uid('pos'),
            symbol: order.symbol,
            side: order.side,
            margin: order.margin,
            leverage: order.leverage,
            notional,
            qty: notional / entryPrice,
            entryPrice,
            stopLoss: order.stopLoss,
            takeProfit: order.takeProfit,
            openedAt: Date.now(),
          });
          changed = true;
        } else {
          remainingOrders.push(order);
        }
      }

      // 2. Check Open CFD Positions (SL / TP / Liquidation)
      const allPositions = [...prev.positions, ...newlyOpened];
      const remainingPositions: CfdPosition[] = [];
      const newHistory: ClosedTrade[] = [];

      for (const pos of allPositions) {
        const q = quotesMap[pos.symbol];
        if (!q) {
          remainingPositions.push(pos);
          continue;
        }
        const pnl = calcUnrealizedPnl(pos.side, pos.entryPrice, q.price, pos.qty);
        let closeReason: ClosedTrade['reason'] | null = null;

        if (pnl <= -pos.margin * 0.98) {
          closeReason = 'liquidated';
        } else if (pos.takeProfit != null) {
          if (
            (pos.side === 'long' && q.price >= pos.takeProfit) ||
            (pos.side === 'short' && q.price <= pos.takeProfit)
          ) {
            closeReason = 'tp';
          }
        }
        if (!closeReason && pos.stopLoss != null) {
          if (
            (pos.side === 'long' && q.price <= pos.stopLoss) ||
            (pos.side === 'short' && q.price >= pos.stopLoss)
          ) {
            closeReason = 'sl';
          }
        }

        if (closeReason) {
          const finalPnl = closeReason === 'liquidated' ? -pos.margin : pnl;
          const returned = Math.max(0, pos.margin + finalPnl);
          cash += returned;
          newHistory.unshift({
            id: uid('cls'),
            symbol: pos.symbol,
            mode: 'cfd',
            side: pos.side,
            amount: pos.margin,
            leverage: pos.leverage,
            entryPrice: pos.entryPrice,
            exitPrice: q.price,
            pnl: roundTo(finalPnl, 2),
            pnlPct: roundTo((finalPnl / pos.margin) * 100, 2),
            openedAt: pos.openedAt,
            closedAt: Date.now(),
            reason: closeReason,
          });
          changed = true;
        } else {
          remainingPositions.push(pos);
        }
      }

      // 3. Check Fixed-Time / OTC Expiries
      const remainingFixed: FixedTimeTrade[] = [];
      for (const ft of prev.fixedTrades) {
        if (nowTs < ft.expiresAt) {
          remainingFixed.push(ft);
          continue;
        }
        const q = quotesMap[ft.symbol];
        const exitPrice = q?.price ?? ft.entryPrice;
        let reason: ClosedTrade['reason'] = 'fixed_draw';
        let pnl = 0;

        if (exitPrice === ft.entryPrice) {
          reason = 'fixed_draw';
          pnl = 0;
          cash += ft.stake;
        } else {
          const won =
            (ft.direction === 'up' && exitPrice > ft.entryPrice) ||
            (ft.direction === 'down' && exitPrice < ft.entryPrice);
          if (won) {
            reason = 'fixed_win';
            pnl = roundTo(ft.stake * (ft.payoutPct / 100), 2);
            cash += ft.stake + pnl;
          } else {
            reason = 'fixed_loss';
            pnl = -ft.stake;
          }
        }

        newHistory.unshift({
          id: uid('cls'),
          symbol: ft.symbol,
          mode: 'fixed',
          side: ft.direction,
          amount: ft.stake,
          leverage: 1,
          entryPrice: ft.entryPrice,
          exitPrice,
          pnl,
          pnlPct: roundTo((pnl / ft.stake) * 100, 2),
          openedAt: ft.openedAt,
          closedAt: Date.now(),
          reason,
        });
        changed = true;
      }

      if (!changed) return prev;

      const updatedHistory = [...newHistory, ...prev.history].slice(0, 250);
      const usedM = remainingPositions.reduce((s, p) => s + p.margin, 0);
      const fixedM = remainingFixed.reduce((s, f) => s + f.stake, 0);
      const pendingM = remainingOrders.reduce((s, o) => s + o.margin, 0);
      const openPnl = remainingPositions.reduce((s, p) => {
        const q = quotesMap[p.symbol];
        return s + (q ? calcUnrealizedPnl(p.side, p.entryPrice, q.price, p.qty) : 0);
      }, 0);
      const equityNow = roundTo(cash + usedM + fixedM + pendingM + openPnl, 2);

      return {
        ...prev,
        account: {
          ...prev.account,
          cashBalance: roundTo(Math.max(0, cash), 2),
        },
        positions: remainingPositions,
        pendingOrders: remainingOrders,
        fixedTrades: remainingFixed,
        history: updatedHistory,
        equitySnapshots: [...prev.equitySnapshots.slice(-99), { time: Date.now(), equity: equityNow }],
      };
    });
  }, [nowTs, quotesMap]);

  // Derived Portfolio Metrics
  const metrics = useMemo(() => {
    const usedMargin = store.positions.reduce((sum, p) => sum + p.margin, 0);
    const pendingMargin = store.pendingOrders.reduce((sum, o) => sum + o.margin, 0);
    const fixedLocked = store.fixedTrades.reduce((sum, f) => sum + f.stake, 0);
    const unrealizedPnl = store.positions.reduce((sum, p) => {
      const q = quotesMap[p.symbol];
      if (!q) return sum;
      return sum + calcUnrealizedPnl(p.side, p.entryPrice, q.price, p.qty);
    }, 0);
    const realizedPnl = store.history.reduce((sum, h) => sum + h.pnl, 0);
    const wins = store.history.filter((h) => h.pnl > 0).length;
    const winRate = store.history.length > 0 ? (wins / store.history.length) * 100 : 0;
    const equity = store.account.cashBalance + usedMargin + pendingMargin + fixedLocked + unrealizedPnl;
    const totalLocked = usedMargin + pendingMargin + fixedLocked;

    return {
      cashBalance: store.account.cashBalance,
      usedMargin,
      pendingMargin,
      fixedLocked,
      totalLocked,
      unrealizedPnl,
      realizedPnl,
      winRate,
      wins,
      totalTrades: store.history.length,
      equity,
    };
  }, [store, quotesMap]);

  // Actions
  const placeMarketOrder = useCallback(
    (params: {
      symbol: string;
      side: 'long' | 'short';
      margin: number;
      leverage: number;
      stopLoss: number | null;
      takeProfit: number | null;
      successMsg: string;
      errorInsufficient: string;
      errorInvalid: string;
    }): boolean => {
      const q = quotesMap[params.symbol];
      if (!q || params.margin < 10) {
        pushToast('error', params.errorInvalid);
        return false;
      }
      if (params.margin > store.account.cashBalance) {
        pushToast('error', params.errorInsufficient);
        return false;
      }
      const entryPrice = q.price;
      const notional = params.margin * params.leverage;
      const newPos: CfdPosition = {
        id: uid('pos'),
        symbol: params.symbol,
        side: params.side,
        margin: roundTo(params.margin, 2),
        leverage: params.leverage,
        notional: roundTo(notional, 2),
        qty: notional / entryPrice,
        entryPrice,
        stopLoss: params.stopLoss,
        takeProfit: params.takeProfit,
        openedAt: Date.now(),
      };

      setStore((prev) => ({
        ...prev,
        account: {
          ...prev.account,
          cashBalance: roundTo(prev.account.cashBalance - newPos.margin, 2),
        },
        positions: [newPos, ...prev.positions],
      }));
      pushToast('success', params.successMsg);
      return true;
    },
    [quotesMap, store.account.cashBalance, pushToast],
  );

  const placeLimitOrder = useCallback(
    (params: {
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
    }): boolean => {
      if (params.margin < 10 || params.triggerPrice <= 0) {
        pushToast('error', params.errorInvalid);
        return false;
      }
      if (params.margin > store.account.cashBalance) {
        pushToast('error', params.errorInsufficient);
        return false;
      }
      const order: PendingLimitOrder = {
        id: uid('lim'),
        symbol: params.symbol,
        side: params.side,
        margin: roundTo(params.margin, 2),
        leverage: params.leverage,
        triggerPrice: params.triggerPrice,
        stopLoss: params.stopLoss,
        takeProfit: params.takeProfit,
        createdAt: Date.now(),
      };
      setStore((prev) => ({
        ...prev,
        account: {
          ...prev.account,
          cashBalance: roundTo(prev.account.cashBalance - order.margin, 2),
        },
        pendingOrders: [order, ...prev.pendingOrders],
      }));
      pushToast('info', params.successMsg);
      return true;
    },
    [store.account.cashBalance, pushToast],
  );

  const placeFixedTrade = useCallback(
    (params: {
      symbol: string;
      direction: 'up' | 'down';
      stake: number;
      durationSec: number;
      successMsg: string;
      errorInsufficient: string;
      errorInvalid: string;
    }): boolean => {
      const def = MARKET_BY_SYMBOL[params.symbol];
      const q = quotesMap[params.symbol];
      if (!def || !q || params.stake < 10) {
        pushToast('error', params.errorInvalid);
        return false;
      }
      if (params.stake > store.account.cashBalance) {
        pushToast('error', params.errorInsufficient);
        return false;
      }
      const openedAt = Date.now();
      const ft: FixedTimeTrade = {
        id: uid('otc'),
        symbol: params.symbol,
        direction: params.direction,
        stake: roundTo(params.stake, 2),
        payoutPct: def.payoutPct,
        entryPrice: q.price,
        durationSec: params.durationSec,
        openedAt,
        expiresAt: openedAt + params.durationSec * 1000,
      };
      setStore((prev) => ({
        ...prev,
        account: {
          ...prev.account,
          cashBalance: roundTo(prev.account.cashBalance - ft.stake, 2),
        },
        fixedTrades: [ft, ...prev.fixedTrades],
      }));
      pushToast('success', params.successMsg);
      return true;
    },
    [quotesMap, store.account.cashBalance, pushToast],
  );

  const closePosition = useCallback(
    (positionId: string, msg: string) => {
      setStore((prev) => {
        const pos = prev.positions.find((p) => p.id === positionId);
        if (!pos) return prev;
        const q = quotesMap[pos.symbol];
        const exitPrice = q?.price ?? pos.entryPrice;
        const rawPnl = calcUnrealizedPnl(pos.side, pos.entryPrice, exitPrice, pos.qty);
        const finalPnl = Math.max(-pos.margin, rawPnl);
        const returned = Math.max(0, pos.margin + finalPnl);
        const closed: ClosedTrade = {
          id: uid('cls'),
          symbol: pos.symbol,
          mode: 'cfd',
          side: pos.side,
          amount: pos.margin,
          leverage: pos.leverage,
          entryPrice: pos.entryPrice,
          exitPrice,
          pnl: roundTo(finalPnl, 2),
          pnlPct: roundTo((finalPnl / pos.margin) * 100, 2),
          openedAt: pos.openedAt,
          closedAt: Date.now(),
          reason: 'manual',
        };
        return {
          ...prev,
          account: {
            ...prev.account,
            cashBalance: roundTo(prev.account.cashBalance + returned, 2),
          },
          positions: prev.positions.filter((p) => p.id !== positionId),
          history: [closed, ...prev.history].slice(0, 250),
        };
      });
      pushToast('info', msg);
    },
    [quotesMap, pushToast],
  );

  const updatePositionSlTp = useCallback((positionId: string, stopLoss: number | null, takeProfit: number | null) => {
    setStore((prev) => ({
      ...prev,
      positions: prev.positions.map((p) => (p.id === positionId ? { ...p, stopLoss, takeProfit } : p)),
    }));
  }, []);

  const cancelPendingOrder = useCallback((orderId: string) => {
    setStore((prev) => {
      const order = prev.pendingOrders.find((o) => o.id === orderId);
      if (!order) return prev;
      return {
        ...prev,
        account: {
          ...prev.account,
          cashBalance: roundTo(prev.account.cashBalance + order.margin, 2),
        },
        pendingOrders: prev.pendingOrders.filter((o) => o.id !== orderId),
      };
    });
  }, []);

  const toggleWatchlist = useCallback((symbol: string) => {
    setStore((prev) => {
      const exists = prev.watchlist.includes(symbol);
      const next = exists ? prev.watchlist.filter((s) => s !== symbol) : [...prev.watchlist, symbol];
      return { ...prev, watchlist: next.length > 0 ? next : [symbol] };
    });
  }, []);

  const topUpDemoBalance = useCallback(
    (amount: number, msg: string) => {
      setStore((prev) => ({
        ...prev,
        account: {
          ...prev.account,
          cashBalance: roundTo(prev.account.cashBalance + amount, 2),
          topUpCount: prev.account.topUpCount + 1,
        },
      }));
      pushToast('success', msg);
    },
    [pushToast],
  );

  const resetDemoAccount = useCallback(
    (name: string, email: string, startingBalance: number, msg: string) => {
      const newAcc = createInitialAccount(name || 'ডেমো ট্রেডার', email, startingBalance);
      setStore((prev) => ({
        account: newAcc,
        positions: [],
        pendingOrders: [],
        fixedTrades: [],
        history: [],
        watchlist: prev.watchlist,
        equitySnapshots: [{ time: Date.now(), equity: startingBalance }],
      }));
      pushToast('success', msg);
    },
    [pushToast],
  );

  return {
    store,
    quotesMap,
    marketsLoading,
    marketsError,
    lastSyncAt,
    metrics,
    nowTs,
    toasts,
    pushToast,
    dismissToast,
    refreshQuotes: fetchQuotes,
    placeMarketOrder,
    placeLimitOrder,
    placeFixedTrade,
    closePosition,
    updatePositionSlTp,
    cancelPendingOrder,
    toggleWatchlist,
    topUpDemoBalance,
    resetDemoAccount,
  };
}
