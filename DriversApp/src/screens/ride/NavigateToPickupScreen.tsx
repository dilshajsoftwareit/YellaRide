import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import * as Linking from 'expo-linking';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppButton,
  ScreenHeader,
  Avatar,
  BottomSheet,
  Icon,
  IconButton,
  InnerTile,
  ListRow,
  QueuedNextRideBanner,
  SeatDotsIndicator,
  SharedRideChip,
  SharedStopsPreview,
  StatusChip,
} from '../../components';
import { LiveNavMap, vehicleKindFromType } from '../../components/LiveNavMap';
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
import { formatDistance, formatINR, formatMinutes, formatPaise } from '../../utils/format';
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
  'Heavy traffic / road blocked',
  'Rider requested cancellation',
  'Vehicle issue',
  'Pickup location unsafe',
];

export function NavigateToPickupScreen() {
  const navigation = useNavigation<Nav>();
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  const activeRide = useAppStore((s) => s.activeRide);
  const coords = useAppStore((s) => s.coords);
  const vehicleType = useAppStore((s) => s.driver?.vehicle?.type);
  const unreadChatCount = useAppStore((s) => s.unreadChatCount);
  const markArrived = useAppStore((s) => s.markArrived);
  const cancelActiveRide = useAppStore((s) => s.cancelActiveRide);
  const showToast = useAppStore((s) => s.showToast);

  const [cancelSheetOpen, setCancelSheetOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [overviewSignal, setOverviewSignal] = useState(0);

  useAndroidBackGuard(true, () => {
    showToast('Complete or cancel the active ride before leaving.', 'info');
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
    setCancelSheetOpen(false);
    try {
      const cancelled = await cancelActiveRide(reason, false);
      if (cancelled) {
        navigation.replace('Cancelled', { ride: cancelled });
      }
    } catch {
      showToast(t('system.genericErrorBody'), 'warning');
    }
  };

  if (!activeRide) return null;

  // Navigation stays inside the app: this re-centres and follows the driver.
  const followRoute = () => setRecenterSignal((n) => n + 1);

  const fuelLiters = `${Math.max(0.2, activeRide.distanceKm * 0.08).toFixed(1)} L`;
  const mapHeight = Math.min(240, Math.max(150, Math.round(height * 0.28)));

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <GlassBackground variant="plain" />
      <View style={{ paddingTop: insets.top }}>
        <ScreenHeader
          title="Navigate to pickup"
          subtitle="Drive to the pickup location to meet your rider."
          onBack={() => setCancelSheetOpen(true)}
          right={
            <IconButton
              icon="ShieldAlert"
              variant="danger"
              accessibilityLabel={t('ride.sos')}
              onPress={() => navigation.navigate('SOS', { rideId: activeRide.id })}
            />
          }
        />
      </View>

      {/* 1–4. Full-bleed Pale Map filling top ~45–50%, transparent status bar area */}
      <View
        style={{
          height: mapHeight,
          marginHorizontal: spacing.md,
          marginBottom: 12,
          borderRadius: radii.xl,
          overflow: 'hidden',
        }}
      >
        <LiveNavMap
          driverCoords={coords}
          destination={activeRide.pickup}
          vehicleKind={vehicleKindFromType(vehicleType as string | undefined)}
          height={mapHeight}
          style={{ borderRadius: radii.xl }}
          recenterSignal={recenterSignal}
          overviewSignal={overviewSignal}
          leftStackOverlay={
            <View
              style={[
                styles.stackedPill,
                {
                  backgroundColor: colors.glassFallback,
                  borderColor: colors.glassBorder,
                  borderRadius: radii.md,
                  shadowColor: colors.glassShadow,
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Show whole route"
                onPress={() => setOverviewSignal((n) => n + 1)}
                style={styles.stackedBtn}
              >
                <Icon name="Route" size={18} color={colors.textPrimary} strokeWidth={1.75} />
              </Pressable>
              <View style={[styles.stackDivider, { backgroundColor: colors.borderStrong }]} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Recenter map on driver"
                onPress={followRoute}
                style={styles.stackedBtn}
              >
                <Icon name="LocateFixed" size={18} color={colors.textPrimary} strokeWidth={1.75} />
              </Pressable>
            </View>
          }
        />
      </View>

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
                <StatusChip
                  label={t('shared.totalPayoutChip', {
                    amount: formatPaise(activeRide.sharedRide.driverNetPaise),
                  })}
                  tone="online"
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
              >
                Pickup in
              </Text>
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
                {formatMinutes(activeRide.etaMinutes)}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                numberOfLines={1}
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                {formatDistance(activeRide.distanceKm)} away · fuel {fuelLiters}
              </Text>
            </View>
            <PulseHalo color={colors.primary} size={56} spread={1.7}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Follow route to pickup"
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
                <StatusChip label={formatINR(activeRide.fare)} tone="online" />
              </View>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                Pickup Rider
              </Text>
            </View>
            <View>
              <IconButton
                icon="MessageSquare"
                variant="surface"
                accessibilityLabel="Chat with rider"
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
              accessibilityLabel="Call rider"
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
              label="Start navigation"
              variant="secondary"
              icon="Navigation"
              onPress={followRoute}
              style={{ flex: 1 }}
            />
            <IconButton
              icon="X"
              variant="danger"
              accessibilityLabel={t('ride.cancelRide')}
              onPress={() => setCancelSheetOpen(true)}
            />
          </View>
          <SwipeToConfirm
            label={loading ? 'Confirming…' : 'Swipe when arrived'}
            accessibilityLabel={t('ride.arrivedAtPickup')}
            icon="MapPin"
            disabled={loading}
            resetAfterMs={1500}
            onConfirm={() => void handleArrived()}
          />
        </View>
      </View>

      <BottomSheet visible={cancelSheetOpen} onClose={() => setCancelSheetOpen(false)}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[
            typography.title,
            { color: colors.textPrimary, marginBottom: spacing.sm, textAlign: 'center' },
          ]}
        >
          {t('ride.cancelReasonTitle')}
        </Text>
        {CANCEL_REASONS.map((reason, idx) => (
          <ListRow
            key={reason}
            title={reason}
            icon="XCircle"
            iconTone="danger"
            hideDivider={idx === CANCEL_REASONS.length - 1}
            onPress={() => void handleCancelReason(reason)}
          />
        ))}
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