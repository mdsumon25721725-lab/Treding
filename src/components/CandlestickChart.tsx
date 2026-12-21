import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  createChart,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type Time,
} from 'lightweight-charts';
import { RefreshCw } from 'lucide-react';
import {
  INTERVAL_SECONDS,
  type CandleBar,
  type ChartInterval,
  type MarketDefinition,
  type MarketQuote,
  type MarketSource,
} from '../shared/markets';
import type { CfdPosition, FixedTimeTrade, Language, ThemeMode } from '../types/trading';
import { formatCompactVolume, formatPrice, getSourceLabel } from '../lib/format';
import { UI_TEXT } from '../lib/i18n';
import { MarketLogo } from './MarketLogo';
import { fetchDirectCandles } from '../lib/directFeeds';

interface CandlestickChartProps {
  market: MarketDefinition;
  quote?: MarketQuote;
  lang: Language;
  theme: ThemeMode;
  positions: CfdPosition[];
  fixedTrades: FixedTimeTrade[];
}

const INTERVALS: ChartInterval[] = ['1m', '5m', '15m', '1h', '4h', '1d'];

function computeEma(bars: CandleBar[], period = 20): Array<{ time: Time; value: number }> {
  if (bars.length < period) return [];
  const k = 2 / (period + 1);
  let ema = bars.slice(0, period).reduce((sum, b) => sum + b.close, 0) / period;
  const out: Array<{ time: Time; value: number }> = [{ time: bars[period - 1].time as Time, value: ema }];
  for (let i = period; i < bars.length; i++) {
    ema = bars[i].close * k + ema * (1 - k);
    out.push({ time: bars[i].time as Time, value: ema });
  }
  return out;
}

