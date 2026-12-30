import { getRideStops } from '../../utils/rideStops';
import { useUiText } from '../../i18n/useUiText';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import {
  AppButton,
  BottomSheet,
  Card,
  IconBadge,
  InnerTile,
  ListRow,
  QueuedNextRideBanner,
  RouteTimeline,
  ScreenContainer,
  ScreenHeader,
  SeatDotsIndicator,
  SharedRideChip,
  StatusChip,
  Toggle,
  UpiQrCard,
} from '../../components';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { apiService } from '../../services/api';
import { isDemoMode } from '../../config/policy';
import { useAndroidBackGuard } from '../../hooks/useAndroidBackGuard';
import { useDebouncePress } from '../../hooks/useDebouncePress';
import { useTheme } from '../../hooks/useTheme';
import { PaymentOrder } from '../../mock/wallet/types';
import { navigateAfterPayment } from '../../navigation/rideNavigation';
import { paymentProviderApi } from '../../services/wallet';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { useAppStore } from '../../store/useAppStore';
import { RideStatus } from '../../types';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatINR, formatPaise } from '../../utils/format';
import { formatIstDateTime, formatIstTime } from '../../utils/istDate';
import {
  unpaidSharedDrops,
  areAllSharedPaymentsCompleted,
  getSharedPaymentProgress,
} from '../../utils/rideStateMachine';

type CollectTab = 'cash' | 'upi';

