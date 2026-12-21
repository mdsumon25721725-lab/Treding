import { MARKET_BY_SYMBOL } from '../shared/markets';

interface MarketLogoProps {
  symbol: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 22,
  md: 28,
  lg: 36,
};

// Crisp inline SVG flag icons (circular crop)
function FlagSvg({ code, size }: { code: 'EU' | 'US' | 'GB' | 'JP' | 'AU' | 'BD'; size: number }) {
  const r = size / 2;
  const clipId = `flag-${code}-${size}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="shrink-0 rounded-full ring-1 ring-black/15 dark:ring-white/20"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="12" cy="12" r="12" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {code === 'US' && (
          <>
            <rect width="24" height="24" fill="#B22234" />
            <rect y="2" width="24" height="2" fill="#FFFFFF" />
            <rect y="6" width="24" height="2" fill="#FFFFFF" />
            <rect y="10" width="24" height="2" fill="#FFFFFF" />
            <rect y="14" width="24" height="2" fill="#FFFFFF" />
            <rect y="18" width="24" height="2" fill="#FFFFFF" />
            <rect y="22" width="24" height="2" fill="#FFFFFF" />
            <rect width="11" height="12" fill="#3C3B6E" />
            <circle cx="3" cy="3" r="0.8" fill="#FFF" />
            <circle cx="6" cy="3" r="0.8" fill="#FFF" />
            <circle cx="9" cy="3" r="0.8" fill="#FFF" />
            <circle cx="4.5" cy="6" r="0.8" fill="#FFF" />
            <circle cx="7.5" cy="6" r="0.8" fill="#FFF" />
            <circle cx="3" cy="9" r="0.8" fill="#FFF" />
            <circle cx="6" cy="9" r="0.8" fill="#FFF" />
            <circle cx="9" cy="9" r="0.8" fill="#FFF" />
          </>
        )}
        {code === 'EU' && (
          <>
            <rect width="24" height="24" fill="#003399" />
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const cx = 12 + Math.cos(rad) * 7;
              const cy = 12 + Math.sin(rad) * 7;
              return <circle key={deg} cx={cx} cy={cy} r="1.05" fill="#FFCC00" />;
            })}
          </>
        )}
        {code === 'GB' && (
          <>
            <rect width="24" height="24" fill="#012169" />
            <path d="M0 0 L24 24 M24 0 L0 24" stroke="#FFFFFF" strokeWidth="4.2" />
            <path d="M0 0 L24 24 M24 0 L0 24" stroke="#C8102E" strokeWidth="2.2" />
            <path d="M12 0 V24 M0 12 H24" stroke="#FFFFFF" strokeWidth="5.8" />
            <path d="M12 0 V24 M0 12 H24" stroke="#C8102E" strokeWidth="3.2" />
          </>
        )}
        {code === 'JP' && (
          <>
            <rect width="24" height="24" fill="#FFFFFF" />
            <circle cx="12" cy="12" r="5.5" fill="#BC002D" />
          </>
        )}
        {code === 'AU' && (
          <>
            <rect width="24" height="24" fill="#00008B" />
            <path d="M0 0 L12 12 M12 0 L0 12" stroke="#FFFFFF" strokeWidth="2" />
            <path d="M6 0 V12 M0 6 H12" stroke="#FFFFFF" strokeWidth="2.6" />
            <path d="M6 0 V12 M0 6 H12" stroke="#FF0000" strokeWidth="1.4" />
            <circle cx="18" cy="7" r="1" fill="#FFFFFF" />
            <circle cx="16" cy="15" r="1.1" fill="#FFFFFF" />
            <circle cx="20" cy="13" r="0.9" fill="#FFFFFF" />
            <circle cx="18" cy="19" r="1" fill="#FFFFFF" />
            <circle cx="6" cy="17.5" r="1.8" fill="#FFFFFF" />
          </>
        )}
        {code === 'BD' && (
          <>
            <rect width="24" height="24" fill="#006A4E" />
            <circle cx="10.8" cy="12" r="5.6" fill="#F42A41" />
          </>
        )}
      </g>
      <circle cx={r} cy={r} r={0} fill="none" />
    </svg>
  );
}

function DualFlags({
  first,
  second,
  px,
}: {
  first: 'EU' | 'US' | 'GB' | 'JP' | 'AU' | 'BD';
  second: 'EU' | 'US' | 'GB' | 'JP' | 'AU' | 'BD';
  px: number;
}) {
  const fSize = Math.round(px * 0.72);
  return (
    <div
      className="relative shrink-0"
      style={{ width: px + Math.round(px * 0.14), height: px }}
    >
      <div className="absolute left-0 top-0">
        <FlagSvg code={first} size={fSize} />
      </div>
      <div className="absolute right-0 bottom-0">
        <FlagSvg code={second} size={fSize} />
      </div>
    </div>
  );
}

function SingleAssetSvg({ baseSymbol, px }: { baseSymbol: string; px: number }) {
  switch (baseSymbol) {
    case 'BTCUSDT':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <circle cx="16" cy="16" r="16" fill="#F7931A" />
          <path
            d="M21.4 13.7c.3-2-1.2-3.1-3.3-3.8l.7-2.7-1.6-.4-.7 2.6c-.4-.1-.9-.2-1.3-.3l.7-2.6-1.7-.4-.7 2.7c-.4-.1-.7-.2-1-.2v-.1l-2.3-.6-.4 1.8s1.2.3 1.2.3c.7.2.8.6.8 1l-.8 3.2c0 .1.1.1.1.1l-.1 0-1.1 4.5c-.1.2-.3.5-.8.4 0 0-1.2-.3-1.2-.3l-.8 1.9 2.2.5c.4.1.8.2 1.2.3l-.7 2.7 1.6.4.7-2.7c.4.1.9.2 1.3.3l-.7 2.7 1.6.4.7-2.7c2.8.5 4.9.3 5.8-2.2.7-2-.1-3.2-1.5-3.9 1.1-.3 1.9-1 2.1-2.5zm-3.7 5.2c-.5 2-3.9.9-5 .7l.9-3.6c1.1.3 4.6.8 4.1 2.9zm.5-5.3c-.5 1.8-3.3.9-4.2.7l.8-3.2c.9.2 3.9.7 3.4 2.5z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'ETHUSDT':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <circle cx="16" cy="16" r="16" fill="#627EEA" />
          <path d="M16 5.5v7.8l6.6 2.9L16 5.5z" fill="#FFFFFF" fillOpacity="0.65" />
          <path d="M16 5.5L9.4 16.2l6.6-2.9V5.5z" fill="#FFFFFF" />
          <path d="M16 21.2v5.3l6.6-9.1-6.6 3.8z" fill="#FFFFFF" fillOpacity="0.65" />
          <path d="M16 26.5v-5.3l-6.6-3.8 6.6 9.1z" fill="#FFFFFF" />
          <path d="M16 19.9l6.6-3.7L16 13.3v6.6z" fill="#FFFFFF" fillOpacity="0.35" />
          <path d="M9.4 16.2l6.6 3.7v-6.6l-6.6 2.9z" fill="#FFFFFF" fillOpacity="0.8" />
        </svg>
      );

    case 'SOLUSDT':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <defs>
            <linearGradient id={`sol-grad-${px}`} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#9945FF" />
              <stop offset="50%" stopColor="#14F195" />
              <stop offset="100%" stopColor="#00FFA3" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="16" r="16" fill="#131722" />
          <path d="M9.5 20.5l2.1-2.1h11l-2.1 2.1h-11z" fill={`url(#sol-grad-${px})`} />
          <path d="M9.5 11.5l2.1-2.1h11l-2.1 2.1h-11z" fill={`url(#sol-grad-${px})`} />
          <path d="M22.6 16l-2.1-2.1h-11l2.1 2.1h11z" fill={`url(#sol-grad-${px})`} />
        </svg>
      );

    case 'BNBUSDT':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <circle cx="16" cy="16" r="16" fill="#F0B90B" />
          <path
            d="M16 7.5l3.2 3.2-5.7 5.7-3.2-3.2L16 7.5zm6.3 6.3l2.2 2.2-2.2 2.2-2.2-2.2 2.2-2.2zM16 24.5l-3.2-3.2 5.7-5.7 3.2 3.2L16 24.5zm-6.3-6.3L7.5 16l2.2-2.2 2.2 2.2-2.2 2.2zm6.3-4.4l2.2 2.2-2.2 2.2-2.2-2.2 2.2-2.2z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'XRPUSDT':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <circle cx="16" cy="16" r="16" fill="#23292F" />
          <path
            d="M9.2 9.5h2.6l3.3 3.4c.5.5 1.3.5 1.8 0l3.3-3.4h2.6l-4.7 4.7c-1.2 1.2-3 1.2-4.2 0L9.2 9.5zm13.6 13h-2.6l-3.3-3.4c-.5-.5-1.3-.5-1.8 0l-3.3 3.4H9.2l4.7-4.7c1.2-1.2 3-1.2 4.2 0l4.7 4.7z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'DOGEUSDT':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <circle cx="16" cy="16" r="16" fill="#C2A633" />
          <path
            d="M11.5 9.5h5.2c4 0 6.5 2.6 6.5 6.5s-2.5 6.5-6.5 6.5h-5.2V9.5zm2.7 2.4v8.2h2.4c2.4 0 3.9-1.5 3.9-4.1s-1.5-4.1-3.9-4.1h-2.4z"
            fill="#FFFFFF"
          />
          <rect x="9" y="14.9" width="8.5" height="2.2" rx="0.6" fill="#FFFFFF" />
        </svg>
      );

    case 'ADAUSDT':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <circle cx="16" cy="16" r="16" fill="#0033AD" />
          <circle cx="16" cy="16" r="1.6" fill="#FFFFFF" />
          {[0, 60, 120, 180, 240, 300].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <circle
                key={`i-${deg}`}
                cx={16 + Math.cos(rad) * 4.8}
                cy={16 + Math.sin(rad) * 4.8}
                r="1.35"
                fill="#FFFFFF"
              />
            );
          })}
          {[30, 90, 150, 210, 270, 330].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <circle
                key={`o-${deg}`}
                cx={16 + Math.cos(rad) * 8.4}
                cy={16 + Math.sin(rad) * 8.4}
                r="1.0"
                fill="#FFFFFF"
                fillOpacity="0.88"
              />
            );
          })}
        </svg>
      );

    case 'XAUUSD':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <circle cx="16" cy="16" r="16" fill="#2A2411" />
          <path d="M8.5 21.5l2.2-5.5h10.6l2.2 5.5H8.5z" fill="#F0B90B" />
          <path d="M10.7 16l1.3-3.5h8l1.3 3.5H10.7z" fill="#FCD535" />
          <path d="M11 20.5l1.2-3h7.6l1.2 3H11z" fill="#C99700" fillOpacity="0.45" />
          <path d="M16 7.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" fill="#FFF3B0" />
        </svg>
      );

    case 'PAXGUSDT':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <defs>
            <linearGradient id={`gold-coin-${px}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFE57F" />
              <stop offset="55%" stopColor="#F0B90B" />
              <stop offset="100%" stopColor="#B8860B" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="16" r="16" fill={`url(#gold-coin-${px})`} />
          <circle cx="16" cy="16" r="12" fill="none" stroke="#8C6500" strokeWidth="1.2" strokeOpacity="0.55" />
          <text
            x="16"
            y="20.2"
            textAnchor="middle"
            fontSize="11"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fill="#5C4100"
          >
            Au
          </text>
        </svg>
      );

    case 'XAGUSD':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <defs>
            <linearGradient id={`silv-${px}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F1F5F9" />
              <stop offset="55%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#64748B" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="16" r="16" fill={`url(#silv-${px})`} />
          <circle cx="16" cy="16" r="12" fill="none" stroke="#475569" strokeWidth="1.2" strokeOpacity="0.45" />
          <text
            x="16"
            y="20.2"
            textAnchor="middle"
            fontSize="11"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fill="#1E293B"
          >
            Ag
          </text>
        </svg>
      );

    case 'WTIUSD':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <circle cx="16" cy="16" r="16" fill="#1E293B" />
          <path
            d="M16 6.8c0 0-6.5 7.4-6.5 11.7a6.5 6.5 0 0013 0c0-4.3-6.5-11.7-6.5-11.7z"
            fill="#0F172A"
            stroke="#94A3B8"
            strokeWidth="1.2"
          />
          <path d="M13 18.8a3.2 3.2 0 003 3" fill="none" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'SPX':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <circle cx="16" cy="16" r="16" fill="#0F172A" />
          <rect x="3" y="3" width="26" height="26" rx="13" fill="none" stroke="#EF4444" strokeWidth="1.6" />
          <text
            x="16"
            y="19.5"
            textAnchor="middle"
            fontSize="9.8"
            fontWeight="800"
            fontFamily="JetBrains Mono, monospace"
            fill="#FFFFFF"
          >
            500
          </text>
        </svg>
      );

    case 'IXIC':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <circle cx="16" cy="16" r="16" fill="#0090BA" />
          <path d="M10.5 22L14 10h2.8l-3.5 12h-2.8zm8.2 0L22.2 10h-2.8l-3.5 12h2.8z" fill="#FFFFFF" />
        </svg>
      );

    case 'AAPL':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <circle cx="16" cy="16" r="16" fill="#18181B" />
          <path
            d="M20.3 16.7c0-2.1 1.7-3.2 1.8-3.2-1-1.4-2.5-1.6-3-1.6-1.3-.1-2.5.8-3.1.8-.6 0-1.6-.7-2.7-.7-1.4 0-2.6.8-3.3 2-1.4 2.5-.4 6.2 1 8.2.7 1 1.5 2.1 2.5 2 1 0 1.4-.6 2.6-.6 1.2 0 1.5.6 2.6.6 1.1 0 1.8-1 2.4-2 .8-1.1 1.1-2.2 1.1-2.2 0-.1-1.9-.8-1.9-3.1zM18.3 10.6c.6-.7.9-1.6.8-2.6-.8 0-1.8.5-2.3 1.2-.5.6-.9 1.5-.8 2.5.9.1 1.8-.5 2.3-1.1z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'NVDA':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <circle cx="16" cy="16" r="16" fill="#76B900" />
          <path
            d="M16 11.2c3.5 0 6.4 2.1 7.6 5.1-1.2 3-4.1 5.1-7.6 5.1s-6.4-2.1-7.6-5.1c1.2-3 4.1-5.1 7.6-5.1zm0 2.1a3 3 0 100 6 3 3 0 000-6z"
            fill="#FFFFFF"
          />
          <circle cx="16" cy="16.3" r="1.4" fill="#18181B" />
        </svg>
      );

    case 'TSLA':
      return (
        <svg width={px} height={px} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
          <circle cx="16" cy="16" r="16" fill="#CC0000" />
          <path
            d="M8.5 11.6c2.4-.9 5-1.4 7.5-1.4s5.1.5 7.5 1.4l-.8 1.5c-1.7-.6-3.7-1-5.5-1L16 23.2l-1.2-11.1c-1.8 0-3.8.4-5.5 1l-.8-1.5z"
            fill="#FFFFFF"
          />
        </svg>
      );

    default:
      return (
        <div
          className="rounded-full bg-[#F0B90B] text-[#0B0E14] flex items-center justify-center font-bold shrink-0"
          style={{ width: px, height: px, fontSize: Math.max(9, Math.round(px * 0.38)) }}
        >
          {baseSymbol.slice(0, 2)}
        </div>
      );
  }
}

