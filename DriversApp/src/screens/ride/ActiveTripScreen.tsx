import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  BottomSheet,
  Card,
  IconButton,
  InnerTile,
  OTPInput,
  QueuedNextRideBanner,
  ScreenContainer,
  ScreenHeader,
  SeatDotsIndicator,
  SharedJoinOfferSheet,
  SharedRideChip,
  StatusChip,
  StepTimeline,
  TimelineStep,
} from '../../components';
import { Icon } from '../../components/Icon';
import { LiveNavMap, vehicleKindFromType } from '../../components/LiveNavMap';
import { PulseHalo } from '../../components/motion/PulseHalo';
import { SwipeToConfirm } from '../../components/motion/SwipeToConfirm';
import { isDemoMode } from '../../config/policy';
import { ScheduledReminderBanner } from '../../components/scheduled/ScheduledReminderBanner';
import { useAndroidBackGuard } from '../../hooks/useAndroidBackGuard';
import { useDebouncePress } from '../../hooks/useDebouncePress';
import { useTheme } from '../../hooks/useTheme';
import { RideOverlayStackParamList, RootStackParamList } from '../../navigation/types';
import { apiService } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import { NextRideRequestSheet } from './NextRideRequestSheet';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { RideStatus, SharedPassenger } from '../../types';
import { formatDistance, formatINR, formatMinutes, formatPaise } from '../../utils/format';
import {
  buildSharedTripStopsCountLabel,
  getNextPendingSharedStop,
  isSharedRideAllCompleted,
} from '../../utils/rideStateMachine';

