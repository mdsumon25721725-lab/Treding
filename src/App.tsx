import { useEffect, useState } from 'react';
import { CheckCircle2, Info, LayoutGrid, MessageSquare, Moon, Sun, X, XCircle } from 'lucide-react';
import { MARKET_BY_SYMBOL, MARKETS } from './shared/markets';
import { PLATFORM_BY_ID, type PlatformId } from './shared/platforms';
import type { AppTab, Language, ThemeMode } from './types/trading';
import { formatCurrency } from './lib/format';
import { UI_TEXT } from './lib/i18n';
import { useDemoStore } from './lib/useDemoStore';
import { CandlestickChart } from './components/CandlestickChart';
import { MarketList } from './components/MarketList';
import { OrderPanel } from './components/OrderPanel';
import { MobileTradeDock } from './components/MobileTradeDock';
import { PositionsPanel } from './components/PositionsPanel';
import { DemoAccountModal } from './components/DemoAccountModal';
import { MarketsView } from './components/MarketsView';
import { PortfolioView } from './components/PortfolioView';
import { HistoryView } from './components/HistoryView';
import { OrderBookPanel } from './components/OrderBookPanel';
import { QuickMarketStrip } from './components/QuickMarketStrip';
import { PlatformLauncher } from './components/PlatformLauncher';
import { DerivP2pPanel } from './components/DerivP2pPanel';

const PREF_KEY = 'nirapod_trade_prefs_v1';
const PLATFORM_KEY = 'nirapod_trade_platform_v1';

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

function loadSavedPlatform(): PlatformId | null {
  try {
    const raw = localStorage.getItem(PLATFORM_KEY) as PlatformId | null;
    if (raw && raw in PLATFORM_BY_ID) return raw;
  } catch {
    // Ignore
  }
  return null;
}

