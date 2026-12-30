import { openGoogleMaps } from '../../utils/openGoogleMaps';
import { getRideStops } from '../../utils/rideStops';
import { RouteTimeline } from '../../components/RouteTimeline';
import { useUiText } from '../../i18n/useUiText';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import * as Linking from 'expo-linking';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppButton,
  Card,
  Avatar,
  BottomSheet,
  Icon,
  IconButton,
  InnerTile,
  QueuedNextRideBanner,
  SeatDotsIndicator,
  SharedRideChip,
  SharedStopsPreview,
  TextField,
} from '../../components';
import { useRideRouteEstimate } from '../../components/rideMapSignal';
import { PulseHalo } from '../../components/motion/PulseHalo';
import { SwipeToConfirm } from '../../components/motion/SwipeToConfirm';
import { GlassBackdrop, GlassBackground } from '../../components/glass/GlassBackground';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { ScheduledReminderBanner } from '../../components/scheduled/ScheduledReminderBanner';
import { isDemoMode, SCHEDULED_RIDE_POLICY } from '../../config/policy';
import { useAndroidBackGuard } from '../../hooks/useAndroidBackGuard';
import { useDebouncePress } from '../../hooks/useDebouncePress';
import { useTheme } from '../../hooks/useTheme';
import { RideOverlayStackParamList, RootStackParamList } from '../../navigation/types';
import { locationService } from '../../services/location/locationService';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatDistance, formatMinutes } from '../../utils/format';
import { getNextPendingSharedStop } from '../../utils/rideStateMachine';
import {
  calculateDistanceMeters,
  canMarkScheduledArrived,
} from '../../utils/scheduledRideStateMachine';

type Nav = CompositeNavigationProp<
  NativeStackNavigationProp<RideOverlayStackParamList, 'NavigateToPickup'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const CANCEL_REASONS = [
  'Passenger is taking too long',
  'Wrong or unreachable pickup',
  'Unable to contact passenger',
  'Vehicle issue',
  'Other (specify)',
];

