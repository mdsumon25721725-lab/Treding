import type { MarketSource } from '../shared/markets';
import type { Language } from '../types/trading';

export function formatPrice(price: number, decimals = 2): string {
  if (!Number.isFinite(price)) return '—';
  return price.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatCurrency(value: number, showSign = false): string {
  if (!Number.isFinite(value)) return '$0.00';
  const abs = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (value < 0) return `-$${abs}`;
  if (showSign && value > 0) return `+$${abs}`;
  return `$${abs}`;
}

export function formatPct(value: number, showSign = true): string {
  if (!Number.isFinite(value)) return '0.00%';
  const abs = Math.abs(value).toFixed(2);
  if (value < 0) return `-${abs}%`;
  if (showSign && value > 0) return `+${abs}%`;
  return `${abs}%`;
}

export function formatCompactVolume(vol: number): string {
  if (!Number.isFinite(vol) || vol <= 0) return '—';
  if (vol >= 1_000_000_000) return `${(vol / 1_000_000_000).toFixed(2)}B`;
  if (vol >= 1_000_000) return `${(vol / 1_000_000).toFixed(2)}M`;
  if (vol >= 1_000) return `${(vol / 1_000).toFixed(1)}K`;
  return `${Math.round(vol)}`;
}

export function formatTimeShort(ts: number): string {
  return new Date(ts).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCountdown(msRemaining: number): string {
  const sec = Math.max(0, Math.ceil(msRemaining / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getSourceLabel(source: MarketSource, lang: Language): string {
  switch (source) {
    case 'binance':
      return lang === 'bn' ? 'লাইভ · Binance' : 'Live · Binance';
    case 'yahoo':
      return lang === 'bn' ? 'লাইভ · Yahoo Finance' : 'Live · Yahoo';
    case 'coingecko':
      return lang === 'bn' ? 'লাইভ · CoinGecko' : 'Live · CoinGecko';
    case 'exchangerate':
      return lang === 'bn' ? 'লাইভ · ExchangeRate API' : 'Live · FX Rate';
    case 'otc-anchored':
      return lang === 'bn' ? 'OTC ২৪/৭ · রিয়েল অ্যাঙ্করড' : 'OTC 24/7 · Anchored';
    case 'reference':
      return lang === 'bn' ? 'রেফারেন্স ডেটা' : 'Reference';
  }
}

export function calcUnrealizedPnl(
  side: 'long' | 'short',
  entryPrice: number,
  currentPrice: number,
  qty: number,
): number {
  return side === 'long'
    ? (currentPrice - entryPrice) * qty
    : (entryPrice - currentPrice) * qty;
}

export function calcRiskRewardRatio(
  side: 'long' | 'short',
  entryPrice: number,
  stopLoss: number | null,
  takeProfit: number | null,
): number | null {
  if (!stopLoss || !takeProfit || entryPrice <= 0) return null;
  const risk = side === 'long' ? entryPrice - stopLoss : stopLoss - entryPrice;
  const reward = side === 'long' ? takeProfit - entryPrice : entryPrice - takeProfit;
  if (risk <= 0 || reward <= 0) return null;
  return reward / risk;
}

export function downloadCsv(filename: string, rows: Array<Record<string, string | number>>): void {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = String(row[h] ?? '');
          return val.includes(',') || val.includes('"') ? `"${val.replace(/"/g, '""')}"` : val;
        })
        .join(','),
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
