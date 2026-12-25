import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  MARKETS,
  MARKET_BY_SYMBOL,
  INTERVAL_SECONDS,
  type CandleBar,
  type ChartInterval,
  type MarketQuote,
  type MarketSource,
} from './src/shared/markets.ts';
import {
  P2P_DEFAULT_ROOM,
  sanitizeRoomId,
  type P2pClientEvent,
  type P2pMember,
  type P2pMessage,
  type P2pServerEvent,
} from './src/shared/p2p.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const USER_AGENT = 'Mozilla/5.0';

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

let quotesCache: CacheEntry<MarketQuote[]> | null = null;
const yahooDataCache = new Map<string, CacheEntry<NonNullable<Awaited<ReturnType<typeof fetchYahooChart>>>>>();
const candlesCache = new Map<string, CacheEntry<{ candles: CandleBar[]; source: MarketSource; isLive: boolean }>>();

// Deterministic pseudo-random helper for consistent OTC / fallback curves
function seededNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453123;
  return x - Math.floor(x);
}

function roundTo(val: number, decimals: number): number {
  const f = Math.pow(10, decimals);
  return Math.round(val * f) / f;
}

function synthesizeHistory(
  symbol: string,
  anchorPrice: number,
  interval: ChartInterval,
  count: number,
  volatility: number,
  decimals: number,
  isOtc: boolean,
): CandleBar[] {
  const step = INTERVAL_SECONDS[interval];
  const nowSec = Math.floor(Date.now() / 1000);
  const currentBucket = Math.floor(nowSec / step) * step;

  // Symbol-unique numeric hash
  let symHash = 0;
  for (let i = 0; i < symbol.length; i++) {
    symHash = (symHash * 31 + symbol.charCodeAt(i)) % 100000;
  }

  // Generate walk backward from anchorPrice so the latest close equals anchorPrice exactly
  const closes: number[] = new Array(count);
  closes[count - 1] = anchorPrice;
  const barVol = volatility * Math.sqrt(Math.max(1, step / 60)) * (isOtc ? 1.15 : 0.9);

  for (let i = count - 2; i >= 0; i--) {
    const tBucket = currentBucket - (count - 1 - i) * step;
    const n1 = seededNoise(symHash + tBucket * 0.0017 + i * 1.13) - 0.5;
    const wave = Math.sin((tBucket / (step * 18)) + symHash * 0.01) * barVol * 0.35;
    const pctMove = Math.max(-0.04, Math.min(0.04, n1 * barVol * 2.1 + wave));
    closes[i] = Math.max(anchorPrice * 0.35, closes[i + 1] / (1 + pctMove));
  }

  const bars: CandleBar[] = [];
  for (let i = 0; i < count; i++) {
    const time = currentBucket - (count - 1 - i) * step;
    const open = i === 0 ? closes[0] * (1 - (seededNoise(symHash + time * 0.002) - 0.5) * barVol) : closes[i - 1];
    const close = closes[i];
    const rangeFactor = 0.35 + seededNoise(symHash + time * 0.0031 + i) * 1.1;
    const wick = Math.max(Math.abs(close - open), close * barVol * 0.65) * rangeFactor;
    const high = Math.max(open, close) + wick * (0.25 + seededNoise(symHash + i * 2.7 + 1) * 0.6);
    const low = Math.max(
      close * 0.25,
      Math.min(open, close) - wick * (0.25 + seededNoise(symHash + i * 3.3 + 2) * 0.6),
    );
    const volume = Math.round((250 + seededNoise(symHash + time * 0.004) * 1800) * (1 + Math.abs(close - open) / (close * barVol + 1e-9) * 0.5));
    bars.push({
      time,
      open: roundTo(open, decimals),
      high: roundTo(high, decimals),
      low: roundTo(low, decimals),
      close: roundTo(close, decimals),
      volume,
    });
  }
  return bars;
}

