export type WalletStateMode = 'NORMAL' | 'WARNING' | 'CASH_DISABLED' | 'OFFLINE_BLOCKED';

export type WalletConfig = {
  commissionPct: number;
  gstPct: number;
  tdsPct: number;
  noPanTdsPct: number;
  holdHours: number;
  duesSoftLimitPaise: number;
  duesHardLimitPaise: number;
  withdrawalMinPaise: number;
  withdrawalMaxPaise: number;
  withdrawalDailyLimitPaise: number;
  coolingHours: number;
};

export type WalletStatusTag =
  | 'PENDING'
  | 'SUCCESS'
  | 'FAILED'
  | 'REVERSED'
  | 'PROCESSING'
  | 'EXPIRED'
  | 'ACTIVE'
  | 'COOLING'
  | 'BLOCKED'
  | 'REMOVED'
  | 'ON_HOLD'
  | 'RELEASED'
  | 'OPEN'
  | 'UNDER_REVIEW'
  | 'RESOLVED'
  | 'REJECTED'
  | 'MATCH'
  | 'MISMATCH';

export type LedgerBucket = 'WITHDRAWABLE' | 'ON_HOLD' | 'DUES';

export type CanonicalLedgerEntryType =
  | 'ride_credit'
  | 'cash_commission_debit'
  | 'dues_created'
  | 'dues_payment'
  | 'topup'
  | 'withdrawal'
  | 'withdrawal_reversal'
  | 'fee'
  | 'adjustment';

export type LedgerEntryType =
  | 'FARE'
  | 'COMMISSION'
  | 'GST'
  | 'TDS'
  | 'CASH_DEDUCTION'
  | 'DUES_CREATED'
  | 'DUES_CLEARED'
  | 'HOLD_RELEASED'
  | 'INCENTIVE'
  | 'PENALTY'
  | 'ADJUSTMENT'
  | 'TOPUP'
  | 'WITHDRAWAL'
  | 'REVERSAL';

export interface WalletDriverProfile {
  id: string;
  name: string;
  mobile: string;
  city: string;
  vehicleNumber: string;
  kycApproved: boolean;
  panPresent: boolean;
  panMasked?: string;
}

export interface WalletBalances {
  withdrawablePaise: number;
  onHoldPaise: number;
  duesPaise: number;
}

export interface WalletRideRecord {
  id: string;
  dateIso: string;
  routeShort: string;
  paymentMode: 'ONLINE' | 'CASH';
  farePaise: number;
  commissionPct: number;
  commissionPaise: number;
  gstPct: number;
  gstPaise: number;
  tdsPct: number;
  tdsPaise: number;
  netEffectPaise: number;
  holdStatus: 'ON_HOLD' | 'RELEASED' | 'NOT_APPLICABLE';
  holdReleaseAt?: string;
  relatedLedgerIds: string[];
}

export interface LedgerEntry {
  id: string;
  createdAt: string;
  type: LedgerEntryType;
  canonicalType?: CanonicalLedgerEntryType;
  title: string;
  subtitle: string;
  bucket: LedgerBucket;
  bucketDeltaPaise: number;
  bucketBalanceAfterPaise: number;
  overallDeltaPaise: number;
  overallBalanceAfterPaise: number;
  status: WalletStatusTag;
  referenceId: string;
  rideId?: string;
  withdrawalId?: string;
  holdReleaseAt?: string;
  linkedEntryIds?: string[];
  breakdown?: {
    farePaise: number;
    commissionPct: number;
    commissionPaise: number;
    gstPct: number;
    gstPaise: number;
    tdsPct: number;
    tdsPaise: number;
    netPaise: number;
  };
  timeline: { label: string; timestamp: string; state: 'done' | 'active' | 'danger' }[];
}

export type WalletTxKind =
  | 'TOPUP'
  | 'DUES_PAYMENT'
  | 'WITHDRAWAL'
  | 'FAILED_WITHDRAWAL'
  | 'REVERSAL'
  | 'REFUND'
  | 'SUBSCRIPTION';

export interface WalletTransaction {
  id: string;
  kind: WalletTxKind;
  title: string;
  signedAmountPaise: number;
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'REVERSED' | 'PROCESSING' | 'EXPIRED';
  createdAt: string;
  reference: string;
  orderId?: string;
  withdrawalId?: string;
  utr?: string;
  linkedLedgerEntryId?: string;
}

