import { getIndiaDayKey, getRelativeIndiaDayKey } from '../../utils/istDate';
import { calculateRideSettlement } from '../../utils/walletCalculator';
import { DEFAULT_WALLET_CONFIG } from './config';
import {
  INITIAL_DISPUTES,
  INITIAL_TAX_DOCS,
  INITIAL_WALLET_NOTIFICATIONS,
} from './disputesAndOps';
import { INITIAL_WALLET_DRIVER } from './driver';
import { INITIAL_PAYOUT_METHODS } from './payoutMethods';
import {
  LedgerBucket,
  LedgerEntry,
  LedgerEntryType,
  WalletBalances,
  WalletRideRecord,
  WalletStatement,
  WalletStatusTag,
  WalletTransaction,
  WithdrawalRecord,
} from './types';

export interface SeededWalletDataset {
  balances: WalletBalances;
  rides: WalletRideRecord[];
  ledger: LedgerEntry[];
  transactions: WalletTransaction[];
  withdrawals: WithdrawalRecord[];
  statements: WalletStatement[];
}

const ROUTES = [
  'Madhurawada -> Vizag Airport',
  'Rushikonda -> Siripuram',
  'MVP Colony -> Dwaraka Nagar',
  'Sagar Nagar -> Maharanipeta',
  'Gajuwaka -> Railway Station',
  'Seethammadhara -> RK Beach',
  'Yendada -> Rushikonda IT Park',
  'NAD Junction -> Siripuram',
  'Gopalapatnam -> Simhachalam',
  'Pendurthi -> Asilmetta',
];

type ChronologicalEvent =
  | {
      kind: 'RIDE';
      tsMs: number;
      idx: number;
      daysBack: number;
    }
  | {
      kind: 'OP';
      tsMs: number;
      opType: 'INCENTIVE' | 'PENALTY' | 'ADJUSTMENT' | 'TOPUP';
      title: string;
      subtitle: string;
      amountPaise: number;
      ref: string;
      utr?: string;
    }
  | {
      kind: 'WITHDRAWAL';
      tsMs: number;
      id: string;
      amountPaise: number;
      status: WithdrawalRecord['status'];
      step: WithdrawalRecord['step'];
      utr?: string;
      mode: 'UPI' | 'IMPS';
      dest: string;
      pmId: string;
      failureReason?: string;
    };

