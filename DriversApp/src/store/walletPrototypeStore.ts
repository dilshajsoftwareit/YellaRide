/* eslint-disable @typescript-eslint/no-require-imports */
import { create } from 'zustand';

import { isDemoMode } from '../config/policy';
import { DEFAULT_WALLET_CONFIG } from '../mock/wallet/config';
import { kvStorage } from '../services/storage/kvStorage';
import {
  DemoControlsState,
  DisputeReason,
  DisputeTicket,
  LedgerBucket,
  LedgerEntry,
  PaymentOrder,
  PayoutMethod,
  TaxDocument,
  WalletBalances,
  WalletConfig,
  WalletDriverProfile,
  WalletNotificationItem,
  WalletRideRecord,
  WalletStateMode,
  WalletStatement,
  WalletTransaction,
  WithdrawalRecord,
} from '../mock/wallet/types';
import {
  appendImmutableLedgerEntry,
  applyTopupToLedger,
  applyWithdrawalReversalToLedger,
  clearStoredWalletPinHash,
  deriveBalancesFromLedger,
  disputeApi,
  paymentProviderApi,
  payoutApi,
  walletApi,
} from '../services/wallet';
import { Driver } from '../types';
import { formatPaise } from '../utils/format';
import { createUniqueId } from '../utils/id';
import { getIndiaDayKey, getIndiaDayStartMs, getRelativeIndiaDayKey } from '../utils/istDate';

const WALLET_PERSIST_PREFIX = 'yellaride_wallet_account_v1_';

interface PersistedWalletSnapshot {
  driverId: string;
  rides: WalletRideRecord[];
  ledger: LedgerEntry[];
  transactions: WalletTransaction[];
  payoutMethods: PayoutMethod[];
  withdrawals: WithdrawalRecord[];
  disputes: DisputeTicket[];
  paymentOrders: PaymentOrder[];
  notifications: WalletNotificationItem[];
  lastPaymentResult: WalletPrototypeStoreState['lastPaymentResult'];
}

const withdrawalTimers = new Map<string, ReturnType<typeof setTimeout>>();

function clearAllWithdrawalTimers() {
  withdrawalTimers.forEach((timer) => clearTimeout(timer));
  withdrawalTimers.clear();
}

