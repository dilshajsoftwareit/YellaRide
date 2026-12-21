/* eslint-disable @typescript-eslint/no-require-imports */
import {
  AuthorizationApi,
  DisputeApi,
  PaymentProviderApi,
  PayoutApi,
  WalletApi,
} from './apiTypes';

function createUnconfiguredWalletBundle() {
  const unavailable = () => Promise.reject(new Error('WALLET_BACKEND_NOT_CONFIGURED'));
  return {
    authorizationApi: {
      requestOtp: unavailable,
      verifyOtp: unavailable,
      hasWalletPin: async () => false,
      createWalletPin: unavailable,
      changeWalletPin: unavailable,
      resetWalletPin: unavailable,
      verifyWalletPin: unavailable,
    } satisfies AuthorizationApi,
    paymentProviderApi: {
      createOrder: unavailable,
      checkOrderStatus: unavailable,
      applyWebhookEvent: unavailable,
      cancelRideOrder: unavailable,
      getOrder: () => undefined,
      findOrderByReference: () => undefined,
      listPendingOrders: () => [],
      hydrateOrders: () => undefined,
      clearOrders: () => undefined,
    } satisfies PaymentProviderApi,
    payoutApi: {
      verifyAndBuildPayoutMethod: unavailable,
      advanceWithdrawalLifecycle: () => ({ nextRecord: null, shouldPostReversal: false }),
    } satisfies PayoutApi,
    walletApi: {
      deriveBalances: () => ({ withdrawablePaise: 0, onHoldPaise: 0, duesPaise: 0 }),
      settleRide: () => {
        throw new Error('WALLET_BACKEND_NOT_CONFIGURED');
      },
      releaseMaturedHolds: (ledgerNewestFirst, rides) => ({
        releasedCount: 0,
        releasedPaise: 0,
        ledger: ledgerNewestFirst,
        rides,
        balances: { withdrawablePaise: 0, onHoldPaise: 0, duesPaise: 0 },
      }),
    } satisfies WalletApi,
    disputeApi: {
      listDisputes: () => [],
      createDispute: unavailable,
      listNotifications: () => [],
      markNotificationRead: () => [],
      markAllNotificationsRead: () => [],
      pushNotification: (title, body, category) => ({
        id: 'notif_unconfigured',
        title,
        body,
        createdAt: new Date().toISOString(),
        read: true,
        category,
      }),
      hydrate: () => undefined,
    } satisfies DisputeApi,
  };
}

const mockWalletMod =
  process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && !process.env.EXPO_PUBLIC_API_URL?.trim()
    ? (require('./mockWalletApis') as typeof import('./mockWalletApis'))
    : null;

const fallbackWallet = mockWalletMod ? null : createUnconfiguredWalletBundle();

export const authorizationApi: AuthorizationApi = mockWalletMod
  ? mockWalletMod.createMockAuthorizationApi()
  : fallbackWallet!.authorizationApi;

export const paymentProviderApi: PaymentProviderApi = mockWalletMod
  ? mockWalletMod.createMockPaymentProviderApi()
  : fallbackWallet!.paymentProviderApi;

export const payoutApi: PayoutApi = mockWalletMod
  ? mockWalletMod.createMockPayoutApi()
  : fallbackWallet!.payoutApi;

export const walletApi: WalletApi = mockWalletMod
  ? mockWalletMod.createMockWalletApi()
  : fallbackWallet!.walletApi;

export const disputeApi: DisputeApi = mockWalletMod
  ? mockWalletMod.createMockDisputeApi()
  : fallbackWallet!.disputeApi;

export * from './apiTypes';
export {
  clearStoredWalletPinHash,
  hashWalletPin,
  isValidWalletPinFormat,
} from './pinSecurity';
export {
  appendImmutableLedgerEntry,
  applyTopupToLedger,
  applyWithdrawalReversalToLedger,
  deriveBalancesFromLedger,
  releaseMaturedHolds,
  settleRide,
} from './walletEngine';
