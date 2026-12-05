import { EarningsDeductionBar } from '../components/wallet/EarningsChart';
import {
  DisputeReason,
  LedgerEntry,
  PayoutMethod,
  WalletConfig,
  WalletRideRecord,
  WalletStateMode,
  WalletStatusTag,
  WalletTransaction,
} from '../mock/wallet/types';
import {
  getIndiaDayKey,
  getIndiaHour,
  getRelativeIndiaDayKey,
} from './istDate';

export type WalletChartPeriod = 'TODAY' | 'WEEK' | 'MONTH';
export type HistoryTab = 'ALL' | 'EARNINGS' | 'PAYMENTS' | 'WITHDRAWALS';

export interface UnifiedHistoryItem {
  id: string;
  tabCategory: Exclude<HistoryTab, 'ALL'>;
  title: string;
  subtitle: string;
  createdAt: string;
  signedAmountPaise: number;
  status: WalletStatusTag | string;
  reference: string;
  searchHaystack: string;
  ledgerEntry?: LedgerEntry;
  rideRecord?: WalletRideRecord;
  withdrawalId?: string;
  bucket?: LedgerEntry['bucket'];
  suggestedDisputeReason: DisputeReason;
}

export interface WithdrawalBlockInfo {
  code:
    | 'KYC'
    | 'FROZEN'
    | 'DUES_HARD'
    | 'NO_METHOD'
    | 'COOLING'
    | 'METHOD_BLOCKED'
    | 'DAILY_LIMIT';
  message: string;
}

/** Builds chart bars strictly matching the selected period (TODAY / WEEK / MONTH) in IST. */
export function buildPeriodChartData(
  rides: WalletRideRecord[],
  period: WalletChartPeriod,
  anchorNowMs: number,
): EarningsDeductionBar[] {
  if (period === 'TODAY') {
    const todayKey = getIndiaDayKey(anchorNowMs);
    const todayRides = rides.filter((r) => getIndiaDayKey(r.dateIso) === todayKey);
    const slots = [
      { label: '00–06', start: 0, end: 6 },
      { label: '06–12', start: 6, end: 12 },
      { label: '12–18', start: 12, end: 18 },
      { label: '18–24', start: 18, end: 24 },
    ];
    return slots.map((slot) => {
      const slotRides = todayRides.filter((r) => {
        const h = getIndiaHour(r.dateIso);
        return h >= slot.start && h < slot.end;
      });
      return {
        label: slot.label,
        earnedPaise: slotRides.reduce((s, r) => s + r.farePaise, 0),
        deductionPaise: slotRides.reduce(
          (s, r) => s + r.commissionPaise + r.gstPaise + r.tdsPaise,
          0,
        ),
      };
    });
  }

  if (period === 'MONTH') {
    const buckets = [
      { label: 'W1', startAgo: 27, endAgo: 21 },
      { label: 'W2', startAgo: 20, endAgo: 14 },
      { label: 'W3', startAgo: 13, endAgo: 7 },
      { label: 'W4', startAgo: 6, endAgo: 0 },
    ];
    return buckets.map((b) => {
      const dayKeys = new Set<string>();
      for (let d = b.endAgo; d <= b.startAgo; d += 1) {
        dayKeys.add(getRelativeIndiaDayKey(d, anchorNowMs));
      }
      const weekRides = rides.filter((r) => dayKeys.has(getIndiaDayKey(r.dateIso)));
      return {
        label: b.label,
        earnedPaise: weekRides.reduce((s, r) => s + r.farePaise, 0),
        deductionPaise: weekRides.reduce(
          (s, r) => s + r.commissionPaise + r.gstPaise + r.tdsPaise,
          0,
        ),
      };
    });
  }

  const weekIndices = [6, 5, 4, 3, 2, 1, 0];
  return weekIndices.map((daysAgo) => {
    const dayKey = getRelativeIndiaDayKey(daysAgo, anchorNowMs);
    const dayRides = rides.filter((r) => getIndiaDayKey(r.dateIso) === dayKey);
    const shortLabel = daysAgo === 0 ? 'Today' : dayKey.slice(8, 10);
    return {
      label: shortLabel,
      earnedPaise: dayRides.reduce((s, r) => s + r.farePaise, 0),
      deductionPaise: dayRides.reduce(
        (s, r) => s + r.commissionPaise + r.gstPaise + r.tdsPaise,
        0,
      ),
    };
  });
}

