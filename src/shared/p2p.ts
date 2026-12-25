export type P2pDealSide = 'buy' | 'sell';
export type P2pDealStatus = 'open' | 'accepted' | 'declined';

export interface P2pDealPayload {
  symbol: string;
  side: P2pDealSide;
  amount: number;
  status: P2pDealStatus;
  respondedById?: string;
  respondedByName?: string;
  respondedAt?: number;
}

export interface P2pMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  type: 'text' | 'deal';
  text: string;
  deal?: P2pDealPayload;
  createdAt: number;
}

export interface P2pMember {
  id: string;
  name: string;
  color: string;
}

export const P2P_DEFAULT_ROOM = 'DERIV-P2P';

export function sanitizeRoomId(raw: string): string {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 20);
  return cleaned.length >= 3 ? cleaned : P2P_DEFAULT_ROOM;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export type P2pClientEvent =
  | {
      type: 'join';
      roomId: string;
      clientId: string;
      name: string;
    }
  | {
      type: 'message:send';
      id: string;
      roomId: string;
      text: string;
    }
  | {
      type: 'deal:propose';
      id: string;
      roomId: string;
      symbol: string;
      side: P2pDealSide;
      amount: number;
      note?: string;
    }
  | {
      type: 'deal:respond';
      roomId: string;
      messageId: string;
      decision: 'accepted' | 'declined';
    }
  | { type: 'ping' };

export type P2pServerEvent =
  | {
      type: 'room:state';
      roomId: string;
      messages: P2pMessage[];
      members: P2pMember[];
    }
  | {
      type: 'presence:update';
      roomId: string;
      members: P2pMember[];
    }
  | {
      type: 'message:created';
      roomId: string;
      message: P2pMessage;
    }
  | {
      type: 'deal:updated';
      roomId: string;
      messageId: string;
      deal: P2pDealPayload;
    }
  | {
      type: 'error';
      code: string;
      message: string;
    }
  | { type: 'pong' };