async function loadPersistedWallet(driverId: string): Promise<PersistedWalletSnapshot | null> {
  if (!driverId) return null;
  try {
    const raw = await kvStorage.getItem(`${WALLET_PERSIST_PREFIX}${driverId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedWalletSnapshot;
    if (!parsed || parsed.driverId !== driverId || !Array.isArray(parsed.ledger)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function savePersistedWallet(snapshot: PersistedWalletSnapshot): Promise<void> {
  if (!snapshot.driverId) return;
  await kvStorage.setItem(
    `${WALLET_PERSIST_PREFIX}${snapshot.driverId}`,
    JSON.stringify(snapshot),
  );
}

export async function deletePersistedWallet(driverId: string): Promise<void> {
  if (!driverId) return;
  await kvStorage.removeItem(`${WALLET_PERSIST_PREFIX}${driverId}`);
  await clearStoredWalletPinHash(driverId);
}

export function simulateDelay(ms = 650): Promise<void> {
  if (process.env.NODE_ENV === 'test') return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function deriveWalletState(
  balances: WalletBalances,
  config: WalletConfig,
  demo: DemoControlsState,
): { mode: WalletStateMode; reason: string } {
  const effective = demo.walletStateOverride;
  if (effective === 'OFFLINE_BLOCKED' || demo.walletFrozen) {
    return {
      mode: 'OFFLINE_BLOCKED',
      reason: demo.walletFrozen
        ? 'Wallet frozen by Finance Admin. Withdrawals and going online are paused.'
        : 'Dues exceeded HARD limit. Pay dues to go online and accept rides.',
    };
  }
  if (effective === 'CASH_DISABLED') {
    return {
      mode: 'CASH_DISABLED',
      reason: 'Dues crossed SOFT limit. Cash rides disabled; only online rides allowed.',
    };
  }
  if (effective === 'WARNING') {
    return {
      mode: 'WARNING',
      reason: 'Outstanding dues detected. Clear dues before hitting the soft limit.',
    };
  }
  if (effective === 'NORMAL') {
    return { mode: 'NORMAL', reason: 'Wallet healthy. All ride modes and payouts enabled.' };
  }

  if (balances.duesPaise >= config.duesHardLimitPaise) {
    return {
      mode: 'OFFLINE_BLOCKED',
      reason: `Dues reached HARD limit (${(config.duesHardLimitPaise / 100).toFixed(2)}). Pay dues to go online.`,
    };
  }
  if (balances.duesPaise >= config.duesSoftLimitPaise) {
    return {
      mode: 'CASH_DISABLED',
      reason: `Dues crossed SOFT limit. Cash trips disabled until dues drop below limit.`,
    };
  }
  if (balances.duesPaise > 0) {
    return {
      mode: 'WARNING',
      reason: 'Cash-trip dues pending. Next online rides or top-up will clear them automatically.',
    };
  }
  return { mode: 'NORMAL', reason: 'Wallet healthy. All ride modes and payouts enabled.' };
}

export function computePeriodMetrics(
  rides: WalletRideRecord[],
  ledger: LedgerEntry[],
  daysBack: number,
  nowMs = Date.now(),
) {
  const startDayKey = getRelativeIndiaDayKey(Math.max(0, daysBack - 1), nowMs);
  const cutoff = getIndiaDayStartMs(startDayKey);
  const periodRides = rides.filter((r) => new Date(r.dateIso).getTime() >= cutoff);
  const periodLedger = ledger.filter((e) => new Date(e.createdAt).getTime() >= cutoff);

  const earnedPaise = periodRides.reduce((s, r) => s + r.farePaise, 0);
  const commissionPaise = periodRides.reduce((s, r) => s + r.commissionPaise, 0);
  const gstPaise = periodRides.reduce((s, r) => s + r.gstPaise, 0);
  const tdsPaise = periodRides.reduce((s, r) => s + r.tdsPaise, 0);
  const withdrawnPaise = periodLedger
    .filter((e) => e.type === 'WITHDRAWAL' && e.status !== 'FAILED' && e.status !== 'REVERSED')
    .reduce((s, e) => s + Math.abs(e.bucketDeltaPaise), 0);
  const netPaise = earnedPaise - commissionPaise - gstPaise - tdsPaise;

  return {
    earnedPaise,
    commissionPaise,
    gstPaise,
    tdsPaise,
    withdrawnPaise,
    netPaise,
    rideCount: periodRides.length,
  };
}

export function computeNetWithdrawablePaise(balances: WalletBalances): number {
  return Math.max(0, balances.withdrawablePaise - balances.duesPaise);
}

export function getEffectivePayoutMethodStatus(
  method: PayoutMethod,
  nowMs = Date.now(),
): PayoutMethod['status'] {
  if (
    method.status === 'COOLING' &&
    method.coolingEndsAt &&
    new Date(method.coolingEndsAt).getTime() <= nowMs
  ) {
    return 'ACTIVE';
  }
  return method.status;
}

export function resolvePayoutMethod(method: PayoutMethod, nowMs = Date.now()): PayoutMethod {
  const effectiveStatus = getEffectivePayoutMethodStatus(method, nowMs);
  return effectiveStatus === method.status ? method : { ...method, status: effectiveStatus };
}

export function formatCoolingRemaining(coolingEndsAt?: string, nowMs = Date.now()): string | null {
  if (!coolingEndsAt) return null;
  const remainingMs = new Date(coolingEndsAt).getTime() - nowMs;
  if (remainingMs <= 0) return null;
  const totalMins = Math.ceil(remainingMs / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return hrs > 0 ? `${hrs}h ${mins}m remaining` : `${mins}m remaining`;
}

export function computeLedgerReconciliation(
  entriesNewestFirst: LedgerEntry[],
  bucket: 'ALL' | LedgerBucket,
): {
  openingPaise: number;
  creditsPaise: number;
  debitsPaise: number;
  closingPaise: number;
  reconciled: boolean;
} {
  const relevant =
    bucket === 'ALL'
      ? entriesNewestFirst
      : entriesNewestFirst.filter((e) => e.bucket === bucket);

  if (relevant.length === 0) {
    return {
      openingPaise: 0,
      creditsPaise: 0,
      debitsPaise: 0,
      closingPaise: 0,
      reconciled: true,
    };
  }

  const chronological = [...relevant].reverse();
  const first = chronological[0];
  const last = chronological[chronological.length - 1];

  if (bucket === 'ALL') {
    const openingPaise = first.overallBalanceAfterPaise - first.overallDeltaPaise;
    const creditsPaise = chronological.reduce(
      (s, e) => s + (e.overallDeltaPaise > 0 ? e.overallDeltaPaise : 0),
      0,
    );
    const debitsPaise = chronological.reduce(
      (s, e) => s + (e.overallDeltaPaise < 0 ? -e.overallDeltaPaise : 0),
      0,
    );
    const closingPaise = last.overallBalanceAfterPaise;
    return {
      openingPaise,
      creditsPaise,
      debitsPaise,
      closingPaise,
      reconciled: openingPaise + creditsPaise - debitsPaise === closingPaise,
    };
  }

  const openingPaise = first.bucketBalanceAfterPaise - first.bucketDeltaPaise;
  const creditsPaise = chronological.reduce(
    (s, e) => s + (e.bucketDeltaPaise > 0 ? e.bucketDeltaPaise : 0),
    0,
  );
  const debitsPaise = chronological.reduce(
    (s, e) => s + (e.bucketDeltaPaise < 0 ? -e.bucketDeltaPaise : 0),
    0,
  );
  const closingPaise = last.bucketBalanceAfterPaise;

  return {
    openingPaise,
    creditsPaise,
    debitsPaise,
    closingPaise,
    reconciled: openingPaise + creditsPaise - debitsPaise === closingPaise,
  };
}

export interface WalletPrototypeStoreState {
  driver: WalletDriverProfile;
  config: WalletConfig;
  balances: WalletBalances;
  rides: WalletRideRecord[];
  ledger: LedgerEntry[];
  transactions: WalletTransaction[];
  payoutMethods: PayoutMethod[];
  withdrawals: WithdrawalRecord[];
  disputes: DisputeTicket[];
  statements: WalletStatement[];
  taxDocs: TaxDocument[];
  notifications: WalletNotificationItem[];
  paymentOrders: PaymentOrder[];
  lastUpdatedAt: string;
  activeSubscriptionDiscountPct: number;
  demoControls: DemoControlsState;
  lastPaymentResult: {
    orderId: string;
    amountPaise: number;
    status: 'SUCCESS' | 'PENDING' | 'FAILED' | 'EXPIRED';
    failureReason?: string;
    duesClearedPaise: number;
    creditedToWithdrawablePaise: number;
    methodLabel: string;
    createdAt: string;
  } | null;

  // API-swappable store actions
  getSummary: () => {
    driver: WalletDriverProfile;
    balances: WalletBalances;
    walletState: { mode: WalletStateMode; reason: string };
    dailyWithdrawnPaise: number;
    remainingDailyLimitPaise: number;
    unreadNotifications: number;
  };
  settleCompletedRide: (input: {
    rideId: string;
    routeShort: string;
    paymentMode: 'ONLINE' | 'CASH';
    farePaise: number;
    commissionDiscountPct?: number;
    nowMs?: number;
  }) => { alreadySettled: boolean; ride: WalletRideRecord };
  setActiveSubscriptionDiscountPct: (discountPct: number) => void;
  creditStreakBonus: (input: {
    eventId: string;
    milestone: number;
    yearMonth: string;
    bonusPaise: number;
  }) => { alreadyCredited: boolean };
  creditScheduledBonus: (input: {
    eventId: string;
    rideId: string;
    bonusPaise: number;
    routeShort: string;
  }) => { alreadyCredited: boolean };
  paySubscriptionFromWallet: (input: {
    amountPaise: number;
    planLabel: string;
    referenceId: string;
  }) => { ok: boolean; alreadyDebited?: boolean; remainingWithdrawablePaise: number; reason?: string };
  refundSubscriptionFromWallet: (input: {
    amountPaise: number;
    planLabel: string;
    referenceId: string;
  }) => { refunded: boolean; remainingWithdrawablePaise: number };
  releaseHoldsIfMatured: (nowMs?: number) => { releasedCount: number; releasedPaise: number };
  simulateRide: (paymentMode: 'ONLINE' | 'CASH', farePaise: number) => WalletRideRecord;
  createTopupOrder: (input: {
    amountPaise: number;
    method: 'UPI' | 'CARD';
    methodLabel: string;
  }) => Promise<{ order: PaymentOrder; reused: boolean }>;
  checkTopupOrderStatus: (
    orderId: string,
    simulatedOutcome?: 'SUCCESS' | 'FAILED' | 'EXPIRED',
  ) => Promise<NonNullable<WalletPrototypeStoreState['lastPaymentResult']>>;
  createTopup: (input: {
    amountPaise: number;
    methodLabel: string;
    outcome: 'SUCCESS' | 'PENDING' | 'FAILED' | 'EXPIRED';
  }) => Promise<NonNullable<WalletPrototypeStoreState['lastPaymentResult']>>;
  resolvePendingTopup: (orderId: string, outcome: 'SUCCESS' | 'FAILED') => Promise<void>;
  submitWithdrawal: (input: {
    amountPaise: number;
    payoutMethodId: string;
  }) => Promise<WithdrawalRecord>;
  retryWithdrawal: (failedWithdrawalId: string) => Promise<WithdrawalRecord>;
  resumePendingWithdrawals: (nowMs?: number) => void;
  advanceWithdrawalSimulation: (withdrawalId: string) => WithdrawalRecord | undefined;
  addPayoutMethod: (input: {
    kind: 'UPI' | 'BANK';
    vpa?: string;
    accountNumber?: string;
    ifsc?: string;
    bankName?: string;
    branchName?: string;
    accountHolderName: string;
  }) => Promise<{ method: PayoutMethod; matched: boolean }>;
  setDefaultPayoutMethod: (id: string) => void;
  removePayoutMethod: (id: string) => Promise<void>;
  raiseDispute: (input: {
    reason: DisputeReason;
    note: string;
    screenshotAttached?: boolean;
    relatedEntryId?: string;
    relatedReference?: string;
    category?: string;
  }) => Promise<DisputeTicket>;
  markNotificationRead: (id: string) => void;
  dismissNotification: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Session & Demo Controls
  rememberRidePaymentOrder: (order: PaymentOrder) => void;
  syncDriverSession: (driver: Driver, seedDemo?: boolean) => Promise<void> | void;
  clearSessionData: () => void;
  setDemoControls: (patch: Partial<DemoControlsState>) => void;
  resetDemoData: () => void;
}

function createEmptyStateSnapshot() {
  return {
    driver: {
      id: '',
      name: '',
      mobile: '',
      city: '',
      vehicleNumber: '',
      kycApproved: false,
      panPresent: false,
      panMasked: '',
    },
    config: { ...DEFAULT_WALLET_CONFIG },
    balances: { withdrawablePaise: 0, onHoldPaise: 0, duesPaise: 0 },
    rides: [] as WalletRideRecord[],
    ledger: [] as LedgerEntry[],
    transactions: [] as WalletTransaction[],
    payoutMethods: [] as PayoutMethod[],
    withdrawals: [] as WithdrawalRecord[],
    disputes: [] as DisputeTicket[],
    statements: [] as WalletStatement[],
    taxDocs: [] as TaxDocument[],
    notifications: [] as WalletNotificationItem[],
    paymentOrders: [] as PaymentOrder[],
    lastUpdatedAt: new Date().toISOString(),
    activeSubscriptionDiscountPct: 0,
    demoControls: {
      walletStateOverride: null as WalletStateMode | null,
      kycApproved: false,
      panPresent: false,
      forceWithdrawalResult: 'SUCCESS' as const,
      emptyState: false,
      walletFrozen: false,
    },
    lastPaymentResult: null,
  };
}

function createInitialStateSnapshot() {
  if (process.env.EXPO_PUBLIC_DEMO_MODE === 'false') {
    return createEmptyStateSnapshot();
  }
  const { buildSeededWalletDataset, STATIC_WALLET_SEEDS } =
    require('../mock/wallet') as typeof import('../mock/wallet');
  const seeded = buildSeededWalletDataset();
  return {
    driver: { ...STATIC_WALLET_SEEDS.driver },
    config: { ...STATIC_WALLET_SEEDS.config },
    balances: deriveBalancesFromLedger(seeded.ledger),
    rides: seeded.rides,
    ledger: seeded.ledger,
    transactions: seeded.transactions,
    payoutMethods: STATIC_WALLET_SEEDS.payoutMethods.map((m) => ({ ...m })),
    withdrawals: seeded.withdrawals,
    disputes: STATIC_WALLET_SEEDS.disputes.map((d) => ({ ...d, timeline: [...d.timeline] })),
    statements: seeded.statements,
    taxDocs: STATIC_WALLET_SEEDS.taxDocs.map((t) => ({ ...t })),
    notifications: STATIC_WALLET_SEEDS.notifications.map((n) => ({ ...n })),
    paymentOrders: [] as PaymentOrder[],
    lastUpdatedAt: new Date().toISOString(),
    activeSubscriptionDiscountPct: 0,
    demoControls: {
      walletStateOverride: null as WalletStateMode | null,
      kycApproved: STATIC_WALLET_SEEDS.driver.kycApproved,
      panPresent: STATIC_WALLET_SEEDS.driver.panPresent,
      forceWithdrawalResult: 'SUCCESS' as const,
      emptyState: false,
      walletFrozen: false,
    },
    lastPaymentResult: null,
  };
}

export const useWalletPrototypeStore = create<WalletPrototypeStoreState>((set, get) => {
  const initial = isDemoMode() ? createInitialStateSnapshot() : createEmptyStateSnapshot();
  disputeApi.hydrate(initial.disputes, initial.notifications);

  const persistCurrentState = () => {
    const s = get();
    if (!s.driver.id) return;
    void savePersistedWallet({
      driverId: s.driver.id,
      rides: s.rides,
      ledger: s.ledger,
      transactions: s.transactions,
      payoutMethods: s.payoutMethods,
      withdrawals: s.withdrawals,
      disputes: s.disputes,
      paymentOrders: s.paymentOrders,
      notifications: s.notifications,
      lastPaymentResult: s.lastPaymentResult,
    });
  };

  const appendNewLedgerEntry = (params: {
    id?: string;
    createdAt?: string;
    type: LedgerEntry['type'];
    title: string;
    subtitle: string;
    bucket: LedgerBucket;
    bucketDeltaPaise: number;
    overallDeltaPaise: number;
    status: LedgerEntry['status'];
    referenceId: string;
    rideId?: string;
    withdrawalId?: string;
    linkedEntryIds?: string[];
    breakdown?: LedgerEntry['breakdown'];
  }): LedgerEntry => {
    const res = appendImmutableLedgerEntry(get().ledger, params);
    set({
      balances: res.balances,
      ledger: res.ledger,
      lastUpdatedAt: new Date().toISOString(),
    });
    persistCurrentState();
    return res.entry;
  };

  const pushNotification = (
    title: string,
    body: string,
    category: WalletNotificationItem['category'],
  ) => {
    disputeApi.pushNotification(title, body, category);
    set({ notifications: disputeApi.listNotifications() });
    persistCurrentState();
  };

  const scheduleWithdrawalProgression = (withdrawalId: string) => {
    if (process.env.NODE_ENV === 'test') return;
    const prev = withdrawalTimers.get(withdrawalId);
    if (prev) clearTimeout(prev);

    const timer = setTimeout(() => {
      withdrawalTimers.delete(withdrawalId);
      const next = get().advanceWithdrawalSimulation(withdrawalId);
      if (
        next &&
        (next.status === 'PENDING' || next.status === 'PROCESSING') &&
        next.nextTransitionAtMs
      ) {
        scheduleWithdrawalProgression(withdrawalId);
      }
    }, 1100);
    if (typeof (timer as unknown as { unref?: () => void }).unref === 'function') {
      (timer as unknown as { unref: () => void }).unref();
    }
    withdrawalTimers.set(withdrawalId, timer);
  };

  let withdrawalInFlight = false;
  let directTopupInFlight: Promise<NonNullable<WalletPrototypeStoreState['lastPaymentResult']>> | null = null;
  const orderCheckInFlight = new Map<
    string,
    Promise<NonNullable<WalletPrototypeStoreState['lastPaymentResult']>>
  >();

  const applyConfirmedPaymentOrder = (order: PaymentOrder) => {
    const posted = applyTopupToLedger(get().ledger, {
      orderId: order.orderId,
      amountPaise: order.amountPaise,
      methodLabel: order.methodLabel,
      nowIso: order.updatedAt,
    });
    const completedOrder: PaymentOrder = {
      ...order,
      state: 'SUCCESS',
      duesClearedPaise: posted.duesClearedPaise,
      creditedToWithdrawablePaise: posted.creditedToWithdrawablePaise,
    };

    set((s) => {
      const existingTx = s.transactions.find((t) => t.orderId === order.orderId);
      const nextTx: WalletTransaction = {
        id: existingTx?.id ?? `tx_${Date.now()}`,
        kind: posted.duesClearedPaise > 0 ? 'DUES_PAYMENT' : 'TOPUP',
        title:
          posted.duesClearedPaise > 0
            ? `Dues Payment (${order.methodLabel})`
            : `Add Money (${order.methodLabel})`,
        signedAmountPaise: order.amountPaise,
        status: 'SUCCESS',
        createdAt: order.updatedAt,
        reference: order.orderId,
        orderId: order.orderId,
        utr: existingTx?.utr ?? `6339${Math.floor(10000000 + Math.random() * 89999999)}`,
        linkedLedgerEntryId: posted.topupEntryId,
      };
      const otherTxs = s.transactions.filter((t) => t.orderId !== order.orderId);
      const otherOrders = s.paymentOrders.filter((o) => o.orderId !== order.orderId);

      return {
        ledger: posted.ledger,
        balances: posted.balances,
        transactions: [nextTx, ...otherTxs],
        paymentOrders: [completedOrder, ...otherOrders],
        lastPaymentResult: {
          orderId: order.orderId,
          amountPaise: order.amountPaise,
          status: 'SUCCESS',
          duesClearedPaise: posted.duesClearedPaise,
          creditedToWithdrawablePaise: posted.creditedToWithdrawablePaise,
          methodLabel: order.methodLabel,
          createdAt: order.createdAt,
        },
      };
    });
    paymentProviderApi.hydrateOrders(get().paymentOrders);
    persistCurrentState();
    return completedOrder;
  };

  return {
    ...initial,

    getSummary() {
      const s = get();
      const walletState = deriveWalletState(s.balances, s.config, s.demoControls);
      const todayKey = getIndiaDayKey();
      const dailyWithdrawnPaise = s.withdrawals
        .filter(
          (w) =>
            getIndiaDayKey(w.createdAt) === todayKey &&
            w.status !== 'FAILED' &&
            w.status !== 'REVERSED',
        )
        .reduce((sum, w) => sum + w.amountPaise, 0);
      const remainingDailyLimitPaise = Math.max(
        0,
        s.config.withdrawalDailyLimitPaise - dailyWithdrawnPaise,
      );
      return {
        driver: {
          ...s.driver,
          kycApproved: s.demoControls.kycApproved,
          panPresent: s.demoControls.panPresent,
        },
        balances: s.balances,
        walletState,
        dailyWithdrawnPaise,
        remainingDailyLimitPaise,
        unreadNotifications: s.notifications.filter((n) => !n.read).length,
      };
    },

    setActiveSubscriptionDiscountPct(discountPct) {
      set({ activeSubscriptionDiscountPct: Math.max(0, discountPct) });
    },

    settleCompletedRide({ rideId, routeShort, paymentMode, farePaise, commissionDiscountPct, nowMs }) {
      const s = get();
      const settled = walletApi.settleRide(s.ledger, s.rides, {
        rideId,
        routeShort,
        paymentMode,
        farePaise,
        hasPan: s.demoControls.panPresent,
        config: s.config,
        commissionDiscountPct: commissionDiscountPct ?? s.activeSubscriptionDiscountPct,
        nowMs,
      });
      if (settled.alreadySettled) {
        return { alreadySettled: true, ride: settled.ride };
      }

      set((curr) => ({
        ledger: settled.ledger,
        balances: settled.balances,
        rides: [settled.ride, ...curr.rides],
      }));
      if (settled.shortfallDuesPaise > 0) {
        pushNotification(
          'Dues created from cash ride',
          `Shortfall of ${formatPaise(settled.shortfallDuesPaise)} added to Dues.`,
          'DUES_WARNING',
        );
      }
      pushNotification(
        `Ride ${rideId} settled`,
        `${paymentMode} trip fare ${formatPaise(settled.ride.farePaise)} recorded.`,
        'RIDE_SETTLED',
      );
      persistCurrentState();
      return { alreadySettled: false, ride: settled.ride };
    },

    creditStreakBonus({ eventId, milestone, yearMonth, bonusPaise }) {
      const s = get();
      if (bonusPaise <= 0 || s.ledger.some((e) => e.referenceId === eventId)) {
        return { alreadyCredited: true };
      }
      appendNewLedgerEntry({
        type: 'INCENTIVE',
        title: `${milestone}-day streak bonus`,
        subtitle: `Milestone reached (${yearMonth})`,
        bucket: 'WITHDRAWABLE',
        bucketDeltaPaise: bonusPaise,
        overallDeltaPaise: bonusPaise,
        status: 'SUCCESS',
        referenceId: eventId,
      });
      pushNotification(
        `${milestone}-day streak bonus`,
        `${formatPaise(bonusPaise)} credited to Withdrawable balance.`,
        'RIDE_SETTLED',
      );
      return { alreadyCredited: false };
    },

    creditScheduledBonus({ eventId, rideId, bonusPaise, routeShort }) {
      const s = get();
      if (bonusPaise <= 0 || s.ledger.some((e) => e.referenceId === eventId)) {
        return { alreadyCredited: true };
      }
      appendNewLedgerEntry({
        type: 'INCENTIVE',
        title: `Scheduled Ride Bonus • ${routeShort}`,
        subtitle: `On-time pickup incentive (${rideId})`,
        bucket: 'WITHDRAWABLE',
        bucketDeltaPaise: bonusPaise,
        overallDeltaPaise: bonusPaise,
        status: 'SUCCESS',
        referenceId: eventId,
        rideId,
      });
      pushNotification(
        'Scheduled ride bonus credited',
        `${formatPaise(bonusPaise)} incentive credited to Withdrawable balance.`,
        'RIDE_SETTLED',
      );
      persistCurrentState();
      return { alreadyCredited: false };
    },

    paySubscriptionFromWallet({ amountPaise, planLabel, referenceId }) {
      const s = get();
      const available = s.balances.withdrawablePaise;
      if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
        return { ok: false, remainingWithdrawablePaise: available, reason: 'invalid_amount' };
      }
      if (s.ledger.some((e) => e.referenceId === referenceId)) {
        return {
          ok: true,
          alreadyDebited: true,
          remainingWithdrawablePaise: available,
        };
      }
      if (available < amountPaise) {
        return {
          ok: false,
          remainingWithdrawablePaise: available,
          reason: 'insufficient_balance',
        };
      }
      const nowIso = new Date().toISOString();
      const title = `Subscription – ${planLabel}`;
      const postedEntry = appendNewLedgerEntry({
        type: 'ADJUSTMENT',
        title,
        subtitle: `Partner subscription (${referenceId})`,
        bucket: 'WITHDRAWABLE',
        bucketDeltaPaise: -amountPaise,
        overallDeltaPaise: -amountPaise,
        status: 'SUCCESS',
        referenceId,
        createdAt: nowIso,
      });
      set((curr) => ({
        transactions: [
          {
            id: createUniqueId('tx'),
            kind: 'SUBSCRIPTION',
            title,
            signedAmountPaise: -amountPaise,
            status: 'SUCCESS',
            createdAt: nowIso,
            reference: referenceId,
            linkedLedgerEntryId: postedEntry.id,
          },
          ...curr.transactions,
        ],
      }));
      persistCurrentState();
      return {
        ok: true,
        alreadyDebited: false,
        remainingWithdrawablePaise: get().balances.withdrawablePaise,
      };
    },

    refundSubscriptionFromWallet({ amountPaise, planLabel, referenceId }) {
      const s = get();
      const revRef = `REV-${referenceId}`;
      if (
        amountPaise <= 0 ||
        !s.ledger.some((e) => e.referenceId === referenceId) ||
        s.ledger.some((e) => e.referenceId === revRef)
      ) {
        return {
          refunded: false,
          remainingWithdrawablePaise: s.balances.withdrawablePaise,
        };
      }
      const nowIso = new Date().toISOString();
      const title = `Subscription refund – ${planLabel}`;
      const postedEntry = appendNewLedgerEntry({
        type: 'REVERSAL',
        title,
        subtitle: `Rolled back failed activation (${referenceId})`,
        bucket: 'WITHDRAWABLE',
        bucketDeltaPaise: amountPaise,
        overallDeltaPaise: amountPaise,
        status: 'REVERSED',
        referenceId: revRef,
        createdAt: nowIso,
      });
      set((curr) => ({
        transactions: [
          {
            id: createUniqueId('tx'),
            kind: 'REFUND',
            title,
            signedAmountPaise: amountPaise,
            status: 'REVERSED',
            createdAt: nowIso,
            reference: referenceId,
            linkedLedgerEntryId: postedEntry.id,
          },
          ...curr.transactions,
        ],
      }));
      persistCurrentState();
      return {
        refunded: true,
        remainingWithdrawablePaise: get().balances.withdrawablePaise,
      };
    },

    releaseHoldsIfMatured(nowMs = Date.now()) {
      const s = get();
      const rel = walletApi.releaseMaturedHolds(s.ledger, s.rides, nowMs);
      if (rel.releasedCount > 0) {
        set({
          ledger: rel.ledger,
          rides: rel.rides,
          balances: rel.balances,
        });
        pushNotification(
          'Held earnings released',
          `${formatPaise(rel.releasedPaise)} moved to Withdrawable balance.`,
          'HOLD_RELEASED',
        );
        persistCurrentState();
      }
      return { releasedCount: rel.releasedCount, releasedPaise: rel.releasedPaise };
    },

    simulateRide(paymentMode, farePaise) {
      const rideId = `RD-${Math.floor(2000 + Math.random() * 7999)}-${Math.random().toString(36).slice(2, 5)}`;
      const res = get().settleCompletedRide({
        rideId,
        routeShort: 'Madhurawada -> Rushikonda',
        paymentMode,
        farePaise,
      });
      return res.ride;
    },

    async createTopupOrder({ amountPaise, method, methodLabel }) {
      const s = get();
      const referenceId = `TOPUP-${s.driver.id || 'drv'}`;
      const { order, reused } = await paymentProviderApi.createOrder({
        purpose: 'WALLET_TOPUP',
        referenceId,
        amountPaise,
        method,
        methodLabel,
        payeeName: 'YellaRide Wallet Topup',
      });

      const pendingResult = {
        orderId: order.orderId,
        amountPaise: order.amountPaise,
        status: 'PENDING' as const,
        duesClearedPaise: 0,
        creditedToWithdrawablePaise: 0,
        methodLabel: order.methodLabel,
        createdAt: order.createdAt,
      };

      set((curr) => {
        const existingTx = curr.transactions.find((t) => t.orderId === order.orderId);
        const pendingTx: WalletTransaction = existingTx ?? {
          id: createUniqueId('tx'),
          kind: curr.balances.duesPaise > 0 ? 'DUES_PAYMENT' : 'TOPUP',
          title: `Add Money (${order.methodLabel})`,
          signedAmountPaise: order.amountPaise,
          status: 'PENDING',
          createdAt: order.createdAt,
          reference: order.orderId,
          orderId: order.orderId,
        };
        const otherTxs = curr.transactions.filter((t) => t.orderId !== order.orderId);
        const otherOrders = curr.paymentOrders.filter((o) => o.orderId !== order.orderId);
        return {
          paymentOrders: [order, ...otherOrders],
          transactions: [pendingTx, ...otherTxs],
          lastPaymentResult: pendingResult,
        };
      });
      persistCurrentState();
      return { order, reused };
    },

    async checkTopupOrderStatus(orderId, simulatedOutcome) {
      const existing = orderCheckInFlight.get(orderId);
      if (existing) return existing;
      const run = (async () => {
        try {
          await simulateDelay(450);
          const checked = await paymentProviderApi.checkOrderStatus(orderId, simulatedOutcome);
          if (checked.state === 'SUCCESS') {
            const completed = applyConfirmedPaymentOrder(checked);
            pushNotification(
              'Payment successful',
              `${formatPaise(completed.amountPaise)} processed (${completed.orderId}).`,
              'TOPUP_RESULT',
            );
            return get().lastPaymentResult!;
          }

          const terminalOrPending =
            checked.state === 'CREATED' ? ('PENDING' as const) : checked.state;
          const result = {
            orderId: checked.orderId,
            amountPaise: checked.amountPaise,
            status: terminalOrPending,
            failureReason: checked.failureReason,
            duesClearedPaise: 0,
            creditedToWithdrawablePaise: 0,
            methodLabel: checked.methodLabel,
            createdAt: checked.createdAt,
          };
          set((s) => ({
            paymentOrders: [checked, ...s.paymentOrders.filter((o) => o.orderId !== checked.orderId)],
            transactions: s.transactions.map((t) =>
              t.orderId === checked.orderId ? { ...t, status: terminalOrPending } : t,
            ),
            lastPaymentResult: result,
          }));
          persistCurrentState();
          return result;
        } finally {
          orderCheckInFlight.delete(orderId);
        }
      })();
      orderCheckInFlight.set(orderId, run);
      return run;
    },

    async createTopup({ amountPaise, methodLabel, outcome }) {
      if (directTopupInFlight) return directTopupInFlight;
      directTopupInFlight = (async () => {
        try {
          await simulateDelay(700);
          const s = get();
          const method: 'UPI' | 'CARD' = methodLabel.toLowerCase().includes('card')
            ? 'CARD'
            : 'UPI';
          const { order } = await paymentProviderApi.createOrder({
            purpose: 'WALLET_TOPUP',
            referenceId: `TOPUP_DIRECT_${s.driver.id || 'drv'}_${createUniqueId('ord')}`,
            amountPaise,
            method,
            methodLabel,
            payeeName: 'YellaRide Wallet Topup',
          });

          set((curr) => ({
            paymentOrders: [order, ...curr.paymentOrders.filter((o) => o.orderId !== order.orderId)],
            transactions: [
              {
                id: createUniqueId('tx'),
                kind: curr.balances.duesPaise > 0 ? 'DUES_PAYMENT' : 'TOPUP',
                title: `Add Money (${methodLabel})`,
                signedAmountPaise: amountPaise,
                status: 'PENDING',
                createdAt: order.createdAt,
                reference: order.orderId,
                orderId: order.orderId,
              },
              ...curr.transactions,
            ],
          }));

          if (outcome === 'PENDING') {
            return get().checkTopupOrderStatus(order.orderId);
          }

          const settled = await paymentProviderApi.applyWebhookEvent(
            order.orderId,
            outcome,
            outcome === 'FAILED'
              ? 'Issuer bank declined the transaction.'
              : 'Payment session timed out before confirmation.',
          );
          if (settled.state === 'SUCCESS') {
            applyConfirmedPaymentOrder(settled);
            pushNotification(
              'Payment successful',
              `${formatPaise(amountPaise)} processed (${settled.orderId}).`,
              'TOPUP_RESULT',
            );
            return get().lastPaymentResult!;
          }

          const failedResult = {
            orderId: settled.orderId,
            amountPaise,
            status: settled.state as 'FAILED' | 'EXPIRED',
            failureReason: settled.failureReason,
            duesClearedPaise: 0,
            creditedToWithdrawablePaise: 0,
            methodLabel,
            createdAt: settled.createdAt,
          };
          set((curr) => ({
            paymentOrders: [
              settled,
              ...curr.paymentOrders.filter((o) => o.orderId !== settled.orderId),
            ],
            transactions: curr.transactions.map((t) =>
              t.orderId === settled.orderId
                ? { ...t, status: settled.state as WalletTransaction['status'] }
                : t,
            ),
            lastPaymentResult: failedResult,
          }));
          pushNotification(
            `Payment ${outcome.toLowerCase()}`,
            `Order ${settled.orderId} status: ${outcome}.`,
            'TOPUP_RESULT',
          );
          persistCurrentState();
          return failedResult;
        } finally {
          directTopupInFlight = null;
        }
      })();
      return directTopupInFlight;
    },

    async resolvePendingTopup(orderId, outcome) {
      await simulateDelay(550);
      const tx = get().transactions.find((t) => t.orderId === orderId);
      if (!tx || tx.status !== 'PENDING') return;

      if (!paymentProviderApi.getOrder(orderId)) {
        await paymentProviderApi.createOrder({
          purpose: 'WALLET_TOPUP',
          referenceId: orderId,
          amountPaise: tx.signedAmountPaise,
          method: 'UPI',
          methodLabel: 'UPI',
        });
      }
      const orderInStore = paymentProviderApi.findOrderByReference(orderId) ?? paymentProviderApi.getOrder(orderId);
      const targetOrderId = orderInStore?.orderId ?? orderId;
      const settled = await paymentProviderApi.applyWebhookEvent(
        targetOrderId,
        outcome,
        outcome === 'FAILED' ? 'Payment failed during bank confirmation.' : undefined,
      );

      if (outcome === 'FAILED') {
        set((s) => ({
          paymentOrders: [
            settled,
            ...s.paymentOrders.filter((o) => o.orderId !== settled.orderId),
          ],
          transactions: s.transactions.map((t) =>
            t.orderId === orderId ? { ...t, status: 'FAILED' } : t,
          ),
          lastPaymentResult: s.lastPaymentResult
            ? {
                ...s.lastPaymentResult,
                status: 'FAILED',
                failureReason: settled.failureReason,
              }
            : null,
        }));
        persistCurrentState();
        return;
      }

      const completed = applyConfirmedPaymentOrder({ ...settled, orderId });
      set({
        lastPaymentResult: {
          orderId,
          amountPaise: tx.signedAmountPaise,
          status: 'SUCCESS',
          duesClearedPaise: completed.duesClearedPaise,
          creditedToWithdrawablePaise: completed.creditedToWithdrawablePaise,
          methodLabel: completed.methodLabel,
          createdAt: completed.createdAt,
        },
      });
      persistCurrentState();
    },

    async submitWithdrawal({ amountPaise, payoutMethodId }) {
      if (withdrawalInFlight) {
        throw new Error('A withdrawal request is already in progress.');
      }
      withdrawalInFlight = true;
      try {
        await simulateDelay(700);
        const s = get();
        const summary = s.getSummary();
        const rawMethod = s.payoutMethods.find((m) => m.id === payoutMethodId);
        const method = rawMethod ? resolvePayoutMethod(rawMethod) : undefined;
        const netWithdrawablePaise = computeNetWithdrawablePaise(s.balances);

        if (!summary.driver.kycApproved) {
          throw new Error('KYC approval is required before withdrawing funds.');
        }
        if (s.demoControls.walletFrozen) {
          throw new Error('Wallet is frozen by Finance Admin.');
        }
        if (summary.walletState.mode === 'OFFLINE_BLOCKED') {
          throw new Error('Wallet is blocked due to outstanding dues. Clear dues first.');
        }
        if (!method || method.status === 'REMOVED') {
          throw new Error('Select a valid payout method.');
        }
        if (method.status === 'COOLING') {
          throw new Error('Selected payout method is in 24h cooling period.');
        }
        if (method.status === 'BLOCKED') {
          throw new Error('Selected payout method is blocked. Choose another method.');
        }
        if (method.status !== 'ACTIVE') {
          throw new Error('Selected payout method is not active yet.');
        }
        if (amountPaise < s.config.withdrawalMinPaise) {
          throw new Error(`Minimum withdrawal is ${formatPaise(s.config.withdrawalMinPaise)}.`);
        }
        if (amountPaise > s.config.withdrawalMaxPaise) {
          throw new Error(`Maximum per withdrawal is ${formatPaise(s.config.withdrawalMaxPaise)}.`);
        }
        if (amountPaise > netWithdrawablePaise) {
          if (s.balances.duesPaise > 0 && amountPaise <= s.balances.withdrawablePaise) {
            throw new Error(
              `Clear ${formatPaise(s.balances.duesPaise)} pending dues first. Max withdrawable after dues: ${formatPaise(netWithdrawablePaise)}.`,
            );
          }
          throw new Error('Insufficient withdrawable balance.');
        }
        if (amountPaise > summary.remainingDailyLimitPaise) {
          throw new Error('Daily withdrawal limit reached.');
        }

        const wdId = `WD-${Math.floor(10000 + Math.random() * 89999)}`;
        const nowIso = new Date().toISOString();
        const destLabel = method.kind === 'UPI' ? (method.vpa ?? method.maskedDetail) : method.maskedDetail;
        const mode: 'UPI' | 'IMPS' = method.kind === 'UPI' ? 'UPI' : 'IMPS';

        const wdLed = appendNewLedgerEntry({
          type: 'WITHDRAWAL',
          title: `Withdrawal to ${destLabel}`,
          subtitle: `${wdId} • ${mode}`,
          bucket: 'WITHDRAWABLE',
          bucketDeltaPaise: -amountPaise,
          overallDeltaPaise: -amountPaise,
          status: 'PROCESSING',
          referenceId: wdId,
          withdrawalId: wdId,
        });

        const tx: WalletTransaction = {
          id: createUniqueId('tx'),
          kind: 'WITHDRAWAL',
          title: `Withdrawal to ${destLabel}`,
          signedAmountPaise: -amountPaise,
          status: 'PROCESSING',
          createdAt: nowIso,
          reference: wdId,
          withdrawalId: wdId,
          linkedLedgerEntryId: wdLed.id,
        };

        const record: WithdrawalRecord = {
          id: wdId,
          amountPaise,
          payoutMethodId,
          destinationLabel: destLabel,
          mode,
          status: 'PENDING',
          step: 'REQUESTED',
          etaText: mode === 'UPI' ? 'Usually under 2 mins' : 'Usually within 30 mins',
          nextTransitionAtMs: Date.now() + 1100,
          createdAt: nowIso,
          updatedAt: nowIso,
          linkedLedgerIds: [wdLed.id],
        };

        set((curr) => ({
          withdrawals: [record, ...curr.withdrawals],
          transactions: [tx, ...curr.transactions],
        }));
        persistCurrentState();
        scheduleWithdrawalProgression(record.id);

        return record;
      } finally {
        withdrawalInFlight = false;
      }
    },

    async retryWithdrawal(failedWithdrawalId) {
      const target = get().withdrawals.find((w) => w.id === failedWithdrawalId);
      if (!target || (target.status !== 'FAILED' && target.status !== 'REVERSED')) {
        throw new Error('Only failed or reversed withdrawals can be retried.');
      }
      return get().submitWithdrawal({
        amountPaise: target.amountPaise,
        payoutMethodId: target.payoutMethodId,
      });
    },

    resumePendingWithdrawals(nowMs = Date.now()) {
      const pending = get().withdrawals.filter(
        (w) => w.status === 'PENDING' || w.status === 'PROCESSING',
      );
      pending.forEach((w) => {
        if (!w.nextTransitionAtMs || nowMs >= w.nextTransitionAtMs) {
          const next = get().advanceWithdrawalSimulation(w.id);
          if (next && (next.status === 'PENDING' || next.status === 'PROCESSING')) {
            scheduleWithdrawalProgression(w.id);
          }
        } else {
          scheduleWithdrawalProgression(w.id);
        }
      });
    },

    advanceWithdrawalSimulation(withdrawalId) {
      const s = get();
      const target = s.withdrawals.find((w) => w.id === withdrawalId);
      if (!target) return undefined;
      if (['SUCCESS', 'FAILED', 'REVERSED'].includes(target.status)) {
        return target;
      }

      const forced = isDemoMode() ? s.demoControls.forceWithdrawalResult : 'SUCCESS';
      const { nextRecord, shouldPostReversal } = payoutApi.advanceWithdrawalLifecycle(
        target,
        forced,
      );
      if (!nextRecord) return target;

      if (shouldPostReversal) {
        const rev = applyWithdrawalReversalToLedger(s.ledger, {
          withdrawalId: target.id,
          amountPaise: target.amountPaise,
          originalLedgerId: target.linkedLedgerIds[0],
          nowIso: nextRecord.updatedAt,
        });
        const isRev = nextRecord.status === 'REVERSED';
        const revTx: WalletTransaction = {
          id: createUniqueId('tx_rev'),
          kind: 'REVERSAL',
          title: 'Returned to wallet',
          signedAmountPaise: target.amountPaise,
          status: 'REVERSED',
          createdAt: nextRecord.updatedAt,
          reference: `REV-${target.id}`,
          withdrawalId: target.id,
          utr: target.utr,
          linkedLedgerEntryId: rev.reversalEntryId,
        };
        const updatedRecord: WithdrawalRecord = {
          ...nextRecord,
          linkedLedgerIds: [...target.linkedLedgerIds, rev.reversalEntryId],
        };
        set((curr) => ({
          ledger: rev.ledger.map((l) =>
            l.withdrawalId === target.id && l.type === 'WITHDRAWAL'
              ? { ...l, status: isRev ? 'REVERSED' : 'FAILED', linkedEntryIds: [rev.reversalEntryId] }
              : l,
          ),
          balances: rev.balances,
          withdrawals: curr.withdrawals.map((w) => (w.id === withdrawalId ? updatedRecord : w)),
          transactions: [
            ...(rev.alreadyReversed ? [] : [revTx]),
            ...curr.transactions.map((t) =>
              t.withdrawalId === target.id && t.kind === 'WITHDRAWAL'
                ? {
                    ...t,
                    kind: (isRev ? 'WITHDRAWAL' : 'FAILED_WITHDRAWAL') as WalletTransaction['kind'],
                    status: (isRev ? 'REVERSED' : 'FAILED') as WalletTransaction['status'],
                  }
                : t,
            ),
          ],
        }));
        pushNotification(
          `Withdrawal ${target.id} ${isRev ? 'reversed' : 'failed'}`,
          `${formatPaise(target.amountPaise)} returned to wallet.`,
          'WITHDRAWAL_RESULT',
        );
        persistCurrentState();
        return updatedRecord;
      }

      set((curr) => ({
        withdrawals: curr.withdrawals.map((w) => (w.id === withdrawalId ? nextRecord : w)),
        transactions:
          nextRecord.status === 'SUCCESS'
            ? curr.transactions.map((t) =>
                t.withdrawalId === target.id && t.kind === 'WITHDRAWAL'
                  ? { ...t, status: 'SUCCESS', utr: nextRecord.utr }
                  : t,
              )
            : curr.transactions,
        ledger:
          nextRecord.status === 'SUCCESS'
            ? curr.ledger.map((l) =>
                l.withdrawalId === target.id && l.type === 'WITHDRAWAL'
                  ? { ...l, status: 'SUCCESS' }
                  : l,
              )
            : curr.ledger,
      }));
      if (nextRecord.status === 'SUCCESS') {
        pushNotification(
          `Withdrawal ${target.id} completed`,
          `${formatPaise(target.amountPaise)} sent to ${target.destinationLabel}.`,
          'WITHDRAWAL_RESULT',
        );
      }
      persistCurrentState();
      return nextRecord;
    },

    async addPayoutMethod(input) {
      await simulateDelay(750);
      const s = get();
      if (!s.demoControls.kycApproved) {
        throw new Error('KYC approval is required before adding a payout method.');
      }
      const { method, matched } = await payoutApi.verifyAndBuildPayoutMethod({
        kind: input.kind,
        vpa: input.vpa,
        accountNumber: input.accountNumber,
        ifsc: input.ifsc,
        bankName: input.bankName,
        branchName: input.branchName,
        accountHolderName: input.accountHolderName,
        kycDriverName: s.driver.name,
        coolingHours: s.config.coolingHours,
        existingMethods: s.payoutMethods,
      });

      set((curr) => ({ payoutMethods: [method, ...curr.payoutMethods] }));
      pushNotification(
        matched ? 'Payout method verified (24h cooling)' : 'Payout method blocked',
        matched
          ? `${method.maskedDetail} added. Cooling ends in ${s.config.coolingHours}h.`
          : (method.blockReason ?? 'Verification failed.'),
        'PAYOUT_METHOD',
      );
      persistCurrentState();
      return { method, matched };
    },

    setDefaultPayoutMethod(id) {
      set((s) => ({
        payoutMethods: s.payoutMethods.map((m) => {
          const resolved = resolvePayoutMethod(m);
          return {
            ...resolved,
            isDefault: resolved.id === id && resolved.status === 'ACTIVE',
          };
        }),
      }));
    },

    async removePayoutMethod(id) {
      await simulateDelay(500);
      set((s) => ({
        payoutMethods: s.payoutMethods.map((m) =>
          m.id === id ? { ...m, status: 'REMOVED', isDefault: false } : m,
        ),
      }));
    },

    async raiseDispute(input) {
      await simulateDelay(550);
      const created = await disputeApi.createDispute(input);
      set({
        disputes: disputeApi.listDisputes(),
        notifications: disputeApi.listNotifications(),
      });
      persistCurrentState();
      return created.ticket;
    },

    dismissNotification(id) {
      const state = get();
      const next = state.notifications.filter((n) => n.id !== id);
      disputeApi.hydrate(state.disputes, next);
      set({ notifications: next });
      persistCurrentState();
    },

    markNotificationRead(id) {
      const next = disputeApi.markNotificationRead(id);
      set({ notifications: next });
      persistCurrentState();
    },

    markAllNotificationsRead() {
      const next = disputeApi.markAllNotificationsRead();
      set({ notifications: next });
      persistCurrentState();
    },

    rememberRidePaymentOrder(order) {
      if (order.purpose !== 'RIDE_PAYMENT') return;
      set(s => ({ paymentOrders: [order, ...s.paymentOrders.filter(o => o.orderId !== order.orderId)] }));
      persistCurrentState();
    },

    async syncDriverSession(driver, seedDemo = false) {
      clearAllWithdrawalTimers();
      const kycApproved = driver.kycStatus === 'APPROVED';
      const persisted = await loadPersistedWallet(driver.id);
      if (persisted) {
        paymentProviderApi.hydrateOrders(persisted.paymentOrders ?? []);
        disputeApi.hydrate(persisted.disputes ?? [], persisted.notifications ?? []);
        set({
          ...createEmptyStateSnapshot(),
          driver: {
            id: driver.id,
            name: driver.name,
            mobile: driver.mobile,
            city: driver.city,
            vehicleNumber: driver.vehicle?.registrationNumber ?? 'Pending RC',
            kycApproved,
            panPresent:
              seedDemo && process.env.EXPO_PUBLIC_DEMO_MODE !== 'false'
                ? true
                : kycApproved,
            panMasked:
              seedDemo && process.env.EXPO_PUBLIC_DEMO_MODE !== 'false'
                ? '•••••1234F'
                : undefined,
          },
          rides: persisted.rides,
          ledger: persisted.ledger,
          balances: deriveBalancesFromLedger(persisted.ledger),
          transactions: persisted.transactions,
          payoutMethods: persisted.payoutMethods,
          withdrawals: persisted.withdrawals,
          disputes: persisted.disputes,
          paymentOrders: persisted.paymentOrders ?? [],
          notifications: persisted.notifications,
          lastPaymentResult: persisted.lastPaymentResult,
          lastUpdatedAt: new Date().toISOString(),
          demoControls: {
            walletStateOverride: null,
            kycApproved,
            panPresent:
              seedDemo && process.env.EXPO_PUBLIC_DEMO_MODE !== 'false'
                ? true
                : kycApproved,
            forceWithdrawalResult: 'SUCCESS',
            emptyState: false,
            walletFrozen: false,
          },
        });
        get().releaseHoldsIfMatured();
        get().resumePendingWithdrawals();
        return;
      }

      const base = seedDemo && isDemoMode() ? createInitialStateSnapshot() : createEmptyStateSnapshot();
      paymentProviderApi.clearOrders();
      disputeApi.hydrate(base.disputes, base.notifications);
      set({
        ...base,
        driver: {
          ...base.driver,
          id: driver.id,
          name: driver.name,
          mobile: driver.mobile,
          city: driver.city,
          vehicleNumber: driver.vehicle?.registrationNumber ?? 'Pending RC',
          kycApproved,
          panPresent: seedDemo ? base.driver.panPresent : kycApproved,
        },
        balances: deriveBalancesFromLedger(base.ledger),
        lastUpdatedAt: new Date().toISOString(),
        demoControls: {
          ...base.demoControls,
          kycApproved,
          panPresent: seedDemo ? base.demoControls.panPresent : kycApproved,
        },
      });
      persistCurrentState();
    },

    clearSessionData() {
      clearAllWithdrawalTimers();
      paymentProviderApi.clearOrders();
      disputeApi.hydrate([], []);
      set(createEmptyStateSnapshot());
    },

    setDemoControls(patch) {
      set((s) => ({
        demoControls: { ...s.demoControls, ...patch },
        driver: {
          ...s.driver,
          kycApproved: patch.kycApproved ?? s.demoControls.kycApproved,
          panPresent: patch.panPresent ?? s.demoControls.panPresent,
        },
      }));
    },

    resetDemoData() {
      clearAllWithdrawalTimers();
      paymentProviderApi.clearOrders();
      const next = createInitialStateSnapshot();
      disputeApi.hydrate(next.disputes, next.notifications);
      set(next);
    },
  };
});
