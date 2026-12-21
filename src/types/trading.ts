export type Language = 'bn' | 'en';
export type ThemeMode = 'dark' | 'light';
export type AppTab = 'trade' | 'markets' | 'portfolio' | 'history';
export type TradeEngineMode = 'cfd' | 'fixed';

export interface DemoAccount {
  id: string;
  name: string;
  email: string;
  startingBalance: number;
  cashBalance: number;
  createdAt: number;
  topUpCount: number;
  isDemo: true;
}

export interface CfdPosition {
  id: string;
  symbol: string;
  side: 'long' | 'short';
  margin: number;
  leverage: number;
  notional: number;
  qty: number;
  entryPrice: number;
  stopLoss: number | null;
  takeProfit: number | null;
  openedAt: number;
}

export interface PendingLimitOrder {
  id: string;
  symbol: string;
  side: 'long' | 'short';
  margin: number;
  leverage: number;
  triggerPrice: number;
  stopLoss: number | null;
  takeProfit: number | null;
  createdAt: number;
}

export interface FixedTimeTrade {
  id: string;
  symbol: string;
  direction: 'up' | 'down';
  stake: number;
  payoutPct: number;
  entryPrice: number;
  durationSec: number;
  openedAt: number;
  expiresAt: number;
}

export type CloseReason =
  | 'manual'
  | 'tp'
  | 'sl'
  | 'liquidated'
  | 'fixed_win'
  | 'fixed_loss'
  | 'fixed_draw';

export interface ClosedTrade {
  id: string;
  symbol: string;
  mode: TradeEngineMode;
  side: 'long' | 'short' | 'up' | 'down';
  amount: number;
  leverage: number;
  entryPrice: number;
  exitPrice: number;
  pnl: number;
  pnlPct: number;
  openedAt: number;
  closedAt: number;
  reason: CloseReason;
}

export interface DemoStoreState {
  account: DemoAccount;
  positions: CfdPosition[];
  pendingOrders: PendingLimitOrder[];
  fixedTrades: FixedTimeTrade[];
  history: ClosedTrade[];
  watchlist: string[];
  equitySnapshots: Array<{ time: number; equity: number }>;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}