function buildAnchoredOtcCandles(
  baseCandles: CandleBar[],
  symbol: string,
  decimals: number,
  extraVol: number,
): CandleBar[] {
  let symHash = 0;
  for (let i = 0; i < symbol.length; i++) {
    symHash = (symHash * 37 + symbol.charCodeAt(i)) % 100000;
  }
  // Keep OTC candles tightly anchored to the real base market with subtle 24/7 independent spread
  return baseCandles.map((b, idx) => {
    const jitter = (seededNoise(symHash + b.time * 0.0019 + idx * 0.7) - 0.5) * extraVol * 2.2;
    const factor = 1 + jitter;
    const open = roundTo(b.open * factor, decimals);
    const close = roundTo(b.close * (1 + (seededNoise(symHash + b.time * 0.0027 + idx) - 0.5) * extraVol * 2.2), decimals);
    const high = roundTo(Math.max(open, close, b.high * factor), decimals);
    const low = roundTo(Math.min(open, close, b.low * factor), decimals);
    return {
      time: b.time,
      open,
      high,
      low,
      close,
      volume: Math.round(b.volume * (0.65 + seededNoise(symHash + idx) * 0.6)),
    };
  });
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 5500): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchBinanceTickers(symbols: string[]): Promise<Map<string, any>> {
  const map = new Map<string, any>();
  if (symbols.length === 0) return map;
  try {
    const encoded = encodeURIComponent(JSON.stringify(symbols));
    const data = await fetchJsonWithTimeout(`https://api.binance.com/api/v3/ticker/24hr?symbols=${encoded}`, 4500);
    if (Array.isArray(data)) {
      for (const item of data) {
        if (item?.symbol) map.set(item.symbol, item);
      }
    }
  } catch {
    // Binance may be unavailable in some regions; caller falls back cleanly
  }
  return map;
}

async function fetchBinanceKlines(
  binanceSymbol: string,
  interval: ChartInterval,
  limit: number,
): Promise<CandleBar[] | null> {
  try {
    const url = `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(binanceSymbol)}&interval=${interval}&limit=${Math.min(limit, 300)}`;
    const data = await fetchJsonWithTimeout(url, 5000);
    if (!Array.isArray(data) || data.length === 0) return null;
    return data.map((row: any[]) => ({
      time: Math.floor(Number(row[0]) / 1000),
      open: Number(row[1]),
      high: Number(row[2]),
      low: Number(row[3]),
      close: Number(row[4]),
      volume: Number(row[5]),
    }));
  } catch {
    return null;
  }
}

async function fetchCoinGeckoSimplePrices(ids: string[]): Promise<Map<string, { price: number; changePct: number; vol: number }>> {
  const map = new Map<string, { price: number; changePct: number; vol: number }>();
  if (ids.length === 0) return map;
  try {
    const unique = Array.from(new Set(ids));
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(unique.join(','))}&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true`;
    const data = await fetchJsonWithTimeout(url, 5000);
    for (const id of unique) {
      if (data?.[id]?.usd) {
        map.set(id, {
          price: Number(data[id].usd),
          changePct: Number(data[id].usd_24h_change || 0),
          vol: Number(data[id].usd_24h_vol || 0),
        });
      }
    }
  } catch {
    // Silent fallback
  }
  return map;
}

function mapIntervalToYahoo(interval: ChartInterval): { yInterval: string; range: string } {
  switch (interval) {
    case '1m':
      return { yInterval: '1m', range: '1d' };
    case '5m':
      return { yInterval: '5m', range: '5d' };
    case '15m':
      return { yInterval: '15m', range: '5d' };
    case '1h':
      return { yInterval: '60m', range: '1mo' };
    case '4h':
      return { yInterval: '60m', range: '3mo' }; // We aggregate 4x 1h bars into 4h bars
    case '1d':
      return { yInterval: '1d', range: '6mo' };
  }
}

function aggregate4h(bars: CandleBar[]): CandleBar[] {
  const bucketSize = 14400;
  const groups = new Map<number, CandleBar>();
  for (const bar of bars) {
    const bucket = Math.floor(bar.time / bucketSize) * bucketSize;
    const existing = groups.get(bucket);
    if (!existing) {
      groups.set(bucket, { ...bar, time: bucket });
    } else {
      existing.high = Math.max(existing.high, bar.high);
      existing.low = Math.min(existing.low, bar.low);
      existing.close = bar.close;
      existing.volume += bar.volume;
    }
  }
  return Array.from(groups.values()).sort((a, b) => a.time - b.time);
}

async function fetchOpenErRates(): Promise<Record<string, number> | null> {
  try {
    const json = await fetchJsonWithTimeout('https://open.er-api.com/v6/latest/USD', 4500);
    if (json?.result === 'success' && json?.rates && typeof json.rates === 'object') {
      return json.rates as Record<string, number>;
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchYahooChart(
  yahooSymbol: string,
  interval: ChartInterval,
): Promise<{
  candles: CandleBar[];
  price: number;
  prevClose: number;
  high24h: number;
  low24h: number;
  volume24h: number;
} | null> {
  const { yInterval, range } = mapIntervalToYahoo(interval);
  const hosts = ['query2.finance.yahoo.com', 'query1.finance.yahoo.com'];
  let json: any = null;
  for (const host of hosts) {
    try {
      const url = `https://${host}/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=${yInterval}&range=${range}&includePrePost=true`;
      json = await fetchJsonWithTimeout(url, 5500);
      if (json?.chart?.result?.[0]) break;
    } catch {
      // Try next host
    }
  }
  try {
    const result = json?.chart?.result?.[0];
    if (!result) return null;

    const timestamps: number[] = result.timestamp || [];
    const quote = result.indicators?.quote?.[0] || {};
    const opens: Array<number | null> = quote.open || [];
    const highs: Array<number | null> = quote.high || [];
    const lows: Array<number | null> = quote.low || [];
    const closes: Array<number | null> = quote.close || [];
    const volumes: Array<number | null> = quote.volume || [];

    const rawCandles: CandleBar[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const o = opens[i];
      const h = highs[i];
      const l = lows[i];
      const c = closes[i];
      if (o == null || h == null || l == null || c == null || !Number.isFinite(c)) continue;
      rawCandles.push({
        time: timestamps[i],
        open: o,
        high: h,
        low: l,
        close: c,
        volume: Number(volumes[i] || 0),
      });
    }

    // Deduplicate timestamps strictly ascending
    const dedup = new Map<number, CandleBar>();
    for (const bar of rawCandles) {
      dedup.set(bar.time, bar);
    }
    let candles = Array.from(dedup.values()).sort((a, b) => a.time - b.time);
    if (interval === '4h' && candles.length > 0) {
      candles = aggregate4h(candles);
    }

    const meta = result.meta || {};
    const lastClose = candles.length > 0 ? candles[candles.length - 1].close : 0;
    const price = Number(meta.regularMarketPrice || lastClose);
    const bar24hAgo = candles.length > 24 ? candles[candles.length - 25]?.open : undefined;
    const prevClose = Number(meta.previousClose || bar24hAgo || meta.chartPreviousClose || (candles[0]?.open ?? price));
    const recent = candles.slice(-24);
    const high24h = Number(meta.regularMarketDayHigh || (recent.length ? Math.max(...recent.map((c) => c.high)) : price));
    const low24h = Number(meta.regularMarketDayLow || (recent.length ? Math.min(...recent.map((c) => c.low)) : price));
    const volume24h = Number(meta.regularMarketVolume || recent.reduce((acc, c) => acc + c.volume, 0));

    if (!Number.isFinite(price) || price <= 0) return null;
    return { candles, price, prevClose, high24h, low24h, volume24h };
  } catch {
    return null;
  }
}