export function CandlestickChart({
  market,
  quote,
  lang,
  theme,
  positions,
  fixedTrades,
}: CandlestickChartProps) {
  const t = UI_TEXT[lang];
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const emaSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const lastCandleRef = useRef<CandleBar | null>(null);

  const [interval, setIntervalState] = useState<ChartInterval>('15m');
  const [showEma, setShowEma] = useState(true);
  const [candles, setCandles] = useState<CandleBar[]>([]);
  const [source, setSource] = useState<MarketSource>('reference');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoverOhlc, setHoverOhlc] = useState<CandleBar | null>(null);

  const fetchCandles = async (sym: string, tf: ChartInterval) => {
    setLoading(true);
    setError(null);
    try {
      let bars: CandleBar[] = [];
      let src: MarketSource = 'reference';
      try {
        const res = await fetch(`/api/candles?symbol=${encodeURIComponent(sym)}&interval=${tf}&limit=200`, {
          cache: 'no-store',
        });
        if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
          const json = await res.json();
          if (Array.isArray(json?.candles) && json.candles.length > 0) {
            bars = json.candles;
            src = json.source || 'reference';
          }
        }
      } catch {
        // Standalone APK fallback
      }
      if (bars.length === 0) {
        const fallback = await fetchDirectCandles(sym, tf, 180);
        bars = fallback.candles;
        src = fallback.source;
      }
      if (bars.length === 0) throw new Error('No candle data returned');
      setCandles(bars);
      setSource(src);
      lastCandleRef.current = bars[bars.length - 1];
      setHoverOhlc(bars[bars.length - 1]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load chart');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCandles(market.symbol, interval);
    const id = window.setInterval(() => {
      // Quietly refresh candle history for accuracy every 30s
      fetch(`/api/candles?symbol=${encodeURIComponent(market.symbol)}&interval=${interval}&limit=200`, {
        cache: 'no-store',
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (json?.candles?.length) {
            setCandles(json.candles);
            setSource(json.source || 'reference');
            lastCandleRef.current = json.candles[json.candles.length - 1];
          }
        })
        .catch(() => {});
    }, 30000);
    return () => window.clearInterval(id);
  }, [market.symbol, interval]);

  // Initialize Lightweight Chart
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const isDark = theme === 'dark';
    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: isDark ? '#121721' : '#FFFFFF' },
        textColor: isDark ? '#8B95A5' : '#475569',
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: isDark ? 'rgba(255,255,255,0.045)' : 'rgba(15,23,42,0.05)' },
        horzLines: { color: isDark ? 'rgba(255,255,255,0.045)' : 'rgba(15,23,42,0.05)' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: isDark ? 'rgba(240,185,11,0.45)' : 'rgba(202,138,4,0.45)',
          labelBackgroundColor: isDark ? '#252C38' : '#1E293B',
        },
        horzLine: {
          color: isDark ? 'rgba(240,185,11,0.45)' : 'rgba(202,138,4,0.45)',
          labelBackgroundColor: isDark ? '#252C38' : '#1E293B',
        },
      },
      rightPriceScale: {
        borderColor: isDark ? '#1E2633' : '#E2E8F0',
        scaleMargins: { top: 0.08, bottom: 0.24 },
      },
      timeScale: {
        borderColor: isDark ? '#1E2633' : '#E2E8F0',
        timeVisible: true,
        secondsVisible: false,
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true },
      handleScale: { mouseWheel: true, pinch: true },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#0ECB81',
      downColor: '#F6465D',
      borderVisible: false,
      wickUpColor: '#0ECB81',
      wickDownColor: '#F6465D',
      priceFormat: {
        type: 'price',
        precision: market.decimals,
        minMove: Number((1 / Math.pow(10, market.decimals)).toFixed(market.decimals)),
      },
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
    });

    const emaSeries = chart.addSeries(LineSeries, {
      color: '#F0B90B',
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;
    emaSeriesRef.current = emaSeries;

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        if (lastCandleRef.current) setHoverOhlc(lastCandleRef.current);
        return;
      }
      const d = param.seriesData.get(candleSeries) as { open?: number; high?: number; low?: number; close?: number } | undefined;
      if (d && d.open != null && d.high != null && d.low != null && d.close != null) {
        setHoverOhlc({
          time: Number(param.time),
          open: d.open,
          high: d.high,
          low: d.low,
          close: d.close,
          volume: 0,
        });
      }
    });

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 10 && height > 10) {
          chart.applyOptions({ width, height });
        }
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      priceLinesRef.current = [];
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
      emaSeriesRef.current = null;
    };
  }, [theme, market.decimals]);

  // Populate historical data
  useEffect(() => {
    const cs = candleSeriesRef.current;
    const vs = volumeSeriesRef.current;
    const es = emaSeriesRef.current;
    if (!cs || !vs || !es || candles.length === 0) return;

    cs.setData(
      candles.map((b) => ({
        time: b.time as Time,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
      })),
    );
    vs.setData(
      candles.map((b) => ({
        time: b.time as Time,
        value: b.volume,
        color: b.close >= b.open ? 'rgba(14, 203, 129, 0.25)' : 'rgba(246, 70, 93, 0.25)',
      })),
    );
    if (showEma) {
      es.setData(computeEma(candles, 20));
    } else {
      es.setData([]);
    }
    chartRef.current?.timeScale().fitContent();
  }, [candles, showEma]);

  // Stream live quote ticks directly into the final candle bar
  useEffect(() => {
    const cs = candleSeriesRef.current;
    const last = lastCandleRef.current;
    if (!cs || !last || !quote) return;

    const bucketSize = INTERVAL_SECONDS[interval];
    const nowBucket = Math.floor(Date.now() / 1000 / bucketSize) * bucketSize;
    const livePrice = quote.price;

    if (nowBucket > last.time) {
      const nextBar: CandleBar = {
        time: nowBucket,
        open: last.close,
        high: Math.max(last.close, livePrice),
        low: Math.min(last.close, livePrice),
        close: livePrice,
        volume: 120,
      };
      lastCandleRef.current = nextBar;
      cs.update({
        time: nextBar.time as Time,
        open: nextBar.open,
        high: nextBar.high,
        low: nextBar.low,
        close: nextBar.close,
      });
    } else {
      const updated: CandleBar = {
        ...last,
        high: Math.max(last.high, livePrice),
        low: Math.min(last.low, livePrice),
        close: livePrice,
      };
      lastCandleRef.current = updated;
      cs.update({
        time: updated.time as Time,
        open: updated.open,
        high: updated.high,
        low: updated.low,
        close: updated.close,
      });
    }
  }, [quote?.price, interval]);

  // Draw active Entry / SL / TP / Fixed-Time price lines
  useEffect(() => {
    const cs = candleSeriesRef.current;
    if (!cs) return;

    for (const line of priceLinesRef.current) {
      try {
        cs.removePriceLine(line);
      } catch {
        // Ignore stale line
      }
    }
    priceLinesRef.current = [];

    const activePos = positions.filter((p) => p.symbol === market.symbol);
    for (const pos of activePos) {
      priceLinesRef.current.push(
        cs.createPriceLine({
          price: pos.entryPrice,
          color: pos.side === 'long' ? '#0ECB81' : '#F6465D',
          lineWidth: 1,
          lineStyle: 0,
          axisLabelVisible: true,
          title: `${pos.side === 'long' ? 'LONG' : 'SHORT'} ${pos.leverage}x`,
        }),
      );
      if (pos.stopLoss != null) {
        priceLinesRef.current.push(
          cs.createPriceLine({
            price: pos.stopLoss,
            color: '#F6465D',
            lineWidth: 1,
            lineStyle: 2,
            axisLabelVisible: true,
            title: 'SL',
          }),
        );
      }
      if (pos.takeProfit != null) {
        priceLinesRef.current.push(
          cs.createPriceLine({
            price: pos.takeProfit,
            color: '#0ECB81',
            lineWidth: 1,
            lineStyle: 2,
            axisLabelVisible: true,
            title: 'TP',
          }),
        );
      }
    }

    const activeFixed = fixedTrades.filter((f) => f.symbol === market.symbol);
    for (const ft of activeFixed) {
      priceLinesRef.current.push(
        cs.createPriceLine({
          price: ft.entryPrice,
          color: '#F0B90B',
          lineWidth: 1,
          lineStyle: 1,
          axisLabelVisible: true,
          title: ft.direction === 'up' ? 'UP ▲' : 'DOWN ▼',
        }),
      );
    }
  }, [positions, fixedTrades, market.symbol]);

  const activePrice = quote?.price ?? lastCandleRef.current?.close ?? market.referencePrice;
  const isPositive = (quote?.changePct ?? 0) >= 0;

  const displayStats = useMemo(() => {
    const ohlc = hoverOhlc || lastCandleRef.current;
    return ohlc;
  }, [hoverOhlc]);

  return (
    <section className="flex flex-col bg-white dark:bg-[#121721] border border-slate-200 dark:border-[#1E2633] rounded-lg overflow-hidden">
      {/* Asset header bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 border-b border-slate-200 dark:border-[#1E2633]">
        <div className="flex flex-wrap items-center gap-5 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <MarketLogo symbol={market.symbol} size="lg" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-[#EAECEF] whitespace-nowrap">
                  {market.ticker}
                </h2>
                <span className="text-xs text-slate-500 dark:text-[#848E9C] truncate">
                  {lang === 'bn' ? market.nameBn : market.nameEn}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#848E9C] mt-0.5">
                <span>{getSourceLabel(source, lang)}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {lang === 'bn' ? `সর্বোচ্চ লিভারেজ ${market.maxLeverage}x` : `Max ${market.maxLeverage}x`}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-baseline gap-3">
            <span
              className={`font-mono text-xl font-bold tabular-nums ${
                isPositive ? 'text-[#0ECB81]' : 'text-[#F6465D]'
              }`}
            >
              {formatPrice(activePrice, market.decimals)}
            </span>
            <span
              className={`font-mono text-xs font-semibold tabular-nums ${
                isPositive ? 'text-[#0ECB81]' : 'text-[#F6465D]'
              }`}
            >
              {isPositive ? '▲' : '▼'} {quote ? `${quote.changePct >= 0 ? '+' : ''}${quote.changePct.toFixed(2)}%` : '0.00%'}
            </span>
          </div>

          {quote && (
            <div className="hidden xl:flex items-center gap-5 text-xs border-l border-slate-200 dark:border-[#1E2633] pl-5">
              <div>
                <div className="text-slate-500 dark:text-[#848E9C]">{t.high24h}</div>
                <div className="font-mono tabular-nums text-slate-900 dark:text-[#EAECEF]">
                  {formatPrice(quote.high24h, market.decimals)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-[#848E9C]">{t.low24h}</div>
                <div className="font-mono tabular-nums text-slate-900 dark:text-[#EAECEF]">
                  {formatPrice(quote.low24h, market.decimals)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-[#848E9C]">{t.volume24h}</div>
                <div className="font-mono tabular-nums text-slate-900 dark:text-[#EAECEF]">
                  {formatCompactVolume(quote.volume24h)}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Timeframe & indicator toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 border-b border-slate-200 dark:border-[#1E2633] text-xs">
        <div className="flex items-center gap-1">
          {INTERVALS.map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setIntervalState(tf)}
              className={`px-2.5 py-1 rounded font-mono font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                interval === tf
                  ? 'bg-[#F0B90B]/15 text-[#B48A04] dark:text-[#F0B90B]'
                  : 'text-slate-500 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-[#EAECEF] hover:bg-slate-100 dark:hover:bg-white/5'
              }`}
            >
              {tf}
            </button>
          ))}
          <span className="mx-1.5 h-3.5 w-px bg-slate-200 dark:bg-[#1E2633]" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setShowEma((v) => !v)}
            className={`px-2.5 py-1 rounded font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showEma
                ? 'bg-[#F0B90B]/15 text-[#B48A04] dark:text-[#F0B90B]'
                : 'text-slate-500 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-[#EAECEF]'
            }`}
          >
            {t.emaToggle}
          </button>
        </div>

        <div className="flex items-center gap-4">
          {displayStats && (
            <div className="hidden sm:flex items-center gap-3 font-mono tabular-nums text-[11px] text-slate-500 dark:text-[#848E9C]">
              <span>O <strong className="text-slate-900 dark:text-[#EAECEF] font-medium">{formatPrice(displayStats.open, market.decimals)}</strong></span>
              <span>H <strong className="text-[#0ECB81] font-medium">{formatPrice(displayStats.high, market.decimals)}</strong></span>
              <span>L <strong className="text-[#F6465D] font-medium">{formatPrice(displayStats.low, market.decimals)}</strong></span>
              <span>C <strong className="text-slate-900 dark:text-[#EAECEF] font-medium">{formatPrice(displayStats.close, market.decimals)}</strong></span>
            </div>
          )}
          <button
            type="button"
            onClick={() => fetchCandles(market.symbol, interval)}
            className="inline-flex items-center gap-1 text-slate-500 dark:text-[#848E9C] hover:text-slate-900 dark:hover:text-[#EAECEF] cursor-pointer whitespace-nowrap shrink-0"
            title={t.refresh}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Chart viewport */}
      <div className="relative h-[400px] sm:h-[440px] w-full">
        <div ref={containerRef} className="w-full h-full" />
        {loading && candles.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-[#121721]/80 text-sm text-slate-500 dark:text-[#848E9C]">
            {lang === 'bn' ? 'রিয়েল মার্কেট চার্ট লোড হচ্ছে...' : 'Loading live market candles...'}
          </div>
        )}
        {error && candles.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white dark:bg-[#121721] text-sm text-slate-500 dark:text-[#848E9C]">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => fetchCandles(market.symbol, interval)}
              className="px-4 py-1.5 rounded bg-[#F0B90B] text-slate-950 font-semibold cursor-pointer"
            >
              {t.refresh}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