/** Builds a deduplicated, newest-first unified wallet history feed from rides, transactions, and ledger. */
export function buildUnifiedHistoryItems(
  ledger: LedgerEntry[],
  transactions: WalletTransaction[],
  rides: WalletRideRecord[],
  labels: {
    onlineMode: string;
    cashMode: string;
  },
): UnifiedHistoryItem[] {
  const ridesById = new Map(rides.map((r) => [r.id, r]));
  const ledgerById = new Map(ledger.map((l) => [l.id, l]));
  const consumedLedgerIds = new Set<string>();
  const items: UnifiedHistoryItem[] = [];

  for (const tx of transactions) {
    const linked = tx.linkedLedgerEntryId ? ledgerById.get(tx.linkedLedgerEntryId) : undefined;
    if (linked) consumedLedgerIds.add(linked.id);

    const isWithdrawal =
      tx.kind === 'WITHDRAWAL' ||
      tx.kind === 'FAILED_WITHDRAWAL' ||
      tx.kind === 'REVERSAL';

    items.push({
      id: `tx_${tx.id}`,
      tabCategory: isWithdrawal ? 'WITHDRAWALS' : 'PAYMENTS',
      title: tx.title,
      subtitle: `${tx.reference}${tx.utr ? ` • UTR ${tx.utr}` : ''}`,
      createdAt: tx.createdAt,
      signedAmountPaise: tx.signedAmountPaise,
      status: tx.status,
      reference: tx.reference,
      searchHaystack: `${tx.title} ${tx.reference} ${tx.orderId ?? ''} ${tx.withdrawalId ?? ''} ${tx.utr ?? ''}`.toLowerCase(),
      ledgerEntry: linked,
      withdrawalId: tx.withdrawalId,
      bucket: linked?.bucket,
      suggestedDisputeReason: isWithdrawal ? 'Failed withdrawal debited' : 'Wrong amount',
    });
  }

  for (const entry of ledger) {
    if (consumedLedgerIds.has(entry.id)) continue;
    const ride = entry.rideId ? ridesById.get(entry.rideId) : undefined;
    const isWithdrawal = entry.type === 'WITHDRAWAL' || entry.type === 'REVERSAL';
    const isEarnings =
      entry.type === 'FARE' ||
      entry.type === 'COMMISSION' ||
      entry.type === 'GST' ||
      entry.type === 'TDS' ||
      entry.type === 'CASH_DEDUCTION' ||
      entry.type === 'HOLD_RELEASED';

    const category: Exclude<HistoryTab, 'ALL'> = isWithdrawal
      ? 'WITHDRAWALS'
      : isEarnings
        ? 'EARNINGS'
        : 'PAYMENTS';

    const modeNote = ride
      ? `${ride.paymentMode === 'ONLINE' ? labels.onlineMode : labels.cashMode} • `
      : '';

    items.push({
      id: entry.id,
      tabCategory: category,
      title: entry.title,
      subtitle: `${modeNote}${entry.referenceId}`,
      createdAt: entry.createdAt,
      signedAmountPaise: entry.overallDeltaPaise,
      status: entry.status,
      reference: entry.referenceId,
      searchHaystack: `${entry.title} ${entry.subtitle} ${entry.referenceId} ${entry.rideId ?? ''} ${entry.withdrawalId ?? ''}`.toLowerCase(),
      ledgerEntry: entry,
      rideRecord: ride,
      withdrawalId: entry.withdrawalId,
      bucket: entry.bucket,
      suggestedDisputeReason: isWithdrawal
        ? 'Failed withdrawal debited'
        : entry.overallDeltaPaise < 0
          ? 'Wrong deduction'
          : 'Missing credit',
    });
  }

  items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return items;
}

