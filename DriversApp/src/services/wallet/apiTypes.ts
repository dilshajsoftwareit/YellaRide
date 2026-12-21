import {
  DisputeReason,
  DisputeTicket,
  LedgerEntry,
  PaymentOrder,
  PaymentOrderState,
  PayoutMethod,
  WalletBalances,
  WalletNotificationItem,
  WalletRideRecord,
  WithdrawalRecord,
} from '../../mock/wallet/types';
import { SettleRideInput, SettleRideOutput } from './walletEngine';

export type WalletAuthPurpose =
  | 'WITHDRAWAL'
  | 'PAYOUT_METHOD'
  | 'PIN_RESET'
  | 'PHONE_CHANGE_OLD'
  | 'PHONE_CHANGE_NEW';

export interface OtpChallengeResult {
  challengeId: string;
  cooldownSeconds: number;
  expiresAtMs: number;
  /** Non-production sandbox preview ONLY when running in demo mode or unit tests. */
  devOtpPreview?: string;
}

export interface OtpVerifyResult {
  verified: boolean;
  attemptsRemaining: number;
  lockedUntilMs: number | null;
  reason?: string;
}

export interface PinVerifyResult {
  verified: boolean;
  pinConfigured: boolean;
  attemptsRemaining: number;
  lockedUntilMs: number | null;
  reason?: string;
}

export interface AuthorizationApi {
  requestOtp(input: {
    driverId: string;
    purpose: WalletAuthPurpose;
    destination: string;
    nowMs?: number;
  }): Promise<OtpChallengeResult>;
  verifyOtp(input: {
    challengeId: string;
    otp: string;
    nowMs?: number;
  }): Promise<OtpVerifyResult>;
  hasWalletPin(driverId: string): Promise<boolean>;
  createWalletPin(driverId: string, pin: string): Promise<void>;
  changeWalletPin(
    driverId: string,
    currentPin: string,
    newPin: string,
  ): Promise<{ ok: boolean; reason?: string }>;
  resetWalletPin(input: {
    driverId: string;
    challengeId: string;
    otp: string;
    newPin: string;
    nowMs?: number;
  }): Promise<{ ok: boolean; reason?: string }>;
  verifyWalletPin(
    driverId: string,
    pin: string,
    nowMs?: number,
  ): Promise<PinVerifyResult>;
  resetForTests?(): void;
}

export interface CreatePaymentOrderInput {
  purpose: 'WALLET_TOPUP' | 'RIDE_PAYMENT';
  referenceId: string;
  amountPaise: number;
  method: 'UPI' | 'CARD';
  methodLabel: string;
  payeeName?: string;
  nowMs?: number;
}

export interface PaymentProviderApi {
  createOrder(input: CreatePaymentOrderInput): Promise<{ order: PaymentOrder; reused: boolean }>;
  checkOrderStatus(
    orderId: string,
    simulatedOutcome?: Exclude<PaymentOrderState, 'CREATED' | 'PENDING'>,
    nowMs?: number,
  ): Promise<PaymentOrder>;
  applyWebhookEvent(
    orderId: string,
    outcome: 'SUCCESS' | 'FAILED' | 'EXPIRED',
    failureReason?: string,
    nowMs?: number,
  ): Promise<PaymentOrder>;
  /** Atomically invalidate an unpaid ride QR, or return SUCCESS if payment won the race. */
  cancelRideOrder(referenceId: string): Promise<PaymentOrder | undefined>;
  getOrder(orderId: string): PaymentOrder | undefined;
  findOrderByReference(referenceId: string): PaymentOrder | undefined;
  listPendingOrders(): PaymentOrder[];
  hydrateOrders(orders: PaymentOrder[]): void;
  clearOrders(): void;
}

export interface VerifyAddPayoutMethodInput {
  kind: 'UPI' | 'BANK';
  vpa?: string;
  accountNumber?: string;
  ifsc?: string;
  bankName?: string;
  branchName?: string;
  accountHolderName: string;
  kycDriverName: string;
  coolingHours: number;
  existingMethods: PayoutMethod[];
  nowMs?: number;
}

export interface PayoutApi {
  verifyAndBuildPayoutMethod(
    input: VerifyAddPayoutMethodInput,
  ): Promise<{ method: PayoutMethod; matched: boolean }>;
  advanceWithdrawalLifecycle(
    record: WithdrawalRecord,
    forceOutcome: 'SUCCESS' | 'FAILED' | 'REVERSED' | 'TIMEOUT',
    nowMs?: number,
  ): {
    nextRecord: WithdrawalRecord | null;
    shouldPostReversal: boolean;
  };
}

export interface WalletApi {
  deriveBalances(ledgerNewestFirst: LedgerEntry[]): WalletBalances;
  settleRide(
    ledgerNewestFirst: LedgerEntry[],
    rides: WalletRideRecord[],
    input: SettleRideInput,
  ): SettleRideOutput;
  releaseMaturedHolds(
    ledgerNewestFirst: LedgerEntry[],
    rides: WalletRideRecord[],
    nowMs?: number,
  ): {
    releasedCount: number;
    releasedPaise: number;
    ledger: LedgerEntry[];
    rides: WalletRideRecord[];
    balances: WalletBalances;
  };
}

export interface CreateDisputeInput {
  reason: DisputeReason;
  note: string;
  screenshotAttached?: boolean;
  relatedEntryId?: string;
  relatedReference?: string;
  category?: string;
}

export interface DisputeCreationResult {
  ticket: DisputeTicket;
  expectedReplyHours: number;
  expectedReplyText: string;
}

export interface DisputeApi {
  listDisputes(): DisputeTicket[];
  createDispute(input: CreateDisputeInput, nowMs?: number): Promise<DisputeCreationResult>;
  listNotifications(): WalletNotificationItem[];
  markNotificationRead(id: string): WalletNotificationItem[];
  markAllNotificationsRead(): WalletNotificationItem[];
  pushNotification(
    title: string,
    body: string,
    category: WalletNotificationItem['category'],
    nowMs?: number,
  ): WalletNotificationItem;
  hydrate(disputes: DisputeTicket[], notifications: WalletNotificationItem[]): void;
  resetForTests?(): void;
}
