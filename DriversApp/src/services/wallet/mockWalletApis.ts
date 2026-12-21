import { isDemoMode, SECURITY_POLICY } from '../../config/policy';
import {
  DisputeTicket,
  PaymentOrder,
  PayoutMethod,
  WalletNotificationItem,
  WithdrawalStepStatus,
} from '../../mock/wallet/types';
import { fuzzyNameMatch } from '../../utils/kycStateMachine';
import { buildUpiPaymentUri } from '../../utils/qrGenerator';
import {
  AuthorizationApi,
  CreateDisputeInput,
  CreatePaymentOrderInput,
  DisputeApi,
  OtpChallengeResult,
  OtpVerifyResult,
  PaymentProviderApi,
  PayoutApi,
  PinVerifyResult,
  VerifyAddPayoutMethodInput,
  WalletApi,
  WalletAuthPurpose,
} from './apiTypes';
import {
  fingerprintBankAccount,
  generateEphemeralOtp,
  hashWalletPin,
  isValidWalletPinFormat,
  loadStoredWalletPinHash,
  saveStoredWalletPinHash,
} from './pinSecurity';
import {
  deriveBalancesFromLedger,
  releaseMaturedHolds,
  settleRide,
} from './walletEngine';

const OTP_COOLDOWN_MS = 30_000;
const OTP_TTL_MS = 5 * 60_000;
const AUTH_LOCKOUT_MS = SECURITY_POLICY.pinLockoutMs;
const MAX_AUTH_ATTEMPTS = SECURITY_POLICY.maxRidePinAttempts;

interface StoredOtpChallenge {
  challengeId: string;
  driverId: string;
  purpose: WalletAuthPurpose;
  code: string;
  createdAtMs: number;
  expiresAtMs: number;
  attempts: number;
  lockedUntilMs: number | null;
  verified: boolean;
}