export function buildSeededWalletDataset(nowMs = Date.now()): SeededWalletDataset {
  const cfg = DEFAULT_WALLET_CONFIG;
  let withdrawable = 0;
  let onHold = 0;
  let dues = 0;

  const ledgerChronological: LedgerEntry[] = [];
  const ridesChronological: WalletRideRecord[] = [];
  const transactionsChronological: WalletTransaction[] = [];
  const withdrawalsChronological: WithdrawalRecord[] = [];

  let entrySeq = 1;
  let txSeq = 1;

  const appendLedger = (params: {
    createdAt: string;
    type: LedgerEntryType;
    title: string;
    subtitle: string;
    bucket: LedgerBucket;
    bucketDeltaPaise: number;
    overallDeltaPaise: number;
    status: WalletStatusTag;
    referenceId: string;
    rideId?: string;
    withdrawalId?: string;
    linkedEntryIds?: string[];
    breakdown?: LedgerEntry['breakdown'];
  }): LedgerEntry => {
    if (params.bucket === 'WITHDRAWABLE') withdrawable += params.bucketDeltaPaise;
    if (params.bucket === 'ON_HOLD') onHold += params.bucketDeltaPaise;
    if (params.bucket === 'DUES') dues += params.bucketDeltaPaise;

    const bucketBal =
      params.bucket === 'WITHDRAWABLE'
        ? withdrawable
        : params.bucket === 'ON_HOLD'
          ? onHold
          : dues;
    const overallBal = withdrawable + onHold - dues;

    const entry: LedgerEntry = {
      id: `led_${String(entrySeq++).padStart(4, '0')}`,
      createdAt: params.createdAt,
      type: params.type,
      title: params.title,
      subtitle: params.subtitle,
      bucket: params.bucket,
      bucketDeltaPaise: params.bucketDeltaPaise,
      bucketBalanceAfterPaise: bucketBal,
      overallDeltaPaise: params.overallDeltaPaise,
      overallBalanceAfterPaise: overallBal,
      status: params.status,
      referenceId: params.referenceId,
      rideId: params.rideId,
      withdrawalId: params.withdrawalId,
      linkedEntryIds: params.linkedEntryIds,
      breakdown: params.breakdown,
      timeline: [
        { label: 'Created', timestamp: params.createdAt, state: 'done' },
        {
          label: params.status,
          timestamp: params.createdAt,
          state:
            params.status === 'FAILED'
              ? 'danger'
              : params.status === 'PENDING' || params.status === 'PROCESSING'
                ? 'active'
                : 'done',
        },
      ],
    };
    ledgerChronological.push(entry);
    return entry;
  };

  const events: ChronologicalEvent[] = [];

  const monthOffsetsDays = [
    55, 52, 49, 46, 44, 41, 38, 35,
    30, 28, 26, 24, 22, 20, 18, 16, 14, 12,
    10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 1, 0, 0, 0,
  ];

  monthOffsetsDays.forEach((daysBack, idx) => {
    const rideHoursOffset = idx >= 29 ? (idx - 28) * 2 : 10;
    const tsMs = nowMs - daysBack * 86400000 - rideHoursOffset * 3600000;
    events.push({ kind: 'RIDE', tsMs, idx, daysBack });
  });

  events.push(
    {
      kind: 'OP',
      tsMs: nowMs - 9 * 86400000 - 3600000,
      opType: 'INCENTIVE',
      title: 'Peak-Hour Streak Bonus',
      subtitle: '5 morning rides completed',
      amountPaise: 25000,
      ref: 'INC-2026-1109',
    },
    {
      kind: 'OP',
      tsMs: nowMs - 7 * 86400000 - 3600000,
      opType: 'PENALTY',
      title: 'Late Cancellation Fee',
      subtitle: 'Ride RD-1014 cancelled post-arrival',
      amountPaise: -5000,
      ref: 'PEN-7712',
    },
    {
      kind: 'OP',
      tsMs: nowMs - 6 * 86400000 - 3600000,
      opType: 'ADJUSTMENT',
      title: 'Toll Reimbursement Credit',
      subtitle: 'NH-16 toll verified by Ops',
      amountPaise: 12000,
      ref: 'ADJ-3310',
    },
    {
      kind: 'OP',
      tsMs: nowMs - 5 * 86400000 - 3600000,
      opType: 'TOPUP',
      title: 'UPI Top-up / Dues Payment',
      subtitle: 'Order ORD-8801 via GPay',
      amountPaise: 20000,
      ref: 'ORD-8801',
      utr: '631209881201',
    },
    {
      kind: 'WITHDRAWAL',
      tsMs: nowMs - 15 * 86400000,
      id: 'WD-9001',
      amountPaise: 150000,
      status: 'SUCCESS',
      step: 'SUCCESS',
      utr: '633219401122',
      mode: 'UPI',
      dest: 'ramesh.driver@okaxis',
      pmId: 'pm_upi_1',
    },
    {
      kind: 'WITHDRAWAL',
      tsMs: nowMs - 10 * 86400000,
      id: 'WD-9002',
      amountPaise: 80000,
      status: 'SUCCESS',
      step: 'SUCCESS',
      utr: '633219409911',
      mode: 'UPI',
      dest: 'ramesh.driver@okaxis',
      pmId: 'pm_upi_1',
    },
    {
      kind: 'WITHDRAWAL',
      tsMs: nowMs - 6 * 86400000,
      id: 'WD-9003',
      amountPaise: 120000,
      status: 'FAILED',
      step: 'FAILED',
      mode: 'IMPS',
      dest: 'HDFC ••••4821',
      pmId: 'pm_bank_2',
      failureReason: 'Beneficiary bank IMPS gateway timeout (NPCI E403).',
    },
    {
      kind: 'WITHDRAWAL',
      tsMs: nowMs - 4 * 86400000,
      id: 'WD-9004',
      amountPaise: 120000,
      status: 'REVERSED',
      step: 'REVERSED',
      utr: '633219450012',
      mode: 'UPI',
      dest: 'ramesh.driver@okaxis',
      pmId: 'pm_upi_1',
      failureReason: 'Bank returned funds post-settlement; amount restored to Withdrawable.',
    },
    {
      kind: 'WITHDRAWAL',
      tsMs: nowMs - 1 * 86400000 - 3 * 3600000,
      id: 'WD-9005',
      amountPaise: 50000,
      status: 'PROCESSING',
      step: 'PROCESSING',
      utr: '633219498801',
      mode: 'UPI',
      dest: 'ramesh.driver@okaxis',
      pmId: 'pm_upi_1',
    },
    {
      kind: 'WITHDRAWAL',
      tsMs: nowMs - 3600000,
      id: 'WD-9006',
      amountPaise: 40000,
      status: 'PENDING',
      step: 'SUBMITTED',
      mode: 'UPI',
      dest: 'ramesh.driver@okaxis',
      pmId: 'pm_upi_1',
    },
  );

  events.sort((a, b) => a.tsMs - b.tsMs);

  events.forEach((ev) => {
    const ts = new Date(ev.tsMs).toISOString();

    if (ev.kind === 'RIDE') {
      const { idx, daysBack } = ev;
      const rideId = `RD-${1001 + idx}`;
      const routeShort = ROUTES[idx % ROUTES.length];
      const isCash = idx % 3 === 2;
      const paymentMode: 'ONLINE' | 'CASH' = isCash ? 'CASH' : 'ONLINE';
      const farePaise = (240 + ((idx * 55) % 540)) * 100;
      const settlement = calculateRideSettlement({
        farePaise,
        paymentMode,
        config: cfg,
        hasPan: true,
      });

      const relatedLedgerIds: string[] = [];
      const isRecentOnHold = !isCash && daysBack === 0 && idx >= 30;
      const targetBucket: LedgerBucket = isRecentOnHold ? 'ON_HOLD' : 'WITHDRAWABLE';

      if (!isCash) {
        const f = appendLedger({
          createdAt: ts,
          type: 'FARE',
          title: `Ride Fare • ${routeShort}`,
          subtitle: `${rideId} • Online UPI`,
          bucket: targetBucket,
          bucketDeltaPaise: settlement.farePaise,
          overallDeltaPaise: settlement.farePaise,
          status: isRecentOnHold ? 'ON_HOLD' : 'SUCCESS',
          referenceId: rideId,
          rideId,
          breakdown: {
            farePaise: settlement.farePaise,
            commissionPct: settlement.commissionPct,
            commissionPaise: settlement.commissionPaise,
            gstPct: settlement.gstPct,
            gstPaise: settlement.gstOnCommissionPaise,
            tdsPct: settlement.tdsPct,
            tdsPaise: settlement.tdsPaise,
            netPaise: settlement.netPaise,
          },
        });
        const c = appendLedger({
          createdAt: ts,
          type: 'COMMISSION',
          title: `Platform Commission (${settlement.commissionPct}%)`,
          subtitle: `${rideId} • Fee`,
          bucket: targetBucket,
          bucketDeltaPaise: -settlement.commissionPaise,
          overallDeltaPaise: -settlement.commissionPaise,
          status: 'SUCCESS',
          referenceId: `${rideId}-COM`,
          rideId,
        });
        const g = appendLedger({
          createdAt: ts,
          type: 'GST',
          title: `GST on Commission (${settlement.gstPct}%)`,
          subtitle: `${rideId} • CGST+SGST`,
          bucket: targetBucket,
          bucketDeltaPaise: -settlement.gstOnCommissionPaise,
          overallDeltaPaise: -settlement.gstOnCommissionPaise,
          status: 'SUCCESS',
          referenceId: `${rideId}-GST`,
          rideId,
        });
        const t = appendLedger({
          createdAt: ts,
          type: 'TDS',
          title: `TDS Sec 194-O (${settlement.tdsPct}%)`,
          subtitle: `${rideId} • Tax deducted`,
          bucket: targetBucket,
          bucketDeltaPaise: -settlement.tdsPaise,
          overallDeltaPaise: -settlement.tdsPaise,
          status: 'SUCCESS',
          referenceId: `${rideId}-TDS`,
          rideId,
        });
        relatedLedgerIds.push(f.id, c.id, g.id, t.id);

        if (idx === 25 || idx === 28) {
          const holdOut = appendLedger({
            createdAt: ts,
            type: 'HOLD_RELEASED',
            title: `Hold Released • ${rideId}`,
            subtitle: '24h safety hold cleared to Withdrawable',
            bucket: 'ON_HOLD',
            bucketDeltaPaise: 0,
            overallDeltaPaise: 0,
            status: 'RELEASED',
            referenceId: `HLD-${rideId}`,
            rideId,
          });
          relatedLedgerIds.push(holdOut.id);
        }
      } else {
        const debit = settlement.walletDebitPaise;
        const fromWallet = Math.min(withdrawable, debit);
        const shortfall = debit - fromWallet;
        if (fromWallet > 0) {
          const cd = appendLedger({
            createdAt: ts,
            type: 'CASH_DEDUCTION',
            title: `Cash Ride Fee • ${routeShort}`,
            subtitle: `${rideId} • Comm + GST + TDS`,
            bucket: 'WITHDRAWABLE',
            bucketDeltaPaise: -fromWallet,
            overallDeltaPaise: -fromWallet,
            status: 'SUCCESS',
            referenceId: `${rideId}-CSH`,
            rideId,
            breakdown: {
              farePaise: settlement.farePaise,
              commissionPct: settlement.commissionPct,
              commissionPaise: settlement.commissionPaise,
              gstPct: settlement.gstPct,
              gstPaise: settlement.gstOnCommissionPaise,
              tdsPct: settlement.tdsPct,
              tdsPaise: settlement.tdsPaise,
              netPaise: settlement.netPaise,
            },
          });
          relatedLedgerIds.push(cd.id);
        }
        if (shortfall > 0 || idx === 29) {
          const actualShortfall = shortfall > 0 ? shortfall : 8500;
          const dc = appendLedger({
            createdAt: ts,
            type: 'DUES_CREATED',
            title: `Dues Created • ${rideId}`,
            subtitle: 'Cash trip commission shortfall',
            bucket: 'DUES',
            bucketDeltaPaise: actualShortfall,
            overallDeltaPaise: -actualShortfall,
            status: 'PENDING',
            referenceId: `DUE-${rideId}`,
            rideId,
          });
          relatedLedgerIds.push(dc.id);
        }
      }

      ridesChronological.push({
        id: rideId,
        dateIso: ts,
        routeShort,
        paymentMode,
        farePaise,
        commissionPct: settlement.commissionPct,
        commissionPaise: settlement.commissionPaise,
        gstPct: settlement.gstPct,
        gstPaise: settlement.gstOnCommissionPaise,
        tdsPct: settlement.tdsPct,
        tdsPaise: settlement.tdsPaise,
        netEffectPaise: isCash ? -settlement.walletDebitPaise : settlement.netPaise,
        holdStatus: isCash ? 'NOT_APPLICABLE' : isRecentOnHold ? 'ON_HOLD' : 'RELEASED',
        holdReleaseAt: isRecentOnHold
          ? new Date(ev.tsMs + 24 * 3600000).toISOString()
          : undefined,
        relatedLedgerIds,
      });
    } else if (ev.kind === 'OP') {
      const entry = appendLedger({
        createdAt: ts,
        type: ev.opType,
        title: ev.title,
        subtitle: ev.subtitle,
        bucket: 'WITHDRAWABLE',
        bucketDeltaPaise: ev.amountPaise,
        overallDeltaPaise: ev.amountPaise,
        status: 'SUCCESS',
        referenceId: ev.ref,
      });

      if (ev.opType === 'TOPUP') {
        transactionsChronological.push({
          id: `tx_${txSeq++}`,
          kind: 'TOPUP',
          title: 'Wallet Top-up (UPI)',
          signedAmountPaise: ev.amountPaise,
          status: 'SUCCESS',
          createdAt: ts,
          reference: ev.ref,
          orderId: ev.ref,
          utr: ev.utr,
          linkedLedgerEntryId: entry.id,
        });
        if (dues > 0) {
          const clearAmt = Math.min(dues, ev.amountPaise);
          const dDebit = appendLedger({
            createdAt: ts,
            type: 'CASH_DEDUCTION',
            title: `Dues Offset via ${ev.ref}`,
            subtitle: 'Cleared from top-up',
            bucket: 'WITHDRAWABLE',
            bucketDeltaPaise: -clearAmt,
            overallDeltaPaise: -clearAmt,
            status: 'SUCCESS',
            referenceId: `PAY-${ev.ref}`,
            linkedEntryIds: [entry.id],
          });
          const dClear = appendLedger({
            createdAt: ts,
            type: 'DUES_CLEARED',
            title: 'Dues Cleared from Top-up',
            subtitle: `Auto-offset against ${ev.ref}`,
            bucket: 'DUES',
            bucketDeltaPaise: -clearAmt,
            overallDeltaPaise: clearAmt,
            status: 'SUCCESS',
            referenceId: `CLR-${ev.ref}`,
            linkedEntryIds: [entry.id, dDebit.id],
          });
          transactionsChronological.push({
            id: `tx_${txSeq++}`,
            kind: 'DUES_PAYMENT',
            title: 'Dues Settlement',
            signedAmountPaise: clearAmt,
            status: 'SUCCESS',
            createdAt: ts,
            reference: `CLR-${ev.ref}`,
            orderId: ev.ref,
            linkedLedgerEntryId: dClear.id,
          });
        }
      }
    } else if (ev.kind === 'WITHDRAWAL') {
      const linkedIds: string[] = [];
      const wdLed = appendLedger({
        createdAt: ts,
        type: 'WITHDRAWAL',
        title: `Withdrawal to ${ev.dest}`,
        subtitle: `${ev.id} • ${ev.mode}`,
        bucket: 'WITHDRAWABLE',
        bucketDeltaPaise: -ev.amountPaise,
        overallDeltaPaise: -ev.amountPaise,
        status: ev.status === 'FAILED' ? 'FAILED' : ev.status === 'REVERSED' ? 'REVERSED' : ev.status,
        referenceId: ev.id,
        withdrawalId: ev.id,
      });
      linkedIds.push(wdLed.id);

      transactionsChronological.push({
        id: `tx_${txSeq++}`,
        kind: ev.status === 'FAILED' ? 'FAILED_WITHDRAWAL' : 'WITHDRAWAL',
        title: ev.status === 'FAILED' ? `Failed Withdrawal (${ev.dest})` : `Withdrawal to ${ev.dest}`,
        signedAmountPaise: -ev.amountPaise,
        status: ev.status,
        createdAt: ts,
        reference: ev.id,
        withdrawalId: ev.id,
        utr: ev.utr,
        linkedLedgerEntryId: wdLed.id,
      });

      if (ev.status === 'FAILED' || ev.status === 'REVERSED') {
        const revTs = new Date(ev.tsMs + 1800000).toISOString();
        const revLed = appendLedger({
          createdAt: revTs,
          type: 'REVERSAL',
          title: `Reversal for ${ev.id}`,
          subtitle: ev.failureReason ?? 'Returned to Withdrawable balance',
          bucket: 'WITHDRAWABLE',
          bucketDeltaPaise: ev.amountPaise,
          overallDeltaPaise: ev.amountPaise,
          status: 'REVERSED',
          referenceId: `REV-${ev.id}`,
          withdrawalId: ev.id,
          linkedEntryIds: [wdLed.id],
        });
        linkedIds.push(revLed.id);
        transactionsChronological.push({
          id: `tx_${txSeq++}`,
          kind: 'REVERSAL',
          title: `Reversal • ${ev.id}`,
          signedAmountPaise: ev.amountPaise,
          status: 'REVERSED',
          createdAt: revTs,
          reference: `REV-${ev.id}`,
          withdrawalId: ev.id,
          utr: ev.utr,
          linkedLedgerEntryId: revLed.id,
        });
      }

      withdrawalsChronological.push({
        id: ev.id,
        amountPaise: ev.amountPaise,
        payoutMethodId: ev.pmId,
        destinationLabel: ev.dest,
        mode: ev.mode,
        status: ev.status,
        step: ev.step,
        utr: ev.utr,
        etaText:
          ev.status === 'SUCCESS'
            ? 'Completed'
            : ev.status === 'PROCESSING'
              ? 'Confirming with bank (up to 30 mins)'
              : ev.status === 'PENDING'
                ? 'Queued for payout batch'
                : 'Returned to wallet',
        failureReason: ev.failureReason,
        reversedAmountPaise:
          ev.status === 'REVERSED' || ev.status === 'FAILED' ? ev.amountPaise : undefined,
        createdAt: ts,
        updatedAt: ts,
        linkedLedgerIds: linkedIds,
      });
    }
  });

  // Additional transactions to ensure >=15 transactions across all statuses
  const extraTxs: WalletTransaction[] = [
    {
      id: `tx_${txSeq++}`,
      kind: 'TOPUP',
      title: 'Dues Payment via PhonePe',
      signedAmountPaise: 30000,
      status: 'PENDING',
      createdAt: new Date(nowMs - 1800000).toISOString(),
      reference: 'ORD-8890',
      orderId: 'ORD-8890',
    },
    {
      id: `tx_${txSeq++}`,
      kind: 'TOPUP',
      title: 'Add Money (Card)',
      signedAmountPaise: 50000,
      status: 'FAILED',
      createdAt: new Date(nowMs - 2 * 86400000).toISOString(),
      reference: 'ORD-8812',
      orderId: 'ORD-8812',
    },
    {
      id: `tx_${txSeq++}`,
      kind: 'DUES_PAYMENT',
      title: 'Dues Payment (UPI)',
      signedAmountPaise: 15000,
      status: 'EXPIRED',
      createdAt: new Date(nowMs - 3 * 86400000).toISOString(),
      reference: 'ORD-8790',
      orderId: 'ORD-8790',
    },
    {
      id: `tx_${txSeq++}`,
      kind: 'REFUND',
      title: 'Toll Fee Refund',
      signedAmountPaise: 8500,
      status: 'SUCCESS',
      createdAt: new Date(nowMs - 7 * 86400000).toISOString(),
      reference: 'REF-5510',
      utr: '633100124412',
    },
    {
      id: `tx_${txSeq++}`,
      kind: 'TOPUP',
      title: 'Dues Payment (UPI)',
      signedAmountPaise: 25000,
      status: 'PROCESSING',
      createdAt: new Date(nowMs - 3600000 * 4).toISOString(),
      reference: 'ORD-8877',
      orderId: 'ORD-8877',
    },
    {
      id: `tx_${txSeq++}`,
      kind: 'REFUND',
      title: 'Dispute Refund • DSP-4002',
      signedAmountPaise: 11000,
      status: 'SUCCESS',
      createdAt: new Date(nowMs - 14 * 86400000).toISOString(),
      reference: 'REF-5499',
      utr: '633000124400',
    },
  ];
  transactionsChronological.push(...extraTxs);

  const buildStatement = (
    id: string,
    periodKey: string,
    label: string,
    startDaysAgo: number,
    endDaysAgo: number,
  ): WalletStatement => {
    const startDate = getRelativeIndiaDayKey(startDaysAgo, nowMs);
    const endDate = getRelativeIndiaDayKey(endDaysAgo, nowMs);
    const periodEntries = ledgerChronological.filter((e) => {
      const d = getIndiaDayKey(e.createdAt);
      return d >= startDate && d <= endDate;
    });
    const opening =
      periodEntries.length > 0
        ? periodEntries[0].overallBalanceAfterPaise - periodEntries[0].overallDeltaPaise
        : 0;
    const credits = periodEntries.reduce(
      (s, e) => s + (e.overallDeltaPaise > 0 ? e.overallDeltaPaise : 0),
      0,
    );
    const debits = periodEntries.reduce(
      (s, e) => s + (e.overallDeltaPaise < 0 ? -e.overallDeltaPaise : 0),
      0,
    );
    const closing =
      periodEntries.length > 0
        ? periodEntries[periodEntries.length - 1].overallBalanceAfterPaise
        : opening;
    const totalGstPaise = periodEntries
      .filter((e) => e.type === 'GST')
      .reduce((s, e) => s + Math.abs(e.overallDeltaPaise), 0);
    const totalTdsPaise = periodEntries
      .filter((e) => e.type === 'TDS')
      .reduce((s, e) => s + Math.abs(e.overallDeltaPaise), 0);
    const rideCount = ridesChronological.filter((r) => {
      const d = getIndiaDayKey(r.dateIso);
      return d >= startDate && d <= endDate;
    }).length;

    return {
      id,
      periodKey,
      label,
      startDate,
      endDate,
      openingBalancePaise: opening,
      totalCreditsPaise: credits,
      totalDebitsPaise: debits,
      closingBalancePaise: closing,
      reconciled: opening + credits - debits === closing,
      totalGstPaise,
      totalTdsPaise,
      rideCount,
    };
  };

  const statements: WalletStatement[] = [
    buildStatement('stm_this_month', 'THIS_MONTH', 'This Month (Last 11 Days)', 11, 0),
    buildStatement('stm_last_month', 'LAST_MONTH', 'Last Month (31–12 Days Ago)', 31, 12),
    buildStatement('stm_prev_month', 'PREV_MONTH', 'Earlier Period (60–32 Days Ago)', 60, 32),
  ];

  return {
    balances: {
      withdrawablePaise: withdrawable,
      onHoldPaise: onHold,
      duesPaise: dues,
    },
    rides: [...ridesChronological].reverse(),
    ledger: [...ledgerChronological].reverse(),
    transactions: [...transactionsChronological].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    ),
    withdrawals: [...withdrawalsChronological].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    ),
    statements,
  };
}

export const STATIC_WALLET_SEEDS = {
  driver: INITIAL_WALLET_DRIVER,
  config: DEFAULT_WALLET_CONFIG,
  payoutMethods: INITIAL_PAYOUT_METHODS,
  disputes: INITIAL_DISPUTES,
  taxDocs: INITIAL_TAX_DOCS,
  notifications: INITIAL_WALLET_NOTIFICATIONS,
};
