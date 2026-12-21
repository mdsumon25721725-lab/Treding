export type MarketCategory = 'crypto' | 'commodities' | 'forex' | 'otc' | 'stocks';

export type MarketSource = 'binance' | 'yahoo' | 'coingecko' | 'exchangerate' | 'otc-anchored' | 'reference';

export type ChartInterval = '1m' | '5m' | '15m' | '1h' | '4h' | '1d';

export interface MarketDefinition {
  symbol: string;
  ticker: string;
  nameEn: string;
  nameBn: string;
  category: MarketCategory;
  decimals: number;
  baseSymbol?: string; // For OTC markets anchored to a real market
  binanceSymbol?: string;
  yahooSymbol?: string;
  coingeckoId?: string;
  referencePrice: number; // Fallback anchor ONLY if all upstream APIs are unreachable
  payoutPct: number; // Payout percentage for Fixed-Time / Up-Down mode
  maxLeverage: number;
  volatility: number; // Typical per-tick relative move for OTC / micro-feed interpolation
  defaultOrderAmount: number;
}

export interface MarketQuote {
  symbol: string;
  price: number;
  prevClose: number;
  change: number;
  changePct: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  sparkline: number[];
  source: MarketSource;
  updatedAt: number;
  isLive: boolean;
}

export interface CandleBar {
  time: number; // Unix timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface CandlesResponse {
  symbol: string;
  interval: ChartInterval;
  candles: CandleBar[];
  source: MarketSource;
  isLive: boolean;
  updatedAt: number;
}

export const CATEGORY_LABELS: Record<MarketCategory | 'all', { bn: string; en: string }> = {
  all: { bn: 'সব মার্কেট', en: 'All' },
  crypto: { bn: 'ক্রিপ্টো', en: 'Crypto' },
  commodities: { bn: 'গোল্ড ও কমোডিটি', en: 'Gold & Metals' },
  forex: { bn: 'ফরেক্স / RR', en: 'Forex / RR' },
  otc: { bn: 'OTC ২৪/৭', en: 'OTC 24/7' },
  stocks: { bn: 'শেয়ার ও ইনডেক্স', en: 'Stocks & Indices' },
};