export interface PayoutMethod {
  id: string;
  kind: 'UPI' | 'BANK';
  label: string;
  maskedDetail: string;
  accountHolderName: string;
  accountFingerprint?: string;
  ifsc?: string;
  bankName?: string;
  branchName?: string;
  vpa?: string;
  status: 'PENDING' | 'ACTIVE' | 'COOLING' | 'BLOCKED' | 'REMOVED';
  isDefault: boolean;
  coolingEndsAt?: string;
  blockReason?: string;
  createdAt: string;
}

export type PaymentOrderState = 'CREATED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'EXPIRED';

export interface PaymentOrder {
  orderId: string;
  purpose: 'WALLET_TOPUP' | 'RIDE_PAYMENT';
  referenceId: string;
  amountPaise: number;
  method: 'UPI' | 'CARD' | 'NETBANKING';
  methodLabel: string;
  state: PaymentOrderState;
  merchantVpa?: string;
  upiUri?: string;
  payeeName?: string;
  duesClearedPaise: number;
  creditedToWithdrawablePaise: number;
  failureReason?: string;
  createdAt: string;
  updatedAt: string;
}

export type WithdrawalStepStatus =
  | 'REQUESTED'
  | 'FUNDS_LOCKED'
  | 'SUBMITTED'
  | 'PROCESSING'
  | 'SUCCESS'
  | 'FAILED'
  | 'REVERSED';

export interface WithdrawalRecord {
  id: string;
  amountPaise: number;
  payoutMethodId: string;
  destinationLabel: string;
  mode: 'UPI' | 'IMPS';
  status: 'PENDING' | 'PROCESSING' | 'SUCCESS' | 'FAILED' | 'REVERSED';
  step: WithdrawalStepStatus;
  utr?: string;
  etaText: string;
  failureReason?: string;
  reversedAmountPaise?: number;
  nextTransitionAtMs?: number;
  createdAt: string;
  updatedAt: string;
  linkedLedgerIds: string[];
}

export type DisputeReason =
  | 'Wrong amount'
  | 'Missing credit'
  | 'Failed withdrawal debited'
  | 'Wrong deduction'
  | 'Other';

export interface DisputeTicket {
  id: string;
  reason: DisputeReason;
  category?: string;
  note: string;
  screenshotAttached?: boolean;
  relatedEntryId?: string;
  relatedReference?: string;
  expectedReplyHours?: number;
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'REJECTED';
  createdAt: string;
  updatedAt: string;
  resolutionNote?: string;
  timeline: { label: string; timestamp: string; detail?: string }[];
}

export interface WalletStatement {
  id: string;
  periodKey: string;
  label: string;
  startDate: string;
  endDate: string;
  openingBalancePaise: number;
  totalCreditsPaise: number;
  totalDebitsPaise: number;
  closingBalancePaise: number;
  reconciled: boolean;
  totalGstPaise: number;
  totalTdsPaise: number;
  rideCount: number;
}

export interface TaxDocument {
  id: string;
  kind: 'TDS_CERTIFICATE' | 'COMMISSION_INVOICE';
  title: string;
  periodLabel: string;
  amountPaise: number;
  documentRef: string;
  issuedAt: string;
  summaryLines: string[];
}

export interface WalletNotificationItem {
  id: string;
  title: string;
  body: string;
  category:
    | 'RIDE_SETTLED'
    | 'HOLD_RELEASED'
    | 'DUES_WARNING'
    | 'CASH_DISABLED'
    | 'TOPUP_RESULT'
    | 'WITHDRAWAL_RESULT'
    | 'PAYOUT_METHOD'
    | 'DISPUTE_UPDATE'
    | 'STATEMENT_READY';
  read: boolean;
  createdAt: string;
}

export interface DemoControlsState {
  walletStateOverride: WalletStateMode | null;
  kycApproved: boolean;
  panPresent: boolean;
  forceWithdrawalResult: 'SUCCESS' | 'FAILED' | 'REVERSED' | 'TIMEOUT';
  emptyState: boolean;
  walletFrozen: boolean;
}
