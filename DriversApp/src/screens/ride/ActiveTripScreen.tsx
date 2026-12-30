import { openGoogleMaps } from '../../utils/openGoogleMaps';
import { PaymentScreen } from './PaymentScreen';
import { getNextRideStop, getRideStops, rideRouteLegKey } from '../../utils/rideStops';
import { useUiText } from '../../i18n/useUiText';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Pressable, Share, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  BottomSheet,
  Card,
  IconButton,
  InnerTile,
  TextField,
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
import { PulseHalo } from '../../components/motion/PulseHalo';
import { SwipeToConfirm } from '../../components/motion/SwipeToConfirm';
import { isDemoMode } from '../../config/policy';
import { ScheduledReminderBanner } from '../../components/scheduled/ScheduledReminderBanner';
import { useAndroidBackGuard } from '../../hooks/useAndroidBackGuard';
import { useDebouncePress } from '../../hooks/useDebouncePress';
import { useRideRouteEstimate } from '../../components/rideMapSignal';
import { useTheme } from '../../hooks/useTheme';
import { RideOverlayStackParamList, RootStackParamList } from '../../navigation/types';
import { apiService } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import { NextRideRequestSheet } from './NextRideRequestSheet';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { RideStatus, SharedPassenger } from '../../types';
import { formatDistance, formatMinutes } from '../../utils/format';
import {
  buildSharedTripStopsCountLabel,
  getNextPendingSharedStop,
  unpaidSharedDrops,
  currentDropGroup,
  isSharedRideAllCompleted,
} from '../../utils/rideStateMachine';