export default function App() {
  const initialPrefs = loadPrefs();
  const savedPlatform = loadSavedPlatform();

  const [lang, setLang] = useState<Language>(initialPrefs.lang);
  const [theme, setTheme] = useState<ThemeMode>(initialPrefs.theme);
  const [platformId, setPlatformId] = useState<PlatformId | null>(savedPlatform);
  const [showLauncher, setShowLauncher] = useState<boolean>(savedPlatform === null);
  const [tab, setTab] = useState<AppTab>('trade');
  const [selectedSymbol, setSelectedSymbol] = useState<string>(
    savedPlatform ? PLATFORM_BY_ID[savedPlatform].defaultSymbol : 'BTCUSDT',
  );
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [p2pOpen, setP2pOpen] = useState(false);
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
  const activePlatform = PLATFORM_BY_ID[platformId || 'all'];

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

  const handleSelectPlatform = (id: PlatformId) => {
    const model = PLATFORM_BY_ID[id];
    setPlatformId(id);
    setSelectedSymbol(model.defaultSymbol);
    setTab('trade');
    setP2pOpen(false);
    setShowLauncher(false);
    try {
      localStorage.setItem(PLATFORM_KEY, id);
    } catch {
      // Ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeMarket = MARKET_BY_SYMBOL[selectedSymbol] || MARKETS[0];
  const activeQuote = quotesMap[activeMarket.symbol];

  const handleSelectAndTrade = (symbol: string) => {
    setSelectedSymbol(symbol);
    setTab('trade');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Entry Platform Model Selector Screen (Quotex / Binance / Exness / Deriv / All Markets)
  if (showLauncher) {
    return (
      <PlatformLauncher
        lang={lang}
        onChangeLang={setLang}
        onSelectPlatform={handleSelectPlatform}
        currentPlatformId={platformId}
        quotesMap={quotesMap}
        onClose={platformId ? () => setShowLauncher(false) : undefined}
      />
    );
  }

  const navItems: Array<{ key: AppTab; label: string }> = [
    { key: 'trade', label: t.navTrade },
    { key: 'markets', label: t.navMarkets },
    { key: 'portfolio', label: t.navPortfolio },
    { key: 'history', label: t.navHistory },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900 dark:bg-[#0B0E14] dark:text-[#EAECEF]">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 h-13 sm:h-14 bg-white/95 dark:bg-[#0E131B]/95 backdrop-blur border-b border-slate-200 dark:border-[#1E2633]">
        <div className="h-full max-w-[1600px] mx-auto px-3 sm:px-4 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Active Platform Model wordmark (click to switch model) */}
          <button
            type="button"
            onClick={() => setShowLauncher(true)}
            className="inline-flex items-center gap-2 text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-[#EAECEF] whitespace-nowrap shrink-0 cursor-pointer"
            title={lang === 'bn' ? 'ট্রেডিং মডেল বদলান' : 'Switch trading model'}
          >
            <span
              className="w-6 h-6 rounded-md inline-flex items-center justify-center font-mono text-[10px] font-bold shrink-0"
              style={{ backgroundColor: activePlatform.accent, color: activePlatform.accentText }}
              aria-hidden="true"
            >
              {activePlatform.id === 'quotex'
                ? 'QX'
                : activePlatform.id === 'binance'
                  ? 'BN'
                  : activePlatform.id === 'exness'
                    ? 'EX'
                    : activePlatform.id === 'deriv'
                      ? 'DV'
                      : 'NT'}
            </span>
            <span>{activePlatform.id === 'all' ? t.brand : activePlatform.shortName}</span>
            <LayoutGrid className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {/* Zone 2: 4 concise single-line nav links (desktop) */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className="relative py-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{ color: tab === item.key ? activePlatform.accent : undefined }}
              >
                <span className={tab === item.key ? '' : 'text-slate-500 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-[#EAECEF]'}>
                  {item.label}
                </span>
                {tab === item.key && (
                  <span
                    className="absolute left-0 right-0 bottom-0 h-0.5"
                    style={{ backgroundColor: activePlatform.accent }}
                  />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: P2P chat trigger (in Deriv / Binary mode) + Demo Account button */}
          <div className="flex items-center gap-2 shrink-0">
            {activePlatform.id === 'deriv' && (
              <button
                type="button"
                onClick={() => setP2pOpen(true)}
                style={{ borderColor: `${activePlatform.accent}88`, color: activePlatform.accent }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-bold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                title={lang === 'bn' ? 'P2P চ্যাট ও ডেমো ডিল' : 'P2P Chat & Demo Deals'}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>P2P</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              style={{ backgroundColor: activePlatform.accent, color: activePlatform.accentText }}
              className="px-3 py-1.5 rounded-md font-mono text-xs font-bold tabular-nums transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'bn' ? 'ডেমো' : 'Demo'} · {formatCurrency(metrics.equity)}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Strip (only visible < md) */}
      <nav className="md:hidden flex items-center justify-around border-b border-slate-200 dark:border-[#1E2633] bg-white dark:bg-[#0E131B]">
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            style={
              tab === item.key
                ? { borderBottomColor: activePlatform.accent, color: activePlatform.accent }
                : undefined
            }
            className={`flex-1 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              tab === item.key
                ? ''
                : 'border-transparent text-slate-500 dark:text-[#848E9C]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Main Content */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-2.5 sm:px-4 py-2.5 sm:py-4">
        {tab === 'trade' && (
          <>
            <QuickMarketStrip
              selectedSymbol={activeMarket.symbol}
              onSelect={setSelectedSymbol}
              quotesMap={quotesMap}
              featuredSymbols={activePlatform.featuredSymbols}
              accentColor={activePlatform.accent}
              surfaceDark={activePlatform.surfaceDark}
              borderDark={activePlatform.borderDark}
              theme={theme}
            />

            <div className="grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)_320px] gap-3 sm:gap-4 items-start">
              {/* Left Sidebar: Live Markets (desktop left, mobile below positions) */}
              <div className="order-4 lg:order-1">
                <MarketList
                  key={activePlatform.id}
                  selectedSymbol={activeMarket.symbol}
                  onSelect={setSelectedSymbol}
                  quotesMap={quotesMap}
                  watchlist={store.watchlist}
                  onToggleWatchlist={toggleWatchlist}
                  lang={lang}
                  defaultCategory={activePlatform.defaultCategory}
                  preferredOrder={activePlatform.preferredOrder}
                  accentColor={activePlatform.accent}
                  accentText={activePlatform.accentText}
                  surfaceDark={activePlatform.surfaceDark}
                  borderDark={activePlatform.borderDark}
                  theme={theme}
                />
              </div>

              {/* Center: Candlestick Chart + Immediate Mobile Trade Dock + Positions */}
              <div className="order-1 lg:order-2 space-y-2.5 sm:space-y-4 min-w-0">
                <CandlestickChart
                  market={activeMarket}
                  quote={activeQuote}
                  lang={lang}
                  theme={theme}
                  positions={store.positions}
                  fixedTrades={store.fixedTrades}
                  accentColor={activePlatform.accent}
                  accentText={activePlatform.accentText}
                  surfaceDark={activePlatform.surfaceDark}
                  borderDark={activePlatform.borderDark}
                />

                {/* IMMEDIATE zero-scroll Buy/Sell trade dock RIGHT underneath the chart on mobile & tablet */}
                <MobileTradeDock
                  key={`${activePlatform.id}-${activeMarket.symbol}`}
                  market={activeMarket}
                  quote={activeQuote}
                  cashBalance={metrics.cashBalance}
                  lang={lang}
                  theme={theme}
                  defaultLeverage={activePlatform.defaultLeverage}
                  accentColor={activePlatform.accent}
                  accentText={activePlatform.accentText}
                  surfaceDark={activePlatform.surfaceDark}
                  borderDark={activePlatform.borderDark}
                  onMarketOrder={placeMarketOrder}
                  onLimitOrder={placeLimitOrder}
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
                  accentColor={activePlatform.accent}
                  accentText={activePlatform.accentText}
                  surfaceDark={activePlatform.surfaceDark}
                  borderDark={activePlatform.borderDark}
                  theme={theme}
                />
              </div>

              {/* Right Column: Full Order Panel (desktop only, mobile uses dock right below chart!) + Live Order Book */}
              <div className="order-3 space-y-3 sm:space-y-4">
                <div className="hidden lg:block">
                  <OrderPanel
                    market={activeMarket}
                    quote={activeQuote}
                    cashBalance={metrics.cashBalance}
                    lang={lang}
                    onMarketOrder={placeMarketOrder}
                    onLimitOrder={placeLimitOrder}
                    onOpenAccountModal={() => setAccountModalOpen(true)}
                    pickedLimitPrice={pickedLimitPrice}
                    accentColor={activePlatform.accent}
                    surfaceDark={activePlatform.surfaceDark}
                    borderDark={activePlatform.borderDark}
                    theme={theme}
                  />
                </div>
                <OrderBookPanel
                  market={activeMarket}
                  quote={activeQuote}
                  lang={lang}
                  onPickPrice={(price) => setPickedLimitPrice({ price, seq: Date.now() })}
                  accentColor={activePlatform.accent}
                  surfaceDark={activePlatform.surfaceDark}
                  borderDark={activePlatform.borderDark}
                  theme={theme}
                />
              </div>
            </div>
          </>
        )}

        {tab === 'markets' && (
          <MarketsView
            key={activePlatform.id}
            quotesMap={quotesMap}
            watchlist={store.watchlist}
            onToggleWatchlist={toggleWatchlist}
            onTradeSymbol={handleSelectAndTrade}
            lang={lang}
            defaultCategory={activePlatform.defaultCategory}
            preferredOrder={activePlatform.preferredOrder}
            accentColor={activePlatform.accent}
            accentText={activePlatform.accentText}
            surfaceDark={activePlatform.surfaceDark}
            borderDark={activePlatform.borderDark}
            theme={theme}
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
            accentColor={activePlatform.accent}
            accentText={activePlatform.accentText}
            surfaceDark={activePlatform.surfaceDark}
            borderDark={activePlatform.borderDark}
            theme={theme}
          />
        )}

        {tab === 'history' && (
          <HistoryView
            history={store.history}
            lang={lang}
            accentColor={activePlatform.accent}
            accentText={activePlatform.accentText}
            surfaceDark={activePlatform.surfaceDark}
            borderDark={activePlatform.borderDark}
            theme={theme}
          />
        )}
      </main>

      {/* Quiet Footer with Model Switch, Language & Theme Controls */}
      <footer className="mt-6 border-t border-slate-200 dark:border-[#1E2633] bg-white dark:bg-[#0E131B]">
        <div className="max-w-[1600px] mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-[#848E9C]">
          <p className="text-center sm:text-left">{t.footerNotice}</p>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowLauncher(true)}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#1E2633] hover:text-slate-900 dark:hover:text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
            >
              {lang === 'bn' ? 'মডেল বদলান' : 'Switch Model'}
            </button>

            <div className="flex items-center rounded-md border border-slate-200 dark:border-[#1E2633] overflow-hidden">
              <button
                type="button"
                onClick={() => setLang('bn')}
                style={
                  lang === 'bn'
                    ? { backgroundColor: activePlatform.accent, color: activePlatform.accentText }
                    : undefined
                }
                className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  lang === 'bn'
                    ? ''
                    : 'hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                style={
                  lang === 'en'
                    ? { backgroundColor: activePlatform.accent, color: activePlatform.accentText }
                    : undefined
                }
                className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  lang === 'en'
                    ? ''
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

      {/* Side-edge P2P Chat tab visible inside Deriv / Binary mode */}
      {activePlatform.id === 'deriv' && !p2pOpen && (
        <button
          type="button"
          onClick={() => setP2pOpen(true)}
          style={{ backgroundColor: activePlatform.accent, color: activePlatform.accentText }}
          className="fixed right-0 top-1/2 -translate-y-1/2 z-40 px-2 py-3 rounded-l-lg shadow-lg flex flex-col items-center gap-1 cursor-pointer hover:opacity-95 transition-opacity"
          aria-label={lang === 'bn' ? 'P2P চ্যাট খুলুন' : 'Open P2P Chat'}
        >
          <MessageSquare className="w-4 h-4" />
          <span className="text-[10px] font-bold [writing-mode:vertical-rl] tracking-wider">
            P2P
          </span>
        </button>
      )}

      {/* Real-Time WebSocket P2P Chat & Demo Deal Side Drawer */}
      <DerivP2pPanel
        open={p2pOpen}
        onClose={() => setP2pOpen(false)}
        defaultSymbol={activeMarket.symbol}
        defaultName={store.account.name}
        lang={lang}
        theme={theme}
        accentColor={activePlatform.accent}
        accentText={activePlatform.accentText}
        surfaceDark={activePlatform.surfaceDark}
        borderDark={activePlatform.borderDark}
      />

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
        accentColor={activePlatform.accent}
        accentText={activePlatform.accentText}
        surfaceDark={activePlatform.surfaceDark}
        borderDark={activePlatform.borderDark}
        theme={theme}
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
            {toast.type === 'info' && <Info className="w-4 h-4 shrink-0" style={{ color: activePlatform.accent }} />}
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
