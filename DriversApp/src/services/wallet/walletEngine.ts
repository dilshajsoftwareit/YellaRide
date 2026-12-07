import {
  CanonicalLedgerEntryType,
  LedgerBucket,
  LedgerEntry,
  LedgerEntryType,
  WalletBalances,
  WalletConfig,
  WalletRideRecord,
  WalletStatusTag,
} from '../../mock/wallet/types';
import { calculateRideSettlement } from '../../utils/walletCalculator';

const CANONICAL_TYPE_MAP: Record<LedgerEntryType, CanonicalLedgerEntryType> = {
  FARE: 'ride_credit',
  COMMISSION: 'fee',
  GST: 'fee',
  TDS: 'fee',
  CASH_DEDUCTION: 'cash_commission_debit',
  DUES_CREATED: 'dues_created',
  DUES_CLEARED: 'dues_payment',
  HOLD_RELEASED: 'adjustment',
  INCENTIVE: 'adjustment',
  PENALTY: 'fee',
  ADJUSTMENT: 'adjustment',
  TOPUP: 'topup',
  WITHDRAWAL: 'withdrawal',
  REVERSAL: 'withdrawal_reversal',
};

let seqCounter = 0;

function nextEntryId(prefix = 'led'): string {
  seqCounter += 1;
  return `${prefix}_${Date.now()}_${seqCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Pure fold: ALL wallet balances (withdrawable, onHold, dues) are derived strictly
 * from immutable ledger entries. Never store independent mutable balance counters.
 */
export function deriveBalancesFromLedger(entriesNewestFirst: LedgerEntry[]): WalletBalances {
  let withdrawablePaise = 0;
  let onHoldPaise = 0;
  let duesPaise = 0;

  for (let i = entriesNewestFirst.length - 1; i >= 0; i -= 1) {
    const entry = entriesNewestFirst[i];
    if (entry.bucket === 'WITHDRAWABLE') withdrawablePaise += entry.bucketDeltaPaise;
    else if (entry.bucket === 'ON_HOLD') onHoldPaise += entry.bucketDeltaPaise;
    else if (entry.bucket === 'DUES') duesPaise += entry.bucketDeltaPaise;
  }

  return {
    withdrawablePaise: Math.max(0, withdrawablePaise),
    onHoldPaise: Math.max(0, onHoldPaise),
    duesPaise: Math.max(0, duesPaise),
  };
}

export interface AppendLedgerParams {
  id?: string;
  createdAt?: string;
  type: LedgerEntryType;
  canonicalType?: CanonicalLedgerEntryType;
  title: string;
  subtitle: string;
  bucket: LedgerBucket;
  bucketDeltaPaise: number;
  overallDeltaPaise: number;
  status: WalletStatusTag;
  referenceId: string;
  rideId?: string;
  withdrawalId?: string;
  holdReleaseAt?: string;
  linkedEntryIds?: string[];
  breakdown?: LedgerEntry['breakdown'];
}

export function appendImmutableLedgerEntry(
  entriesNewestFirst: LedgerEntry[],
  params: AppendLedgerParams,
): { entry: LedgerEntry; ledger: LedgerEntry[]; balances: WalletBalances } {
  const prevBalances = deriveBalancesFromLedger(entriesNewestFirst);
  const nextBalances: WalletBalances = {
    withdrawablePaise:
      prevBalances.withdrawablePaise + (params.bucket === 'WITHDRAWABLE' ? params.bucketDeltaPaise : 0),
    onHoldPaise:
      prevBalances.onHoldPaise + (params.bucket === 'ON_HOLD' ? params.bucketDeltaPaise : 0),
    duesPaise: prevBalances.duesPaise + (params.bucket === 'DUES' ? params.bucketDeltaPaise : 0),
  };

  const bucketBal =
    params.bucket === 'WITHDRAWABLE'
      ? nextBalances.withdrawablePaise
      : params.bucket === 'ON_HOLD'
        ? nextBalances.onHoldPaise
        : nextBalances.duesPaise;

  const nowIso = params.createdAt ?? new Date().toISOString();

  const entry: LedgerEntry = {
    id: params.id ?? nextEntryId(),
    createdAt: nowIso,
    type: params.type,
    canonicalType: params.canonicalType ?? CANONICAL_TYPE_MAP[params.type],
    title: params.title,
    subtitle: params.subtitle,
    bucket: params.bucket,
    bucketDeltaPaise: params.bucketDeltaPaise,
    bucketBalanceAfterPaise: bucketBal,
    overallDeltaPaise: params.overallDeltaPaise,
    overallBalanceAfterPaise:
      nextBalances.withdrawablePaise + nextBalances.onHoldPaise - nextBalances.duesPaise,
    status: params.status,
    referenceId: params.referenceId,
    rideId: params.rideId,
    withdrawalId: params.withdrawalId,
    holdReleaseAt: params.holdReleaseAt,
    linkedEntryIds: params.linkedEntryIds,
    breakdown: params.breakdown,
    timeline: [{ label: params.status, timestamp: nowIso, state: 'done' }],
  };

  const ledger = [entry, ...entriesNewestFirst];
  return {
    entry,
    ledger,
    balances: deriveBalancesFromLedger(ledger),
  };
}

export interface SettleRideInput {
  rideId: string;
  routeShort: string;
  paymentMode: 'ONLINE' | 'CASH';
  farePaise: number;
  hasPan: boolean;
  config: WalletConfig;
  commissionDiscountPct?: number;
  nowMs?: number;
}

export interface SettleRideOutput {
  alreadySettled: boolean;
  ride: WalletRideRecord;
  ledger: LedgerEntry[];
  balances: WalletBalances;
  shortfallDuesPaise: number;
}

/**
 * Single immutable ride settlement function used for both real rides and simulator rides.
 * Idempotent by `rideId`: repeated calls for the same `rideId` return the original record without posting again.
 */
export function settleRide(
  currentLedgerNewestFirst: LedgerEntry[],
  currentRides: WalletRideRecord[],
  input: SettleRideInput,
): SettleRideOutput {
  const existingRide = currentRides.find((r) => r.id === input.rideId);
  const existingLedgerHit = currentLedgerNewestFirst.some((e) => e.rideId === input.rideId);
  if (existingRide || existingLedgerHit) {
    const balances = deriveBalancesFromLedger(currentLedgerNewestFirst);
    return {
      alreadySettled: true,
      ride:
        existingRide ??
        ({
          id: input.rideId,
          dateIso: new Date(input.nowMs ?? Date.now()).toISOString(),
          routeShort: input.routeShort,
          paymentMode: input.paymentMode,
          farePaise: input.farePaise,
          commissionPct: input.config.commissionPct,
          commissionPaise: 0,
          gstPct: input.config.gstPct,
          gstPaise: 0,
          tdsPct: input.hasPan ? input.config.tdsPct : input.config.noPanTdsPct,
          tdsPaise: 0,
          netEffectPaise: 0,
          holdStatus: 'RELEASED',
          relatedLedgerIds: [],
        } as WalletRideRecord),
      ledger: currentLedgerNewestFirst,
      balances,
      shortfallDuesPaise: 0,
    };
  }

  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const calc = calculateRideSettlement({
    farePaise: input.farePaise,
    paymentMode: input.paymentMode,
    config: input.config,
    hasPan: input.hasPan,
    commissionDiscountPct: input.commissionDiscountPct,
  });

  let ledger = currentLedgerNewestFirst;
  const relatedIds: string[] = [];
  let shortfallDuesPaise = 0;

  const push = (params: AppendLedgerParams): LedgerEntry => {
    const res = appendImmutableLedgerEntry(ledger, { ...params, createdAt: nowIso });
    ledger = res.ledger;
    relatedIds.push(res.entry.id);
    return res.entry;
  };

  let holdStatus: WalletRideRecord['holdStatus'] = 'NOT_APPLICABLE';
  let holdReleaseAt: string | undefined;

  if (input.paymentMode === 'ONLINE') {
    const useHold = input.config.holdHours > 0;
    const creditBucket: LedgerBucket = useHold ? 'ON_HOLD' : 'WITHDRAWABLE';
    holdStatus = useHold ? 'ON_HOLD' : 'RELEASED';
    holdReleaseAt = useHold
      ? new Date(nowMs + input.config.holdHours * 3600 * 1000).toISOString()
      : undefined;

    push({
      id: `led_${input.rideId}_fare`,
      type: 'FARE',
      canonicalType: 'ride_credit',
      title: `Ride Fare • ${input.routeShort}`,
      subtitle: `${input.rideId} • Online UPI`,
      bucket: creditBucket,
      bucketDeltaPaise: calc.farePaise,
      overallDeltaPaise: calc.farePaise,
      status: useHold ? 'ON_HOLD' : 'SUCCESS',
      referenceId: input.rideId,
      rideId: input.rideId,
      holdReleaseAt,
      breakdown: {
        farePaise: calc.farePaise,
        commissionPct: calc.commissionPct,
        commissionPaise: calc.commissionPaise,
        gstPct: calc.gstPct,
        gstPaise: calc.gstOnCommissionPaise,
        tdsPct: calc.tdsPct,
        tdsPaise: calc.tdsPaise,
        netPaise: calc.netPaise,
      },
    });
    push({
      id: `led_${input.rideId}_com`,
      type: 'COMMISSION',
      canonicalType: 'fee',
      title: `Platform Commission (${calc.commissionPct}%)`,
      subtitle: `${input.rideId} • Fee`,
      bucket: creditBucket,
      bucketDeltaPaise: -calc.commissionPaise,
      overallDeltaPaise: -calc.commissionPaise,
      status: useHold ? 'ON_HOLD' : 'SUCCESS',
      referenceId: `${input.rideId}-COM`,
      rideId: input.rideId,
      holdReleaseAt,
    });
    push({
      id: `led_${input.rideId}_gst`,
      type: 'GST',
      canonicalType: 'fee',
      title: `GST on Commission (${calc.gstPct}%)`,
      subtitle: `${input.rideId} • CGST+SGST`,
      bucket: creditBucket,
      bucketDeltaPaise: -calc.gstOnCommissionPaise,
      overallDeltaPaise: -calc.gstOnCommissionPaise,
      status: useHold ? 'ON_HOLD' : 'SUCCESS',
      referenceId: `${input.rideId}-GST`,
      rideId: input.rideId,
      holdReleaseAt,
    });
    push({
      id: `led_${input.rideId}_tds`,
      type: 'TDS',
      canonicalType: 'fee',
      title: `TDS Sec 194-O (${calc.tdsPct}%)`,
      subtitle: `${input.rideId} • ${input.hasPan ? 'PAN linked' : 'No-PAN rate'}`,
      bucket: creditBucket,
      bucketDeltaPaise: -calc.tdsPaise,
      overallDeltaPaise: -calc.tdsPaise,
      status: useHold ? 'ON_HOLD' : 'SUCCESS',
      referenceId: `${input.rideId}-TDS`,
      rideId: input.rideId,
      holdReleaseAt,
    });

    if (!useHold) {
      const latestBalances = deriveBalancesFromLedger(ledger);
      if (latestBalances.duesPaise > 0 && latestBalances.withdrawablePaise > 0) {
        const offset = Math.min(latestBalances.duesPaise, latestBalances.withdrawablePaise);
        const debitW = push({
          id: `led_${input.rideId}_off`,
          type: 'CASH_DEDUCTION',
          canonicalType: 'dues_payment',
          title: `Auto Dues Offset • ${input.rideId}`,
          subtitle: 'Cleared from online ride settlement',
          bucket: 'WITHDRAWABLE',
          bucketDeltaPaise: -offset,
          overallDeltaPaise: -offset,
          status: 'SUCCESS',
          referenceId: `OFF-${input.rideId}`,
          rideId: input.rideId,
        });
        push({
          id: `led_${input.rideId}_clr`,
          type: 'DUES_CLEARED',
          canonicalType: 'dues_payment',
          title: `Dues Cleared • ${input.rideId}`,
          subtitle: 'Settled from online ride',
          bucket: 'DUES',
          bucketDeltaPaise: -offset,
          overallDeltaPaise: offset,
          status: 'SUCCESS',
          referenceId: `CLR-${input.rideId}`,
          rideId: input.rideId,
          linkedEntryIds: [debitW.id],
        });
      }
    }
  } else {
    const debit = calc.walletDebitPaise;
    const latestBalances = deriveBalancesFromLedger(ledger);
    const fromWallet = Math.min(latestBalances.withdrawablePaise, debit);
    shortfallDuesPaise = debit - fromWallet;

    if (fromWallet > 0) {
      push({
        id: `led_${input.rideId}_csh`,
        type: 'CASH_DEDUCTION',
        canonicalType: 'cash_commission_debit',
        title: `Cash Ride Fee • ${input.routeShort}`,
        subtitle: `${input.rideId} • Comm + GST + TDS`,
        bucket: 'WITHDRAWABLE',
        bucketDeltaPaise: -fromWallet,
        overallDeltaPaise: -fromWallet,
        status: 'SUCCESS',
        referenceId: `${input.rideId}-CSH`,
        rideId: input.rideId,
        breakdown: {
          farePaise: calc.farePaise,
          commissionPct: calc.commissionPct,
          commissionPaise: calc.commissionPaise,
          gstPct: calc.gstPct,
          gstPaise: calc.gstOnCommissionPaise,
          tdsPct: calc.tdsPct,
          tdsPaise: calc.tdsPaise,
          netPaise: calc.netPaise,
        },
      });
    }
    if (shortfallDuesPaise > 0) {
      push({
        id: `led_${input.rideId}_due`,
        type: 'DUES_CREATED',
        canonicalType: 'dues_created',
        title: `Dues Created • ${input.rideId}`,
        subtitle: 'Insufficient withdrawable for cash commission',
        bucket: 'DUES',
        bucketDeltaPaise: shortfallDuesPaise,
        overallDeltaPaise: -shortfallDuesPaise,
        status: 'PENDING',
        referenceId: `DUE-${input.rideId}`,
        rideId: input.rideId,
        breakdown:
          fromWallet === 0
            ? {
                farePaise: calc.farePaise,
                commissionPct: calc.commissionPct,
                commissionPaise: calc.commissionPaise,
                gstPct: calc.gstPct,
                gstPaise: calc.gstOnCommissionPaise,
                tdsPct: calc.tdsPct,
                tdsPaise: calc.tdsPaise,
                netPaise: calc.netPaise,
              }
            : undefined,
      });
    }
  }

  const ride: WalletRideRecord = {
    id: input.rideId,
    dateIso: nowIso,
    routeShort: input.routeShort,
    paymentMode: input.paymentMode,
    farePaise: calc.farePaise,
    commissionPct: calc.commissionPct,
    commissionPaise: calc.commissionPaise,
    gstPct: calc.gstPct,
    gstPaise: calc.gstOnCommissionPaise,
    tdsPct: calc.tdsPct,
    tdsPaise: calc.tdsPaise,
    netEffectPaise: input.paymentMode === 'ONLINE' ? calc.netPaise : -calc.walletDebitPaise,
    holdStatus,
    holdReleaseAt,
    relatedLedgerIds: relatedIds,
  };

  return {
    alreadySettled: false,
    ride,
    ledger,
    balances: deriveBalancesFromLedger(ledger),
    shortfallDuesPaise,
  };
}

/**
 * Releases any matured ON_HOLD ride settlements into WITHDRAWABLE (and auto-clears dues).
 */
export function releaseMaturedHolds(
  currentLedgerNewestFirst: LedgerEntry[],
  currentRides: WalletRideRecord[],
  nowMs = Date.now(),
): {
  releasedCount: number;
  releasedPaise: number;
  ledger: LedgerEntry[];
  rides: WalletRideRecord[];
  balances: WalletBalances;
} {
  let ledger = currentLedgerNewestFirst;
  let releasedCount = 0;
  let releasedPaise = 0;
  const nowIso = new Date(nowMs).toISOString();

  const updatedRides = currentRides.map((ride) => {
    if (
      ride.holdStatus !== 'ON_HOLD' ||
      !ride.holdReleaseAt ||
      new Date(ride.holdReleaseAt).getTime() > nowMs
    ) {
      return ride;
    }
    const alreadyReleased = ledger.some((e) => e.referenceId === `REL-${ride.id}`);
    if (alreadyReleased) {
      return { ...ride, holdStatus: 'RELEASED' as const };
    }

    const netHoldPaise = Math.max(0, ride.netEffectPaise);
    if (netHoldPaise > 0) {
      const debitHold = appendImmutableLedgerEntry(ledger, {
        id: `led_${ride.id}_hrel_d`,
        createdAt: nowIso,
        type: 'HOLD_RELEASED',
        canonicalType: 'adjustment',
        title: `Hold Released • ${ride.id}`,
        subtitle: 'Scheduled hold completed',
        bucket: 'ON_HOLD',
        bucketDeltaPaise: -netHoldPaise,
        overallDeltaPaise: -netHoldPaise,
        status: 'SUCCESS',
        referenceId: `REL-${ride.id}`,
        rideId: ride.id,
      });
      ledger = debitHold.ledger;

      const creditW = appendImmutableLedgerEntry(ledger, {
        id: `led_${ride.id}_hrel_w`,
        createdAt: nowIso,
        type: 'HOLD_RELEASED',
        canonicalType: 'adjustment',
        title: `Hold Released to Withdrawable • ${ride.id}`,
        subtitle: 'Available for withdrawal',
        bucket: 'WITHDRAWABLE',
        bucketDeltaPaise: netHoldPaise,
        overallDeltaPaise: netHoldPaise,
        status: 'RELEASED',
        referenceId: `RELW-${ride.id}`,
        rideId: ride.id,
        linkedEntryIds: [debitHold.entry.id],
      });
      ledger = creditW.ledger;

      const latest = deriveBalancesFromLedger(ledger);
      if (latest.duesPaise > 0 && latest.withdrawablePaise > 0) {
        const offset = Math.min(latest.duesPaise, latest.withdrawablePaise);
        const off = appendImmutableLedgerEntry(ledger, {
          id: `led_${ride.id}_hoff`,
          createdAt: nowIso,
          type: 'CASH_DEDUCTION',
          canonicalType: 'dues_payment',
          title: `Auto Dues Offset • ${ride.id}`,
          subtitle: 'Cleared after hold release',
          bucket: 'WITHDRAWABLE',
          bucketDeltaPaise: -offset,
          overallDeltaPaise: -offset,
          status: 'SUCCESS',
          referenceId: `OFF-${ride.id}`,
          rideId: ride.id,
        });
        ledger = off.ledger;
        const clr = appendImmutableLedgerEntry(ledger, {
          id: `led_${ride.id}_hclr`,
          createdAt: nowIso,
          type: 'DUES_CLEARED',
          canonicalType: 'dues_payment',
          title: `Dues Cleared • ${ride.id}`,
          subtitle: 'Settled from released earnings',
          bucket: 'DUES',
          bucketDeltaPaise: -offset,
          overallDeltaPaise: offset,
          status: 'SUCCESS',
          referenceId: `CLR-${ride.id}`,
          rideId: ride.id,
          linkedEntryIds: [off.entry.id],
        });
        ledger = clr.ledger;
      }

      releasedCount += 1;
      releasedPaise += netHoldPaise;
    }

    return { ...ride, holdStatus: 'RELEASED' as const };
  });

  return {
    releasedCount,
    releasedPaise,
    ledger,
    rides: updatedRides,
    balances: deriveBalancesFromLedger(ledger),
  };
}

/**
 * Atomic, idempotent top-up / dues settlement posting to the single ledger.
 */
export function applyTopupToLedger(
  currentLedgerNewestFirst: LedgerEntry[],
  input: {
    orderId: string;
    amountPaise: number;
    methodLabel: string;
    nowIso?: string;
  },
): {
  alreadyPosted: boolean;
  topupEntryId: string;
  duesClearedPaise: number;
  creditedToWithdrawablePaise: number;
  ledger: LedgerEntry[];
  balances: WalletBalances;
} {
  const existingTopup = currentLedgerNewestFirst.find(
    (e) => e.referenceId === input.orderId && e.type === 'TOPUP',
  );
  if (existingTopup) {
    const clearedEntry = currentLedgerNewestFirst.find(
      (e) => e.referenceId === `CLR-${input.orderId}`,
    );
    const duesClearedPaise = clearedEntry ? Math.abs(clearedEntry.bucketDeltaPaise) : 0;
    return {
      alreadyPosted: true,
      topupEntryId: existingTopup.id,
      duesClearedPaise,
      creditedToWithdrawablePaise: Math.max(0, input.amountPaise - duesClearedPaise),
      ledger: currentLedgerNewestFirst,
      balances: deriveBalancesFromLedger(currentLedgerNewestFirst),
    };
  }

  const nowIso = input.nowIso ?? new Date().toISOString();
  let ledger = currentLedgerNewestFirst;
  const topupRes = appendImmutableLedgerEntry(ledger, {
    id: `led_${input.orderId}_topup`,
    createdAt: nowIso,
    type: 'TOPUP',
    canonicalType: 'topup',
    title: `Add Money (${input.methodLabel})`,
    subtitle: `Order ${input.orderId}`,
    bucket: 'WITHDRAWABLE',
    bucketDeltaPaise: input.amountPaise,
    overallDeltaPaise: input.amountPaise,
    status: 'SUCCESS',
    referenceId: input.orderId,
  });
  ledger = topupRes.ledger;

  const duesNow = deriveBalancesFromLedger(ledger).duesPaise;
  let duesClearedPaise = 0;

  if (duesNow > 0) {
    duesClearedPaise = Math.min(duesNow, input.amountPaise);
    const debitW = appendImmutableLedgerEntry(ledger, {
      id: `led_${input.orderId}_pay`,
      createdAt: nowIso,
      type: 'CASH_DEDUCTION',
      canonicalType: 'dues_payment',
      title: `Dues Paid via ${input.orderId}`,
      subtitle: 'Applied to clear pending dues',
      bucket: 'WITHDRAWABLE',
      bucketDeltaPaise: -duesClearedPaise,
      overallDeltaPaise: -duesClearedPaise,
      status: 'SUCCESS',
      referenceId: `PAY-${input.orderId}`,
      linkedEntryIds: [topupRes.entry.id],
    });
    ledger = debitW.ledger;

    const clr = appendImmutableLedgerEntry(ledger, {
      id: `led_${input.orderId}_clr`,
      createdAt: nowIso,
      type: 'DUES_CLEARED',
      canonicalType: 'dues_payment',
      title: `Dues Cleared (${input.orderId})`,
      subtitle: 'Paid cleanly via top-up',
      bucket: 'DUES',
      bucketDeltaPaise: -duesClearedPaise,
      overallDeltaPaise: duesClearedPaise,
      status: 'SUCCESS',
      referenceId: `CLR-${input.orderId}`,
      linkedEntryIds: [debitW.entry.id],
    });
    ledger = clr.ledger;
  }

  return {
    alreadyPosted: false,
    topupEntryId: topupRes.entry.id,
    duesClearedPaise,
    creditedToWithdrawablePaise: Math.max(0, input.amountPaise - duesClearedPaise),
    ledger,
    balances: deriveBalancesFromLedger(ledger),
  };
}

/**
 * Atomic, idempotent withdrawal reversal returning funds to WITHDRAWABLE with exact label "Returned to wallet".
 */
export function applyWithdrawalReversalToLedger(
  currentLedgerNewestFirst: LedgerEntry[],
  input: {
    withdrawalId: string;
    amountPaise: number;
    originalLedgerId?: string;
    nowIso?: string;
  },
): {
  alreadyReversed: boolean;
  reversalEntryId: string;
  ledger: LedgerEntry[];
  balances: WalletBalances;
} {
  const revRef = `REV-${input.withdrawalId}`;
  const existing = currentLedgerNewestFirst.find((e) => e.referenceId === revRef);
  if (existing) {
    return {
      alreadyReversed: true,
      reversalEntryId: existing.id,
      ledger: currentLedgerNewestFirst,
      balances: deriveBalancesFromLedger(currentLedgerNewestFirst),
    };
  }

  const nowIso = input.nowIso ?? new Date().toISOString();
  const revRes = appendImmutableLedgerEntry(currentLedgerNewestFirst, {
    id: `led_${input.withdrawalId}_rev`,
    createdAt: nowIso,
    type: 'REVERSAL',
    canonicalType: 'withdrawal_reversal',
    title: 'Returned to wallet',
    subtitle: `${input.withdrawalId} • Reversed to withdrawable balance`,
    bucket: 'WITHDRAWABLE',
    bucketDeltaPaise: input.amountPaise,
    overallDeltaPaise: input.amountPaise,
    status: 'REVERSED',
    referenceId: revRef,
    withdrawalId: input.withdrawalId,
    linkedEntryIds: input.originalLedgerId ? [input.originalLedgerId] : undefined,
  });

  return {
    alreadyReversed: false,
    reversalEntryId: revRes.entry.id,
    ledger: revRes.ledger,
    balances: revRes.balances,
  };
}
