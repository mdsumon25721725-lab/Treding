import {
  INTERVAL_SECONDS,
  MARKETS,
  MARKET_BY_SYMBOL,
  type CandleBar,
  type ChartInterval,
  type MarketQuote,
  type MarketSource,
} from '../shared/markets';

function roundTo(val: number, decimals: number): number {
  const f = Math.pow(10, decimals);
  return Math.round(val * f) / f;
}

function seededNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453123;
  return x - Math.floor(x);
}

function synthesizeBars(
  symbol: string,
  anchorPrice: number,
  interval: ChartInterval,
  count: number,
  volatility: number,
  decimals: number,
): CandleBar[] {
  const step = INTERVAL_SECONDS[interval];
  const currentBucket = Math.floor(Date.now() / 1000 / step) * step;
  let symHash = 0;
  for (let i = 0; i < symbol.length; i++) symHash = (symHash * 31 + symbol.charCodeAt(i)) % 100000;

  const closes: number[] = new Array(count);
  closes[count - 1] = anchorPrice;
  const barVol = volatility * Math.sqrt(Math.max(1, step / 60));

  for (let i = count - 2; i >= 0; i--) {
    const t = currentBucket - (count - 1 - i) * step;
    const n = seededNoise(symHash + t * 0.0017 + i * 1.13) - 0.5;
    const pct = Math.max(-0.03, Math.min(0.03, n * barVol * 2.0));
    closes[i] = Math.max(anchorPrice * 0.4, closes[i + 1] / (1 + pct));
  }

  return closes.map((close, i) => {
    const time = currentBucket - (count - 1 - i) * step;
    const open = i === 0 ? close : closes[i - 1];
    const wick = Math.max(Math.abs(close - open), close * barVol * 0.55) * (0.4 + seededNoise(symHash + i * 3.1));
    return {
      time,
      open: roundTo(open, decimals),
      high: roundTo(Math.max(open, close) + wick * 0.5, decimals),
      low: roundTo(Math.max(close * 0.25, Math.min(open, close) - wick * 0.5), decimals),
      close: roundTo(close, decimals),
      volume: Math.round(300 + seededNoise(symHash + time * 0.003) * 1400),
    };
  });
}

