import { useNavigationState } from '@react-navigation/native';
import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Avatar,
  BottomSheet,
  Icon,
  IconBadge,
  InnerTile,
  MockMap,
  ProgressBar,
  SeatDotsIndicator,
  SharedRideChip,
  SharedStopsPreview,
  SideProfileCarSvg,
  StatusChip,
} from '../../components';
import { useCountdown } from '../../hooks/useCountdown';
import { useDebouncePress } from '../../hooks/useDebouncePress';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatDistance, formatINR, formatMinutes, formatPaise } from '../../utils/format';
import { computeRideRequestSummary, triggerRideAlertCue } from '../../utils/rideRequestHelpers';

/** Incoming Ride Request modal sheet matching REF-5 structure with countdown bar & 48dp+ Accept/Decline actions. */
export function RideRequestSheet() {
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const coords = useAppStore((s) => s.coords);
  const incomingRide = useAppStore((s) => s.incomingRide);
  const notificationsEnabled = useAppStore((s) => s.notificationsEnabled);
  const acceptIncomingRide = useAppStore((s) => s.acceptIncomingRide);
  const declineIncomingRide = useAppStore((s) => s.declineIncomingRide);

  const isOnOnlineRides = useNavigationState((state) => {
    const tabRoute = state?.routes?.[state.index ?? 0];
    const nested = tabRoute?.state;
    const activeNested = nested?.routes?.[nested.index ?? 0];
    return activeNested?.name === 'OnlineRides';
  });

  const { secondsLeft, restart, stop } = useCountdown(15, false, () => {
    void declineIncomingRide(true);
  });

  useEffect(() => {
    if (incomingRide && !isOnOnlineRides) {
      void triggerRideAlertCue({ ride: incomingRide, notificationsEnabled });
      restart(15);
    } else {
      stop();
    }
  }, [incomingRide, isOnOnlineRides, notificationsEnabled, restart, stop]);

  const handleAccept = useDebouncePress(async () => {
    stop();
    await acceptIncomingRide();
  });

  const handleDecline = useDebouncePress(async () => {
    stop();
    await declineIncomingRide(false);
  });

  if (!incomingRide || isOnOnlineRides) return null;

  const summary = computeRideRequestSummary(incomingRide);
  const fuelLiters = `${Math.max(0.2, incomingRide.distanceKm * 0.08).toFixed(1)} L`;
  const isShared = incomingRide.rideMode === 'shared' && Boolean(incomingRide.sharedRide);
  const shared = incomingRide.sharedRide;

  if (isShared && shared) {
    return (
      <BottomSheet visible={Boolean(incomingRide)} dismissible={false}>
        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: 1 }}>
              <SharedRideChip />
              <SeatDotsIndicator filled={shared.seatsFilled} capacity={shared.seatCapacity} />
            </View>
            <View style={[styles.ringChip, { backgroundColor: colors.sharedSoft, borderRadius: radii.pill }]}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.sharedAccent, fontWeight: '700' }]}>
                {secondsLeft}s
              </Text>
            </View>
          </View>

          <MockMap
            driverCoords={coords}
            pickup={incomingRide.pickup}
            isOnline
            height={120}
            mapLabel={incomingRide.pickup.address.split(',')[0]}
          />

          <InnerTile padding={12} style={[styles.riderTile, { borderWidth: 1, borderColor: colors.sharedBorder }]}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                  {t('shared.ridersTitle', { count: shared.passengers.length })}
                </Text>
                <StatusChip
                  label={t('shared.totalPayoutChip', { amount: formatPaise(shared.driverNetPaise) })}
                  tone="online"
                />
              </View>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
                {t('shared.totalFareMeta', {
                  total: formatPaise(shared.totalFarePaise),
                  dist: formatDistance(summary.tripDistanceKm),
                })}
              </Text>
            </View>
          </InnerTile>

          <SharedStopsPreview shared={shared} />

          <ProgressBar progress={secondsLeft / 15} tone="accent" height={4} />
          <View style={[styles.btnRow, { gap: spacing.sm }]}>
            <AppButton
              label={t('ride.decline')}
              variant="danger"
              icon="X"
              onPress={() => void handleDecline()}
              style={{ flex: 1, minHeight: 52 }}
            />
            <AppButton
              label={t('shared.acceptSharedCta')}
              variant="primary"
              icon="Users"
              onPress={() => void handleAccept()}
              style={{ flex: 1.4, minHeight: 52 }}
            />
          </View>
        </View>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet visible={Boolean(incomingRide)} dismissible={false}>
      <View style={{ gap: spacing.sm }}>
        {/* 1–4. Desaturated Map Preview with locality pin + concentric pulsing blue dot */}
        <MockMap
          driverCoords={coords}
          pickup={incomingRide.pickup}
          isOnline
          height={146}
          mapLabel={incomingRide.pickup.address.split(',')[0]}
          leftStackOverlay={
            <View
              style={[
                styles.mapMiniStack,
                {
                  backgroundColor: colors.glassFallback,
                  borderColor: colors.glassBorder,
                  borderRadius: radii.pill,
                },
              ]}
            >
              <Icon name="Layers" size={14} color={colors.textPrimary} />
              <View style={[styles.stackLine, { backgroundColor: colors.borderStrong }]} />
              <Icon name="LocateFixed" size={14} color={colors.textPrimary} />
            </View>
          }
        />

        {/* 5a. Pickup location row */}
        <View style={styles.pickupRow}>
          <IconBadge icon="LocateFixed" tone="neutral" size={36} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
              Pickup location
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              numberOfLines={1}
              ellipsizeMode="tail"
              style={[typography.bodyStrong, { color: colors.textPrimary }]}
            >
              {incomingRide.pickup.address}
            </Text>
          </View>
          <View style={[styles.darkArrowCircle, { backgroundColor: colors.textPrimary }]}>
            <Icon name="ArrowUpRight" size={16} color={colors.onPrimary} />
          </View>
        </View>

        {/* 5b. Rider card + estimated net earnings chip */}
        <InnerTile padding={12} style={styles.riderTile}>
          <Avatar name={incomingRide.rider.name} size={40} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                numberOfLines={1}
                style={[typography.bodyStrong, { color: colors.textPrimary, flexShrink: 1 }]}
              >
                {incomingRide.rider.name}
              </Text>
              <StatusChip
                label={t('ride.estNetChip', { amount: formatINR(summary.estimatedNetRupees) })}
                tone="online"
              />
            </View>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
              {incomingRide.rider.rating.toFixed(1)} ★ • {t('ride.pickupAway', { dist: formatDistance(summary.pickupDistanceKm) })}
            </Text>
          </View>
          <View style={[styles.ringChip, { backgroundColor: colors.primarySoft, borderRadius: radii.pill }]}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>
              {secondsLeft}s
            </Text>
          </View>
        </InnerTile>

        {/* 5c. Three equal inner tiles: Pickup Dist / Trip Dist / Fuel Estimate */}
        <View style={[styles.statsRow, { gap: 8 }]}>
          <InnerTile padding={10} style={styles.statTile}>
            <Icon name="Navigation" size={15} color={colors.textSecondary} />
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>
              {t('ride.pickup')}
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              {formatDistance(summary.pickupDistanceKm)}
            </Text>
          </InnerTile>
          <InnerTile padding={10} style={styles.statTile}>
            <Icon name="Route" size={15} color={colors.textSecondary} />
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>
              {t('ride.tripDistLabel')}
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              {formatDistance(summary.tripDistanceKm)}
            </Text>
          </InnerTile>
          <InnerTile padding={10} style={styles.statTile}>
            <Icon name="Fuel" size={15} color={colors.textSecondary} />
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>
              Fuel Estimate
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              {fuelLiters}
            </Text>
          </InnerTile>
        </View>

        {/* 5d. Vehicle + full destination */}
        <View style={styles.carRow}>
          <SideProfileCarSvg width={104} height={44} />
          <View style={{ flex: 1, alignItems: 'flex-end', gap: 4 }}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textPrimary, fontWeight: '700' }]}>
              {t('ride.pickupInTime', { time: formatMinutes(incomingRide.etaMinutes) })}
            </Text>
            <View style={[styles.dashedLine, { borderColor: colors.borderStrong }]} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              numberOfLines={2}
              style={[typography.caption, { color: colors.textSecondary, textAlign: 'right' }]}
            >
              {t('ride.drop')}: {summary.destinationAddress}
            </Text>
          </View>
        </View>

        {/* 6. Countdown Progress Bar + 48dp+ Accept & Decline */}
        <ProgressBar progress={secondsLeft / 15} tone="primary" height={4} />
        <View style={[styles.btnRow, { gap: spacing.sm }]}>
          <AppButton
            label={t('ride.decline')}
            variant="danger"
            icon="X"
            onPress={() => void handleDecline()}
            style={{ flex: 1, minHeight: 52 }}
          />
          <AppButton
            label={t('ride.accept')}
            variant="primary"
            icon="Check"
            onPress={() => void handleAccept()}
            style={{ flex: 1.4, minHeight: 52 }}
          />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  mapMiniStack: {
    borderWidth: 1,
    padding: 5,
    gap: 5,
    alignItems: 'center',
  },
  stackLine: {
    width: 14,
    height: 1,
  },
  pickupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  darkArrowCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  riderTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ringChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statsRow: {
    flexDirection: 'row',
  },
  statTile: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  carRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dashedLine: {
    width: '100%',
    borderBottomWidth: 1.5,
    borderStyle: 'dashed',
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
