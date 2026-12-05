import { apiService } from '../api';
import { createUniqueId } from '../../utils/id';
import { CallApi, CallSession, ChatApi, ChatDeliveryStatus } from './types';
import { ChatMessage } from '../../types';

function shortDelay(ms = 120): Promise<void> {
  if (process.env.NODE_ENV === 'test') return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createMockCallApi(): CallApi {
  const sessions = new Map<string, CallSession>();

  return {
    async startCall(input) {
      const sessionId = createUniqueId('call');
      const initial: CallSession = {
        sessionId,
        riderName: input.riderName,
        riderPhone: input.riderPhone,
        rideId: input.rideId,
        state: 'connecting',
        muted: false,
        speaker: false,
      };
      sessions.set(sessionId, initial);
      await shortDelay(120);
      if (input.simulateFailure) {
        const failed: CallSession = {
          ...initial,
          state: 'failed',
          errorReason: 'Unable to reach masked voice bridge. Please retry.',
        };
        sessions.set(sessionId, failed);
        return { ...failed };
      }
      return { ...initial };
    },

    async connectCall(sessionId) {
      await shortDelay(160);
      const current = sessions.get(sessionId);
      if (!current) {
        throw new Error('CALL_SESSION_NOT_FOUND');
      }
      if (current.state === 'ended' || current.state === 'failed') {
        return { ...current };
      }
      const connected: CallSession = {
        ...current,
        state: 'connected',
        connectedAt: new Date().toISOString(),
        errorReason: undefined,
      };
      sessions.set(sessionId, connected);
      return { ...connected };
    },

    async setMute(sessionId, muted) {
      const current = sessions.get(sessionId);
      if (!current) throw new Error('CALL_SESSION_NOT_FOUND');
      const next = { ...current, muted };
      sessions.set(sessionId, next);
      return { ...next };
    },

    async setSpeaker(sessionId, speaker) {
      const current = sessions.get(sessionId);
      if (!current) throw new Error('CALL_SESSION_NOT_FOUND');
      const next = { ...current, speaker };
      sessions.set(sessionId, next);
      return { ...next };
    },

    async endCall(sessionId, reason) {
      const current = sessions.get(sessionId);
      if (!current) {
        return {
          sessionId,
          riderName: '',
          riderPhone: '',
          state: 'ended',
          muted: false,
          speaker: false,
          endedAt: new Date().toISOString(),
          errorReason: reason,
        };
      }
      const next: CallSession = {
        ...current,
        state: 'ended',
        endedAt: new Date().toISOString(),
        errorReason: reason,
      };
      sessions.set(sessionId, next);
      return { ...next };
    },

    getSession(sessionId) {
      const found = sessions.get(sessionId);
      return found ? { ...found } : null;
    },
  };
}

export function createMockChatApi(
  chatBackend: Pick<typeof apiService.chat, 'getMessages' | 'sendMessage'> = apiService.chat,
): ChatApi {
  const deliveryMap = new Map<string, ChatDeliveryStatus>();
  const idempotentSentMap = new Map<string, ChatMessage>();

  return {
    async getMessages(rideId) {
      const list = await chatBackend.getMessages(rideId);
      return list.map((msg) => ({
        ...msg,
        deliveryStatus:
          msg.deliveryStatus ??
          (msg.sender === 'driver' ? (msg.read ? 'read' : 'delivered') : undefined),
      }));
    },

    async sendMessage(rideId, text, options) {
      await shortDelay(80);
      if (options?.simulateFailure) {
        throw new Error('CHAT_DELIVERY_FAILED');
      }
      if (options?.clientMessageId) {
        const existing = idempotentSentMap.get(`${rideId}::${options.clientMessageId}`);
        if (existing) {
          return existing;
        }
      }
      const sent = await chatBackend.sendMessage(rideId, text);
      deliveryMap.set(sent.id, 'sent');
      const enriched: ChatMessage = {
        ...sent,
        clientMessageId: options?.clientMessageId,
        deliveryStatus: 'sent',
      };
      if (options?.clientMessageId) {
        idempotentSentMap.set(`${rideId}::${options.clientMessageId}`, enriched);
      }
      return enriched;
    },

    async checkDelivery(_rideId, messageId) {
      await shortDelay(100);
      const current = deliveryMap.get(messageId);
      const next: ChatDeliveryStatus = current === 'delivered' ? 'read' : 'delivered';
      deliveryMap.set(messageId, next);
      return next;
    },

    async generateRiderReply(rideId, driverText) {
      await shortDelay(240);
      const lower = driverText.toLowerCase();
      let replyText = 'Thank you, I am tracking your arrival.';
      if (lower.includes('arrived') || lower.includes('waiting') || lower.includes('पहुंच') || lower.includes('వచ్చా')) {
        replyText = 'I can see your location. Walking towards the pickup point now.';
      } else if (lower.includes('location') || lower.includes('लोकेशन') || lower.includes('లొకేషన్')) {
        replyText = 'Shared my exact pickup pin — near the main gate.';
      } else if (lower.includes('traffic') || lower.includes('ट्रैफिक') || lower.includes('ట్రాఫిక్')) {
        replyText = 'No problem, please drive safely. I can wait.';
      } else if (lower.includes('call') || lower.includes('कॉल') || lower.includes('కాల్')) {
        replyText = 'Sure, calling you via the in-app masked number now.';
      }
      return {
        id: createUniqueId('rider_msg'),
        rideId,
        sender: 'rider',
        text: replyText,
        createdAt: new Date().toISOString(),
        read: false,
      };
    },
  };
}
