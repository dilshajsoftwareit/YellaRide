/* eslint-disable @typescript-eslint/no-require-imports */
import { CallApi, ChatApi } from './types';

function createUnconfiguredCommBundle(): { callApi: CallApi; chatApi: ChatApi } {
  return {
    callApi: {
      async startCall(input) {
        return {
          sessionId: 'call_unconfigured',
          riderName: input.riderName,
          riderPhone: input.riderPhone,
          rideId: input.rideId,
          state: 'failed',
          muted: false,
          speaker: false,
          errorReason: 'Voice bridge service is not configured.',
        };
      },
      async connectCall() {
        throw new Error('CALL_SERVICE_NOT_CONFIGURED');
      },
      async setMute() {
        throw new Error('CALL_SERVICE_NOT_CONFIGURED');
      },
      async setSpeaker() {
        throw new Error('CALL_SERVICE_NOT_CONFIGURED');
      },
      async endCall(sessionId) {
        return {
          sessionId,
          riderName: '',
          riderPhone: '',
          state: 'ended',
          muted: false,
          speaker: false,
          endedAt: new Date().toISOString(),
        };
      },
      getSession: () => null,
    },
    chatApi: {
      getMessages: async () => [],
      sendMessage: async () => {
        throw new Error('CHAT_SERVICE_NOT_CONFIGURED');
      },
      checkDelivery: async () => 'failed',
      generateRiderReply: async () => null,
    },
  };
}

const mockCommMod =
  process.env.EXPO_PUBLIC_DEMO_MODE !== 'false'
    ? (require('./mockCommAdapters') as typeof import('./mockCommAdapters'))
    : null;

const unconfiguredComm = mockCommMod ? null : createUnconfiguredCommBundle();

export const callApi: CallApi = mockCommMod
  ? mockCommMod.createMockCallApi()
  : unconfiguredComm!.callApi;

export const chatApi: ChatApi = mockCommMod
  ? mockCommMod.createMockChatApi()
  : unconfiguredComm!.chatApi;

export type { CallApi, CallSession, CallSessionState, ChatApi, ChatDeliveryStatus } from './types';
