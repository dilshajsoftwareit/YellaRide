import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  IconButton,
  QueuedNextRideBanner,
  ScreenContainer,
  ScreenHeader,
  SeatDotsIndicator,
  SharedRideChip,
  StatusChip,
} from '../../components';
import { useAndroidBackGuard } from '../../hooks/useAndroidBackGuard';
import { useTheme } from '../../hooks/useTheme';
import { RideOverlayStackParamList, RootStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { computeArrivedWaitState } from '../../utils/arrivedTimer';
import { LiveNavMap, vehicleKindFromType } from '../../components/LiveNavMap';
import { callRider } from '../../utils/callRider';
import { formatDurationSeconds } from '../../utils/format';
import { getNextPendingSharedStop } from '../../utils/rideStateMachine';

type Nav = CompositeNavigationProp<
  NativeStackNavigationProp<RideOverlayStackParamList, 'Arrived'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export function ArrivedScreen() {
  const navigation = useNavigation<Nav>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const coords = useAppStore((s) => s.coords);
  const vehicleType = useAppStore((s) => s.driver?.vehicle?.type);
  const activeRide = useAppStore((s) => s.activeRide);
  const unreadChatCount = useAppStore((s) => s.unreadChatCount);
  const markArrived = useAppStore((s) => s.markArrived);
  const cancelActiveRide = useAppStore((s) => s.cancelActiveRide);
  const cancelSharedPassenger = useAppStore((s) => s.cancelSharedPassenger);
  const showToast = useAppStore((s) => s.showToast);

  const arrivedAt = activeRide?.arrivedAt;
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [noShowLoading, setNoShowLoading] = useState(false);

  useAndroidBackGuard(true, () => {
    showToast(t('ride.completeOrCancelToast'), 'info');
  });

  useEffect(() => {
    if (activeRide && !activeRide.arrivedAt) {
      void markArrived();
    }
  }, [activeRide, markArrived]);

  const syncClock = useCallback(() => {
    setNowMs(Date.now());
  }, []);

  useEffect(() => {
    const timer = setInterval(syncClock, 1000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        syncClock();
      }
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [syncClock, arrivedAt]);

  if (!activeRide) return null;

  const waitState = computeArrivedWaitState(activeRide.arrivedAt, nowMs);
  const canNoShow = waitState.canMarkNoShow;
  const shared = activeRide.rideMode === 'shared' ? activeRide.sharedRide : undefined;
  const nextStop = shared ? getNextPendingSharedStop(shared) : null;

  const handleNoShow = async () => {
    if (!canNoShow) return;
    setNoShowLoading(true);
    try {
      if (shared && nextStop) {
        await cancelSharedPassenger(
          nextStop.passengerId,
          true,
          'Passenger no-show after wait threshold',
        );
        const latest = useAppStore.getState().activeRide;
        if (!latest) {
          navigation.replace('Cancelled', { ride: activeRide });
        } else {
          showToast(t('shared.passengerNoShowToast', { name: nextStop.passengerName }), 'info');
        }
        return;
      }
      const cancelled = await cancelActiveRide('Rider no-show after wait threshold', true);
      if (cancelled) {
        navigation.replace('Cancelled', { ride: cancelled });
      } else {
        // Never fail silently: tell the driver the no-show could not be recorded.
        showToast(t('system.genericErrorBody'), 'warning');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      showToast(
        msg.startsWith('NO_SHOW_WAIT_NOT_ELAPSED')
          ? t('ride.noShowWaitError', { seconds: waitState.remainingSeconds })
          : t('system.genericErrorBody'),
        'warning',
      );
    } finally {
      setNoShowLoading(false);
    }
  };

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t('ride.arrivedAtPickup')}
          subtitle={activeRide.rider.name}
          right={
            <IconButton
              icon="ShieldAlert"
              variant="danger"
              accessibilityLabel={t('ride.sos')}
              onPress={() => navigation.navigate('SOS', { rideId: activeRide.id })}
            />
          }
        />
      }
      footer={
        <View style={{ gap: spacing.xs }}>
          <AppButton
            label={t('ride.verifyTitle')}
            variant="primary"
            icon="QrCode"
            onPress={() => navigation.navigate('VerifyRide')}
          />
          {canNoShow ? (
            <AppButton
              label={t('ride.markNoShow')}
              variant="danger"
              loading={noShowLoading}
              onPress={() => void handleNoShow()}
            />
          ) : null}
        </View>
      }
    >
      <QueuedNextRideBanner />

      {shared ? (
        <Card
          style={{
            gap: spacing.xs,
            marginBottom: spacing.md,
            borderColor: colors.sharedBorder,
            borderWidth: 1,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <SharedRideChip />
            <SeatDotsIndicator filled={shared.seatsFilled} capacity={shared.seatCapacity} />
          </View>
          {nextStop ? (
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              {t('shared.arrivedForPassenger', { name: nextStop.passengerName })}
            </Text>
          ) : null}
        </Card>
      ) : null}

      <Card style={{ padding: 6, marginBottom: spacing.md }}>
        <LiveNavMap
          driverCoords={coords}
          destination={activeRide.drop}
          vehicleKind={vehicleKindFromType(vehicleType as string | undefined)}
          height={210}
          style={{ borderRadius: 16 }}
        />
      </Card>

      <Card
        hero
        animateIn
        style={{
          alignItems: 'center',
          paddingVertical: spacing.xl,
          gap: spacing.sm,
          marginBottom: spacing.md,
        }}
      >
        <IconBadge icon="Clock" tone={canNoShow ? 'warning' : 'online'} size={56} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.caption, { color: colors.textPrimary, opacity: 0.85, textAlign: 'center' }]}
        >
          {t('ride.waitTimer')}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.largeNumber, { color: colors.textPrimary, textAlign: 'center' }]}
        >
          {formatDurationSeconds(waitState.elapsedSeconds)}
        </Text>
        <StatusChip
          label={
            canNoShow
              ? t('ride.noShowAvailable')
              : t('ride.noShowUnlocksIn', { time: formatDurationSeconds(waitState.remainingSeconds) })
          }
          tone={canNoShow ? 'warning' : 'info'}
        />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.caption, { color: colors.textPrimary, opacity: 0.85, textAlign: 'center' }]}
        >
          {t('ride.noShowRulePlain', {
            minutes: Math.round(waitState.thresholdSeconds / 60),
            fee: waitState.feeRupees,
          })}
        </Text>
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.bodyStrong, { color: colors.textPrimary }]}
        >
          {activeRide.pickup.address}
        </Text>
        <View style={[styles.row, { gap: spacing.sm }]}>
          <IconButton
            accessibilityLabel="Call Rider"
            variant="tinted"
            icon="Phone"
            onPress={() => callRider(activeRide.rider.phone, showToast)}
          />
          <View>
            <IconButton
              accessibilityLabel="Chat"
              variant="tinted"
              icon="MessageSquare"
              onPress={() =>
                navigation.navigate('Chat', {
                  rideId: activeRide.id,
                  riderName: activeRide.rider.name,
                })
              }
            />
            {unreadChatCount > 0 ? (
              <View
                style={{
                  position: 'absolute',
                  top: 6,
                  right: 6,
                  width: 9,
                  height: 9,
                  borderRadius: 5,
                  backgroundColor: colors.dangerDot,
                }}
              />
            ) : null}
          </View>
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },
});