export function filterWalletHistoryItems(
  items: UnifiedHistoryItem[],
  params: {
    tab: HistoryTab;
    statusFilter: string;
    bucketFilter?: string;
    dateDays: number;
    minRupees: string;
    search: string;
    anchorNowMs: number;
  },
): UnifiedHistoryItem[] {
  const q = params.search.trim().toLowerCase();
  const minPaise = params.minRupees ? Number(params.minRupees) * 100 : 0;
  const cutoff = params.dateDays > 0 ? params.anchorNowMs - params.dateDays * 86400000 : 0;

  return items.filter((item) => {
    if (params.tab !== 'ALL' && item.tabCategory !== params.tab) return false;
    if (
      params.bucketFilter &&
      params.bucketFilter !== 'ALL' &&
      item.bucket !== params.bucketFilter
    ) {
      return false;
    }
    if (params.statusFilter !== 'ALL' && item.status !== params.statusFilter) return false;
    if (cutoff > 0 && new Date(item.createdAt).getTime() < cutoff) return false;
    if (Number.isFinite(minPaise) && minPaise > 0 && Math.abs(item.signedAmountPaise) < minPaise) {
      return false;
    }
    if (q && !item.searchHaystack.includes(q)) return false;
    return true;
  });
}

/** Pure helper returning default withdrawal input string = min(500, balance in ₹). */
export function computeDefaultWithdrawalRupees(netWithdrawablePaise: number): string {
  const wholeBalanceRupees = Math.max(0, Math.floor(netWithdrawablePaise / 100));
  const defaultRupees = Math.min(500, wholeBalanceRupees);
  return String(defaultRupees);
}

export function formatCoolingTimeRemaining(
  coolingEndsAt?: string,
  nowMs = Date.now(),
): string | null {
  if (!coolingEndsAt) return null;
  const remainingMs = new Date(coolingEndsAt).getTime() - nowMs;
  if (remainingMs <= 0) return null;
  const totalMins = Math.ceil(remainingMs / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return hrs > 0 ? `${hrs}h ${mins}m remaining` : `${mins}m remaining`;
}

/** Pure helper determining exact withdrawal block reason & code. */
export function deriveWithdrawalBlockReason(input: {
  kycApproved: boolean;
  walletFrozen: boolean;
  walletMode: WalletStateMode;
  selectedMethod?: PayoutMethod;
  remainingDailyPaise: number;
  config: WalletConfig;
  t: (key: string, opts?: Record<string, unknown>) => string;
}): WithdrawalBlockInfo | null {
  if (!input.kycApproved) {
    return { code: 'KYC', message: input.t('wallet.withdraw.reasonKyc') };
  }
  if (input.walletFrozen) {
    return { code: 'FROZEN', message: input.t('wallet.withdraw.reasonFrozen') };
  }
  if (input.walletMode === 'OFFLINE_BLOCKED') {
    return { code: 'DUES_HARD', message: input.t('wallet.withdraw.reasonDuesHard') };
  }
  if (!input.selectedMethod) {
    return { code: 'NO_METHOD', message: input.t('wallet.withdraw.reasonNoMethod') };
  }
  if (input.selectedMethod.status === 'COOLING') {
    const remaining = formatCoolingTimeRemaining(input.selectedMethod.coolingEndsAt);
    return {
      code: 'COOLING',
      message: remaining
        ? input.t('wallet.withdraw.reasonCooling', { remaining })
        : input.t('wallet.withdraw.reasonCoolingGeneric'),
    };
  }
  if (input.selectedMethod.status === 'BLOCKED') {
    return {
      code: 'METHOD_BLOCKED',
      message:
        input.selectedMethod.blockReason ?? input.t('wallet.withdraw.reasonMethodBlocked'),
    };
  }
  if (input.remainingDailyPaise < input.config.withdrawalMinPaise) {
    return { code: 'DAILY_LIMIT', message: input.t('wallet.withdraw.reasonDailyLimit') };
  }
  return null;
}
