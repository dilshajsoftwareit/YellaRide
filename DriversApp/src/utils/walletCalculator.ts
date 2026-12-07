import { WALLET_POLICY } from '../config/policy';
import { WalletConfig } from '../mock/wallet/types';
import { formatPaise } from './format';
import { getIndiaDayKey, getRelativeIndiaDayKey } from './istDate';

export { formatPaise };

export interface RideSettlementBreakdown {
  farePaise: number;
  commissionPct: number;
  commissionPaise: number;
  gstPct: number;
  gstOnCommissionPaise: number;
  tdsPct: number;
  tdsPaise: number;
  totalDeductionsPaise: number;
  netPaise: number;
  walletCreditPaise: number;
  walletDebitPaise: number;
}

/**
 * Pure integer-paise settlement calculator.
 * Ensures components (commission + GST + TDS + net) always sum exactly to farePaise.
 */
export function calculateRideSettlement(input: {
  farePaise: number;
  paymentMode: 'ONLINE' | 'CASH';
  config: WalletConfig;
  hasPan: boolean;
  commissionDiscountPct?: number;
}): RideSettlementBreakdown {
  const farePaise = Math.max(0, Math.round(input.farePaise));
  const discountPct = Math.max(0, input.commissionDiscountPct ?? 0);
  const commissionPct = Math.max(0, input.config.commissionPct - discountPct);
  const gstPct = input.config.gstPct;
  const tdsPct = input.hasPan ? input.config.tdsPct : input.config.noPanTdsPct;

  const commissionPaise = Math.round((farePaise * commissionPct) / 100);
  const gstOnCommissionPaise = Math.round((commissionPaise * gstPct) / 100);
  const tdsPaise = Math.round((farePaise * tdsPct) / 100);

  const totalDeductionsPaise = commissionPaise + gstOnCommissionPaise + tdsPaise;
  const netPaise = farePaise - totalDeductionsPaise;

  return {
    farePaise,
    commissionPct,
    commissionPaise,
    gstPct,
    gstOnCommissionPaise,
    tdsPct,
    tdsPaise,
    totalDeductionsPaise,
    netPaise,
    walletCreditPaise: input.paymentMode === 'ONLINE' ? netPaise : 0,
    walletDebitPaise: input.paymentMode === 'CASH' ? totalDeductionsPaise : 0,
  };
}

/** Shared two-decimal rupee input sanitiser (reused across Add Money and Withdraw). */
export function sanitizeRupeeInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx === -1) return cleaned;
  const intPart = cleaned.slice(0, dotIdx);
  const decPart = cleaned.slice(dotIdx + 1).replace(/\./g, '').slice(0, 2);
  return `${intPart}.${decPart}`;
}

/**
 * Converts a user-entered rupee string strictly into integer paise.
 * Rejects scientific notation (e.g. "1e5") or invalid formats by returning 0.
 */
export function rupeesInputToPaise(raw: string): number {
  const trimmed = raw.trim().replace(/^₹\s*/, '').replace(/,/g, '');
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) return 0;
  const [wholeStr, fracStr = ''] = trimmed.split('.');
  const whole = Number(wholeStr);
  const frac = Number(fracStr.padEnd(2, '0'));
  const paise = whole * 100 + frac;
  if (!Number.isSafeInteger(paise) || paise <= 0) return 0;
  return paise;
}

export function validateTopupAmountPaise(
  amountPaise: number,
  duesPaise: number,
  minTopupPaise = WALLET_POLICY.topupMinPaise,
  maxTopupPaise = WALLET_POLICY.topupMaxPaise,
): { valid: boolean; error?: string } {
  if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
    return { valid: false, error: 'Enter a valid amount.' };
  }
  if (amountPaise > maxTopupPaise) {
    return {
      valid: false,
      error: `Maximum ${formatPaise(maxTopupPaise)} allowed per top-up.`,
    };
  }
  const isExactDuesSettlement = duesPaise > 0 && amountPaise === duesPaise;
  if (!isExactDuesSettlement && amountPaise < minTopupPaise) {
    return {
      valid: false,
      error: `Minimum payment amount is ${formatPaise(minTopupPaise)} (or exact dues).`,
    };
  }
  return { valid: true };
}

export function getDateGroupLabel(iso: string, now = new Date()): string {
  const target = new Date(iso);
  if (Number.isNaN(target.getTime())) return 'Earlier';
  const todayKey = getIndiaDayKey(now);
  const yesterdayKey = getRelativeIndiaDayKey(1, now.getTime());
  const targetKey = getIndiaDayKey(target);
  if (targetKey === todayKey) return 'Today';
  if (targetKey === yesterdayKey) return 'Yesterday';
  return target.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats stored payment method names safely, normalizing legacy persisted NetBanking
 * records to a generic "Bank" label without breaking historical views.
 */
export function formatStoredPaymentMethodLabel(
  method?: string,
  methodLabel?: string,
): string {
  if (
    method === 'NETBANKING' ||
    (methodLabel && methodLabel.toLowerCase().includes('netbanking'))
  ) {
    return 'Bank';
  }
  return methodLabel || method || 'UPI';
}