type Nav = CompositeNavigationProp<
  NativeStackNavigationProp<RideOverlayStackParamList, 'ActiveTrip'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export function ActiveTripScreen() {
  const navigation = useNavigation<Nav>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const activeRide = useAppStore((s) => s.activeRide);
  const nextRide = useAppStore((s) => s.nextRide);
  const coords = useAppStore((s) => s.coords);
  const vehicleType = useAppStore((s) => s.driver?.vehicle?.type);
  const completeTrip = useAppStore((s) => s.completeTrip);
  const verifySharedPickup = useAppStore((s) => s.verifySharedPickup);
  const dropSharedPassenger = useAppStore((s) => s.dropSharedPassenger);
  const cancelSharedPassenger = useAppStore((s) => s.cancelSharedPassenger);
  const respondSharedJoinOffer = useAppStore((s) => s.respondSharedJoinOffer);
  const showToast = useAppStore((s) => s.showToast);

  const [loading, setLoading] = useState(false);
  const [otpTargetPax, setOtpTargetPax] = useState<SharedPassenger | null>(null);
  const [paxOtp, setPaxOtp] = useState('');
  const [paxOtpError, setPaxOtpError] = useState<string | undefined>();
  const completionStartedRef = useRef(false);

  useAndroidBackGuard(true, () => {
    showToast('Cannot exit during an active trip.', 'warning');
  });

  const handleComplete = useDebouncePress(async () => {
    if (activeRide?.status === RideStatus.COMPLETED) {
      navigation.replace('TripCompleted');
      return;
    }
    if (
      activeRide?.rideMode === 'shared' &&
      activeRide.sharedRide &&
      !isSharedRideAllCompleted(activeRide.sharedRide)
    ) {
      showToast(t('shared.completeBlockedToast'), 'warning');
      return;
    }
    if (completionStartedRef.current) return;
    completionStartedRef.current = true;
    setLoading(true);
    try {
      await completeTrip();
      navigation.replace('TripCompleted');
    } catch {
      completionStartedRef.current = false;
      showToast('Could not complete this trip. Please retry.', 'warning');
    } finally {
      setLoading(false);
    }
  });

  if (!activeRide) return null;

  const isShared = activeRide.rideMode === 'shared' && Boolean(activeRide.sharedRide);
  const shared = activeRide.sharedRide;
  const nextStop = shared ? getNextPendingSharedStop(shared) : null;
  const sharedAllDone = shared ? isSharedRideAllCompleted(shared) : true;

  const handleVerifyPassengerOtp = async () => {
    if (!otpTargetPax) return;
    const ok = await verifySharedPickup(otpTargetPax.id, paxOtp);
    if (!ok) {
      setPaxOtpError(t('ride.invalidPin'));
      return;
    }
    setOtpTargetPax(null);
    setPaxOtp('');
    setPaxOtpError(undefined);
    showToast(t('shared.passengerBoardedToast', { name: otpTargetPax.name }), 'success');
  };

  const handleShareTrip = async () => {
    const res = await apiService.safety.shareLiveTrip(activeRide.id);
    await Share.share({
      message: `Track my YellaRide trip with ${activeRide.rider.name}: ${res.shareUrl}`,
    });
  };

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t('ride.activeTrip')}
          subtitle={`${formatMinutes(activeRide.etaMinutes)} • ${formatDistance(activeRide.distanceKm)}`}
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
        <SwipeToConfirm
          label={
            loading
              ? 'Completing…'
              : isShared && !sharedAllDone
                ? 'Drop all riders to finish'
                : 'Swipe to complete trip'
          }
          accessibilityLabel={t('ride.completeTrip')}
          icon="CheckCircle2"
          disabled={loading || (isShared && !sharedAllDone)}
          resetAfterMs={1500}
          onConfirm={() => void handleComplete()}
        />
      }
    >
      <Card ink padding={18} style={styles.hero}>
        <PulseHalo color={colors.onInk} size={50} spread={1.8}>
          <View style={[styles.heroBadge, { backgroundColor: colors.onInk }]}>
            <Icon name="Navigation" size={22} color={colors.primary} strokeWidth={2.2} />
          </View>
        </PulseHalo>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            numberOfLines={1}
            style={[typography.title, { color: colors.onInk }]}
          >
            Dropping {activeRide.rider.name.split(' ')[0]}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            numberOfLines={1}
            style={[typography.caption, { color: colors.onInkMuted }]}
          >
            {activeRide.drop.address}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[
              typography.mediumNumber,
              { color: colors.onInk, fontSize: 24, lineHeight: 28, fontVariant: ['tabular-nums'] },
            ]}
          >
            {formatMinutes(activeRide.etaMinutes)}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.onInkMuted }]}
          >
            {formatDistance(activeRide.distanceKm)}
          </Text>
        </View>
      </Card>
      <Card style={{ padding: 6, marginBottom: spacing.md }}>
        <LiveNavMap
          driverCoords={coords}
          destination={activeRide.drop}
          vehicleKind={vehicleKindFromType(vehicleType as string | undefined)}
          height={240}
          style={{ borderRadius: 16 }}
        />
      </Card>

      {isShared && shared ? (
        <View style={{ gap: spacing.md, marginBottom: spacing.md }}>
          <Card style={{ gap: spacing.sm, borderColor: colors.sharedBorder, borderWidth: 1 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 6,
              }}
            >
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}
              >
                <SharedRideChip />
                <SeatDotsIndicator filled={shared.seatsFilled} capacity={shared.seatCapacity} />
              </View>
              <StatusChip
                label={t('shared.stopsProgress', {
                  progress: buildSharedTripStopsCountLabel(shared),
                })}
                tone="info"
              />
            </View>

            {nextStop ? (
              <InnerTile
                padding={12}
                style={{ gap: spacing.xs, borderWidth: 1, borderColor: colors.sharedBorder }}
              >
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.sharedAccent, fontWeight: '700' }]}
                >
                  {t('shared.nextStopTitle')} •{' '}
                  {nextStop.type === 'pickup' ? t('ride.pickup') : t('ride.drop')}
                </Text>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.subtitle, { color: colors.textPrimary }]}
                >
                  {nextStop.passengerName}
                </Text>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.caption, { color: colors.textSecondary }]}
                >
                  {nextStop.address}
                </Text>
                <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: 4 }}>
                  {nextStop.type === 'pickup' ? (
                    <>
                      <AppButton
                        label={t('shared.verifyPickupCta')}
                        variant="primary"
                        icon="KeyRound"
                        style={{ flex: 1.4 }}
                        onPress={() => {
                          const pax = shared.passengers.find((p) => p.id === nextStop.passengerId);
                          if (pax) {
                            setOtpTargetPax(pax);
                            setPaxOtp('');
                            setPaxOtpError(undefined);
                          }
                        }}
                      />
                      <AppButton
                        label={t('shared.noShowBtn')}
                        variant="danger"
                        icon="UserX"
                        style={{ flex: 1 }}
                        onPress={() => void cancelSharedPassenger(nextStop.passengerId, true)}
                      />
                    </>
                  ) : (
                    <AppButton
                      label={t('shared.confirmDropCta', {
                        name: nextStop.passengerName.split(' ')[0],
                      })}
                      variant="online"
                      icon="CheckCircle2"
                      style={{ flex: 1 }}
                      onPress={() => void dropSharedPassenger(nextStop.passengerId)}
                    />
                  )}
                </View>
              </InnerTile>
            ) : (
              <StatusChip label={t('shared.allDroppedReady')} tone="online" icon="CheckCircle2" />
            )}

            <StepTimeline
              steps={shared.stops.map((st, idx): TimelineStep => {
                const isNext = nextStop?.id === st.id;
                return {
                  label: `${idx + 1}. ${st.passengerName.split(' ')[0]} • ${st.type === 'pickup' ? t('ride.pickup') : t('ride.drop')}`,
                  detail: st.address,
                  time: `${st.etaMinutes}m`,
                  state: st.cancelled
                    ? 'danger'
                    : st.completed
                      ? 'done'
                      : isNext
                        ? 'active'
                        : 'pending',
                };
              })}
            />

            <View style={{ gap: spacing.xs }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}
              >
                {t('shared.passengersHeader')}
              </Text>
              {shared.passengers.map((pax) => {
                const tone =
                  pax.status === 'DROPPED'
                    ? 'online'
                    : pax.status === 'PICKED'
                      ? 'info'
                      : pax.status === 'WAITING'
                        ? 'warning'
                        : 'danger';
                return (
                  <InnerTile
                    key={pax.id}
                    padding={10}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                        numberOfLines={1}
                        style={[typography.bodyStrong, { color: colors.textPrimary }]}
                      >
                        {pax.name} ({pax.seats})
                      </Text>
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                        style={[typography.caption, { color: colors.textSecondary }]}
                      >
                        {formatPaise(pax.fareSplitPaise)} • {pax.paymentMethod.toUpperCase()}
                      </Text>
                    </View>
                    <StatusChip label={pax.status} tone={tone} />
                  </InnerTile>
                );
              })}
            </View>
          </Card>
        </View>
      ) : (
        <Card animateIn style={{ gap: spacing.sm, marginBottom: spacing.md }}>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: spacing.xs,
            }}
          >
            <StatusChip
              label={`${activeRide.rider.name} • ${formatINR(activeRide.fare)}`}
              tone="online"
            />
            <AppButton
              label={t('ride.shareTrip')}
              variant="ghost"
              icon="Share2"
              onPress={() => void handleShareTrip()}
            />
          </View>
          <StepTimeline
            steps={[
              { label: t('ride.pickup'), detail: activeRide.pickup.address, state: 'done' },
              { label: t('ride.drop'), detail: activeRide.drop.address, state: 'active' },
            ]}
          />
        </Card>
      )}

      <SharedJoinOfferSheet
        offer={shared?.pendingJoinOffer}
        onAccept={() => void respondSharedJoinOffer(true)}
        onDecline={() => void respondSharedJoinOffer(false)}
      />

      <BottomSheet visible={Boolean(otpTargetPax)} onClose={() => setOtpTargetPax(null)}>
        <View style={{ gap: spacing.sm, alignItems: 'center' }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.textPrimary }]}
          >
            {t('shared.verifyPickupTitle', { name: otpTargetPax?.name ?? '' })}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {t('ride.verifySubtitle')}
          </Text>
          <OTPInput
            length={4}
            value={paxOtp}
            onChange={(val) => {
              setPaxOtpError(undefined);
              setPaxOtp(val);
            }}
            error={paxOtpError}
          />
          {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() && otpTargetPax ? (
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textMuted }]}
            >
              PIN: {otpTargetPax.otp} (or 1234)
            </Text>
          ) : null}
          <AppButton
            label={t('shared.confirmBoardedCta')}
            variant="primary"
            disabled={paxOtp.length !== 4}
            onPress={() => void handleVerifyPassengerOtp()}
            style={{ width: '100%' }}
          />
        </View>
      </BottomSheet>

      <QueuedNextRideBanner />
      <ScheduledReminderBanner
        onOpenRide={(rideId) =>
          navigation.navigate('Main', {
            screen: 'ScheduledTab',
            params: { screen: 'ScheduledRideDetail', params: { rideId } },
          })
        }
      />

      {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() && !nextRide ? (
        <NextRideRequestSheet />
      ) : null}
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}
      >
        Hardware back is locked while a trip is in progress.
      </Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 },
  heroBadge: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
});