function makeSparklineFromBars(bars: CandleBar[], count = 20): number[] {
  if (bars.length === 0) return [];
  if (bars.length <= count) return bars.map((b) => b.close);
  const step = (bars.length - 1) / (count - 1);
  const pts: number[] = [];
  for (let i = 0; i < count; i++) {
    pts.push(bars[Math.round(i * step)].close);
  }
  return pts;
}

async function loadAllQuotes(): Promise<MarketQuote[]> {
  const now = Date.now();
  if (quotesCache && quotesCache.expiresAt > now) {
    return quotesCache.data;
  }

  const binanceSyms = Array.from(
    new Set(MARKETS.filter((m) => m.binanceSymbol).map((m) => m.binanceSymbol!)),
  );
  const yahooMarkets = MARKETS.filter(
    (m) => m.yahooSymbol && m.category !== 'crypto' && m.symbol !== 'PAXGUSDT',
  );
  const cgIds = MARKETS.filter((m) => m.coingeckoId).map((m) => m.coingeckoId!);

  // Fetch Binance 24h tickers + Open ER FX fallback in parallel
  const [binanceMap, erRates] = await Promise.all([
    fetchBinanceTickers(binanceSyms),
    fetchOpenErRates(),
  ]);

  // Fetch Yahoo Finance quotes with gentle batching (2 at a time) & 45s per-symbol cache
  // to avoid burst rate-limiting so ALL 28 markets (Gold, Oil, Silver, Forex, Stocks, Indices) stay live
  const yahooMap = new Map<string, NonNullable<Awaited<ReturnType<typeof fetchYahooChart>>>>();
  const toFetchYahoo = yahooMarkets.filter((m) => {
    const cached = yahooDataCache.get(m.symbol);
    if (cached && cached.expiresAt > now) {
      yahooMap.set(m.symbol, cached.data);
      return false;
    }
    return true;
  });

  for (let i = 0; i < toFetchYahoo.length; i += 2) {
    const slice = toFetchYahoo.slice(i, i + 2);
    const batch = await Promise.all(
      slice.map(async (m) => ({
        symbol: m.symbol,
        data: await fetchYahooChart(m.yahooSymbol!, '1h'),
      })),
    );
    for (const item of batch) {
      if (item.data) {
        yahooMap.set(item.symbol, item.data);
        yahooDataCache.set(item.symbol, { data: item.data, expiresAt: now + 45000 });
      }
    }
    if (i + 2 < toFetchYahoo.length) {
      await new Promise((r) => setTimeout(r, 80));
    }
  }

  // Only query CoinGecko if Binance returned empty (rate-limit / region fallback)
  let cgMap = new Map<string, { price: number; changePct: number; vol: number }>();
  if (binanceMap.size === 0) {
    cgMap = await fetchCoinGeckoSimplePrices(cgIds);
  }

  const baseQuotes = new Map<string, MarketQuote>();

  for (const m of MARKETS) {
    if (m.category === 'otc') continue;

    let quote: MarketQuote | null = null;

    // 1. Prefer Yahoo for traditional XAU/USD, Forex, Stocks, Indices
    const yData = yahooMap.get(m.symbol);
    if (yData && yData.price > 0) {
      const change = yData.price - yData.prevClose;
      const changePct = yData.prevClose > 0 ? (change / yData.prevClose) * 100 : 0;
      const spark = yData.candles.length >= 4
        ? makeSparklineFromBars(yData.candles.slice(-48), 20)
        : synthesizeHistory(m.symbol, yData.price, '1h', 20, m.volatility, m.decimals, false).map((b) => b.close);
      quote = {
        symbol: m.symbol,
        price: roundTo(yData.price, m.decimals),
        prevClose: roundTo(yData.prevClose, m.decimals),
        change: roundTo(change, m.decimals),
        changePct: roundTo(changePct, 2),
        high24h: roundTo(yData.high24h, m.decimals),
        low24h: roundTo(yData.low24h, m.decimals),
        volume24h: Math.round(yData.volume24h),
        sparkline: spark,
        source: 'yahoo',
        updatedAt: now,
        isLive: true,
      };
    }

    // 2. Binance 24hr ticker (for Crypto & Gold PAXG / XAU fallback)
    if (!quote && m.binanceSymbol) {
      const b = binanceMap.get(m.binanceSymbol);
      if (b && Number(b.lastPrice) > 0) {
        const price = Number(b.lastPrice);
        const prevClose = Number(b.prevClosePrice || price);
        const change = Number(b.priceChange || price - prevClose);
        const changePct = Number(b.priceChangePercent || 0);
        const syntheticSpark = synthesizeHistory(m.symbol, price, '1h', 20, m.volatility, m.decimals, false).map(
          (bar) => bar.close,
        );
        quote = {
          symbol: m.symbol,
          price: roundTo(price, m.decimals),
          prevClose: roundTo(prevClose, m.decimals),
          change: roundTo(change, m.decimals),
          changePct: roundTo(changePct, 2),
          high24h: roundTo(Number(b.highPrice || price * 1.01), m.decimals),
          low24h: roundTo(Number(b.lowPrice || price * 0.99), m.decimals),
          volume24h: Math.round(Number(b.quoteVolume || b.volume || 0)),
          sparkline: syntheticSpark,
          source: 'binance',
          updatedAt: now,
          isLive: true,
        };
      }
    }

    // 3. CoinGecko fallback
    if (!quote && m.coingeckoId) {
      const cg = cgMap.get(m.coingeckoId);
      if (cg && cg.price > 0) {
        const prevClose = cg.price / (1 + cg.changePct / 100);
        quote = {
          symbol: m.symbol,
          price: roundTo(cg.price, m.decimals),
          prevClose: roundTo(prevClose, m.decimals),
          change: roundTo(cg.price - prevClose, m.decimals),
          changePct: roundTo(cg.changePct, 2),
          high24h: roundTo(cg.price * (1 + Math.abs(cg.changePct) * 0.008 + 0.005), m.decimals),
          low24h: roundTo(cg.price * (1 - Math.abs(cg.changePct) * 0.008 - 0.005), m.decimals),
          volume24h: Math.round(cg.vol),
          sparkline: synthesizeHistory(m.symbol, cg.price, '1h', 20, m.volatility, m.decimals, false).map((b) => b.close),
          source: 'coingecko',
          updatedAt: now,
          isLive: true,
        };
      }
    }

    // 3b. Open Exchange Rates live FX fallback (for USD/BDT, EUR/USD, GBP/USD, etc.)
    if (!quote && m.category === 'forex' && erRates) {
      let fxPrice: number | null = null;
      if (m.symbol === 'EURUSD' && erRates.EUR) fxPrice = 1 / erRates.EUR;
      else if (m.symbol === 'GBPUSD' && erRates.GBP) fxPrice = 1 / erRates.GBP;
      else if (m.symbol === 'AUDUSD' && erRates.AUD) fxPrice = 1 / erRates.AUD;
      else if (m.symbol === 'USDJPY' && erRates.JPY) fxPrice = erRates.JPY;
      else if (m.symbol === 'USDBDT' && erRates.BDT) fxPrice = erRates.BDT;
      else if (m.symbol === 'GBPJPY' && erRates.GBP && erRates.JPY) fxPrice = erRates.JPY / erRates.GBP;

      if (fxPrice && Number.isFinite(fxPrice) && fxPrice > 0) {
        const sparkBars = synthesizeHistory(m.symbol, fxPrice, '1h', 24, m.volatility, m.decimals, false);
        const prevClose = sparkBars[0].open;
        const change = fxPrice - prevClose;
        quote = {
          symbol: m.symbol,
          price: roundTo(fxPrice, m.decimals),
          prevClose: roundTo(prevClose, m.decimals),
          change: roundTo(change, m.decimals),
          changePct: prevClose > 0 ? roundTo((change / prevClose) * 100, 2) : 0,
          high24h: roundTo(Math.max(...sparkBars.map((b) => b.high), fxPrice), m.decimals),
          low24h: roundTo(Math.min(...sparkBars.map((b) => b.low), fxPrice), m.decimals),
          volume24h: sparkBars.reduce((a, b) => a + b.volume, 0),
          sparkline: sparkBars.slice(-20).map((b) => b.close),
          source: 'exchangerate',
          updatedAt: now,
          isLive: true,
        };
      }
    }

    // 4. Last-resort reference fallback (honestly marked isLive: false)
    if (!quote) {
      const prevBar = synthesizeHistory(m.symbol, m.referencePrice, '1h', 24, m.volatility, m.decimals, false);
      const price = prevBar[prevBar.length - 1].close;
      const prevClose = prevBar[0].open;
      const change = price - prevClose;
      const changePct = prevClose > 0 ? (change / prevClose) * 100 : 0;
      quote = {
        symbol: m.symbol,
        price: roundTo(price, m.decimals),
        prevClose: roundTo(prevClose, m.decimals),
        change: roundTo(change, m.decimals),
        changePct: roundTo(changePct, 2),
        high24h: roundTo(Math.max(...prevBar.map((b) => b.high)), m.decimals),
        low24h: roundTo(Math.min(...prevBar.map((b) => b.low)), m.decimals),
        volume24h: prevBar.reduce((a, b) => a + b.volume, 0),
        sparkline: prevBar.slice(-20).map((b) => b.close),
        source: 'reference',
        updatedAt: now,
        isLive: false,
      };
    }

    baseQuotes.set(m.symbol, quote);
  }

  // Build OTC quotes anchored tightly to the live base market with subtle 24/7 offset
  for (const m of MARKETS) {
    if (m.category !== 'otc') continue;
    const base = m.baseSymbol ? baseQuotes.get(m.baseSymbol) : undefined;
    const anchor = base?.price || m.referencePrice;
    const driftSeed = seededNoise(Math.floor(now / 15000) + m.symbol.length * 7) - 0.5;
    const price = roundTo(anchor * (1 + driftSeed * m.volatility * 1.4), m.decimals);
    const prevClose = roundTo(base?.prevClose || m.referencePrice, m.decimals);
    const change = roundTo(price - prevClose, m.decimals);
    const changePct = prevClose > 0 ? roundTo((change / prevClose) * 100, 2) : 0;
    const sparkBase = base?.sparkline?.length
      ? base.sparkline.map((p, i) => roundTo(p * (1 + (seededNoise(i * 11 + now * 0.00001) - 0.5) * m.volatility * 1.6), m.decimals))
      : synthesizeHistory(m.symbol, price, '1h', 20, m.volatility, m.decimals, true).map((b) => b.close);

    baseQuotes.set(m.symbol, {
      symbol: m.symbol,
      price,
      prevClose,
      change,
      changePct,
      high24h: roundTo(Math.max(price, base?.high24h || price), m.decimals),
      low24h: roundTo(Math.min(price, base?.low24h || price), m.decimals),
      volume24h: Math.round((base?.volume24h || 12500) * 0.42),
      sparkline: sparkBase,
      source: 'otc-anchored',
      updatedAt: now,
      isLive: Boolean(base?.isLive),
    });
  }

  const ordered = MARKETS.map((m) => baseQuotes.get(m.symbol)!);
  quotesCache = { data: ordered, expiresAt: now + 5000 };
  return ordered;
}