export function PaymentScreen() {
  const ui = useUiText();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const driver = useAppStore((s) => s.driver);
  const activeRide = useAppStore((s) => s.activeRide);
  const nextRide = useAppStore((s) => s.nextRide);
  const nextRideNotice = useAppStore((s) => s.nextRideNotice);
  const confirmPayment = useAppStore((s) => s.confirmPayment);
  const confirmSharedPassengerPayment = useAppStore((s) => s.confirmSharedPassengerPayment);
  const setSoloPassengerPayment = useAppStore((s) => s.setSoloPassengerPayment);
  const rememberOrder = useWalletPrototypeStore(s => s.rememberRidePaymentOrder);
  const rateRider = useAppStore((s) => s.rateRider);
  const advanceAfterPayment = useAppStore((s) => s.advanceAfterPayment);
  const clearNextRideNotice = useAppStore((s) => s.clearNextRideNotice);
  const showToast = useAppStore((s) => s.showToast);

  const [tab, setTab] = useState<CollectTab>(() =>
    activeRide?.paymentMethod === 'cash' ? 'cash' : 'upi',
  );
  const [rideOrder, setRideOrder] = useState<PaymentOrder | null>(null);
  const [upiPaid, setUpiPaid] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [switchingMethod, setSwitchingMethod] = useState(false);
  const switchingRef = useRef(false);
  const paymentEpoch = useRef(0);
  const [loading, setLoading] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [receiptShown, setReceiptShown] = useState(
    () =>
      activeRide?.paymentStatus === 'completed' && activeRide?.receiptFinalized !== false,
  );
  const [cashConfirmTarget, setCashConfirmTarget] = useState<
    | { kind: 'solo'; amountRupees: number }
    | { kind: 'shared'; passengerId: string; name: string; amountPaise: number }
    | null
  >(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [rating, setRating] = useState(activeRide?.riderRatingGiven ?? 0);
  const [ratingError, setRatingError] = useState('');
  const feedbackBusyRef = useRef(false);
  const advanceInFlightRef = useRef(false);

  const amountDue = activeRide?.fareBreakdown.grossTotal ?? 0;
  const mockPayments = apiService.mode === 'mock' && isDemoMode();
  const [retryKey, setRetryKey] = useState(0);
  const [orderResult, setOrderResult] = useState<{ key: string; error: string; unavailable?: boolean } | null>(null);

  const rideId = activeRide?.id;
  const sharedPayment = activeRide?.rideMode === 'shared';
  const walletPayment = activeRide?.paymentMethod === 'wallet';
  const canCreateOrder = Boolean(rideId) && tab === 'upi' && !receiptShown && !sharedPayment && !walletPayment;
  const gatewayDisabled = apiService.mode === 'mock' && !mockPayments;
  // A new ride, amount or retry is a new request. Pending/error state is derived
  // from the matching result, rather than synchronously set inside the effect.
  const orderRequestKey = JSON.stringify([rideId, amountDue, driver?.name, retryKey]);
  const creatingOrder = canCreateOrder && !gatewayDisabled && orderResult?.key !== orderRequestKey;
  const orderReady = !gatewayDisabled && orderResult?.key === orderRequestKey && !orderResult.error;
  const orderError = gatewayDisabled
    ? 'Demo payment gateway disabled.'
    : orderResult?.key === orderRequestKey ? orderResult.error : '';

  useEffect(() => {
    if (!rideId || !canCreateOrder || gatewayDisabled) return;
    let active = true;
    void paymentProviderApi.createOrder({
      purpose: 'RIDE_PAYMENT', referenceId: rideId, amountPaise: Math.round(amountDue * 100),
      method: 'UPI', methodLabel: 'UPI QR', payeeName: driver?.name ?? 'YellaRide Collections',
    }).then(({ order }) => {
      if (!active) return;
      rememberOrder(order);
      setRideOrder(order);
      setUpiPaid(order.state === 'SUCCESS');
      setFailed(order.state === 'FAILED' || order.state === 'EXPIRED');
      setOrderResult({ key: orderRequestKey, error: '' });
      if (order.state === 'SUCCESS') void setSoloPassengerPayment(true, 'upi');
    }).catch((error: unknown) => {
      if (active) setOrderResult({
        key: orderRequestKey,
        unavailable: error instanceof Error && error.message === 'WALLET_BACKEND_NOT_CONFIGURED',
        error: 'Payment gateway unavailable. Retry or contact support. Do not collect UPI without a verified order.',
      });
    });
    return () => { active = false; };
  }, [rideId, amountDue, driver?.name, canCreateOrder, gatewayDisabled, orderRequestKey, rememberOrder, setSoloPassengerPayment]);

  const handleCheckUpiStatus = async () => {
    if (!rideOrder || !orderReady || switchingRef.current) return;
    const epoch = paymentEpoch.current;
    setCheckingStatus(true);
    try {
      const checked = await paymentProviderApi.checkOrderStatus(rideOrder.orderId);
      if (epoch !== paymentEpoch.current || switchingRef.current) return;
      rememberOrder(checked);
      setRideOrder(checked);
      if (checked.state === 'SUCCESS') {
        setFailed(false);
        setUpiPaid(true);
        if (activeRide && activeRide.rideMode !== 'shared') {
          void setSoloPassengerPayment(true, 'upi');
        }
      } else if (checked.state === 'FAILED' || checked.state === 'EXPIRED') {
        setFailed(true);
      }
    } catch {
      if (epoch === paymentEpoch.current && !switchingRef.current) {
        setFailed(true);
        showToast(t('system.genericErrorBody'), 'warning');
      }
    } finally {
      setCheckingStatus(false);
    }
  };

  const pendingOrderId = rideOrder?.state === 'PENDING' ? rideOrder.orderId : undefined;
  useEffect(() => {
    if (tab !== 'upi' || !pendingOrderId || receiptShown || !orderReady) return;
    const orderId = pendingOrderId;
    let active = true;
    const timer = setInterval(() => {
      if (switchingRef.current) return;
      const epoch = paymentEpoch.current;
      void paymentProviderApi.checkOrderStatus(orderId).then(order => {
        if (!active || switchingRef.current || epoch !== paymentEpoch.current) return;
        rememberOrder(order);
        setRideOrder(order);
        if (order.state === 'SUCCESS') {
          setUpiPaid(true);
          void setSoloPassengerPayment(true, 'upi');
        } else if (order.state === 'FAILED' || order.state === 'EXPIRED') setFailed(true);
      }).catch(() => undefined);
    }, 3500);
    return () => { active = false; clearInterval(timer); };
  }, [tab, pendingOrderId, receiptShown, orderReady, rememberOrder, setSoloPassengerPayment]);
  const changePaymentMethod = async (next: CollectTab) => {
    if (!rideId || next === tab || switchingRef.current || loading || cashConfirmTarget) return;
    const current = useAppStore.getState().activeRide;
    if (current?.id !== rideId || current.paymentStatus === 'completed' || rideOrder?.state === 'SUCCESS') {
      showToast(t('ride.paymentAlreadyConfirmed'), 'info');
      return;
    }
    if (creatingOrder) {
      showToast(t('ride.paymentPreparing'), 'info');
      return;
    }
    switchingRef.current = true;
    paymentEpoch.current += 1;
    setSwitchingMethod(true);
    try {
      if (next === 'cash') {
        // The unconfigured adapter cannot issue QR orders. Otherwise cancellation must
        // be acknowledged by the payment provider before cash can be collected.
        const noGatewayOrder = !rideOrder && (gatewayDisabled || orderResult?.unavailable);
        const cancelled = noGatewayOrder ? undefined : await paymentProviderApi.cancelRideOrder(rideId);
        if (cancelled) {
          rememberOrder(cancelled);
          setRideOrder(cancelled);
        }
        if (useAppStore.getState().activeRide?.id !== rideId) return;
        if (cancelled?.state === 'SUCCESS') {
          setUpiPaid(true);
          setFailed(false);
          await setSoloPassengerPayment(true, 'upi');
          showToast(t('ride.paymentAlreadyConfirmed'), 'info');
          return;
        }
        if (cancelled && !['EXPIRED', 'FAILED'].includes(cancelled.state)) {
          throw new Error('QR_CANCELLATION_NOT_CONFIRMED');
        }
      }
      const latest = useAppStore.getState().activeRide;
      if (latest?.id !== rideId || latest.paymentStatus === 'completed') return;
      await setSoloPassengerPayment(false, next);
      setRideOrder(null);
      setUpiPaid(false);
      setFailed(false);
      if (next === 'upi') setRetryKey(v => v + 1);
      setTab(next);
      showToast(t(next === 'cash' ? 'ride.switchedToCash' : 'ride.switchedToUpi'), 'success');
    } catch {
      showToast(t('ride.paymentSwitchFailed'), 'warning');
    } finally {
      switchingRef.current = false;
      setSwitchingMethod(false);
    }
  };

  // A demo gateway action may complete just before cancellation. Ignore stale
  // callbacks; cancelRideOrder itself reports whether settlement won the race.
  const simulateUpiOutcome = async (outcome: 'SUCCESS' | 'FAILED') => {
    if (!mockPayments || !rideOrder || switchingRef.current || !orderReady) return;
    const epoch = paymentEpoch.current;
    try {
      const settled = await paymentProviderApi.applyWebhookEvent(rideOrder.orderId, outcome);
      if (epoch !== paymentEpoch.current || switchingRef.current ||
          useAppStore.getState().activeRide?.id !== rideId) return;
      rememberOrder(settled);
      setRideOrder(settled);
      setFailed(settled.state === 'FAILED' || settled.state === 'EXPIRED');
      setUpiPaid(settled.state === 'SUCCESS');
      if (settled.state === 'SUCCESS') await setSoloPassengerPayment(true, 'upi');
    } catch {
      showToast(t('system.genericErrorBody'), 'warning');
    }
  };

  const confirmSoloCash = async () => {
    if (!rideId || tab !== 'cash' || switchingRef.current) return;
    const current = useAppStore.getState().activeRide;
    if (current?.id !== rideId || current.paymentStatus === 'completed') return;
    switchingRef.current = true;
    paymentEpoch.current += 1;
    setSwitchingMethod(true);
    try {
      // Recheck demo orders even when the app resumed directly on the Cash tab.
      if (mockPayments) {
        const resolved = await paymentProviderApi.cancelRideOrder(rideId);
        if (resolved) rememberOrder(resolved);
        if (useAppStore.getState().activeRide?.id !== rideId) return;
        if (resolved?.state === 'SUCCESS') {
          setRideOrder(resolved);
          setUpiPaid(true);
          setTab('upi');
          setRetryKey(v => v + 1);
          await setSoloPassengerPayment(true, 'upi');
          showToast(t('ride.paymentAlreadyConfirmed'), 'info');
          return;
        }
        if (resolved && !['EXPIRED', 'FAILED'].includes(resolved.state)) throw new Error('QR_CANCELLATION_NOT_CONFIRMED');
      }
      const latest = useAppStore.getState().activeRide;
      if (latest?.id === rideId && latest.paymentStatus !== 'completed') {
        await setSoloPassengerPayment(true, 'cash');
      }
    } catch {
      showToast(t('ride.paymentSwitchFailed'), 'warning');
    } finally {
      switchingRef.current = false;
      setSwitchingMethod(false);
    }
  };

  const handleConfirm = useDebouncePress(async (simulateFail = false) => {
    if (!activeRide || activeRide.status !== RideStatus.COMPLETED || switchingRef.current) return;
    if (!sharedPayment && !walletPayment && tab === 'upi' && (!orderReady || rideOrder?.state !== 'SUCCESS')) return;
    if (!sharedPayment && tab === 'cash' && activeRide.paymentStatus !== 'completed') return;
    if (sharedPayment && !mockPayments && activeRide.sharedRide?.passengers.some(p => p.paymentMethod !== 'cash' && p.status !== 'CANCELLED' && p.status !== 'NO_SHOW')) {
      showToast('Shared online settlement requires a configured payment gateway.', 'warning');
      return;
    }
    setLoading(true);
    setFailed(false);
    try {
      const ok = await confirmPayment(simulateFail, walletPayment ? 'wallet' : tab);
      if (!ok) {
        setFailed(true);
        return;
      }
      setReceiptShown(true);
      showToast(t('ride.paymentConfirmedToast'), 'success');
    } catch {
      setFailed(true);
      showToast(t('system.genericErrorBody'), 'danger');
    } finally {
      setLoading(false);
    }
  });

  const runAdvanceAfterPayment = useCallback(async () => {
    if (advanceInFlightRef.current) return;
    advanceInFlightRef.current = true;
    setFinishing(true);
    try {
      const res = await advanceAfterPayment();
      if (res.outcome === 'BLOCKED_UNPAID') {
        advanceInFlightRef.current = false;
        showToast(t('ride.paymentPendingBlockToast'), 'warning');
        return;
      }
      if (res.outcome === 'PROMOTED') {
        showToast(t('ride.nextRideStarting'), 'success');
      } else if (res.outcome === 'CANCELLED_TO_HOME') {
        showToast(res.reasonMessage ?? t('ride.nextRideWasCancelled'), 'warning');
      } else if (res.outcome === 'PROMPT_SCHEDULED') {
        showToast(t('scheduled.dueNextToast'), 'info');
      } else {
        showToast(t('ride.tripSavedToast'), 'success');
      }
      navigateAfterPayment({
        outcome: res.outcome,
        settledRideId: res.finalizedRide?.id,
        promotedRideId: res.promotedRide?.id,
        scheduledRideId: res.scheduledRide?.id,
      });
    } catch {
      advanceInFlightRef.current = false;
      showToast(t('system.genericErrorBody'), 'warning');
    } finally {
      setFinishing(false);
    }
  }, [advanceAfterPayment, showToast, t]);

  const isPaidReceipt =
    (receiptShown || activeRide?.paymentStatus === 'completed') &&
    activeRide?.paymentStatus === 'completed' &&
    activeRide?.receiptFinalized !== false;

  useAndroidBackGuard(Boolean(activeRide), () => {
    showToast(isPaidReceipt ? 'Finish or skip feedback to return to the map.' : t('ride.paymentPendingBlockToast'), 'info');
  });

  const submitFeedback = async (skip: boolean) => {
    if (feedbackBusyRef.current || !isPaidReceipt || (!skip && !rating)) return;
    feedbackBusyRef.current = true;
    setFinishing(true);
    setRatingError('');
    try {
      if (!skip && activeRide?.riderRatingGiven !== rating) {
        await rateRider(rating, [], undefined, true);
      }
      await runAdvanceAfterPayment();
    } catch {
      setRatingError('Could not save feedback. Retry or skip to continue.');
    } finally {
      feedbackBusyRef.current = false;
      setFinishing(false);
    }
  };

  if (!activeRide) return null;

  if (isPaidReceipt && feedbackOpen) {
    const labels = ['Very poor', 'Poor', 'Okay', 'Good', 'Excellent'];
    return (
      <ScreenContainer header={<ScreenHeader title={ui("Rate your passenger")} onBack={finishing ? undefined : () => setFeedbackOpen(false)} />}
        footer={<View style={{ gap: 8 }}>
          <AppButton label={ui("Submit feedback")} variant="gold" disabled={!rating || finishing} loading={finishing} onPress={() => void submitFeedback(false)} />
          <AppButton label={ui("Skip and continue")} variant="ghost" disabled={finishing} onPress={() => void submitFeedback(true)} />
        </View>}>
        <Card ink style={{ alignItems: 'center', gap: 12, paddingVertical: 28, marginBottom: spacing.md }}>
          <IconBadge icon="CheckCircle2" tone="online" size={62} />
          <Text style={[typography.title, { color: colors.onInk, textAlign: 'center' }]}>{ui("Trip completed")}</Text>
          <Text style={[typography.body, { color: colors.onInkMuted }]}>{ui("Payment confirmed")}</Text>
        </Card>
        <Card style={{ gap: 20, alignItems: 'center', paddingVertical: 26 }}>
          <Text style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}>{activeRide.rider.name}</Text>
          <Text style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}>{ui("How was your experience with the passenger?")}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 3, flexWrap: 'wrap' }}>
            {[1,2,3,4,5].map(n => <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} star${n === 1 ? '' : 's'}`} accessibilityState={{ selected: rating === n }} disabled={finishing} onPress={() => setRating(n)} style={{ minWidth: 44, minHeight: 52, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ color: n <= rating ? '#E6AA13' : colors.textMuted, fontSize: 38 }}>{n <= rating ? '★' : '☆'}</Text>
            </Pressable>)}
          </View>
          <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{rating ? labels[rating - 1] : 'Select a star rating'}</Text>
          {ratingError ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{ratingError}</Text> : null}
        </Card>
        {nextRide ? <QueuedNextRideBanner /> : null}
      </ScreenContainer>
    );
  }

  if (isPaidReceipt) {
    const methodUsed = (activeRide.paymentMethod || tab).toUpperCase();
    const breakdown = activeRide.fareBreakdown;
    return (
      <ScreenContainer edges={['top', 'bottom']}
      header={<ScreenHeader title={t('ride.receiptTitle')} />}
        footer={
          <AppButton
            label={ui("Continue to feedback")}
            variant="gold"
            icon="ArrowRight"
            onPress={() => setFeedbackOpen(true)}
          />
        }
      >
        {nextRide ? (
          <Card
            tinted
            style={{
              marginBottom: spacing.md,
              borderColor: `${colors.primary}55`,
              borderWidth: 1,
              gap: spacing.xs,
            }}
          >
            <StatusChip label={ui("Next ride queued")} tone="info" icon="Navigation" />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.bodyStrong, { color: colors.textPrimary }]}
            >
              {t('ride.nextRideBanner', {
                pickup: nextRide.pickup.address.split(',')[0] || nextRide.pickup.address,
                rider: nextRide.rider.name.trim().split(/\s+/)[0] || nextRide.rider.name,
              })}
            </Text>
          </Card>
        ) : nextRideNotice ? (
          <Card
            tinted
            style={{
              marginBottom: spacing.md,
              borderColor: `${colors.warning}55`,
              borderWidth: 1,
              gap: spacing.xs,
            }}
          >
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.bodyStrong, { color: colors.warning }]}
            >
              {nextRideNotice}
            </Text>
            <AppButton
              label={t('common.ok')}
              variant="ghost"
              onPress={clearNextRideNotice}
            />
          </Card>
        ) : null}
        <Card
          hero
          animateIn
          style={{
            alignItems: 'center',
            gap: spacing.xs,
            paddingVertical: spacing.lg,
            marginBottom: spacing.md,
          }}
        >
          <IconBadge icon="BadgeCheck" tone="online" size={60} />
          <StatusChip label={t('ride.receiptPaidChip', { method: ui(methodUsed) })} tone="online" />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.largeNumber, { color: colors.textPrimary, textAlign: 'center' }]}
          >
            {formatINR(breakdown.grossTotal)}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {activeRide.rider.name} • {formatIstDateTime(activeRide.completedAt ?? new Date().toISOString())}
          </Text>
        </Card>

        <Card style={{ gap: spacing.xs, marginBottom: spacing.md }}>
          {activeRide.rideMode === 'shared' && activeRide.sharedRide ? (
            <View style={{ gap: spacing.xs }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <SharedRideChip />
                <SeatDotsIndicator
                  filled={activeRide.sharedRide.seatsFilled}
                  capacity={activeRide.sharedRide.seatCapacity}
                />
              </View>
              {activeRide.sharedRide.passengers.map((pax) => (
                <InnerTile
                  key={pax.id}
                  padding={10}
                  style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                    {pax.name} ({pax.status})
                  </Text>
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>
                    {pax.paymentMethod.toUpperCase()} • {formatPaise(pax.fareSplitPaise)}
                  </Text>
                </InnerTile>
              ))}
            </View>
          ) : (
            <RouteTimeline stops={getRideStops(activeRide)}
              pickupLabel={t('ride.pickup')}
              pickupAddress={activeRide.pickup.address}
              dropLabel={t('ride.drop')}
              dropAddress={activeRide.drop.address}
              singleLineAddresses
            />
          )}
        </Card>

        <Card style={{ paddingVertical: spacing.xs }}>
          <ListRow
            title={t('ride.receiptRefLabel')}
            right={
              <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                {methodUsed === 'UPI' ? rideOrder?.orderId ?? activeRide.id : activeRide.id}
              </Text>
            }
          />
          <ListRow
            title={t('ride.receiptMethodLabel')}
            right={<StatusChip label={ui(methodUsed)} tone="info" />}
          />
          <ListRow
            title={t('ride.netEarnings')}
            hideDivider
            right={
              <Text style={[typography.bodyStrong, { color: colors.online }]}>
                {formatINR(breakdown.netEarnings)}
              </Text>
            }
          />
        </Card>
      </ScreenContainer>
    );
  }

  const cashConfirmSheet = (
    <BottomSheet
      visible={cashConfirmTarget !== null}
      onClose={() => setCashConfirmTarget(null)}
    >
      <View style={{ gap: spacing.sm }}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
        >
          {t('ride.cashConfirmTitle')}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
        >
          {cashConfirmTarget?.kind === 'shared'
            ? t('ride.cashConfirmQuestion', {
                amount: formatPaise(cashConfirmTarget.amountPaise),
              })
            : t('ride.cashConfirmQuestion', {
                amount: formatINR(cashConfirmTarget?.amountRupees ?? amountDue),
              })}
        </Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <AppButton
            label={t('common.cancel')}
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => setCashConfirmTarget(null)}
          />
          <AppButton
            label={t('common.confirm')}
            variant="primary"
            style={{ flex: 1 }}
            onPress={() => {
              const target = cashConfirmTarget;
              setCashConfirmTarget(null);
              if (!target) return;
              if (target.kind === 'shared') {
                void confirmSharedPassengerPayment(target.passengerId, 'cash', 'completed');
              } else {
                void confirmSoloCash();
              }
            }}
          />
        </View>
      </View>
    </BottomSheet>
  );

  const isCashTab = tab === 'cash';
  const shared = activeRide.rideMode === 'shared' ? activeRide.sharedRide : undefined;

  if (shared) {
    const atDrop = activeRide.status === RideStatus.STARTED;
    const payablePassengers = atDrop ? unpaidSharedDrops(shared) : shared.passengers.filter(
      (p) => p.status !== 'CANCELLED' && p.status !== 'NO_SHOW',
    );
    const allPaxPaid = areAllSharedPaymentsCompleted(shared);
    const progress = getSharedPaymentProgress(shared);
    return (
      <ScreenContainer edges={['top', 'bottom']}
      header={<ScreenHeader title={t('ride.paymentTitle')} />}
        footer={atDrop ? undefined :
          <View style={{ gap: spacing.xs }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[
                typography.caption,
                {
                  color: allPaxPaid ? colors.online : colors.textSecondary,
                  fontWeight: '700',
                  textAlign: 'center',
                },
              ]}
            >
              {t('ride.paidProgressCount', {
                paid: progress.paidCount,
                total: progress.totalCount,
              })}
            </Text>
            <AppButton
              label={t('shared.settleSharedPaymentCta')}
              variant="primary"
              icon="CheckCircle2"
              loading={loading}
              disabled={!allPaxPaid}
              onPress={() => void handleConfirm(false)}
            />
          </View>
        }
      >
        <QueuedNextRideBanner />
        <Card
          hero
          style={{ gap: spacing.xs, marginBottom: spacing.md, borderColor: colors.sharedBorder, borderWidth: 1 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <SharedRideChip />
            <SeatDotsIndicator filled={shared.seatsFilled} capacity={shared.seatCapacity} />
          </View>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.largeNumber, { color: colors.textPrimary }]}>
            {formatPaise(atDrop ? payablePassengers.reduce((sum, p) => sum + p.fareSplitPaise, 0) : shared.totalFarePaise)}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
            {atDrop ? payablePassengers.map(p => p.name).join(', ') : t('shared.driverNetSummary', { net: formatPaise(shared.driverNetPaise) })}
          </Text>
        </Card>

        <View style={{ gap: spacing.sm }}>
          {payablePassengers.map((pax) => {
            const paid = pax.paymentStatus === 'completed';
            const usesWallet = pax.paymentMethod === 'wallet';
            return (
              <Card key={pax.id} style={{ gap: spacing.xs }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                      {pax.name}
                    </Text>
                    <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
                      {formatPaise(pax.fareSplitPaise)} • {pax.paymentMethod.toUpperCase()}
                      {paid && pax.paidAt ? ` • ${formatIstTime(pax.paidAt)}` : ''}
                    </Text>
                  </View>
                  <StatusChip
                    label={paid ? t('shared.paidChip') : t('shared.collectChip')}
                    tone={paid ? 'online' : 'warning'}
                  />
                </View>

                {!paid ? (
                  <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                    {(['cash', 'upi', 'wallet'] as const).map((method) => (
                      <AppButton
                        key={method}
                        label={ui(method.toUpperCase())}
                        variant={pax.paymentMethod === method ? 'primary' : 'secondary'}
                        onPress={() => {
                          if (method === 'wallet' && !mockPayments) { showToast('Wallet confirmation requires backend verification.', 'warning'); return; }
                          if (method === 'wallet') {
                            void confirmSharedPassengerPayment(pax.id, 'wallet', 'completed');
                          } else {
                            void confirmSharedPassengerPayment(pax.id, method, 'pending');
                          }
                        }}
                        style={{ flex: 1, minHeight: 44 }}
                      />
                    ))}
                  </View>
                ) : null}

                {!paid && !usesWallet ? (
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                      style={[typography.bodyStrong, { color: colors.textPrimary }]}
                    >
                      {t('ride.passengerHasPaid')}
                    </Text>
                    <Toggle
                      value={paid}
                      accessibilityLabel={`${t('ride.passengerHasPaid')} ${pax.name}`}
                      onValueChange={(next) => {
                        if (!next) {
                          void confirmSharedPassengerPayment(pax.id, pax.paymentMethod, 'pending');
                          return;
                        }
                        if (pax.paymentMethod === 'cash') {
                          setCashConfirmTarget({
                            kind: 'shared',
                            passengerId: pax.id,
                            name: pax.name,
                            amountPaise: pax.fareSplitPaise,
                          });
                        } else {
                          if (mockPayments) void confirmSharedPassengerPayment(pax.id, pax.paymentMethod, 'completed');
                          else showToast('Online payment must be verified by the gateway.', 'warning');
                        }
                      }}
                    />
                  </View>
                ) : null}
              </Card>
            );
          })}
        </View>
        {cashConfirmSheet}
      </ScreenContainer>
    );
  }

  const isSoloWallet = activeRide.paymentMethod === 'wallet';
  const soloPaid = isSoloWallet ? activeRide.paymentStatus === 'completed' : isCashTab
    ? activeRide.paymentStatus === 'completed' && activeRide.paymentMethod === 'cash'
    : orderReady && rideOrder?.state === 'SUCCESS' && upiPaid;

  return (
    <ScreenContainer edges={['top', 'bottom']}
      header={<ScreenHeader title={t('ride.paymentTitle')} />}
      footer={
        <View style={{ gap: spacing.xs }}>
          {!isSoloWallet ? (
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[
                typography.caption,
                {
                  color: soloPaid ? colors.online : colors.textSecondary,
                  fontWeight: '700',
                  textAlign: 'center',
                },
              ]}
            >
              {t('ride.paidProgressCount', { paid: soloPaid ? 1 : 0, total: 1 })}
            </Text>
          ) : null}
          <AppButton
            label={
              isCashTab && !isSoloWallet && !soloPaid
                ? t('ride.collectCash')
                : failed && soloPaid
                  ? t('common.retry')
                  : t('common.continue')
            }
            variant="gold"
            icon="CheckCircle2"
            loading={loading}
            disabled={switchingMethod || (!soloPaid && (!isCashTab || isSoloWallet))}
            onPress={() => {
              if (isCashTab && !isSoloWallet && !soloPaid) {
                if (!switchingRef.current) setCashConfirmTarget({ kind: 'solo', amountRupees: amountDue });
              } else {
                void handleConfirm(false);
              }
            }}
          />
        </View>
      }
    >
      <View style={{ marginBottom: spacing.sm }}>
        <QueuedNextRideBanner />
        <Card ink style={{ gap: 6, marginBottom: 12 }}>
          <Text style={[typography.caption, { color: colors.onInkMuted }]}>{ui("Passenger fare")}</Text>
          <Text style={[typography.largeNumber, { color: colors.goldOnInk }]}>{formatINR(amountDue)}</Text>
          <Text style={[typography.caption, { color: colors.onInkMuted }]}>{ui("Driver net earnings")}: {formatINR(activeRide.fareBreakdown.netEarnings)}</Text>
        </Card>
        {!isSoloWallet ? <GlassSegmented
          value={tab}
          onChange={(next) => void changePaymentMethod(next)}
          options={[
            { value: 'cash', label: t('ride.paymentCashOption') },
            { value: 'upi', label: t('ride.paymentUpiOption') },
          ]}
        /> : null}
        {!isSoloWallet ? <Text style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}>
          {t(switchingMethod ? 'ride.paymentSwitching' : 'ride.paymentMethodHint')}
        </Text> : null}
      </View>

      {isSoloWallet ? <Card><Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{ui("Wallet payment")}</Text><Text style={{ color: colors.textSecondary }}>{ui("Await backend confirmation before proceeding.")}</Text>{mockPayments ? <AppButton label={ui("Demo: Confirm wallet payment")} onPress={() => void setSoloPassengerPayment(true, 'wallet')} /> : null}</Card> : isCashTab ? (
        <Card
          hero
          style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl }}
        >
          <IconBadge
            icon={failed ? 'AlertCircle' : 'Banknote'}
            tone={failed ? 'danger' : 'accent'}
            size={64}
          />
          <StatusChip
            label={failed ? ui('Payment verification failed') : ui('CASH')}
            tone={failed ? 'danger' : 'info'}
          />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.largeNumber, { color: colors.textPrimary, textAlign: 'center' }]}
          >
            {formatINR(amountDue)}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {failed
              ? 'Verification timed out. Please tap Retry.'
              : 'Collect cash directly from the rider and confirm below.'}
          </Text>
        </Card>
      ) : orderReady && rideOrder?.merchantVpa && rideOrder.upiUri && !['FAILED','EXPIRED'].includes(rideOrder.state) ? (
        <View style={{ gap: 8 }}>
        {mockPayments ? <Text style={{ color: colors.warning, textAlign: 'center' }}>{ui("DEMO QR — do not send real money")}</Text> : null}
        <UpiQrCard
          amount={amountDue}
          reference={rideOrder?.orderId ?? activeRide.id}
          vpa={rideOrder.merchantVpa}
          payeeName={rideOrder?.payeeName ?? 'YellaRide Collections'}
          upiUriOverride={rideOrder?.upiUri}
          paid={upiPaid}
          onSimulatePaid={
            mockPayments && rideOrder.state === 'PENDING'
              ? () => void simulateUpiOutcome('SUCCESS')
              : undefined
          }
        />
        <StatusChip label={upiPaid ? ui("Gateway confirmed") : ui("Awaiting gateway verification")} tone={upiPaid ? 'online' : 'warning'} />
        </View>
      ) : <Card style={{ gap: 12 }}><Text style={{ color: colors.textPrimary }}>{creatingOrder ? ui('Generating payment order…') : orderError ? ui(orderError) : ui('QR expired or payment failed. Generate a new order.')}</Text><AppButton label={ui("Retry UPI order")} variant="secondary" disabled={creatingOrder || gatewayDisabled || switchingMethod} onPress={() => setRetryKey(v => v + 1)} /></Card>}

      <View style={{ gap: spacing.xs, marginVertical: spacing.sm }}>
          {!isCashTab && !isSoloWallet && orderReady && !upiPaid && rideOrder && rideOrder.state !== 'EXPIRED' && rideOrder.state !== 'FAILED' ? (
            <AppButton
              label={ui("Check Payment Status")}
              variant="secondary"
              icon="RefreshCw"
              loading={checkingStatus}
              disabled={switchingMethod}
              onPress={() => void handleCheckUpiStatus()}
            />
          ) : null}
          {!isCashTab && !isSoloWallet && orderReady && !upiPaid && mockPayments && rideOrder?.state === 'PENDING' ? (
            <AppButton
              label={ui("Demo: Simulate payment failure")}
              variant="ghost"
              onPress={() => void simulateUpiOutcome('FAILED')}
            />
          ) : null}
      </View>

      {!isSoloWallet && isCashTab ? (
        <Card
          style={{
            marginTop: spacing.sm,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.bodyStrong, { color: colors.textPrimary }]}
            >
              {t('ride.passengerHasPaid')}
            </Text>
            {soloPaid && activeRide.paidAt ? (
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.online }]}
              >
                {t('ride.paidAtTime', { time: formatIstTime(activeRide.paidAt) })}
              </Text>
            ) : null}
          </View>
          <Toggle
            value={soloPaid}
            accessibilityLabel={t('ride.passengerHasPaid')}
            onValueChange={(next) => {
              if (!next) { showToast(ui("Cash confirmation is recorded. Continue to the receipt."), 'info'); return; }
              if (isCashTab && !switchingRef.current) {
                setCashConfirmTarget({ kind: 'solo', amountRupees: amountDue });
              }
            }}
          />
        </Card>
      ) : null}

      {failed && !isCashTab ? (
        <Card tinted style={{ marginTop: spacing.sm }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.danger, textAlign: 'center' }]}
          >
            {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode()
              ? 'Network timeout verifying UPI settlement. Please tap Check Payment Status or Retry.'
              : 'Network timeout verifying UPI settlement. Ask the rider to complete payment and tap Retry.'}
          </Text>
        </Card>
      ) : null}
      {cashConfirmSheet}
    </ScreenContainer>
  );
}