export function createMockAuthorizationApi(): AuthorizationApi {
  const challenges = new Map<string, StoredOtpChallenge>();
  const lastIssuedByDriverPurpose = new Map<string, StoredOtpChallenge>();
  const pinFailures = new Map<string, { attempts: number; lockedUntilMs: number | null }>();
  let seq = 0;

  return {
    async requestOtp({ driverId, purpose, nowMs = Date.now() }): Promise<OtpChallengeResult> {
      const key = `${driverId}::${purpose}`;
      const prev = lastIssuedByDriverPurpose.get(key);
      if (prev && nowMs - prev.createdAtMs < OTP_COOLDOWN_MS && !prev.verified) {
        const remaining = Math.ceil((OTP_COOLDOWN_MS - (nowMs - prev.createdAtMs)) / 1000);
        throw new Error(`Please wait ${remaining}s before requesting another OTP.`);
      }

      seq += 1;
      const challengeId = `otp_${nowMs}_${seq}`;
      const code = generateEphemeralOtp(6);
      const record: StoredOtpChallenge = {
        challengeId,
        driverId,
        purpose,
        code,
        createdAtMs: nowMs,
        expiresAtMs: nowMs + OTP_TTL_MS,
        attempts: 0,
        lockedUntilMs: null,
        verified: false,
      };
      challenges.set(challengeId, record);
      lastIssuedByDriverPurpose.set(key, record);

      return {
        challengeId,
        cooldownSeconds: OTP_COOLDOWN_MS / 1000,
        expiresAtMs: record.expiresAtMs,
        ...(isDemoMode() ? { devOtpPreview: code } : {}),
      };
    },

    async verifyOtp({ challengeId, otp, nowMs = Date.now() }): Promise<OtpVerifyResult> {
      const ch = challenges.get(challengeId);
      if (!ch) {
        return {
          verified: false,
          attemptsRemaining: 0,
          lockedUntilMs: null,
          reason: 'OTP session not found. Request a new code.',
        };
      }
      if (ch.lockedUntilMs && nowMs < ch.lockedUntilMs) {
        return {
          verified: false,
          attemptsRemaining: 0,
          lockedUntilMs: ch.lockedUntilMs,
          reason: 'Too many wrong OTP attempts. Wait 5 minutes before retrying.',
        };
      }
      if (nowMs > ch.expiresAtMs) {
        return {
          verified: false,
          attemptsRemaining: 0,
          lockedUntilMs: null,
          reason: 'OTP expired. Request a new 6-digit code.',
        };
      }
      if (otp.trim() === ch.code) {
        ch.verified = true;
        return {
          verified: true,
          attemptsRemaining: MAX_AUTH_ATTEMPTS - ch.attempts,
          lockedUntilMs: null,
        };
      }

      ch.attempts += 1;
      if (ch.attempts >= MAX_AUTH_ATTEMPTS) {
        ch.lockedUntilMs = nowMs + AUTH_LOCKOUT_MS;
        return {
          verified: false,
          attemptsRemaining: 0,
          lockedUntilMs: ch.lockedUntilMs,
          reason: 'Too many wrong OTP attempts. Wait 5 minutes before retrying.',
        };
      }

      return {
        verified: false,
        attemptsRemaining: MAX_AUTH_ATTEMPTS - ch.attempts,
        lockedUntilMs: null,
        reason: `Invalid OTP (${MAX_AUTH_ATTEMPTS - ch.attempts} attempts remaining).`,
      };
    },

    async hasWalletPin(driverId) {
      const stored = await loadStoredWalletPinHash(driverId);
      return Boolean(stored);
    },

    async createWalletPin(driverId, pin) {
      if (!isValidWalletPinFormat(pin)) {
        throw new Error('Wallet PIN must be 4 numeric digits.');
      }
      const existing = await loadStoredWalletPinHash(driverId);
      if (existing) {
        throw new Error('Wallet PIN already configured. Use Change PIN instead.');
      }
      await saveStoredWalletPinHash(driverId, pin.trim());
    },

    async changeWalletPin(driverId, currentPin, newPin) {
      if (!isValidWalletPinFormat(newPin)) {
        return { ok: false, reason: 'New Wallet PIN must be 4 numeric digits.' };
      }
      const verify = await this.verifyWalletPin(driverId, currentPin);
      if (!verify.verified) {
        return { ok: false, reason: verify.reason ?? 'Current Wallet PIN is incorrect.' };
      }
      if (currentPin.trim() === newPin.trim()) {
        return { ok: false, reason: 'New PIN must differ from current PIN.' };
      }
      await saveStoredWalletPinHash(driverId, newPin.trim());
      pinFailures.delete(driverId);
      return { ok: true };
    },

    async resetWalletPin({ driverId, challengeId, otp, newPin, nowMs = Date.now() }) {
      if (!isValidWalletPinFormat(newPin)) {
        return { ok: false, reason: 'Wallet PIN must be 4 numeric digits.' };
      }
      const otpCheck = await this.verifyOtp({ challengeId, otp, nowMs });
      if (!otpCheck.verified) {
        return { ok: false, reason: otpCheck.reason ?? 'OTP verification failed.' };
      }
      await saveStoredWalletPinHash(driverId, newPin.trim());
      pinFailures.delete(driverId);
      return { ok: true };
    },

    async verifyWalletPin(driverId, pin, nowMs = Date.now()): Promise<PinVerifyResult> {
      const storedHash = await loadStoredWalletPinHash(driverId);
      if (!storedHash) {
        return {
          verified: false,
          pinConfigured: false,
          attemptsRemaining: MAX_AUTH_ATTEMPTS,
          lockedUntilMs: null,
          reason: 'Wallet PIN is not set up yet. Create a 4-digit PIN first.',
        };
      }

      const failState = pinFailures.get(driverId) ?? { attempts: 0, lockedUntilMs: null };
      if (failState.lockedUntilMs && nowMs < failState.lockedUntilMs) {
        return {
          verified: false,
          pinConfigured: true,
          attemptsRemaining: 0,
          lockedUntilMs: failState.lockedUntilMs,
          reason: 'Wallet PIN locked after 3 failed attempts. Use Forgot PIN or wait 5 minutes.',
        };
      }
      if (failState.lockedUntilMs && nowMs >= failState.lockedUntilMs) {
        failState.attempts = 0;
        failState.lockedUntilMs = null;
      }

      const candidateHash = hashWalletPin(driverId, pin.trim());
      if (candidateHash === storedHash) {
        pinFailures.delete(driverId);
        return {
          verified: true,
          pinConfigured: true,
          attemptsRemaining: MAX_AUTH_ATTEMPTS,
          lockedUntilMs: null,
        };
      }

      failState.attempts += 1;
      if (failState.attempts >= MAX_AUTH_ATTEMPTS) {
        failState.lockedUntilMs = nowMs + AUTH_LOCKOUT_MS;
        pinFailures.set(driverId, failState);
        return {
          verified: false,
          pinConfigured: true,
          attemptsRemaining: 0,
          lockedUntilMs: failState.lockedUntilMs,
          reason: 'Too many wrong Wallet PIN attempts. Locked for 5 minutes or reset via OTP.',
        };
      }

      pinFailures.set(driverId, failState);
      return {
        verified: false,
        pinConfigured: true,
        attemptsRemaining: MAX_AUTH_ATTEMPTS - failState.attempts,
        lockedUntilMs: null,
        reason: `Incorrect Wallet PIN (${MAX_AUTH_ATTEMPTS - failState.attempts} attempts remaining).`,
      };
    },

    resetForTests() {
      challenges.clear();
      lastIssuedByDriverPurpose.clear();
      pinFailures.clear();
    },
  };
}