export function NavigateToPickupScreen() {
  const ui = useUiText();
  const navigation = useNavigation<Nav>();
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const activeRide = useAppStore((s) => s.activeRide);
  const estimate = useRideRouteEstimate();
  const routeInfo = estimate?.rideId === (activeRide?.id ?? '') + activeRide?.status ? estimate : null;
  const unreadChatCount = useAppStore((s) => s.unreadChatCount);
  const markArrived = useAppStore((s) => s.markArrived);
  const cancelActiveRide = useAppStore((s) => s.cancelActiveRide);
  const showToast = useAppStore((s) => s.showToast);

  const [cancelSheetOpen, setCancelSheetOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [otherReason, setOtherReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  useAndroidBackGuard(true, () => {
    showToast(ui("Complete or cancel the active ride before leaving."), 'info');
  });

  const handleArrived = useDebouncePress(async () => {
    if (activeRide?.scheduledPickupAt) {
      const timeCheck = canMarkScheduledArrived(activeRide.scheduledPickupAt);
      if (!timeCheck.allowed) {
        showToast(
          t('scheduled.arrivedTooEarlyToast', { minutes: timeCheck.minutesRemaining }),
          'warning',
        );
        return;
      }
      const loc = await locationService.getCurrentPositionResult();
      if (loc.status === 'permission-denied' || loc.status === 'services-disabled') {
        showToast(t('scheduled.locationRequiredForArrived'), 'warning');
        void locationService.ensureGpsPermissionOrOpenSettings();
        return;
      }
      if (loc.status === 'ready' && !isDemoMode()) {
        const distMeters = calculateDistanceMeters(loc.coords, activeRide.pickup);
        if (distMeters > SCHEDULED_RIDE_POLICY.pickupArrivalRadiusMeters) {
          showToast(t('scheduled.moveCloserToPickupToast'), 'warning');
          return;
        }
      }
    }
    setLoading(true);
    try {
      await markArrived();
      navigation.replace('Arrived');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.startsWith('ARRIVED_TOO_EARLY:')) {
        const mins = Number(msg.split(':')[1] || 1);
        showToast(t('scheduled.arrivedTooEarlyToast', { minutes: mins }), 'warning');
      } else {
        showToast(t('system.genericErrorBody'), 'warning');
      }
    } finally {
      setLoading(false);
    }
  });

  const handleCancelReason = async (reason: string) => {
    if (cancelling) return;
    setCancelling(true);
    try {
      const cancelled = await cancelActiveRide(reason, false);
      if (cancelled) {
        setCancelSheetOpen(false);
        navigation.replace('Cancelled', { ride: cancelled });
      }
    } catch {
      showToast(t('system.genericErrorBody'), 'warning');
    } finally { setCancelling(false); }
  };

  if (!activeRide) return null;

  const followRoute = () => {
    void openGoogleMaps(activeRide.pickup).catch(() =>
      showToast(ui("Could not open Google Maps."), 'warning'),
    );
  };



  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <GlassBackground variant="plain" />
      {/* 5–7. Bottom Frosted Glass Sheet overlapping map */}
      <View
        style={[
          styles.sheetOuter,
          {
            backgroundColor: colors.glassFrosted,
            borderColor: colors.glassBorder,
            borderTopLeftRadius: radii.xl,
            borderTopRightRadius: radii.xl,
            shadowColor: colors.glassShadow,
            paddingBottom: Math.max(insets.bottom, spacing.sm),
          },
        ]}
      >
        <GlassBackdrop intensity={26} />
        <ScrollView
          bounces={false}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            padding: spacing.lg,
            paddingBottom: spacing.sm,
            gap: spacing.sm,
          }}
        >
          <QueuedNextRideBanner />
          <ScheduledReminderBanner
            onOpenRide={(rideId) =>
              navigation.navigate('Main', {
                screen: 'ScheduledTab',
                params: { screen: 'ScheduledRideDetail', params: { rideId } },
              })
            }
          />

          {getRideStops(activeRide).length ? (
            <Card style={{ gap: spacing.xs }}>
              <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{t('ride.passengerStopsTitle')}</Text>
              <RouteTimeline pickupLabel={t('ride.pickup')} pickupAddress={activeRide.pickup.address} stops={getRideStops(activeRide)} dropLabel={t('ride.drop')} dropAddress={activeRide.drop.address} />
            </Card>
          ) : null}
          {/* a) Pickup Location Row (with shared next-stop badge when shared) */}
          {activeRide.rideMode === 'shared' && activeRide.sharedRide ? (
            <View style={{ gap: spacing.xs }}>
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}
              >
                <SharedRideChip />
                <SeatDotsIndicator
                  filled={activeRide.sharedRide.seatsFilled}
                  capacity={activeRide.sharedRide.seatCapacity}
                />
              </View>
              {(() => {
                const nextStop = getNextPendingSharedStop(activeRide.sharedRide);
                if (!nextStop) return null;
                return (
                  <InnerTile
                    padding={10}
                    style={{ borderWidth: 1, borderColor: colors.sharedBorder, gap: 3 }}
                  >
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                      style={[
                        typography.caption,
                        { color: colors.sharedAccent, fontWeight: '700' },
                      ]}
                    >
                      {t('shared.nextStopTitle')}: {nextStop.passengerName} ({t('ride.pickup')})
                    </Text>
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                      numberOfLines={1}
                      style={[typography.bodyStrong, { color: colors.textPrimary }]}
                    >
                      {nextStop.address}
                    </Text>
                  </InnerTile>
                );
              })()}
              <SharedStopsPreview shared={activeRide.sharedRide} />
            </View>
          ) : null}

          {/* Pickup ETA: the one number the driver needs while driving */}
          <View style={styles.etaHead}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textSecondary }]}
              >{ui("Pickup in")}</Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                numberOfLines={1}
                style={[
                  typography.largeNumber,
                  {
                    color: colors.textPrimary,
                    fontSize: 34,
                    lineHeight: 40,
                    letterSpacing: -0.5,
                    fontVariant: ['tabular-nums'],
                  },
                ]}
              >
                {routeInfo ? formatMinutes(Math.ceil(routeInfo.durationS / 60)) : formatMinutes(activeRide.etaMinutes)}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                numberOfLines={1}
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                {routeInfo ? formatDistance(routeInfo.distanceM / 1000) : 'Route distance unavailable'} away
              </Text>
            </View>
            <PulseHalo color={colors.primary} size={56} spread={1.7}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={ui("Open Google Maps to pickup")}
                onPress={followRoute}
                style={[styles.navFab, { backgroundColor: colors.primary }]}
              >
                <Icon name="Navigation" size={24} color={colors.onPrimary} strokeWidth={2.2} />
              </Pressable>
            </PulseHalo>
          </View>

          <View style={[styles.pickupRow, { borderColor: colors.border }]}>
            <View style={[styles.pickupDot, { backgroundColor: colors.online }]} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              numberOfLines={2}
              style={[typography.bodyStrong, { color: colors.textPrimary, flex: 1 }]}
            >
              {activeRide.pickup.address}
            </Text>
          </View>

          {/* b) Rider Card with Fare Chip + Chat & Call */}
          <InnerTile padding={12} style={styles.riderTile}>
            <Avatar name={activeRide.rider.name} size={42} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  numberOfLines={1}
                  style={[typography.bodyStrong, { color: colors.textPrimary, flexShrink: 1 }]}
                >
                  {activeRide.rider.name}
                </Text>
              </View>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textSecondary }]}
              >{ui("Pickup Rider")}</Text>
            </View>
            <View>
              <IconButton
                icon="MessageSquare"
                variant="surface"
                accessibilityLabel={ui("Chat with rider")}
                onPress={() =>
                  navigation.navigate('Chat', {
                    rideId: activeRide.id,
                    riderName: activeRide.rider.name,
                  })
                }
              />
              {unreadChatCount > 0 ? (
                <View style={[styles.badgeDot, { backgroundColor: colors.dangerDot }]} />
              ) : null}
            </View>
            <IconButton
              icon="Phone"
              variant="surface"
              accessibilityLabel={ui("Call rider")}
              onPress={() => {
                const phone = String(activeRide.rider.phone ?? '').replace(/[^\d+]/g, '');
                if (!phone) {
                  showToast('Rider phone number is not available.', 'warning');
                  return;
                }
                // Opens the phone's own dial pad with the rider's number filled in.
                void Linking.openURL(`tel:${phone}`).catch(() =>
                  showToast('Could not open the phone dialer.', 'warning'),
                );
              }}
            />
          </InnerTile>

        </ScrollView>

        {/* 6. Full-width Start Navigation Pill + Compact Secondary Actions */}
        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs, gap: spacing.xs }}>
          <View style={styles.primaryCtaRow}>
            <AppButton
              label={ui("Start navigation")}
              variant="secondary"
              icon="Navigation"
              onPress={followRoute}
              style={{ flex: 1 }}
            />
            <IconButton icon="ShieldAlert" variant="danger" accessibilityLabel={t('ride.sos')} onPress={() => navigation.navigate('SOS', { rideId: activeRide.id })} />
            <IconButton
              icon="X"
              variant="danger"
              accessibilityLabel={t('ride.cancelRide')}
              onPress={() => setCancelSheetOpen(true)}
            />
          </View>
          <SwipeToConfirm
            label={loading ? ui("Confirming…") : ui("Swipe when arrived")}
            accessibilityLabel={t('ride.arrivedAtPickup')}
            icon="MapPin"
            disabled={loading}
            resetAfterMs={1500}
            onConfirm={() => void handleArrived()}
          />

        </View>
      </View>

      <BottomSheet visible={cancelSheetOpen} onClose={() => { if (!cancelling) { setCancelSheetOpen(false); setCancelReason(''); setOtherReason(''); } }} dismissible={!cancelling} resizable maxHeightFraction={0.78}
        footer={<View style={{ gap: 8 }}>
          <AppButton label={ui("Confirm cancellation")} variant="danger" loading={cancelling} disabled={!cancelReason || (cancelReason === 'Other (specify)' && !otherReason.trim())} onPress={() => void handleCancelReason(cancelReason === 'Other (specify)' ? otherReason.trim() : cancelReason)} />
          <AppButton label={ui("Keep ride")} variant="secondary" disabled={cancelling} onPress={() => { setCancelSheetOpen(false); setCancelReason(''); setOtherReason(''); }} />
        </View>}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={[typography.title, { color: colors.textPrimary }]}>{ui("Cancel ride")}</Text>
          <IconButton icon="X" accessibilityLabel={ui("Close cancellation")} onPress={() => { if (!cancelling) setCancelSheetOpen(false); }} />
        </View>
        <Text style={[typography.caption, { color: colors.textSecondary, marginVertical: 8 }]}>{ui("Select one reason. Cancellation may affect your cancellation record; any applicable fee is determined by the service.")}</Text>
        {CANCEL_REASONS.map(reason => <Pressable key={reason} accessibilityRole="radio" accessibilityState={{ checked: reason === cancelReason }} onPress={() => setCancelReason(reason)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, marginBottom: 6, borderWidth: 1, borderRadius: 12, borderColor: reason === cancelReason ? colors.primary : colors.border, backgroundColor: reason === cancelReason ? colors.primarySoft : colors.surface }}>
          <Icon name={reason === cancelReason ? 'CheckCircle2' : 'XCircle'} color={colors.primary} size={20} /><Text style={[typography.body, { flex: 1, color: colors.textPrimary }]}>{ui(reason)}</Text>
        </Pressable>)}
        {cancelReason === 'Other (specify)' ? <TextField label={ui("Cancellation reason")} value={otherReason} onChangeText={setOtherReason} /> : null}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  stackedPill: {
    borderWidth: 1,
    padding: 4,
    alignItems: 'center',
    shadowOpacity: 0,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  stackedBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackDivider: {
    width: 24,
    height: 1,
  },
  sheetOuter: {
    flex: 1,
    marginTop: 0,
    borderWidth: 1,
    borderBottomWidth: 0,
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -8 },
    elevation: 0,
    overflow: 'hidden',
  },
  etaHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  navFab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
  },
  pickupDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  riderTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  primaryCtaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badgeDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});