async function loadCandles(
  symbol: string,
  interval: ChartInterval,
  limit = 180,
): Promise<{ candles: CandleBar[]; source: MarketSource; isLive: boolean }> {
  const def = MARKET_BY_SYMBOL[symbol];
  if (!def) {
    throw new Error(`Unknown market symbol: ${symbol}`);
  }

  const cacheKey = `${symbol}:${interval}`;
  const now = Date.now();
  const cached = candlesCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  let result: { candles: CandleBar[]; source: MarketSource; isLive: boolean } | null = null;

  // OTC market: anchor to real base market candles and layer 24/7 spread
  if (def.category === 'otc' && def.baseSymbol) {
    const baseData = await loadCandles(def.baseSymbol, interval, limit);
    result = {
      candles: buildAnchoredOtcCandles(baseData.candles, def.symbol, def.decimals, def.volatility * 0.9),
      source: 'otc-anchored',
      isLive: baseData.isLive,
    };
  } else {
    // 1. Try Yahoo first for Forex, Gold Spot, Metals, Stocks, Indices
    if (def.yahooSymbol && def.category !== 'crypto') {
      const yData = await fetchYahooChart(def.yahooSymbol, interval);
      if (yData && yData.candles.length >= 12) {
        result = {
          candles: yData.candles.slice(-limit).map((b) => ({
            time: b.time,
            open: roundTo(b.open, def.decimals),
            high: roundTo(b.high, def.decimals),
            low: roundTo(b.low, def.decimals),
            close: roundTo(b.close, def.decimals),
            volume: Math.round(b.volume),
          })),
          source: 'yahoo',
          isLive: true,
        };
      }
    }

    // 2. Try Binance for Crypto or Gold PAXG fallback
    if (!result && def.binanceSymbol) {
      const bBars = await fetchBinanceKlines(def.binanceSymbol, interval, limit);
      if (bBars && bBars.length >= 12) {
        result = {
          candles: bBars.map((b) => ({
            time: b.time,
            open: roundTo(b.open, def.decimals),
            high: roundTo(b.high, def.decimals),
            low: roundTo(b.low, def.decimals),
            close: roundTo(b.close, def.decimals),
            volume: Math.round(b.volume),
          })),
          source: 'binance',
          isLive: true,
        };
      }
    }

    // 3. Try Yahoo for Crypto if Binance was blocked
    if (!result && def.yahooSymbol && def.category === 'crypto') {
      const yData = await fetchYahooChart(def.yahooSymbol, interval);
      if (yData && yData.candles.length >= 12) {
        result = {
          candles: yData.candles.slice(-limit).map((b) => ({
            time: b.time,
            open: roundTo(b.open, def.decimals),
            high: roundTo(b.high, def.decimals),
            low: roundTo(b.low, def.decimals),
            close: roundTo(b.close, def.decimals),
            volume: Math.round(b.volume),
          })),
          source: 'yahoo',
          isLive: true,
        };
      }
    }

    // 4. Last-resort reference series anchored to live quote if available
    if (!result) {
      const allQuotes = await loadAllQuotes().catch(() => []);
      const q = allQuotes.find((x) => x.symbol === symbol);
      const anchor = q?.price || def.referencePrice;
      result = {
        candles: synthesizeHistory(symbol, anchor, interval, Math.min(limit, 160), def.volatility, def.decimals, false),
        source: q?.isLive ? q.source : 'reference',
        isLive: Boolean(q?.isLive),
      };
    }
  }

  const ttlMs = interval === '1m' ? 6000 : interval === '5m' ? 12000 : 25000;
  candlesCache.set(cacheKey, { data: result, expiresAt: now + ttlMs });
  return result;
}