export function MarketLogo({ symbol, size = 'md', className = '' }: MarketLogoProps) {
  const px = SIZE_MAP[size];
  const def = MARKET_BY_SYMBOL[symbol];
  const isOtc = def?.category === 'otc' || symbol.endsWith('_OTC');
  const baseSymbol = def?.baseSymbol || symbol;

  let inner;
  if (baseSymbol === 'EURUSD') inner = <DualFlags first="EU" second="US" px={px} />;
  else if (baseSymbol === 'GBPUSD') inner = <DualFlags first="GB" second="US" px={px} />;
  else if (baseSymbol === 'USDJPY') inner = <DualFlags first="US" second="JP" px={px} />;
  else if (baseSymbol === 'GBPJPY') inner = <DualFlags first="GB" second="JP" px={px} />;
  else if (baseSymbol === 'AUDUSD') inner = <DualFlags first="AU" second="US" px={px} />;
  else if (baseSymbol === 'USDBDT') inner = <DualFlags first="US" second="BD" px={px} />;
  else inner = <SingleAssetSvg baseSymbol={baseSymbol} px={px} />;

  return (
    <span className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      {inner}
      {isOtc && (
        <span
          className="absolute -bottom-0.5 -right-0.5 px-1 py-px rounded text-[7px] font-bold leading-none bg-[#F0B90B] text-[#0B0E14] ring-1 ring-white dark:ring-[#121721]"
          title="OTC 24/7"
        >
          OTC
        </span>
      )}
    </span>
  );
}
