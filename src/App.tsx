import { useEffect, useState } from 'react';
import { CheckCircle2, Info, Moon, Sun, X, XCircle } from 'lucide-react';
import { MARKET_BY_SYMBOL, MARKETS } from './shared/markets';
import type { AppTab, Language, ThemeMode } from './types/trading';
import { formatCurrency } from './lib/format';
import { UI_TEXT } from './lib/i18n';
import { useDemoStore } from './lib/useDemoStore';
import { CandlestickChart } from './components/CandlestickChart';
import { MarketList } from './components/MarketList';
import { OrderPanel } from './components/OrderPanel';
import { PositionsPanel } from './components/PositionsPanel';
import { DemoAccountModal } from './components/DemoAccountModal';
import { MarketsView } from './components/MarketsView';
import { PortfolioView } from './components/PortfolioView';
import { HistoryView } from './components/HistoryView';
import { OrderBookPanel } from './components/OrderBookPanel';
import { QuickMarketStrip } from './components/QuickMarketStrip';

const PREF_KEY = 'nirapod_trade_prefs_v1';

function loadPrefs(): { lang: Language; theme: ThemeMode } {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        lang: p.lang === 'en' ? 'en' : 'bn',
        theme: p.theme === 'light' ? 'light' : 'dark',
      };
    }
  } catch {
    // Ignore storage issues
  }
  return { lang: 'bn', theme: 'dark' };
}