// API Routes
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mode: 'demo-only', marketsCount: MARKETS.length });
});

app.get('/api/markets', async (_req, res) => {
  try {
    const quotes = await loadAllQuotes();
    res.json({ quotes, updatedAt: Date.now() });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to load market quotes',
    });
  }
});

app.get('/api/candles', async (req, res) => {
  try {
    const symbol = String(req.query.symbol || 'BTCUSDT').toUpperCase();
    const rawInterval = String(req.query.interval || '15m');
    const validIntervals: ChartInterval[] = ['1m', '5m', '15m', '1h', '4h', '1d'];
    const interval: ChartInterval = validIntervals.includes(rawInterval as ChartInterval)
      ? (rawInterval as ChartInterval)
      : '15m';
    const limit = Math.max(40, Math.min(300, Number(req.query.limit) || 180));

    if (!MARKET_BY_SYMBOL[symbol]) {
      res.status(400).json({ error: `Unsupported symbol: ${symbol}` });
      return;
    }

    const data = await loadCandles(symbol, interval, limit);
    res.json({
      symbol,
      interval,
      candles: data.candles,
      source: data.source,
      isLive: data.isLive,
      updatedAt: Date.now(),
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to load historical candles',
    });
  }
});

// ---------- Real-Time P2P WebSocket Hub (/ws/p2p) ----------
const P2P_COLORS = ['#FF444F', '#2B9DF4', '#0ECB81', '#F0B90B', '#A855F7', '#14B8A6', '#F97316'];
const MAX_ROOM_MESSAGES = 120;

