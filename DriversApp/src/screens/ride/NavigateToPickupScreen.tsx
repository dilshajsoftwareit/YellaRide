import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Linking from 'expo-linking';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppButton,
  Avatar,
  BottomSheet,
  Icon,
  IconBadge,
  IconButton,
  InnerTile,
  ListRow,
  MapView,
  QueuedNextRideBanner,
  SeatDotsIndicator,
  SharedRideChip,
  SharedStopsPreview,
  SideProfileCarSvg,
  StatusChip,
} from '../../components';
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
  const driver = useAppStore((s) => s.driver);
  const unreadChatCount = useAppStore((s) => s.unreadChatCount);
  const markArrived = useAppStore((s) => s.markArrived);
  const cancelActiveRide = useAppStore((s) => s.cancelActiveRide);
  const showToast = useAppStore((s) => s.showToast);

  const [cancelSheetOpen, setCancelSheetOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recenterSignal, setRecenterSignal] = useState(0);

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

  const openExternalMaps = () => {
    const { latitude, longitude } = activeRide.pickup;
    void Linking.openURL(
      `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`,
    );
  };

  const fuelLiters = `${Math.max(0.2, activeRide.distanceKm * 0.08).toFixed(1)} L`;
  const mapHeight = Math.min(340, Math.max(220, Math.round(height * 0.44)));

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <GlassBackground variant="plain" />

      {/* 1–4. Full-bleed Pale Map filling top ~45–50%, transparent status bar area */}
      <View style={{ height: mapHeight, width: '100%' }}>
        <MapView
          driverCoords={coords}
          pickup={activeRide.pickup}
          isOnline
          height={mapHeight}
          style={{ borderRadius: 0, borderWidth: 0 }}
          mapLabel={activeRide.pickup.address.split(',')[0]}
          recenterSignal={recenterSignal}
          topLeftOverlay={
            <View style={{ paddingTop: insets.top }}>
              <IconButton
                icon="ChevronLeft"
                variant="surface"
                accessibilityLabel="Ride options / Cancel"
                onPress={() => setCancelSheetOpen(true)}
              />
            </View>
          }
          topRightOverlay={
            <View style={{ paddingTop: insets.top }}>
              <IconButton
                icon="ShieldAlert"
                variant="danger"
                accessibilityLabel={t('ride.sos')}
                onPress={() => navigation.navigate('SOS', { rideId: activeRide.id })}
              />
            </View>
          }
          leftStackOverlay={
            <View
              style={[
                styles.stackedPill,
                {
                  backgroundColor: colors.glassFallback,
                  borderColor: colors.glassBorder,
                  borderRadius: radii.pill,
                  shadowColor: colors.glassShadow,
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open navigation layers"
                onPress={openExternalMaps}
                style={styles.stackedBtn}
              >
                <Icon name="Layers" size={18} color={colors.textPrimary} strokeWidth={1.75} />
              </Pressable>
              <View style={[styles.stackDivider, { backgroundColor: colors.borderStrong }]} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Recenter map on driver"
                onPress={() => setRecenterSignal((s) => s + 1)}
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
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.sm, gap: spacing.sm }}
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
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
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
                      style={[typography.caption, { color: colors.sharedAccent, fontWeight: '700' }]}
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

          <View style={styles.pickupRow}>
            <IconBadge icon="LocateFixed" tone="neutral" size={38} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
                Pickup location
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                numberOfLines={1}
                ellipsizeMode="tail"
                style={[typography.bodyStrong, { color: colors.textPrimary, marginTop: 1 }]}
              >
                {activeRide.pickup.address}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Navigate to pickup"
              onPress={openExternalMaps}
              style={[styles.darkArrowBtn, { backgroundColor: colors.textPrimary }]}
            >
              <Icon name="ArrowUpRight" size={18} color={colors.onPrimary} strokeWidth={1.75} />
            </Pressable>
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
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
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
              onPress={() =>
                navigation.navigate('Call', {
                  riderName: activeRide.rider.name,
                  riderPhone: activeRide.rider.phone,
                })
              }
            />
          </InnerTile>

          {/* c) Three Equal Stat Inner Tiles */}
          <View style={[styles.statsRow, { gap: 10 }]}>
            <InnerTile padding={10} style={styles.miniMetricTile}>
              <Icon name="Route" size={16} color={colors.textSecondary} />
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>
                Distance
              </Text>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                {formatDistance(activeRide.distanceKm)}
              </Text>
            </InnerTile>
            <InnerTile padding={10} style={styles.miniMetricTile}>
              <Icon name="Clock" size={16} color={colors.textSecondary} />
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>
                Est. time
              </Text>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                {formatMinutes(activeRide.etaMinutes)}
              </Text>
            </InnerTile>
            <InnerTile padding={10} style={styles.miniMetricTile}>
              <Icon name="Fuel" size={16} color={colors.textSecondary} />
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>
                Fuel Estimate
              </Text>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                {fuelLiters}
              </Text>
            </InnerTile>
          </View>

          {/* d) Vehicle Row (Side Sedan Left + Dashed Pickup in X min Right) */}
          <View style={styles.carStrip}>
            <SideProfileCarSvg width={126} height={50} />
            <View style={styles.pickupEtaCol}>
              <View style={styles.pickupEtaLine}>
                <Icon name="CarFront" size={14} color={colors.textPrimary} />
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textPrimary, fontWeight: '700' }]}>
                  Pickup in {formatMinutes(activeRide.etaMinutes)}
                </Text>
              </View>
              <View style={[styles.dashedRule, { borderColor: colors.borderStrong }]} />
              <View style={[styles.distPill, { backgroundColor: colors.glassTile, borderColor: colors.glassBorder, borderRadius: radii.pill }]}>
                <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}>
                  {formatDistance(activeRide.distanceKm)} • {driver?.vehicle?.registrationNumber ?? 'On Route'}
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>

        {/* 6. Full-width Start Navigation Pill + Compact Secondary Actions */}
        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs, gap: spacing.xs }}>
          <View style={styles.primaryCtaRow}>
            <AppButton
              label="Start Navigation"
              variant="primary"
              icon="Navigation"
              onPress={openExternalMaps}
              style={{ flex: 1 }}
            />
            <IconButton
              icon="X"
              variant="danger"
              accessibilityLabel={t('ride.cancelRide')}
              onPress={() => setCancelSheetOpen(true)}
            />
          </View>
          <AppButton
            label={t('ride.arrivedAtPickup')}
            variant="secondary"
            icon="MapPin"
            loading={loading}
            onPress={() => void handleArrived()}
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
    shadowOpacity: 0.14,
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
    marginTop: -24,
    borderWidth: 1,
    borderBottomWidth: 0,
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -8 },
    elevation: 8,
    overflow: 'hidden',
  },
  pickupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  darkArrowBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  riderTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statsRow: {
    flexDirection: 'row',
  },
  miniMetricTile: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  carStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  pickupEtaCol: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 5,
  },
  pickupEtaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dashedRule: {
    width: '100%',
    borderBottomWidth: 1.5,
    borderStyle: 'dashed',
  },
  distPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1,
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