export default function App() {
  const initialPrefs = loadPrefs();
  const [lang, setLang] = useState<Language>(initialPrefs.lang);
  const [theme, setTheme] = useState<ThemeMode>(initialPrefs.theme);
  const [tab, setTab] = useState<AppTab>('trade');
  const [selectedSymbol, setSelectedSymbol] = useState<string>('BTCUSDT');
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [pickedLimitPrice, setPickedLimitPrice] = useState<{ price: number; seq: number } | null>(null);

  const {
    store,
    quotesMap,
    metrics,
    toasts,
    pushToast,
    dismissToast,
    placeMarketOrder,
    placeLimitOrder,
    closePosition,
    updatePositionSlTp,
    cancelPendingOrder,
    toggleWatchlist,
    topUpDemoBalance,
    resetDemoAccount,
  } = useDemoStore();

  const t = UI_TEXT[lang];

  // Sync theme class on <html> and persist preferences
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.lang = lang;
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ lang, theme }));
    } catch {
      // Ignore
    }
  }, [lang, theme]);

  const activeMarket = MARKET_BY_SYMBOL[selectedSymbol] || MARKETS[0];
  const activeQuote = quotesMap[activeMarket.symbol];

  const handleSelectAndTrade = (symbol: string) => {
    setSelectedSymbol(symbol);
    setTab('trade');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: Array<{ key: AppTab; label: string }> = [
    { key: 'trade', label: t.navTrade },
    { key: 'markets', label: t.navMarkets },
    { key: 'portfolio', label: t.navPortfolio },
    { key: 'history', label: t.navHistory },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900 dark:bg-[#0B0E14] dark:text-[#EAECEF]">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 h-14 bg-white/95 dark:bg-[#0E131B]/95 backdrop-blur border-b border-slate-200 dark:border-[#1E2633]">
        <div className="h-full max-w-[1600px] mx-auto px-4 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setTab('trade')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-[#EAECEF] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.brand}
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`relative py-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === item.key
                    ? 'text-slate-900 dark:text-[#F0B90B]'
                    : 'text-slate-500 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-[#EAECEF]'
                }`}
              >
                {item.label}
                {tab === item.key && (
                  <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-[#F0B90B]" />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single primary action (Demo Account balance button) */}
          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className="px-3.5 py-1.5 rounded-md bg-[#F0B90B] hover:bg-[#dca90a] text-[#0B0E14] font-mono text-xs font-bold tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.demoModeBtn} · {formatCurrency(metrics.equity)}
          </button>
        </div>
      </header>

      {/* Mobile Navigation Strip (only visible < md) */}
      <nav className="md:hidden flex items-center justify-around border-b border-slate-200 dark:border-[#1E2633] bg-white dark:bg-[#0E131B]">
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              tab === item.key
                ? 'border-[#F0B90B] text-slate-900 dark:text-[#F0B90B]'
                : 'border-transparent text-slate-500 dark:text-[#848E9C]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Main Content */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-4 py-4">
        {tab === 'trade' && (
          <>
            <QuickMarketStrip
              selectedSymbol={activeMarket.symbol}
              onSelect={setSelectedSymbol}
              quotesMap={quotesMap}
            />
            <div className="grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)_320px] gap-4 items-start">
              {/* Left Sidebar: Live Markets & OTC */}
              <div className="order-3 lg:order-1">
                <MarketList
                  selectedSymbol={activeMarket.symbol}
                  onSelect={setSelectedSymbol}
                  quotesMap={quotesMap}
                  watchlist={store.watchlist}
                  onToggleWatchlist={toggleWatchlist}
                  lang={lang}
                />
              </div>

              {/* Center: Candlestick Chart + Active Positions/Orders */}
              <div className="order-1 lg:order-2 space-y-4 min-w-0">
                <CandlestickChart
                  market={activeMarket}
                  quote={activeQuote}
                  lang={lang}
                  theme={theme}
                  positions={store.positions}
                  fixedTrades={store.fixedTrades}
                />
                <PositionsPanel
                  positions={store.positions}
                  pendingOrders={store.pendingOrders}
                  history={store.history}
                  quotesMap={quotesMap}
                  lang={lang}
                  onClosePosition={closePosition}
                  onCancelOrder={cancelPendingOrder}
                  onUpdateSlTp={updatePositionSlTp}
                  onSelectSymbol={setSelectedSymbol}
                />
              </div>

              {/* Right: Order Execution Panel + Live Order Book */}
              <div className="order-2 lg:order-3 space-y-4">
                <OrderPanel
                  market={activeMarket}
                  quote={activeQuote}
                  cashBalance={metrics.cashBalance}
                  lang={lang}
                  onMarketOrder={placeMarketOrder}
                  onLimitOrder={placeLimitOrder}
                  onOpenAccountModal={() => setAccountModalOpen(true)}
                  pickedLimitPrice={pickedLimitPrice}
                />
                <OrderBookPanel
                  market={activeMarket}
                  quote={activeQuote}
                  lang={lang}
                  onPickPrice={(price) => setPickedLimitPrice({ price, seq: Date.now() })}
                />
              </div>
            </div>
          </>
        )}

        {tab === 'markets' && (
          <MarketsView
            quotesMap={quotesMap}
            watchlist={store.watchlist}
            onToggleWatchlist={toggleWatchlist}
            onTradeSymbol={handleSelectAndTrade}
            lang={lang}
          />
        )}

        {tab === 'portfolio' && (
          <PortfolioView
            account={store.account}
            metrics={metrics}
            positions={store.positions}
            pendingOrders={store.pendingOrders}
            history={store.history}
            equitySnapshots={store.equitySnapshots}
            quotesMap={quotesMap}
            lang={lang}
            onOpenAccountModal={() => setAccountModalOpen(true)}
            onTradeSymbol={handleSelectAndTrade}
            onClosePosition={closePosition}
            onCancelOrder={cancelPendingOrder}
          />
        )}

        {tab === 'history' && <HistoryView history={store.history} lang={lang} />}
      </main>

      {/* Quiet Footer with Language & Theme Controls */}
      <footer className="mt-8 border-t border-slate-200 dark:border-[#1E2633] bg-white dark:bg-[#0E131B]">
        <div className="max-w-[1600px] mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-[#848E9C]">
          <p className="text-center sm:text-left">{t.footerNotice}</p>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center rounded-md border border-slate-200 dark:border-[#1E2633] overflow-hidden">
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  lang === 'bn'
                    ? 'bg-slate-900 text-white dark:bg-[#F0B90B] dark:text-[#0B0E14]'
                    : 'hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  lang === 'en'
                    ? 'bg-slate-900 text-white dark:bg-[#F0B90B] dark:text-[#0B0E14]'
                    : 'hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label="Toggle theme"
              className="p-1.5 rounded-md border border-slate-200 dark:border-[#1E2633] hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </footer>

      {/* Demo Account Modal */}
      <DemoAccountModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        account={store.account}
        equity={metrics.equity}
        lang={lang}
        onTopUp={topUpDemoBalance}
        onReset={resetDemoAccount}
        onRealLockedClick={() => pushToast('info', t.realLockedToast)}
      />

      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-lg bg-white dark:bg-[#18202E] border border-slate-200 dark:border-[#2A3446] shadow-lg text-xs font-medium text-slate-900 dark:text-[#EAECEF]"
          >
            {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[#0ECB81] shrink-0" />}
            {toast.type === 'error' && <XCircle className="w-4 h-4 text-[#F6465D] shrink-0" />}
            {toast.type === 'info' && <Info className="w-4 h-4 text-[#F0B90B] shrink-0" />}
            <span className="flex-1">{toast.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              aria-label="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