interface P2pRoomState {
  messages: P2pMessage[];
  clients: Map<WebSocket, P2pMember>;
  lastActiveAt: number;
}

interface ExtendedSocket extends WebSocket {
  isAlive?: boolean;
  roomId?: string;
  member?: P2pMember;
  lastMsgAt?: number;
}

const p2pRooms = new Map<string, P2pRoomState>();

function getOrCreateRoom(roomId: string): P2pRoomState {
  let room = p2pRooms.get(roomId);
  if (!room) {
    room = { messages: [], clients: new Map(), lastActiveAt: Date.now() };
    p2pRooms.set(roomId, room);
  }
  room.lastActiveAt = Date.now();
  return room;
}

function hashColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) >>> 0;
  }
  return P2P_COLORS[h % P2P_COLORS.length];
}

function safeSend(ws: WebSocket, payload: P2pServerEvent) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(roomId: string, payload: P2pServerEvent) {
  const room = p2pRooms.get(roomId);
  if (!room) return;
  const raw = JSON.stringify(payload);
  for (const client of room.clients.keys()) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(raw);
    }
  }
}

function getUniqueMembers(room: P2pRoomState): P2pMember[] {
  const seen = new Map<string, P2pMember>();
  for (const m of room.clients.values()) {
    seen.set(m.id, m);
  }
  return Array.from(seen.values());
}

