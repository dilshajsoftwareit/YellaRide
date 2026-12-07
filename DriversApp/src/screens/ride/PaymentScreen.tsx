import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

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
import { isDemoMode, QUEUE_POLICY } from '../../config/policy';
import { useAndroidBackGuard } from '../../hooks/useAndroidBackGuard';
import { useDebouncePress } from '../../hooks/useDebouncePress';
import { useTheme } from '../../hooks/useTheme';
import { PaymentOrder } from '../../mock/wallet/types';
import { navigateAfterPayment } from '../../navigation/rideNavigation';
import { RideOverlayStackParamList } from '../../navigation/types';
import { paymentProviderApi } from '../../services/wallet';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatINR, formatPaise } from '../../utils/format';
import { formatIstDateTime, formatIstTime } from '../../utils/istDate';
import {
  areAllSharedPaymentsCompleted,
  getSharedPaymentProgress,
} from '../../utils/rideStateMachine';

type Props = NativeStackScreenProps<RideOverlayStackParamList, 'Payment'>;
type CollectTab = 'cash' | 'upi';

export function PaymentScreen({ navigation: _navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const driver = useAppStore((s) => s.driver);
  const activeRide = useAppStore((s) => s.activeRide);
  const nextRide = useAppStore((s) => s.nextRide);
  const nextRideNotice = useAppStore((s) => s.nextRideNotice);
  const confirmPayment = useAppStore((s) => s.confirmPayment);
  const confirmSharedPassengerPayment = useAppStore((s) => s.confirmSharedPassengerPayment);
  const setSoloPassengerPayment = useAppStore((s) => s.setSoloPassengerPayment);
  const advanceAfterPayment = useAppStore((s) => s.advanceAfterPayment);
  const clearNextRideNotice = useAppStore((s) => s.clearNextRideNotice);
  const showToast = useAppStore((s) => s.showToast);

  const [tab, setTab] = useState<CollectTab>(() =>
    activeRide?.paymentMethod === 'cash' ? 'cash' : 'upi',
  );
  const [rideOrder, setRideOrder] = useState<PaymentOrder | null>(null);
  const [upiPaid, setUpiPaid] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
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
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const advanceInFlightRef = useRef(false);

  const amountDue = activeRide?.fareBreakdown.grossTotal ?? 0;

  useEffect(() => {
    if (!activeRide || tab !== 'upi' || receiptShown) return;
    let active = true;
    void paymentProviderApi
      .createOrder({
        purpose: 'RIDE_PAYMENT',
        referenceId: activeRide.id,
        amountPaise: Math.round(amountDue * 100),
        method: 'UPI',
        methodLabel: 'UPI QR',
        payeeName: driver?.name ?? 'YellaRide Collections',
      })
      .then(({ order }) => {
        if (!active) return;
        setRideOrder(order);
        if (order.state === 'SUCCESS') {
          setUpiPaid(true);
          if (activeRide.rideMode !== 'shared') {
            void setSoloPassengerPayment(true, 'upi');
          }
        }
      });
    return () => {
      active = false;
    };
  }, [activeRide, amountDue, driver?.name, receiptShown, setSoloPassengerPayment, tab]);

  const handleCheckUpiStatus = async () => {
    if (!rideOrder) return;
    setCheckingStatus(true);
    try {
      const checked = await paymentProviderApi.checkOrderStatus(rideOrder.orderId);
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
      setFailed(true);
      showToast(t('system.genericErrorBody'), 'warning');
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleConfirm = useDebouncePress(async (simulateFail = false) => {
    setLoading(true);
    setFailed(false);
    try {
      const ok = await confirmPayment(simulateFail, tab);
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
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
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

  const handleDoneNextRide = useDebouncePress(async () => {
    await runAdvanceAfterPayment();
  });

  const isPaidReceipt =
    (receiptShown || activeRide?.paymentStatus === 'completed') &&
    activeRide?.paymentStatus === 'completed' &&
    activeRide?.receiptFinalized !== false;

  useAndroidBackGuard(Boolean(activeRide) && !isPaidReceipt, () => {
    showToast(t('ride.paymentPendingBlockToast'), 'warning');
  });

  useEffect(() => {
    if (!isPaidReceipt || !activeRide || !nextRide) {
      return;
    }
    autoAdvanceTimerRef.current = setTimeout(() => {
      void runAdvanceAfterPayment();
    }, QUEUE_POLICY.postPaymentReceiptAutoAdvanceMs);

    return () => {
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current);
        autoAdvanceTimerRef.current = null;
      }
    };
  }, [activeRide, isPaidReceipt, nextRide, runAdvanceAfterPayment]);

  if (!activeRide) return null;

  if (isPaidReceipt) {
    const methodUsed = (activeRide.paymentMethod || tab).toUpperCase();
    const breakdown = activeRide.fareBreakdown;
    return (
      <ScreenContainer
        header={<ScreenHeader title={t('ride.receiptTitle')} />}
        footer={
          <AppButton
            label={
              nextRide
                ? t('ride.goToNextRide')
                : driver?.isOnline
                  ? t('ride.readyForNextRideCta')
                  : t('ride.doneBackHomeCta')
            }
            variant="primary"
            icon="ArrowRight"
            loading={finishing}
            onPress={() => void handleDoneNextRide()}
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
            <StatusChip label={t('ride.nextRideStarting')} tone="info" icon="Navigation" />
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
          <StatusChip label={t('ride.receiptPaidChip', { method: methodUsed })} tone="online" />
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
            <RouteTimeline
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
                {rideOrder?.orderId ?? activeRide.id}
              </Text>
            }
          />
          <ListRow
            title={t('ride.receiptMethodLabel')}
            right={<StatusChip label={methodUsed} tone="info" />}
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
                void setSoloPassengerPayment(true, 'cash');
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
    const payablePassengers = shared.passengers.filter(
      (p) => p.status !== 'CANCELLED' && p.status !== 'NO_SHOW',
    );
    const allPaxPaid = areAllSharedPaymentsCompleted(shared);
    const progress = getSharedPaymentProgress(shared);
    return (
      <ScreenContainer
        header={<ScreenHeader title={t('ride.paymentTitle')} />}
        footer={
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
          style={{ gap: spacing.xs, marginBottom: spacing.md, borderColor: colors.sharedBorder, borderWidth: 1.5 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <SharedRideChip />
            <SeatDotsIndicator filled={shared.seatsFilled} capacity={shared.seatCapacity} />
          </View>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.largeNumber, { color: colors.textPrimary }]}>
            {formatPaise(shared.totalFarePaise)}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
            {t('shared.driverNetSummary', { net: formatPaise(shared.driverNetPaise) })}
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
                        label={method.toUpperCase()}
                        variant={pax.paymentMethod === method ? 'primary' : 'secondary'}
                        onPress={() => {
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

                {!usesWallet ? (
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
                          void confirmSharedPassengerPayment(pax.id, pax.paymentMethod, 'completed');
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
  const soloPaid =
    isSoloWallet ||
    activeRide.paymentStatus === 'completed' ||
    (!isCashTab && upiPaid);

  return (
    <ScreenContainer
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
              failed
                ? t('common.retry')
                : isCashTab
                  ? t('ride.collectCash')
                  : t('common.continue')
            }
            variant="primary"
            icon="CheckCircle2"
            loading={loading}
            disabled={!soloPaid}
            onPress={() => void handleConfirm(false)}
          />
          {!isCashTab && !upiPaid && rideOrder ? (
            <AppButton
              label="Check Payment Status"
              variant="secondary"
              icon="RefreshCw"
              loading={checkingStatus}
              onPress={() => void handleCheckUpiStatus()}
            />
          ) : null}
          {!isCashTab &&
          !upiPaid &&
          process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' &&
          isDemoMode() ? (
            <AppButton
              label="Demo: Simulate payment failure"
              variant="ghost"
              onPress={() => void handleConfirm(true)}
            />
          ) : null}
        </View>
      }
    >
      <View style={{ marginBottom: spacing.sm }}>
        <QueuedNextRideBanner />
        <GlassSegmented
          value={tab}
          onChange={(next) => {
            setTab(next);
            setFailed(false);
          }}
          options={[
            { value: 'cash', label: 'Cash' },
            { value: 'upi', label: 'UPI QR' },
          ]}
        />
      </View>

      {isCashTab ? (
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
            label={failed ? 'Payment verification failed' : 'CASH'}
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
      ) : (
        <UpiQrCard
          amount={amountDue}
          reference={rideOrder?.orderId ?? activeRide.id}
          vpa={rideOrder?.merchantVpa ?? `yellaride.${activeRide.id.toLowerCase()}@okaxis`}
          payeeName={rideOrder?.payeeName ?? 'YellaRide Collections'}
          upiUriOverride={rideOrder?.upiUri}
          paid={upiPaid}
          onSimulatePaid={
            isDemoMode() && rideOrder
              ? () => {
                  void paymentProviderApi
                    .applyWebhookEvent(rideOrder.orderId, 'SUCCESS')
                    .then((settled) => {
                      setRideOrder(settled);
                      setFailed(false);
                      setUpiPaid(true);
                      void setSoloPassengerPayment(true, 'upi');
                    });
                }
              : undefined
          }
        />
      )}

      {!isSoloWallet ? (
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
              if (!next) {
                setUpiPaid(false);
                void setSoloPassengerPayment(false, tab);
                return;
              }
              if (isCashTab) {
                setCashConfirmTarget({ kind: 'solo', amountRupees: amountDue });
              } else {
                setUpiPaid(true);
                void setSoloPassengerPayment(true, 'upi');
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
