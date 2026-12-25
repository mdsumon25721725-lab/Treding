import type { MarketCategory } from './markets';

export type PlatformId = 'quotex' | 'binance' | 'exness' | 'deriv' | 'all';

export interface PlatformModel {
  id: PlatformId;
  shortName: string;
  nameBn: string;
  nameEn: string;
  subtitleBn: string;
  subtitleEn: string;
  accent: string;
  accentText: string; // High-contrast ink color when placed on top of accent
  surfaceDark: string;
  borderDark: string;
  defaultSymbol: string;
  defaultCategory: 'all' | MarketCategory;
  featuredSymbols: string[];
  preferredOrder: MarketCategory[];
  defaultLeverage: number;
  highlightBn: string;
  highlightEn: string;
}

export const PLATFORM_MODELS: PlatformModel[] = [
  {
    id: 'quotex',
    shortName: 'Quotex',
    nameBn: 'Quotex মডেল (ডেমো)',
    nameEn: 'Quotex Style (Demo)',
    subtitleBn: 'OTC ২৪/৭ ও ফরেক্স পেয়ার · দ্রুত ১-ট্যাপ চার্ট ও ট্রেড প্যানেল',
    subtitleEn: 'OTC 24/7 & major FX pairs · Fast 1-tap chart-and-trade dock',
    accent: '#2B9DF4',
    accentText: '#FFFFFF',
    surfaceDark: '#161B2A',
    borderDark: '#232C42',
    defaultSymbol: 'EURUSD_OTC',
    defaultCategory: 'otc',
    featuredSymbols: ['EURUSD_OTC', 'GBPUSD_OTC', 'USDBDT_OTC', 'XAUUSD_OTC', 'BTCUSD_OTC', 'WTI_OTC'],
    preferredOrder: ['otc', 'forex', 'commodities', 'crypto', 'stocks'],
    defaultLeverage: 5,
    highlightBn: 'চার্টের ঠিক নিচেই তাৎক্ষণিক বাই/সেল কন্ট্রোল',
    highlightEn: 'Compact Buy/Sell bar right under the live chart',
  },
  {
    id: 'binance',
    shortName: 'Binance',
    nameBn: 'Binance মডেল (ডেমো)',
    nameEn: 'Binance Style (Demo)',
    subtitleBn: 'ক্রিপ্টো ও গোল্ড কয়েন · লাইভ অর্ডার বুক ও মার্জিন ট্রেডিং',
    subtitleEn: 'Crypto & Gold coin · Live order book & margin execution',
    accent: '#F0B90B',
    accentText: '#0B0E14',
    surfaceDark: '#121721',
    borderDark: '#1E2633',
    defaultSymbol: 'BTCUSDT',
    defaultCategory: 'crypto',
    featuredSymbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT', 'PAXGUSDT'],
    preferredOrder: ['crypto', 'commodities', 'otc', 'forex', 'stocks'],
    defaultLeverage: 10,
    highlightBn: 'বিটকয়েন, ইথেরিয়াম, সোলানা, BNB ও অর্ডার বুক',
    highlightEn: 'BTC, ETH, SOL, BNB with Bid/Ask depth',
  },
  {
    id: 'exness',
    shortName: 'Exness',
    nameBn: 'Exness মডেল (ডেমো)',
    nameEn: 'Exness Style (Demo)',
    subtitleBn: 'গোল্ড (XAU/USD), ফরেক্স ও RR · SL/TP ও লিভারেজ ক্যালকুলেটর',
    subtitleEn: 'Gold (XAU/USD), Forex & RR · SL/TP & leverage focus',
    accent: '#FFCF00',
    accentText: '#0B0E14',
    surfaceDark: '#14171D',
    borderDark: '#232833',
    defaultSymbol: 'XAUUSD',
    defaultCategory: 'commodities',
    featuredSymbols: ['XAUUSD', 'XAGUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'USDBDT', 'WTIUSD'],
    preferredOrder: ['commodities', 'forex', 'otc', 'stocks', 'crypto'],
    defaultLeverage: 20,
    highlightBn: 'ফরেক্স, গোল্ড, অয়েল ও রিস্ক-রিওয়ার্ড (SL/TP)',
    highlightEn: 'Gold, oil, major FX pairs & R:R calculator',
  },
  {
    id: 'deriv',
    shortName: 'Deriv',
    nameBn: 'Deriv / Binary মডেল (ডেমো)',
    nameEn: 'Deriv / Binary Style (Demo)',
    subtitleBn: 'ইনডেক্স, শেয়ার ও ২৪/৭ OTC · সাথে লাইভ P2P চ্যাট ও ডেমো ডিল',
    subtitleEn: 'Indices, stocks & 24/7 OTC · Plus live P2P chat & demo deals',
    accent: '#FF444F',
    accentText: '#FFFFFF',
    surfaceDark: '#17171B',
    borderDark: '#282830',
    defaultSymbol: 'SPX',
    defaultCategory: 'stocks',
    featuredSymbols: ['SPX', 'IXIC', 'AAPL', 'NVDA', 'TSLA', 'BTCUSD_OTC', 'EURUSD_OTC'],
    preferredOrder: ['stocks', 'otc', 'crypto', 'commodities', 'forex'],
    defaultLeverage: 10,
    highlightBn: 'লাইভ P2P চ্যাট (অন্য ট্রেডারের সাথে কথা বলুন ও ডেমো ডিল করুন)',
    highlightEn: 'Live P2P chat & virtual deal room with other traders',
  },
  {
    id: 'all',
    shortName: 'All Markets',
    nameBn: 'সব মার্কেট (একসাথে)',
    nameEn: 'All Markets Unified',
    subtitleBn: '২৮টি রিয়েল মার্কেট ও OTC একসাথে একটি টার্মিনালে',
    subtitleEn: 'All 28 live markets & OTC pairs inside one terminal',
    accent: '#0ECB81',
    accentText: '#0B0E14',
    surfaceDark: '#121721',
    borderDark: '#1E2633',
    defaultSymbol: 'BTCUSDT',
    defaultCategory: 'all',
    featuredSymbols: ['BTCUSDT', 'XAUUSD', 'PAXGUSDT', 'EURUSD', 'USDBDT', 'EURUSD_OTC', 'AAPL'],
    preferredOrder: ['crypto', 'commodities', 'forex', 'otc', 'stocks'],
    defaultLeverage: 5,
    highlightBn: 'ক্রিপ্টো, গোল্ড, ফরেক্স, OTC ও শেয়ার সব এক জায়গায়',
    highlightEn: 'Crypto, Gold, Forex, OTC & Stocks together',
  },
];

export const PLATFORM_BY_ID: Record<PlatformId, PlatformModel> = Object.fromEntries(
  PLATFORM_MODELS.map((p) => [p.id, p]),
) as Record<PlatformId, PlatformModel>;