export const MARKETS: MarketDefinition[] = [
  // Crypto (Binance live + CoinGecko fallback)
  {
    symbol: 'BTCUSDT',
    ticker: 'BTC/USDT',
    nameEn: 'Bitcoin',
    nameBn: 'বিটকয়েন',
    category: 'crypto',
    decimals: 2,
    binanceSymbol: 'BTCUSDT',
    yahooSymbol: 'BTC-USD',
    coingeckoId: 'bitcoin',
    referencePrice: 94250,
    payoutPct: 86,
    maxLeverage: 20,
    volatility: 0.00055,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'ETHUSDT',
    ticker: 'ETH/USDT',
    nameEn: 'Ethereum',
    nameBn: 'ইথেরিয়াম',
    category: 'crypto',
    decimals: 2,
    binanceSymbol: 'ETHUSDT',
    yahooSymbol: 'ETH-USD',
    coingeckoId: 'ethereum',
    referencePrice: 3180,
    payoutPct: 85,
    maxLeverage: 20,
    volatility: 0.00065,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'SOLUSDT',
    ticker: 'SOL/USDT',
    nameEn: 'Solana',
    nameBn: 'সোলানা',
    category: 'crypto',
    decimals: 2,
    binanceSymbol: 'SOLUSDT',
    yahooSymbol: 'SOL-USD',
    coingeckoId: 'solana',
    referencePrice: 185,
    payoutPct: 84,
    maxLeverage: 20,
    volatility: 0.00085,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'BNBUSDT',
    ticker: 'BNB/USDT',
    nameEn: 'BNB',
    nameBn: 'বিএনবি',
    category: 'crypto',
    decimals: 2,
    binanceSymbol: 'BNBUSDT',
    yahooSymbol: 'BNB-USD',
    coingeckoId: 'binancecoin',
    referencePrice: 645,
    payoutPct: 83,
    maxLeverage: 15,
    volatility: 0.0006,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'XRPUSDT',
    ticker: 'XRP/USDT',
    nameEn: 'XRP',
    nameBn: 'এক্সআরপি',
    category: 'crypto',
    decimals: 4,
    binanceSymbol: 'XRPUSDT',
    yahooSymbol: 'XRP-USD',
    coingeckoId: 'ripple',
    referencePrice: 2.15,
    payoutPct: 82,
    maxLeverage: 15,
    volatility: 0.0008,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'DOGEUSDT',
    ticker: 'DOGE/USDT',
    nameEn: 'Dogecoin',
    nameBn: 'ডোজকয়েন',
    category: 'crypto',
    decimals: 5,
    binanceSymbol: 'DOGEUSDT',
    yahooSymbol: 'DOGE-USD',
    coingeckoId: 'dogecoin',
    referencePrice: 0.28,
    payoutPct: 80,
    maxLeverage: 10,
    volatility: 0.001,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'ADAUSDT',
    ticker: 'ADA/USDT',
    nameEn: 'Cardano',
    nameBn: 'কার্ডানো',
    category: 'crypto',
    decimals: 4,
    binanceSymbol: 'ADAUSDT',
    yahooSymbol: 'ADA-USD',
    coingeckoId: 'cardano',
    referencePrice: 0.78,
    payoutPct: 81,
    maxLeverage: 10,
    volatility: 0.00085,
    defaultOrderAmount: 100,
  },

  // Gold & Commodities
  {
    symbol: 'XAUUSD',
    ticker: 'XAU/USD',
    nameEn: 'Gold Spot',
    nameBn: 'গোল্ড (স্বর্ণ)',
    category: 'commodities',
    decimals: 2,
    binanceSymbol: 'PAXGUSDT', // 1:1 backed London physical gold bar fallback
    yahooSymbol: 'GC=F',
    coingeckoId: 'pax-gold',
    referencePrice: 2895,
    payoutPct: 88,
    maxLeverage: 20,
    volatility: 0.00032,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'PAXGUSDT',
    ticker: 'PAXG/USDT',
    nameEn: 'Gold Coin (PAXG)',
    nameBn: 'গোল্ড কয়েন (PAXG)',
    category: 'commodities',
    decimals: 2,
    binanceSymbol: 'PAXGUSDT',
    coingeckoId: 'pax-gold',
    referencePrice: 2898,
    payoutPct: 87,
    maxLeverage: 15,
    volatility: 0.00035,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'XAGUSD',
    ticker: 'XAG/USD',
    nameEn: 'Silver Spot',
    nameBn: 'সিলভার (রুপা)',
    category: 'commodities',
    decimals: 3,
    yahooSymbol: 'SI=F',
    referencePrice: 32.45,
    payoutPct: 84,
    maxLeverage: 15,
    volatility: 0.00048,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'WTIUSD',
    ticker: 'WTI/USD',
    nameEn: 'Crude Oil',
    nameBn: 'ক্রুড অয়েল (তেল)',
    category: 'commodities',
    decimals: 2,
    yahooSymbol: 'CL=F',
    referencePrice: 71.8,
    payoutPct: 83,
    maxLeverage: 15,
    volatility: 0.0005,
    defaultOrderAmount: 100,
  },

  // Forex & RR
  {
    symbol: 'EURUSD',
    ticker: 'EUR/USD',
    nameEn: 'Euro / US Dollar',
    nameBn: 'ইউরো / ডলার (EUR/USD)',
    category: 'forex',
    decimals: 5,
    yahooSymbol: 'EURUSD=X',
    referencePrice: 1.0842,
    payoutPct: 89,
    maxLeverage: 20,
    volatility: 0.00018,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'GBPUSD',
    ticker: 'GBP/USD',
    nameEn: 'British Pound / USD',
    nameBn: 'পাউন্ড / ডলার (GBP/USD)',
    category: 'forex',
    decimals: 5,
    yahooSymbol: 'GBPUSD=X',
    referencePrice: 1.2685,
    payoutPct: 87,
    maxLeverage: 20,
    volatility: 0.00022,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'USDJPY',
    ticker: 'USD/JPY',
    nameEn: 'US Dollar / Yen',
    nameBn: 'ডলার / ইয়েন (USD/JPY)',
    category: 'forex',
    decimals: 3,
    yahooSymbol: 'JPY=X',
    referencePrice: 151.45,
    payoutPct: 86,
    maxLeverage: 20,
    volatility: 0.00022,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'GBPJPY',
    ticker: 'GBP/JPY',
    nameEn: 'Pound / Yen',
    nameBn: 'পাউন্ড / ইয়েন (GBP/JPY)',
    category: 'forex',
    decimals: 3,
    yahooSymbol: 'GBPJPY=X',
    referencePrice: 192.12,
    payoutPct: 85,
    maxLeverage: 20,
    volatility: 0.00028,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'AUDUSD',
    ticker: 'AUD/USD',
    nameEn: 'Australian Dollar / USD',
    nameBn: 'অস্ট্রেলিয়ান ডলার / USD',
    category: 'forex',
    decimals: 5,
    yahooSymbol: 'AUDUSD=X',
    referencePrice: 0.6542,
    payoutPct: 84,
    maxLeverage: 20,
    volatility: 0.00024,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'USDBDT',
    ticker: 'USD/BDT',
    nameEn: 'US Dollar / Taka',
    nameBn: 'ডলার / টাকা (USD/BDT)',
    category: 'forex',
    decimals: 2,
    yahooSymbol: 'BDT=X',
    referencePrice: 121.5,
    payoutPct: 88,
    maxLeverage: 10,
    volatility: 0.00018,
    defaultOrderAmount: 100,
  },

  // OTC Markets (24/7 anchored to real rates)
  {
    symbol: 'EURUSD_OTC',
    ticker: 'EUR/USD OTC',
    nameEn: 'EUR/USD (24/7 OTC)',
    nameBn: 'EUR/USD (OTC ২৪/৭)',
    category: 'otc',
    decimals: 5,
    baseSymbol: 'EURUSD',
    referencePrice: 1.0842,
    payoutPct: 91,
    maxLeverage: 20,
    volatility: 0.00026,
    defaultOrderAmount: 50,
  },
  {
    symbol: 'GBPUSD_OTC',
    ticker: 'GBP/USD OTC',
    nameEn: 'GBP/USD (24/7 OTC)',
    nameBn: 'GBP/USD (OTC ২৪/৭)',
    category: 'otc',
    decimals: 5,
    baseSymbol: 'GBPUSD',
    referencePrice: 1.2685,
    payoutPct: 90,
    maxLeverage: 20,
    volatility: 0.00028,
    defaultOrderAmount: 50,
  },
  {
    symbol: 'USDBDT_OTC',
    ticker: 'USD/BDT OTC',
    nameEn: 'USD/BDT (24/7 OTC)',
    nameBn: 'USD/BDT (OTC ২৪/৭)',
    category: 'otc',
    decimals: 2,
    baseSymbol: 'USDBDT',
    referencePrice: 121.5,
    payoutPct: 92,
    maxLeverage: 10,
    volatility: 0.00032,
    defaultOrderAmount: 50,
  },
  {
    symbol: 'XAUUSD_OTC',
    ticker: 'Gold OTC',
    nameEn: 'Gold (24/7 OTC)',
    nameBn: 'গোল্ড (OTC ২৪/৭)',
    category: 'otc',
    decimals: 2,
    baseSymbol: 'XAUUSD',
    referencePrice: 2895,
    payoutPct: 90,
    maxLeverage: 20,
    volatility: 0.00042,
    defaultOrderAmount: 50,
  },
  {
    symbol: 'BTCUSD_OTC',
    ticker: 'BTC OTC',
    nameEn: 'Bitcoin (24/7 OTC)',
    nameBn: 'বিটকয়েন (OTC ২৪/৭)',
    category: 'otc',
    decimals: 2,
    baseSymbol: 'BTCUSDT',
    referencePrice: 94250,
    payoutPct: 89,
    maxLeverage: 20,
    volatility: 0.00068,
    defaultOrderAmount: 50,
  },
  {
    symbol: 'WTI_OTC',
    ticker: 'Oil OTC',
    nameEn: 'Crude Oil (24/7 OTC)',
    nameBn: 'অয়েল (OTC ২৪/৭)',
    category: 'otc',
    decimals: 2,
    baseSymbol: 'WTIUSD',
    referencePrice: 71.8,
    payoutPct: 88,
    maxLeverage: 15,
    volatility: 0.00058,
    defaultOrderAmount: 50,
  },

  // Stocks & Indices
  {
    symbol: 'SPX',
    ticker: 'S&P 500',
    nameEn: 'S&P 500 Index',
    nameBn: 'এসএন্ডপি ৫০০ (US500)',
    category: 'stocks',
    decimals: 2,
    yahooSymbol: '^GSPC',
    referencePrice: 5980,
    payoutPct: 84,
    maxLeverage: 10,
    volatility: 0.00028,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'IXIC',
    ticker: 'NASDAQ',
    nameEn: 'NASDAQ Composite',
    nameBn: 'নাসডাক ইনডেক্স',
    category: 'stocks',
    decimals: 2,
    yahooSymbol: '^IXIC',
    referencePrice: 19240,
    payoutPct: 84,
    maxLeverage: 10,
    volatility: 0.00035,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'AAPL',
    ticker: 'AAPL',
    nameEn: 'Apple Inc.',
    nameBn: 'অ্যাপল (Apple)',
    category: 'stocks',
    decimals: 2,
    yahooSymbol: 'AAPL',
    referencePrice: 232.4,
    payoutPct: 82,
    maxLeverage: 10,
    volatility: 0.0004,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'NVDA',
    ticker: 'NVDA',
    nameEn: 'NVIDIA Corp.',
    nameBn: 'এনভিডিয়া (NVIDIA)',
    category: 'stocks',
    decimals: 2,
    yahooSymbol: 'NVDA',
    referencePrice: 138.2,
    payoutPct: 83,
    maxLeverage: 10,
    volatility: 0.0006,
    defaultOrderAmount: 100,
  },
  {
    symbol: 'TSLA',
    ticker: 'TSLA',
    nameEn: 'Tesla Inc.',
    nameBn: 'টেসলা (Tesla)',
    category: 'stocks',
    decimals: 2,
    yahooSymbol: 'TSLA',
    referencePrice: 325.6,
    payoutPct: 82,
    maxLeverage: 10,
    volatility: 0.0007,
    defaultOrderAmount: 100,
  },
];

export const MARKET_BY_SYMBOL: Record<string, MarketDefinition> = Object.fromEntries(
  MARKETS.map((m) => [m.symbol, m]),
);

export const INTERVAL_SECONDS: Record<ChartInterval, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1h': 3600,
  '4h': 14400,
  '1d': 86400,
};