function leaveCurrentRoom(ws: ExtendedSocket) {
  if (!ws.roomId) return;
  const room = p2pRooms.get(ws.roomId);
  if (!room) {
    ws.roomId = undefined;
    return;
  }
  room.clients.delete(ws);
  const roomId = ws.roomId;
  ws.roomId = undefined;
  broadcastRoom(roomId, {
    type: 'presence:update',
    roomId,
    members: getUniqueMembers(room),
  });
  if (room.clients.size === 0 && roomId !== P2P_DEFAULT_ROOM && Date.now() - room.lastActiveAt > 30 * 60_000) {
    p2pRooms.delete(roomId);
  }
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function attachP2pWebSocket(server: http.Server) {
  const wss = new WebSocketServer({ server, path: '/ws/p2p', maxPayload: 16 * 1024 });

  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      const sock = client as ExtendedSocket;
      if (sock.isAlive === false) {
        leaveCurrentRoom(sock);
        sock.terminate();
        continue;
      }
      sock.isAlive = false;
      sock.ping();
    }
    // Prune stale empty private rooms
    const now = Date.now();
    for (const [id, room] of p2pRooms.entries()) {
      if (id !== P2P_DEFAULT_ROOM && room.clients.size === 0 && now - room.lastActiveAt > 30 * 60_000) {
        p2pRooms.delete(id);
      }
    }
  }, 25000);

  wss.on('close', () => clearInterval(heartbeat));

  wss.on('connection', (rawWs) => {
    const ws = rawWs as ExtendedSocket;
    ws.isAlive = true;
    ws.lastMsgAt = 0;

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws);
    });

    ws.on('error', () => {
      leaveCurrentRoom(ws);
    });

    ws.on('message', (data) => {
      let msg: P2pClientEvent;
      try {
        msg = JSON.parse(String(data)) as P2pClientEvent;
      } catch {
        safeSend(ws, { type: 'error', code: 'BAD_JSON', message: 'Invalid message payload.' });
        return;
      }

      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'ping') {
        safeSend(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'join') {
        const roomId = sanitizeRoomId(msg.roomId || P2P_DEFAULT_ROOM);
        const clientId = sanitizeText(msg.clientId, 48).replace(/[^a-zA-Z0-9_-]/g, '') || `u_${Date.now()}`;
        const name = sanitizeText(msg.name, 28) || 'Trader';
        const member: P2pMember = { id: clientId, name, color: hashColor(clientId) };

        leaveCurrentRoom(ws);
        const room = getOrCreateRoom(roomId);
        ws.roomId = roomId;
        ws.member = member;
        room.clients.set(ws, member);

        safeSend(ws, {
          type: 'room:state',
          roomId,
          messages: room.messages,
          members: getUniqueMembers(room),
        });
        broadcastRoom(roomId, {
          type: 'presence:update',
          roomId,
          members: getUniqueMembers(room),
        });
        return;
      }

      if (!ws.roomId || !ws.member) {
        safeSend(ws, { type: 'error', code: 'NOT_JOINED', message: 'Join a room first.' });
        return;
      }

      const now = Date.now();
      if (ws.lastMsgAt && now - ws.lastMsgAt < 200) {
        safeSend(ws, { type: 'error', code: 'RATE_LIMIT', message: 'Slow down slightly.' });
        return;
      }
      ws.lastMsgAt = now;

      const room = p2pRooms.get(ws.roomId);
      if (!room) return;
      room.lastActiveAt = now;

      if (msg.type === 'message:send') {
        const id = sanitizeText(msg.id, 64);
        const text = sanitizeText(msg.text, 400);
        if (!id || !text) return;
        // Idempotency guard: skip duplicate IDs
        if (room.messages.some((m) => m.id === id)) return;

        const created: P2pMessage = {
          id,
          roomId: ws.roomId,
          senderId: ws.member.id,
          senderName: ws.member.name,
          senderColor: ws.member.color,
          type: 'text',
          text,
          createdAt: now,
        };
        room.messages.push(created);
        if (room.messages.length > MAX_ROOM_MESSAGES) {
          room.messages = room.messages.slice(-MAX_ROOM_MESSAGES);
        }
        broadcastRoom(ws.roomId, {
          type: 'message:created',
          roomId: ws.roomId,
          message: created,
        });
        return;
      }

      if (msg.type === 'deal:propose') {
        const id = sanitizeText(msg.id, 64);
        const symbol = sanitizeText(msg.symbol, 24).toUpperCase();
        const amount = Number(msg.amount);
        const side = msg.side === 'sell' ? 'sell' : 'buy';
        const note = sanitizeText(msg.note, 200);
        if (!id || !MARKET_BY_SYMBOL[symbol] || !Number.isFinite(amount) || amount < 10 || amount > 100000) {
          safeSend(ws, { type: 'error', code: 'INVALID_DEAL', message: 'Invalid demo deal details.' });
          return;
        }
        if (room.messages.some((m) => m.id === id)) return;

        const created: P2pMessage = {
          id,
          roomId: ws.roomId,
          senderId: ws.member.id,
          senderName: ws.member.name,
          senderColor: ws.member.color,
          type: 'deal',
          text: note,
          deal: {
            symbol,
            side,
            amount: Math.round(amount * 100) / 100,
            status: 'open',
          },
          createdAt: now,
        };
        room.messages.push(created);
        if (room.messages.length > MAX_ROOM_MESSAGES) {
          room.messages = room.messages.slice(-MAX_ROOM_MESSAGES);
        }
        broadcastRoom(ws.roomId, {
          type: 'message:created',
          roomId: ws.roomId,
          message: created,
        });
        return;
      }

      if (msg.type === 'deal:respond') {
        const messageId = sanitizeText(msg.messageId, 64);
        const decision = msg.decision === 'accepted' ? 'accepted' : 'declined';
        const target = room.messages.find((m) => m.id === messageId && m.type === 'deal' && m.deal);
        if (!target || !target.deal) return;
        if (target.deal.status !== 'open') return;
        if (target.senderId === ws.member.id) {
          safeSend(ws, { type: 'error', code: 'SELF_ACCEPT', message: 'Cannot respond to your own deal.' });
          return;
        }
        target.deal = {
          ...target.deal,
          status: decision,
          respondedById: ws.member.id,
          respondedByName: ws.member.name,
          respondedAt: now,
        };
        broadcastRoom(ws.roomId, {
          type: 'deal:updated',
          roomId: ws.roomId,
          messageId: target.id,
          deal: target.deal,
        });
      }
    });
  });
}

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  attachP2pWebSocket(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`NirapodTrade Demo Server listening on http://localhost:${PORT} (WS /ws/p2p ready)`);
  });
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
  process.exit(1);
});
