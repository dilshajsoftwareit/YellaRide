import { ChatMessage } from '../../types';

export type CallSessionState = 'connecting' | 'connected' | 'failed' | 'ended';

export interface CallSession {
  sessionId: string;
  riderName: string;
  riderPhone: string;
  rideId?: string;
  state: CallSessionState;
  muted: boolean;
  speaker: boolean;
  connectedAt?: string;
  endedAt?: string;
  errorReason?: string;
}

export interface CallApi {
  /** TODO(backend): replace mock VoIP session setup with real masked telephony provider (e.g. Exotel/Twilio). */
  startCall(input: {
    riderName: string;
    riderPhone: string;
    rideId?: string;
    simulateFailure?: boolean;
  }): Promise<CallSession>;
  connectCall(sessionId: string): Promise<CallSession>;
  setMute(sessionId: string, muted: boolean): Promise<CallSession>;
  setSpeaker(sessionId: string, speaker: boolean): Promise<CallSession>;
  endCall(sessionId: string, reason?: string): Promise<CallSession>;
  getSession(sessionId: string): CallSession | null;
}

export type ChatDeliveryStatus = 'queued' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

export interface ChatApi {
  /** TODO(backend): replace with authenticated REST + WebSocket trip messaging channel. */
  getMessages(rideId: string): Promise<ChatMessage[]>;
  sendMessage(
    rideId: string,
    text: string,
    options?: { simulateFailure?: boolean; clientMessageId?: string },
  ): Promise<ChatMessage>;
  checkDelivery(rideId: string, messageId: string): Promise<ChatDeliveryStatus>;
  /** Mock-only helper behind demo flag; real riders push replies via server WebSocket. */
  generateRiderReply?(rideId: string, driverText: string): Promise<ChatMessage | null>;
}