type Nav = CompositeNavigationProp<
  NativeStackNavigationProp<RideOverlayStackParamList, 'ActiveTrip'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export function ActiveTripScreen() {
  const ui = useUiText();
  const navigation = useNavigation<Nav>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const activeRide = useAppStore((s) => s.activeRide);
  const estimate = useRideRouteEstimate();
  const routeInfo = estimate?.rideId === rideRouteLegKey(activeRide) ? estimate : null;
  const nextRide = useAppStore((s) => s.nextRide);
  const completeTrip = useAppStore((s) => s.completeTrip);
  const completeRideStop = useAppStore(s => s.completeRideStop);
  const simulatePassengerStop = useAppStore(s => s.simulatePassengerStop);
  const verifySharedPickup = useAppStore((s) => s.verifySharedPickup);
  const dropSharedPassenger = useAppStore((s) => s.dropSharedPassenger);
  const cancelSharedPassenger = useAppStore((s) => s.cancelSharedPassenger);
  const respondSharedJoinOffer = useAppStore((s) => s.respondSharedJoinOffer);
  const showToast = useAppStore((s) => s.showToast);

  const [loading, setLoading] = useState(false);
  const [stopBusy, setStopBusy] = useState(false);
  const stopBusyRef = useRef(false);
  const [otpTargetPax, setOtpTargetPax] = useState<SharedPassenger | null>(null);
  const [paxVerifying, setPaxVerifying] = useState(false);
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
    if (getNextRideStop(useAppStore.getState().activeRide)) { showToast(t('ride.completeStopsFirst'), 'warning'); return; }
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

  const handleVerifyPassengerOtp = useDebouncePress(async () => {
    if (!otpTargetPax || paxVerifying || !/^\d{4}$/.test(paxOtp)) return;
    Keyboard.dismiss();
    setPaxVerifying(true);
    try {
    const ok = await verifySharedPickup(otpTargetPax.id, paxOtp);
    if (!ok) {
      setPaxOtpError(t('ride.invalidPin'));
      setPaxOtp('');
      return;
    }
    setOtpTargetPax(null);
    setPaxOtp('');
    setPaxOtpError(undefined);
    showToast(t('shared.passengerBoardedToast', { name: otpTargetPax.name }), 'success');
    } catch { setPaxOtpError(t('system.genericErrorBody')); } finally { setPaxVerifying(false); }
  });

  if (!activeRide) return null;

  const isShared = activeRide.rideMode === 'shared' && Boolean(activeRide.sharedRide);
  const shared = activeRide.sharedRide;
  if (shared && unpaidSharedDrops(shared).length) return <PaymentScreen />;
  const dropGroup = shared ? currentDropGroup(shared) : [];
  const nextStop = shared ? getNextPendingSharedStop(shared) : null;
  const sharedAllDone = shared ? isSharedRideAllCompleted(shared) : true;
  const orderedStops = getRideStops(activeRide);
  const nextSoloStop = getNextRideStop(activeRide);
  const stopNumber = nextSoloStop ? orderedStops.findIndex(stop => stop.id === nextSoloStop.id) + 1 : 0;
  const nextDestination = nextStop ?? nextSoloStop ?? activeRide.drop;
  const handleStopReached = async () => {
    if (!nextSoloStop || stopBusyRef.current) return;
    stopBusyRef.current = true;
    setStopBusy(true);
    try {
      await completeRideStop(nextSoloStop.id);
      showToast(t('ride.stopReachedToast'), 'success');
    } catch {
      showToast(t('ride.stopUpdateFailed'), 'warning');
    } finally {
      stopBusyRef.current = false;
      setStopBusy(false);
    }
  };

  const handleShareTrip = async () => {
    const res = await apiService.safety.shareLiveTrip(activeRide.id);
    await Share.share({
      message: `Track my YellaRide trip with ${activeRide.rider.name}: ${res.shareUrl}`,
    });
  };

  return (
    <ScreenContainer nativeKeyboardResize edges={['bottom']}
      header={
        <ScreenHeader
          title={t('ride.activeTrip')}
          subtitle={nextSoloStop ? t('ride.passengerStopNumber', { number: stopNumber }) + ': ' + nextDestination.address : t(nextStop?.type === 'pickup' ? 'ride.pickup' : 'ride.drop') + ': ' + nextDestination.address.split(',')[0]}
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
          key={nextSoloStop?.id ?? 'complete-trip'}
          label={
            stopBusy ? t('ride.stopUpdating') : nextSoloStop ? t('ride.swipeStopReached', { number: stopNumber }) :
            loading
              ? 'Completing…'
              : isShared && !sharedAllDone
                ? 'Drop all riders to finish'
                : 'Swipe to complete trip'
          }
          accessibilityLabel={nextSoloStop ? t('ride.swipeStopReached', { number: stopNumber }) : t('ride.completeTrip')}
          icon="CheckCircle2"
          disabled={loading || stopBusy || (isShared && !sharedAllDone)}
          resetAfterMs={1500}
          onConfirm={() => void (nextSoloStop ? handleStopReached() : handleComplete())}
        />
      }
    >
      <Card ink padding={18} style={styles.hero}>
        <PulseHalo color={colors.onInk} size={50} spread={1.8}>
          <Pressable accessibilityRole="button" accessibilityLabel={ui("Open Google Maps to destination")}
            onPress={() => void openGoogleMaps(nextDestination).catch(() => showToast(ui("Could not open Google Maps."), 'warning'))}
            style={[styles.heroBadge, { backgroundColor: colors.onInk }]}>
            <Icon name="Navigation" size={22} color={colors.primary} strokeWidth={2.2} />
          </Pressable>
        </PulseHalo>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            numberOfLines={1}
            style={[typography.title, { color: colors.onInk }]}
          >
            {nextSoloStop ? t('ride.passengerStopNumber', { number: stopNumber }) : t('ride.drop') + ' · ' + activeRide.rider.name.split(' ')[0]}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            numberOfLines={1}
            style={[typography.caption, { color: colors.onInkMuted }]}
          >
            {nextDestination.address}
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
            {routeInfo ? formatMinutes(Math.ceil(routeInfo.durationS / 60)) : nextSoloStop ? "—" : formatMinutes(activeRide.etaMinutes)}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.onInkMuted }]}
          >
            {routeInfo ? formatDistance(routeInfo.distanceM / 1000) : 'Route distance unavailable'}
          </Text>
        </View>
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
                  {dropGroup.length ? dropGroup.map(stop => stop.passengerName).join(', ') : nextStop.passengerName}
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
                        name: dropGroup.map(stop => stop.passengerName.split(' ')[0]).join(', '),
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
                        {pax.status}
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
              label={activeRide.rider.name}
              tone="online"
            />
            <AppButton
              label={t('ride.shareTrip')}
              variant="ghost"
              icon="Share2"
              onPress={() => void handleShareTrip()}
            />
          </View>
          {orderedStops.length ? <StatusChip label={t('ride.passengerStopsProgress', { visited: orderedStops.filter(stop => stop.completedAt).length, total: orderedStops.length })} tone="info" /> : null}
          <StepTimeline
            steps={[
              { label: t('ride.pickup'), detail: activeRide.pickup.address, state: 'done' },
              ...orderedStops.map((stop, index): TimelineStep => ({
                label: t('ride.passengerStopNumber', { number: index + 1 }),
                detail: stop.address,
                state: stop.completedAt ? 'done' : stop.id === nextSoloStop?.id ? 'active' : 'pending',
              })),
              { label: t('ride.drop'), detail: activeRide.drop.address, state: nextSoloStop ? 'pending' : 'active' },
            ]}
          />
        </Card>
      )}

      {!isShared && isDemoMode() && apiService.mode === 'mock' ? <AppButton
        label={t('ride.demoAddPassengerStop')}
        variant="secondary"
        disabled={stopBusy || loading}
        onPress={() => void simulatePassengerStop().catch(() => showToast(t('ride.stopUpdateFailed'), 'warning'))}
      /> : null}

      <SharedJoinOfferSheet
        offer={shared?.pendingJoinOffer}
        onAccept={() => void respondSharedJoinOffer(true)}
        onDecline={() => void respondSharedJoinOffer(false)}
      />

      <BottomSheet visible={Boolean(otpTargetPax)} dismissible={!paxVerifying} maxHeightFraction={0.95} onClose={() => { if (!paxVerifying) setOtpTargetPax(null); }}>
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
          <View style={{ width: '100%' }}>
            <TextField label={t('ride.enterPin')} value={paxOtp} keyboardType="number-pad"
              maxLength={4} editable={!paxVerifying} autoCorrect={false} placeholder="----"
              style={{ textAlign: 'center', fontSize: 28, letterSpacing: 12, fontVariant: ['tabular-nums'] }}
              onChangeText={(val) => { setPaxOtpError(undefined); setPaxOtp(val.replace(/\D/g, '').slice(0, 4)); }}
              error={paxOtpError} />
          </View>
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
            disabled={paxOtp.length !== 4 || paxVerifying}
            loading={paxVerifying}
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
      >{ui("Hardware back is locked while a trip is in progress.")}</Text>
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