export function createMockPaymentProviderApi(): PaymentProviderApi {
  const orders = new Map<string, PaymentOrder>();
  let orderSeq = 0;

  return {
    async createOrder(input: CreatePaymentOrderInput) {
      const existingActive = Array.from(orders.values()).find(
        (o) =>
          o.referenceId === input.referenceId &&
          o.purpose === input.purpose &&
          (o.state === 'CREATED' || o.state === 'PENDING' || (o.purpose === 'RIDE_PAYMENT' && o.state === 'SUCCESS')),
      );
      if (existingActive) {
        return { order: { ...existingActive }, reused: true };
      }

      // Top-up retries retain the existing contract; ride QR retries always receive a new order ID
      // so a previously cancelled QR cannot settle a later collection attempt.
      const prevRetryable = Array.from(orders.values()).find(
        (o) =>
          o.referenceId === input.referenceId &&
          o.purpose === input.purpose && input.purpose === 'WALLET_TOPUP' &&
          (o.state === 'FAILED' || o.state === 'EXPIRED'),
      );

      const nowMs = input.nowMs ?? Date.now();
      const nowIso = new Date(nowMs).toISOString();
      let newOrderId: string;
      do {
        orderSeq += 1;
        newOrderId = `ORD-${nowMs.toString().slice(-5)}-${String(orderSeq).padStart(3, '0')}`;
      } while (orders.has(newOrderId));
      const orderId = prevRetryable?.orderId ?? newOrderId;
      const cleanToken = orderId.toLowerCase().replace(/[^a-z0-9]/g, '');
      const merchantVpa =
        input.purpose === 'RIDE_PAYMENT'
          ? `yellaride.${cleanToken}@okaxis`
          : 'yellaride.wallet@okaxis';
      const upiUri =
        input.method === 'UPI'
          ? buildUpiPaymentUri({
              pa: merchantVpa,
              am: Number((input.amountPaise / 100).toFixed(2)),
              tn: orderId,
              pn: input.payeeName ?? 'YellaRide Collections',
            })
          : undefined;

      const order: PaymentOrder = {
        orderId,
        purpose: input.purpose,
        referenceId: input.referenceId,
        amountPaise: input.amountPaise,
        method: input.method,
        methodLabel: input.methodLabel,
        state: 'PENDING',
        merchantVpa,
        upiUri,
        payeeName: input.payeeName ?? 'YellaRide Collections',
        duesClearedPaise: 0,
        creditedToWithdrawablePaise: 0,
        failureReason: undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      orders.set(orderId, order);
      return { order: { ...order }, reused: Boolean(prevRetryable) };
    },

    async checkOrderStatus(orderId, simulatedOutcome, nowMs = Date.now()) {
      const existing = orders.get(orderId);
      if (!existing) {
        throw new Error(`Payment order ${orderId} not found.`);
      }
      if (
        existing.state === 'SUCCESS' ||
        existing.state === 'FAILED' ||
        existing.state === 'EXPIRED'
      ) {
        return { ...existing };
      }

      // Only simulated/demo calls pass simulatedOutcome; in production webhook updates state.
      if (simulatedOutcome && isDemoMode()) {
        return this.applyWebhookEvent(orderId, simulatedOutcome, undefined, nowMs);
      }

      if (existing.purpose === 'RIDE_PAYMENT' && nowMs - new Date(existing.createdAt).getTime() >= 5 * 60 * 1000) {
        return this.applyWebhookEvent(orderId, 'EXPIRED', 'QR expired', nowMs);
      }
      if (existing.purpose === 'RIDE_PAYMENT') return { ...existing };
      // Default gateway poll: after brief processing delay (> 500ms) settles SUCCESS for mock ride/topup checks
      const ageMs = nowMs - new Date(existing.createdAt).getTime();
      if (ageMs >= 500) {
        return this.applyWebhookEvent(orderId, 'SUCCESS', undefined, nowMs);
      }
      return { ...existing };
    },

    async applyWebhookEvent(orderId, outcome, failureReason, nowMs = Date.now()) {
      const existing = orders.get(orderId);
      if (!existing) {
        throw new Error(`Payment order ${orderId} not found.`);
      }
      // Terminal ride orders cannot be revived by a delayed event. Reattempts use new IDs.
      if (existing.purpose === 'RIDE_PAYMENT' && (existing.state === 'FAILED' || existing.state === 'EXPIRED')) return { ...existing };
      // Idempotent webhook handling. A late demo success cannot revive an expired QR.
      if (existing.purpose === 'RIDE_PAYMENT' && outcome === 'SUCCESS' && (existing.state === 'EXPIRED' || nowMs - new Date(existing.createdAt).getTime() >= 5 * 60 * 1000) && existing.state !== 'SUCCESS') {
        outcome = 'EXPIRED';
      }
      if (existing.state === 'SUCCESS') {
        return { ...existing };
      }
      const next: PaymentOrder = {
        ...existing,
        state: outcome,
        failureReason:
          outcome === 'SUCCESS'
            ? undefined
            : failureReason ??
              (outcome === 'EXPIRED'
                ? 'Payment window timed out (5 min).'
                : 'Payment was declined by issuer/UPI app.'),
        updatedAt: new Date(nowMs).toISOString(),
      };
      orders.set(orderId, next);
      return { ...next };
    },

    async cancelRideOrder(referenceId) {
      const matching = Array.from(orders.values()).filter(
        order => order.purpose === 'RIDE_PAYMENT' && order.referenceId === referenceId,
      );
      const paid = matching.find(order => order.state === 'SUCCESS');
      if (paid) return { ...paid };
      // All reads/writes occur before any await: cancellation and mock settlement are atomic.
      const pending = matching.find(order => order.state === 'PENDING' || order.state === 'CREATED');
      if (!pending) return undefined;
      const cancelled: PaymentOrder = {
        ...pending,
        state: 'EXPIRED',
        failureReason: 'PAYMENT_METHOD_CHANGED',
        updatedAt: new Date().toISOString(),
      };
      orders.set(cancelled.orderId, cancelled);
      return { ...cancelled };
    },

    getOrder(orderId) {
      const found = orders.get(orderId);
      return found ? { ...found } : undefined;
    },

    findOrderByReference(referenceId) {
      const all = Array.from(orders.values()).reverse();
      const found = all.find((o) => o.referenceId === referenceId);
      return found ? { ...found } : undefined;
    },

    listPendingOrders() {
      return Array.from(orders.values())
        .filter((o) => o.state === 'CREATED' || o.state === 'PENDING')
        .map((o) => ({ ...o }));
    },

    hydrateOrders(list) {
      orders.clear();
      list.forEach((o) => orders.set(o.orderId, { ...o }));
    },

    clearOrders() {
      orders.clear();
    },
  };
}

export function createMockPayoutApi(): PayoutApi {
  return {
    async verifyAndBuildPayoutMethod(input: VerifyAddPayoutMethodInput) {
      const nowMs = input.nowMs ?? Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const activeExisting = input.existingMethods.filter((m) => m.status !== 'REMOVED');

      if (input.kind === 'UPI') {
        const cleanVpa = (input.vpa ?? '').trim().toLowerCase();
        const dup = activeExisting.some(
          (m) => m.kind === 'UPI' && (m.vpa ?? '').trim().toLowerCase() === cleanVpa,
        );
        if (dup) {
          throw new Error('This UPI ID is already linked to your payout methods.');
        }
      } else {
        const cleanIfsc = (input.ifsc ?? '').trim().toUpperCase();
        const fingerprint = fingerprintBankAccount(input.accountNumber ?? '', cleanIfsc);
        const last4Masked = `••••${(input.accountNumber ?? '').slice(-4)} • ${cleanIfsc}`;
        const dup = activeExisting.some(
          (m) =>
            m.kind === 'BANK' &&
            ((m.accountFingerprint && m.accountFingerprint === fingerprint) ||
              m.maskedDetail === last4Masked),
        );
        if (dup) {
          throw new Error('This bank account is already linked to your payout methods.');
        }
      }

      const nameCheck = fuzzyNameMatch(input.accountHolderName, input.kycDriverName);
      const matched = nameCheck.matched;
      const coolingEndsAt = new Date(nowMs + input.coolingHours * 3600 * 1000).toISOString();
      const cleanIfsc = input.ifsc?.toUpperCase();
      const accountFingerprint =
        input.kind === 'BANK' && input.accountNumber && cleanIfsc
          ? fingerprintBankAccount(input.accountNumber, cleanIfsc)
          : undefined;

      const method: PayoutMethod = {
        id: `pm_${nowMs}_${Math.random().toString(36).slice(2, 5)}`,
        kind: input.kind,
        label:
          input.kind === 'UPI'
            ? 'UPI Handle'
            : `${input.bankName || 'Bank'} Savings`,
        maskedDetail:
          input.kind === 'UPI'
            ? (input.vpa ?? '').trim().toLowerCase()
            : `••••${(input.accountNumber ?? '').slice(-4)} • ${cleanIfsc ?? ''}`,
        accountHolderName: input.accountHolderName.trim(),
        accountFingerprint,
        vpa: input.kind === 'UPI' ? (input.vpa ?? '').trim().toLowerCase() : undefined,
        ifsc: cleanIfsc,
        bankName: input.bankName,
        branchName: input.branchName,
        status: matched ? 'COOLING' : 'BLOCKED',
        isDefault: false,
        coolingEndsAt: matched ? coolingEndsAt : undefined,
        blockReason: matched
          ? undefined
          : `Account holder name ("${input.accountHolderName.trim()}") does not match KYC name ("${input.kycDriverName}").`,
        createdAt: nowIso,
      };

      return { method, matched };
    },

    advanceWithdrawalLifecycle(target, forceOutcome, nowMs = Date.now()) {
      if (
        target.status === 'SUCCESS' ||
        target.status === 'FAILED' ||
        target.status === 'REVERSED'
      ) {
        return { nextRecord: null, shouldPostReversal: false };
      }

      const nowIso = new Date(nowMs).toISOString();

      if (target.step === 'REQUESTED') {
        return {
          nextRecord: {
            ...target,
            step: 'FUNDS_LOCKED',
            updatedAt: nowIso,
            nextTransitionAtMs: nowMs + 1100,
          },
          shouldPostReversal: false,
        };
      }
      if (target.step === 'FUNDS_LOCKED') {
        return {
          nextRecord: {
            ...target,
            step: 'SUBMITTED',
            updatedAt: nowIso,
            nextTransitionAtMs: nowMs + 1100,
          },
          shouldPostReversal: false,
        };
      }
      if (target.step === 'SUBMITTED') {
        return {
          nextRecord: {
            ...target,
            step: 'PROCESSING',
            updatedAt: nowIso,
            nextTransitionAtMs: nowMs + 1100,
          },
          shouldPostReversal: false,
        };
      }

      if (forceOutcome === 'TIMEOUT') {
        return { nextRecord: null, shouldPostReversal: false };
      }

      if (forceOutcome === 'FAILED' || forceOutcome === 'REVERSED') {
        const finalStatus = forceOutcome === 'FAILED' ? 'FAILED' : 'REVERSED';
        const finalStep: WithdrawalStepStatus = finalStatus;
        return {
          nextRecord: {
            ...target,
            status: finalStatus,
            step: finalStep,
            failureReason:
              finalStatus === 'FAILED'
                ? 'Beneficiary bank NPCI timeout (U30). Funds returned to withdrawable.'
                : 'Transaction reversed by sponsor bank. Funds returned to withdrawable.',
            reversedAmountPaise: target.amountPaise,
            etaText: 'Returned to wallet',
            updatedAt: nowIso,
            nextTransitionAtMs: undefined,
          },
          shouldPostReversal: true,
        };
      }

      const utr = `${target.mode}${Math.floor(1000000000 + Math.random() * 8999999999)}`;
      return {
        nextRecord: {
          ...target,
          status: 'SUCCESS',
          step: 'SUCCESS',
          utr,
          etaText: 'Settled',
          updatedAt: nowIso,
          nextTransitionAtMs: undefined,
        },
        shouldPostReversal: false,
      };
    },
  };
}

export function createMockWalletApi(): WalletApi {
  return {
    deriveBalances: deriveBalancesFromLedger,
    settleRide,
    releaseMaturedHolds,
  };
}

export function createMockDisputeApi(): DisputeApi {
  let disputes: DisputeTicket[] = [];
  let notifications: WalletNotificationItem[] = [];
  let disputeSeq = 4100;
  let notifSeq = 1;

  return {
    listDisputes() {
      return [...disputes];
    },

    async createDispute(input: CreateDisputeInput, nowMs = Date.now()) {
      disputeSeq += 1;
      const nowIso = new Date(nowMs).toISOString();
      const expectedReplyHours =
        input.reason === 'Failed withdrawal debited' ? 12 : 24;
      const ticket: DisputeTicket = {
        id: `DSP-${disputeSeq}`,
        reason: input.reason,
        category: input.category ?? input.reason,
        note: input.note.trim(),
        screenshotAttached: input.screenshotAttached,
        relatedEntryId: input.relatedEntryId,
        relatedReference: input.relatedReference,
        expectedReplyHours,
        status: 'OPEN',
        createdAt: nowIso,
        updatedAt: nowIso,
        timeline: [
          {
            label: 'OPEN',
            timestamp: nowIso,
            detail: `Ticket raised${input.relatedReference ? ` for ${input.relatedReference}` : ''}`,
          },
        ],
      };
      disputes = [ticket, ...disputes];

      notifSeq += 1;
      const notif: WalletNotificationItem = {
        id: `wn_${nowMs}_${notifSeq}`,
        title: `Dispute ${ticket.id} opened`,
        body: `${ticket.reason}. Expected reply within ${expectedReplyHours} hours.`,
        category: 'DISPUTE_UPDATE',
        read: false,
        createdAt: nowIso,
      };
      notifications = [notif, ...notifications];

      return {
        ticket,
        expectedReplyHours,
        expectedReplyText: `Within ${expectedReplyHours} hours`,
      };
    },

    listNotifications() {
      return [...notifications];
    },

    markNotificationRead(id: string) {
      notifications = notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
      return [...notifications];
    },

    markAllNotificationsRead() {
      notifications = notifications.map((n) => ({ ...n, read: true }));
      return [...notifications];
    },

    pushNotification(title, body, category, nowMs = Date.now()) {
      notifSeq += 1;
      const item: WalletNotificationItem = {
        id: `wn_${nowMs}_${notifSeq}`,
        title,
        body,
        category,
        read: false,
        createdAt: new Date(nowMs).toISOString(),
      };
      notifications = [item, ...notifications];
      return item;
    },

    hydrate(nextDisputes, nextNotifications) {
      disputes = [...nextDisputes];
      notifications = [...nextNotifications];
    },

    resetForTests() {
      disputes = [];
      notifications = [];
      disputeSeq = 4100;
      notifSeq = 1;
    },
  };
}
