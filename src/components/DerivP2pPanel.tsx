import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Handshake,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { MARKET_BY_SYMBOL, MARKETS } from '../shared/markets';
import {
  P2P_DEFAULT_ROOM,
  generateRoomCode,
  sanitizeRoomId,
  type P2pClientEvent,
  type P2pDealSide,
  type P2pMember,
  type P2pMessage,
  type P2pServerEvent,
} from '../shared/p2p';
import type { Language, ThemeMode } from '../types/trading';
import { formatCurrency, formatTimeShort } from '../lib/format';
import { MarketLogo } from './MarketLogo';

interface DerivP2pPanelProps {
  open: boolean;
  onClose: () => void;
  defaultSymbol: string;
  defaultName: string;
  lang: Language;
  theme: ThemeMode;
  accentColor: string;
  accentText: string;
  surfaceDark: string;
  borderDark: string;
}

const CLIENT_ID_KEY = 'nirapod_p2p_client_id_v1';
const CLIENT_NAME_KEY = 'nirapod_p2p_name_v1';

function getOrCreateClientId(): string {
  try {
    const existing = localStorage.getItem(CLIENT_ID_KEY);
    if (existing && existing.length >= 6) return existing;
    const created = `tr_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    localStorage.setItem(CLIENT_ID_KEY, created);
    return created;
  } catch {
    return `tr_${Date.now().toString(36)}`;
  }
}

function getSavedName(fallback: string): string {
  try {
    const saved = localStorage.getItem(CLIENT_NAME_KEY);
    if (saved && saved.trim()) return saved.trim().slice(0, 28);
  } catch {
    // Ignore
  }
  return fallback.trim().slice(0, 28) || 'ট্রেডার';
}

function buildWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/p2p`;
}

export function DerivP2pPanel({
  open,
  onClose,
  defaultSymbol,
  defaultName,
  lang,
  theme,
  accentColor,
  accentText,
  surfaceDark,
  borderDark,
}: DerivP2pPanelProps) {
  const [clientId] = useState<string>(() => getOrCreateClientId());
  const [displayName, setDisplayName] = useState<string>(() => getSavedName(defaultName));
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(displayName);

  const [roomId, setRoomId] = useState<string>(P2P_DEFAULT_ROOM);
  const [roomInput, setRoomInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const [connState, setConnState] = useState<'connecting' | 'connected' | 'offline'>('connecting');
  const [messages, setMessages] = useState<P2pMessage[]>([]);
  const [members, setMembers] = useState<P2pMember[]>([]);
  const [text, setText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showDealForm, setShowDealForm] = useState(false);
  const [dealSymbol, setDealSymbol] = useState(defaultSymbol || 'BTCUSD_OTC');
  const [dealSide, setDealSide] = useState<P2pDealSide>('buy');
  const [dealAmount, setDealAmount] = useState('100');
  const [dealNote, setDealNote] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const retryCountRef = useRef(0);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const unmountedRef = useRef(false);

  const sendEvent = useCallback((event: P2pClientEvent) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event));
      return true;
    }
    return false;
  }, []);

  // Scroll to newest message when messages change while open
  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, open]);

  // Connect & maintain live WebSocket while drawer is open
  useEffect(() => {
    if (!open) return;
    unmountedRef.current = false;

    const connect = () => {
      if (unmountedRef.current) return;
      setConnState('connecting');
      setErrorMsg(null);

      let ws: WebSocket;
      try {
        ws = new WebSocket(buildWsUrl());
      } catch {
        setConnState('offline');
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        retryCountRef.current = 0;
        setConnState('connected');
        ws.send(
          JSON.stringify({
            type: 'join',
            roomId,
            clientId,
            name: displayName,
          } satisfies P2pClientEvent),
        );
      };

      ws.onmessage = (evt) => {
        let data: P2pServerEvent;
        try {
          data = JSON.parse(String(evt.data)) as P2pServerEvent;
        } catch {
          return;
        }

        if (data.type === 'room:state') {
          if (data.roomId !== roomId) return;
          setMessages(data.messages);
          setMembers(data.members);
        } else if (data.type === 'presence:update') {
          if (data.roomId !== roomId) return;
          setMembers(data.members);
        } else if (data.type === 'message:created') {
          if (data.roomId !== roomId) return;
          // Idempotent guard: avoid duplicates on reconnect races
          setMessages((prev) =>
            prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message],
          );
        } else if (data.type === 'deal:updated') {
          if (data.roomId !== roomId) return;
          setMessages((prev) =>
            prev.map((m) => (m.id === data.messageId ? { ...m, deal: data.deal } : m)),
          );
        } else if (data.type === 'error') {
          setErrorMsg(data.message);
          window.setTimeout(() => setErrorMsg(null), 3000);
        }
      };

      ws.onclose = () => {
        if (unmountedRef.current) return;
        setConnState('offline');
        const delay = Math.min(8000, 1000 * Math.pow(1.6, retryCountRef.current));
        retryCountRef.current += 1;
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };

      ws.onerror = () => {
        try {
          ws.close();
        } catch {
          // Ignore
        }
      };
    };

    connect();

    const pingId = window.setInterval(() => {
      sendEvent({ type: 'ping' });
    }, 20000);

    return () => {
      unmountedRef.current = true;
      window.clearInterval(pingId);
      if (reconnectTimerRef.current != null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // Ignore
        }
        wsRef.current = null;
      }
    };
  }, [open, roomId, clientId, displayName, sendEvent]);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nameDraft.trim().slice(0, 28) || (lang === 'bn' ? 'ট্রেডার' : 'Trader');
    setDisplayName(clean);
    setEditingName(false);
    try {
      localStorage.setItem(CLIENT_NAME_KEY, clean);
    } catch {
      // Ignore
    }
  };

  const handleJoinRoom = (rawCode: string) => {
    const clean = sanitizeRoomId(rawCode);
    setMessages([]);
    setMembers([]);
    setRoomId(clean);
    setRoomInput('');
  };

  const handleCreatePrivateRoom = () => {
    const code = generateRoomCode();
    setMessages([]);
    setMembers([]);
    setRoomId(code);
    setRoomInput('');
  };

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(roomId).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const sent = sendEvent({ type: 'message:send', id, roomId, text: clean });
    if (sent) {
      setText('');
    } else {
      setErrorMsg(
        lang === 'bn'
          ? 'সার্ভারের সাথে সংযোগ নেই, একটু পর আবার চেষ্টা করুন।'
          : 'Not connected to live chat server yet.',
      );
    }
  };

  const handleSendDeal = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(dealAmount);
    if (!Number.isFinite(amt) || amt < 10 || amt > 100000) {
      setErrorMsg(
        lang === 'bn' ? 'পরিমাণ $10 থেকে $100,000 এর মধ্যে দিন।' : 'Amount must be $10–$100,000.',
      );
      return;
    }
    const id = `deal_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const sent = sendEvent({
      type: 'deal:propose',
      id,
      roomId,
      symbol: dealSymbol,
      side: dealSide,
      amount: amt,
      note: dealNote.trim(),
    });
    if (sent) {
      setDealNote('');
      setShowDealForm(false);
    } else {
      setErrorMsg(
        lang === 'bn'
          ? 'সার্ভারের সাথে সংযোগ নেই, একটু পর আবার চেষ্টা করুন।'
          : 'Not connected to live chat server yet.',
      );
    }
  };

  const handleRespondDeal = (messageId: string, decision: 'accepted' | 'declined') => {
    sendEvent({ type: 'deal:respond', roomId, messageId, decision });
  };

  if (!open) return null;

  const isDark = theme === 'dark';
  const panelStyle = isDark
    ? { backgroundColor: surfaceDark, borderColor: borderDark }
    : undefined;
  const subBorder = isDark ? { borderColor: borderDark } : undefined;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Dimmed backdrop */}
      <div
        className="absolute inset-0 bg-black/55 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Side Drawer */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={lang === 'bn' ? 'P2P চ্যাট ও ডেমো ডিল' : 'P2P Chat & Demo Deals'}
        style={panelStyle}
        className="relative z-10 w-full max-w-[400px] h-full flex flex-col bg-white border-l border-slate-200 shadow-2xl"
      >
        {/* Header */}
        <div
          style={subBorder}
          className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: accentColor, color: accentText }}
            >
              <MessageSquare className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-[#EAECEF] truncate">
                {lang === 'bn' ? 'Deriv P2P চ্যাট ও ডিল' : 'Deriv P2P Chat & Deals'}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#848E9C]">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    connState === 'connected'
                      ? 'bg-[#0ECB81]'
                      : connState === 'connecting'
                        ? 'bg-[#F0B90B]'
                        : 'bg-[#F6465D]'
                  }`}
                />
                <span>
                  {connState === 'connected'
                    ? lang === 'bn'
                      ? `${members.length} জন অনলাইন`
                      : `${members.length} online`
                    : connState === 'connecting'
                      ? lang === 'bn'
                        ? 'সংযোগ হচ্ছে...'
                        : 'Connecting...'
                      : lang === 'bn'
                        ? 'অফলাইন / পুনঃসংযোগ'
                        : 'Offline / Reconnecting'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-[#848E9C] dark:hover:text-white cursor-pointer"
            aria-label="Close P2P Chat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Clear Demo Safety Notice (answers user's money question directly) */}
        <div
          style={subBorder}
          className="px-4 py-2 border-b border-slate-200 bg-slate-50 dark:bg-black/20 flex items-start gap-2 text-[11px] leading-snug text-slate-600 dark:text-[#A0A8B5]"
        >
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: accentColor }} />
          <span>
            {lang === 'bn'
              ? '১০০% ডেমো P2P: আগে কথা বলুন ও ভার্চুয়াল ডিল প্র্যাকটিস করুন। কোনো আসল টাকা জমা বা কাউকে টাকা দিতে হয় না।'
              : '100% Demo P2P: Chat first and practice virtual deals. Zero real money is sent, held, or owed.'}
          </span>
        </div>

        {/* Display Name & Room Bar */}
        <div
          style={subBorder}
          className="px-3.5 py-2.5 border-b border-slate-200 space-y-2 text-xs"
        >
          {/* User Name (no Gmail/login needed) */}
          <div className="flex items-center justify-between gap-2">
            {editingName ? (
              <form onSubmit={handleSaveName} className="flex flex-1 items-center gap-1.5">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  maxLength={28}
                  placeholder={lang === 'bn' ? 'আপনার নাম' : 'Your name'}
                  className="flex-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#2A3446] text-xs text-slate-900 dark:text-[#EAECEF] focus:outline-none"
                />
                <button
                  type="submit"
                  style={{ backgroundColor: accentColor, color: accentText }}
                  className="px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer"
                >
                  {lang === 'bn' ? 'সেভ' : 'Save'}
                </button>
              </form>
            ) : (
              <>
                <div className="flex items-center gap-1.5 min-w-0">
                  <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="text-slate-500 dark:text-[#848E9C]">
                    {lang === 'bn' ? 'নাম:' : 'Name:'}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-[#EAECEF] truncate">
                    {displayName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(displayName);
                    setEditingName(true);
                  }}
                  className="text-[11px] font-semibold cursor-pointer hover:underline"
                  style={{ color: accentColor }}
                >
                  {lang === 'bn' ? 'নাম বদলান' : 'Edit'}
                </button>
              </>
            )}
          </div>

          {/* Active Room + Private Code Switcher */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => handleJoinRoom(P2P_DEFAULT_ROOM)}
              style={
                roomId === P2P_DEFAULT_ROOM
                  ? { backgroundColor: `${accentColor}26`, color: accentColor, borderColor: `${accentColor}66` }
                  : subBorder
              }
              className="px-2 py-1 rounded border border-slate-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
            >
              {lang === 'bn' ? 'পাবলিক লবি' : 'Public Lobby'}
            </button>

            <button
              type="button"
              onClick={handleCreatePrivateRoom}
              style={subBorder}
              className="px-2 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-700 dark:text-[#C5CBD6] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap hover:opacity-85"
            >
              <Plus className="w-3 h-3" />
              {lang === 'bn' ? 'নতুন রুম' : 'New Room'}
            </button>

            <button
              type="button"
              onClick={handleCopyCode}
              className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-[#0B0E14] font-mono text-[11px] font-semibold text-slate-800 dark:text-[#EAECEF] cursor-pointer"
              title={lang === 'bn' ? 'রুম কোড কপি করুন' : 'Copy room code'}
            >
              <span>{roomId}</span>
              {copiedCode ? (
                <Check className="w-3 h-3 text-[#0ECB81]" />
              ) : (
                <Copy className="w-3 h-3 text-slate-400" />
              )}
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (roomInput.trim().length >= 3) handleJoinRoom(roomInput);
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
              placeholder={lang === 'bn' ? 'অন্য জনের রুম কোড লিখুন...' : 'Enter private room code...'}
              maxLength={20}
              className="flex-1 px-2.5 py-1.5 rounded bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#2A3446] font-mono text-[11px] text-slate-900 dark:text-[#EAECEF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={roomInput.trim().length < 3}
              className="px-3 py-1.5 rounded bg-slate-900 text-white dark:bg-white/10 dark:text-[#EAECEF] text-[11px] font-semibold disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              {lang === 'bn' ? 'ঢুকুন' : 'Join'}
            </button>
          </form>
        </div>

        {/* Live Message Feed */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 text-xs text-slate-500 dark:text-[#848E9C] space-y-2">
              <MessageSquare className="w-8 h-8 opacity-35" />
              <p className="font-semibold text-slate-700 dark:text-[#C5CBD6]">
                {lang === 'bn' ? 'এই রুমে এখনো কোনো মেসেজ নেই' : 'No messages in this room yet'}
              </p>
              <p className="text-[11px] leading-relaxed">
                {lang === 'bn'
                  ? `অন্য কাউকে এই রুম কোড (${roomId}) শেয়ার করুন বা নিচে প্রথম মেসেজ পাঠিয়ে কথা শুরু করুন।`
                  : `Share room code (${roomId}) with another person or send the first message below to start chatting.`}
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const isMe = m.senderId === clientId;

              if (m.type === 'deal' && m.deal) {
                const market = MARKET_BY_SYMBOL[m.deal.symbol];
                const canRespond = !isMe && m.deal.status === 'open';
                const statusBadge =
                  m.deal.status === 'accepted'
                    ? { label: lang === 'bn' ? 'গৃহীত (ডেমো)' : 'Accepted (Demo)', cls: 'text-[#0ECB81]' }
                    : m.deal.status === 'declined'
                      ? { label: lang === 'bn' ? 'বাতিল' : 'Declined', cls: 'text-[#F6465D]' }
                      : { label: lang === 'bn' ? 'অপেক্ষমাণ' : 'Open Deal', cls: 'text-slate-500 dark:text-[#848E9C]' };

                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div className="text-[10px] text-slate-500 dark:text-[#848E9C] mb-1 px-1">
                      <span className="font-semibold" style={{ color: isMe ? accentColor : m.senderColor }}>
                        {isMe ? (lang === 'bn' ? 'আপনি' : 'You') : m.senderName}
                      </span>{' '}
                      · {formatTimeShort(m.createdAt)}
                    </div>
                    <div
                      style={subBorder}
                      className="w-[88%] rounded-xl border border-slate-200 bg-slate-50 dark:bg-[#0B0E14] p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <MarketLogo symbol={m.deal.symbol} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-[#EAECEF] truncate">
                              {market?.ticker ?? m.deal.symbol}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-[#848E9C]">
                              {lang === 'bn' ? 'ডেমো P2P ডিল প্রস্তাব' : 'Demo P2P Deal Proposal'}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            m.deal.side === 'buy'
                              ? 'bg-[#0ECB81]/15 text-[#0ECB81]'
                              : 'bg-[#F6465D]/15 text-[#F6465D]'
                          }`}
                        >
                          {m.deal.side === 'buy'
                            ? lang === 'bn'
                              ? 'BUY'
                              : 'BUY'
                            : lang === 'bn'
                              ? 'SELL'
                              : 'SELL'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200/70 dark:border-white/5">
                        <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-[#EAECEF]">
                          {formatCurrency(m.deal.amount)}
                        </span>
                        <span className={`text-[11px] font-semibold ${statusBadge.cls}`}>
                          {statusBadge.label}
                        </span>
                      </div>

                      {m.text && (
                        <p className="text-xs text-slate-600 dark:text-[#C5CBD6] leading-snug">
                          {m.text}
                        </p>
                      )}

                      {m.deal.respondedByName && (
                        <div className="text-[10px] text-slate-500 dark:text-[#848E9C]">
                          {lang === 'bn'
                            ? `উত্তর দিয়েছেন: ${m.deal.respondedByName}`
                            : `Responded by: ${m.deal.respondedByName}`}
                        </div>
                      )}

                      {canRespond && (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleRespondDeal(m.id, 'declined')}
                            className="py-1.5 rounded-md bg-slate-200 dark:bg-white/10 text-slate-800 dark:text-[#EAECEF] text-[11px] font-semibold cursor-pointer hover:opacity-85"
                          >
                            {lang === 'bn' ? 'বাতিল' : 'Decline'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRespondDeal(m.id, 'accepted')}
                            className="py-1.5 rounded-md bg-[#0ECB81] text-[#0B0E14] text-[11px] font-bold cursor-pointer hover:opacity-90"
                          >
                            {lang === 'bn' ? 'গ্রহণ করুন' : 'Accept'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <div className="text-[10px] text-slate-500 dark:text-[#848E9C] mb-1 px-1">
                    <span className="font-semibold" style={{ color: isMe ? accentColor : m.senderColor }}>
                      {isMe ? (lang === 'bn' ? 'আপনি' : 'You') : m.senderName}
                    </span>{' '}
                    · {formatTimeShort(m.createdAt)}
                  </div>
                  <div
                    style={
                      isMe
                        ? { backgroundColor: accentColor, color: accentText }
                        : undefined
                    }
                    className={`max-w-[85%] px-3 py-2 rounded-xl text-xs leading-relaxed break-words ${
                      isMe
                        ? 'rounded-tr-xs'
                        : 'bg-slate-100 dark:bg-[#0B0E14] text-slate-900 dark:text-[#EAECEF] rounded-tl-xs border border-slate-200/70 dark:border-white/5'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={listEndRef} />
        </div>

        {/* Error notice */}
        {errorMsg && (
          <div className="px-3.5 py-1.5 bg-[#F6465D]/15 text-[#F6465D] text-[11px] font-medium">
            {errorMsg}
          </div>
        )}

        {/* Collapsible Demo P2P Deal Proposal Form */}
        {showDealForm && (
          <form
            onSubmit={handleSendDeal}
            style={subBorder}
            className="p-3 border-t border-slate-200 bg-slate-50 dark:bg-[#0B0E14] space-y-2 text-xs"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 dark:text-[#EAECEF] inline-flex items-center gap-1.5">
                <Handshake className="w-3.5 h-3.5" style={{ color: accentColor }} />
                {lang === 'bn' ? 'ডেমো P2P ডিল প্রস্তাব' : 'Propose Demo P2P Deal'}
              </span>
              <button
                type="button"
                onClick={() => setShowDealForm(false)}
                className="text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                aria-label="Close deal form"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={dealSymbol}
                onChange={(e) => setDealSymbol(e.target.value)}
                className="px-2 py-1.5 rounded bg-white dark:bg-[#17171B] border border-slate-200 dark:border-[#282830] text-xs text-slate-900 dark:text-[#EAECEF]"
              >
                {MARKETS.map((m) => (
                  <option key={m.symbol} value={m.symbol}>
                    {m.ticker}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setDealSide('buy')}
                  className={`py-1.5 rounded font-bold text-[11px] cursor-pointer ${
                    dealSide === 'buy'
                      ? 'bg-[#0ECB81] text-[#0B0E14]'
                      : 'bg-white dark:bg-[#17171B] border border-slate-200 dark:border-[#282830] text-slate-600 dark:text-[#848E9C]'
                  }`}
                >
                  BUY
                </button>
                <button
                  type="button"
                  onClick={() => setDealSide('sell')}
                  className={`py-1.5 rounded font-bold text-[11px] cursor-pointer ${
                    dealSide === 'sell'
                      ? 'bg-[#F6465D] text-white'
                      : 'bg-white dark:bg-[#17171B] border border-slate-200 dark:border-[#282830] text-slate-600 dark:text-[#848E9C]'
                  }`}
                >
                  SELL
                </button>
              </div>
            </div>

            <div className="grid grid-cols-[110px_1fr] gap-2">
              <input
                type="number"
                min="10"
                max="100000"
                value={dealAmount}
                onChange={(e) => setDealAmount(e.target.value)}
                placeholder="$100"
                className="px-2.5 py-1.5 rounded font-mono bg-white dark:bg-[#17171B] border border-slate-200 dark:border-[#282830] text-xs text-slate-900 dark:text-[#EAECEF] focus:outline-none"
              />
              <input
                type="text"
                value={dealNote}
                onChange={(e) => setDealNote(e.target.value)}
                maxLength={200}
                placeholder={lang === 'bn' ? 'নোট (ঐচ্ছিক)' : 'Note (optional)'}
                className="px-2.5 py-1.5 rounded bg-white dark:bg-[#17171B] border border-slate-200 dark:border-[#282830] text-xs text-slate-900 dark:text-[#EAECEF] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              style={{ backgroundColor: accentColor, color: accentText }}
              className="w-full py-2 rounded-md text-xs font-bold cursor-pointer hover:opacity-90"
            >
              {lang === 'bn' ? 'ডেমো ডিল রুমে পাঠান' : 'Send Demo Deal to Room'}
            </button>
          </form>
        )}

        {/* Message Composer */}
        <form
          onSubmit={handleSendText}
          style={subBorder}
          className="p-3 border-t border-slate-200 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={() => setShowDealForm((v) => !v)}
            style={
              showDealForm
                ? { backgroundColor: `${accentColor}26`, color: accentColor, borderColor: accentColor }
                : subBorder
            }
            className="w-9 h-9 rounded-lg border border-slate-200 text-slate-600 dark:text-[#A0A8B5] flex items-center justify-center shrink-0 cursor-pointer"
            title={lang === 'bn' ? 'ডেমো ডিল পাঠান' : 'Propose demo deal'}
            aria-label={lang === 'bn' ? 'ডেমো ডিল পাঠান' : 'Propose demo deal'}
          >
            <Handshake className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={400}
            placeholder={
              lang === 'bn' ? 'মেসেজ লিখুন...' : 'Type a message...'
            }
            className="flex-1 px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#282830] text-xs text-slate-900 dark:text-[#EAECEF] focus:outline-none"
          />

          <button
            type="submit"
            disabled={!text.trim()}
            style={{ backgroundColor: accentColor, color: accentText }}
            className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 disabled:opacity-40 cursor-pointer"
            aria-label={lang === 'bn' ? 'পাঠান' : 'Send'}
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </div>
  );
}