// Used automatically inside standalone Android APK / static hosting when /api/markets is absent
export async function fetchDirectQuotes(): Promise<MarketQuote[]> {
  const now = Date.now();
  const binanceSyms = Array.from(
    new Set(MARKETS.filter((m) => m.binanceSymbol).map((m) => m.binanceSymbol!)),
  );
  const binanceMap = new Map<string, any>();
  let erRates: Record<string, number> | null = null;

  await Promise.all([
    fetch(`https://api.binance.com/api/v3/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(binanceSyms))}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((arr) => {
        if (Array.isArray(arr)) {
          for (const item of arr) if (item?.symbol) binanceMap.set(item.symbol, item);
        }
      })
      .catch(() => {}),
    fetch('https://open.er-api.com/v6/latest/USD')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.result === 'success' && j?.rates) erRates = j.rates;
      })
      .catch(() => {}),
  ]);

  const map = new Map<string, MarketQuote>();

  for (const m of MARKETS) {
    if (m.category === 'otc') continue;
    let q: MarketQuote | null = null;

    if (m.binanceSymbol && binanceMap.has(m.binanceSymbol)) {
      const b = binanceMap.get(m.binanceSymbol);
      const price = Number(b.lastPrice);
      const prevClose = Number(b.prevClosePrice || price);
      if (price > 0) {
        q = {
          symbol: m.symbol,
          price: roundTo(price, m.decimals),
          prevClose: roundTo(prevClose, m.decimals),
          change: roundTo(price - prevClose, m.decimals),
          changePct: roundTo(Number(b.priceChangePercent || 0), 2),
          high24h: roundTo(Number(b.highPrice || price * 1.01), m.decimals),
          low24h: roundTo(Number(b.lowPrice || price * 0.99), m.decimals),
          volume24h: Math.round(Number(b.quoteVolume || 0)),
          sparkline: synthesizeBars(m.symbol, price, '1h', 20, m.volatility, m.decimals).map((x) => x.close),
          source: 'binance',
          updatedAt: now,
          isLive: true,
        };
      }
    }

    if (!q && m.category === 'forex' && erRates) {
      const r: Record<string, number> = erRates;
      let fx: number | null = null;
      if (m.symbol === 'EURUSD' && r.EUR) fx = 1 / r.EUR;
      else if (m.symbol === 'GBPUSD' && r.GBP) fx = 1 / r.GBP;
      else if (m.symbol === 'AUDUSD' && r.AUD) fx = 1 / r.AUD;
      else if (m.symbol === 'USDJPY' && r.JPY) fx = r.JPY;
      else if (m.symbol === 'USDBDT' && r.BDT) fx = r.BDT;
      else if (m.symbol === 'GBPJPY' && r.GBP && r.JPY) fx = r.JPY / r.GBP;

      if (fx && fx > 0) {
        const bars = synthesizeBars(m.symbol, fx, '1h', 20, m.volatility, m.decimals);
        const prev = bars[0].open;
        q = {
          symbol: m.symbol,
          price: roundTo(fx, m.decimals),
          prevClose: roundTo(prev, m.decimals),
          change: roundTo(fx - prev, m.decimals),
          changePct: prev > 0 ? roundTo(((fx - prev) / prev) * 100, 2) : 0,
          high24h: roundTo(Math.max(...bars.map((b) => b.high)), m.decimals),
          low24h: roundTo(Math.min(...bars.map((b) => b.low)), m.decimals),
          volume24h: bars.reduce((a, b) => a + b.volume, 0),
          sparkline: bars.map((b) => b.close),
          source: 'exchangerate',
          updatedAt: now,
          isLive: true,
        };
      }
    }

    if (!q) {
      const bars = synthesizeBars(m.symbol, m.referencePrice, '1h', 20, m.volatility, m.decimals);
      const price = bars[bars.length - 1].close;
      const prev = bars[0].open;
      q = {
        symbol: m.symbol,
        price,
        prevClose: prev,
        change: roundTo(price - prev, m.decimals),
        changePct: prev > 0 ? roundTo(((price - prev) / prev) * 100, 2) : 0,
        high24h: roundTo(Math.max(...bars.map((b) => b.high)), m.decimals),
        low24h: roundTo(Math.min(...bars.map((b) => b.low)), m.decimals),
        volume24h: bars.reduce((a, b) => a + b.volume, 0),
        sparkline: bars.map((b) => b.close),
        source: 'reference',
        updatedAt: now,
        isLive: false,
      };
    }

    map.set(m.symbol, q);
  }

  for (const m of MARKETS) {
    if (m.category !== 'otc') continue;
    const base = m.baseSymbol ? map.get(m.baseSymbol) : undefined;
    const price = roundTo(base?.price ?? m.referencePrice, m.decimals);
    const prev = roundTo(base?.prevClose ?? m.referencePrice, m.decimals);
    map.set(m.symbol, {
      symbol: m.symbol,
      price,
      prevClose: prev,
      change: roundTo(price - prev, m.decimals),
      changePct: prev > 0 ? roundTo(((price - prev) / prev) * 100, 2) : 0,
      high24h: base?.high24h ?? price,
      low24h: base?.low24h ?? price,
      volume24h: base?.volume24h ?? 8500,
      sparkline: base?.sparkline ?? synthesizeBars(m.symbol, price, '1h', 20, m.volatility, m.decimals).map((b) => b.close),
      source: 'otc-anchored',
      updatedAt: now,
      isLive: Boolean(base?.isLive),
    });
  }

  return MARKETS.map((m) => map.get(m.symbol)!);
}

export async function fetchDirectCandles(
  symbol: string,
  interval: ChartInterval,
  limit = 180,
): Promise<{ candles: CandleBar[]; source: MarketSource }> {
  const def = MARKET_BY_SYMBOL[symbol];
  if (!def) throw new Error('Unknown symbol');
  const baseDef = def.baseSymbol ? MARKET_BY_SYMBOL[def.baseSymbol] : def;

  if (baseDef?.binanceSymbol) {
    try {
      const res = await fetch(
        `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(baseDef.binanceSymbol)}&interval=${interval}&limit=${Math.min(limit, 240)}`,
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          return {
            candles: data.map((row: any[]) => ({
              time: Math.floor(Number(row[0]) / 1000),
              open: roundTo(Number(row[1]), def.decimals),
              high: roundTo(Number(row[2]), def.decimals),
              low: roundTo(Number(row[3]), def.decimals),
              close: roundTo(Number(row[4]), def.decimals),
              volume: Math.round(Number(row[5])),
            })),
            source: def.category === 'otc' ? 'otc-anchored' : 'binance',
          };
        }
      }
    } catch {
      // Fallback below
    }
  }

  return {
    candles: synthesizeBars(symbol, def.referencePrice, interval, Math.min(limit, 140), def.volatility, def.decimals),
    source: def.category === 'otc' ? 'otc-anchored' : 'reference',
  };
}
