import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  ListRow,
  QueuedNextRideBanner,
  RouteTimeline,
  ScreenContainer,
  ScreenHeader,
  StatusChip,
  UpiQrCard,
} from '../../components';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { isDemoMode, QUEUE_POLICY } from '../../config/policy';
import { useDebouncePress } from '../../hooks/useDebouncePress';
import { useTheme } from '../../hooks/useTheme';
import { PaymentOrder } from '../../mock/wallet/types';
import { navigateAfterPayment } from '../../navigation/rideNavigation';
import { RideOverlayStackParamList } from '../../navigation/types';
import { paymentProviderApi } from '../../services/wallet';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatINR } from '../../utils/format';
import { formatIstDateTime } from '../../utils/istDate';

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
    () => activeRide?.paymentStatus === 'completed',
  );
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
        if (order.state === 'SUCCESS') setUpiPaid(true);
      });
    return () => {
      active = false;
    };
  }, [activeRide, amountDue, driver?.name, receiptShown, tab]);

  const handleCheckUpiStatus = async () => {
    if (!rideOrder) return;
    setCheckingStatus(true);
    try {
      const checked = await paymentProviderApi.checkOrderStatus(rideOrder.orderId);
      setRideOrder(checked);
      if (checked.state === 'SUCCESS') {
        setFailed(false);
        setUpiPaid(true);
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
    activeRide?.paymentStatus === 'completed';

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
          <RouteTimeline
            pickupLabel={t('ride.pickup')}
            pickupAddress={activeRide.pickup.address}
            dropLabel={t('ride.drop')}
            dropAddress={activeRide.drop.address}
            singleLineAddresses
          />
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

  const isCashTab = tab === 'cash';

  return (
    <ScreenContainer
      header={<ScreenHeader title={t('ride.paymentTitle')} />}
      footer={
        <View style={{ gap: spacing.xs }}>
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
            disabled={!isCashTab && !upiPaid}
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
                    });
                }
              : undefined
          }
        />
      )}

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
    </ScreenContainer>
  );
}
