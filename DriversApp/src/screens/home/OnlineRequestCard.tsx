import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Avatar,
  Card,
  Icon,
  InnerTile,
  ProgressBar,
  RouteTimeline,
  SeatDotsIndicator,
  SharedRideChip,
  SharedStopsPreview,
  SideProfileCarSvg,
  StatusChip,
} from '../../components';
import { useReducedEffects } from '../../components/glass/GlassBackground';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { Ride } from '../../types';
import { formatDistance, formatINR, formatMinutes, formatPaise } from '../../utils/format';
import { computeRideRequestSummary } from '../../utils/rideRequestHelpers';

interface OnlineRequestCardProps {
  ride: Ride;
  expiresAt: number;
  hasActiveTrip: boolean;
  onAccept: (id: string) => void;
  onDecline: (id: string, missed: boolean) => void;
}

function UrgentPulse({ active, children }: { active: boolean; children: React.ReactNode }) {
  const reduced = useReducedEffects();
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!active || reduced) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 350, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 350, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, reduced, pulse]);

  return (
    <Animated.View
      style={{
        transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}

export function OnlineRequestCard({
  ride,
  expiresAt,
  hasActiveTrip,
  onAccept,
  onDecline,
}: OnlineRequestCardProps) {
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const reduced = useReducedEffects();
  const [fade] = useState(() => new Animated.Value(0));
  const enterStyle = {
    opacity: fade,
    transform: [
      { translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [reduced ? 0 : 28, 0] }) },
    ],
  };
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)),
  );

  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 320, useNativeDriver: true }).start();
  }, [fade]);

  useEffect(() => {
    const timer = setInterval(() => {
      const next = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setSecondsLeft(next);
      if (next <= 0) {
        clearInterval(timer);
        Animated.timing(fade, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => {
          onDecline(ride.id, true);
        });
      }
    }, 500);
    return () => clearInterval(timer);
  }, [expiresAt, fade, onDecline, ride.id]);

  const urgent = secondsLeft > 0 && secondsLeft <= 5;
  const summary = computeRideRequestSummary(ride);
  const pickupKm = summary.pickupDistanceKm;
  const fuelLiters = `${Math.max(0.2, ride.distanceKm * 0.08).toFixed(1)} L`;
  const isShared = ride.rideMode === 'shared' && Boolean(ride.sharedRide);
  const shared = ride.sharedRide;

  if (isShared && shared) {
    return (
      <Animated.View style={enterStyle}>
        <Card
          style={{
            gap: spacing.sm,
            borderColor: colors.sharedBorder,
            borderWidth: 1,
          }}
        >
          <View style={styles.reqTopRow}>
            <View style={styles.chipRow}>
              <SharedRideChip />
              <SeatDotsIndicator filled={shared.seatsFilled} capacity={shared.seatCapacity} />
              <StatusChip
                label={t('onlineRides.pickupDistance', { dist: formatDistance(pickupKm) })}
                tone="info"
                icon="Navigation"
              />
            </View>
            <UrgentPulse active={urgent}>
<View style={[styles.timerPill, { backgroundColor: colors.sharedSoft, borderRadius: radii.md }]}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: urgent ? colors.danger : colors.sharedAccent, fontWeight: '700' }]}>
                {secondsLeft}s
              </Text>
            </View>
</UrgentPulse>
          </View>

          <InnerTile padding={12} style={styles.riderTile}>
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <View style={styles.nameRow}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  numberOfLines={1}
                  style={[typography.bodyStrong, { color: colors.textPrimary, flexShrink: 1 }]}
                >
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
                  dist: formatDistance(ride.distanceKm),
                })}
              </Text>
            </View>
          </InnerTile>

          <SharedStopsPreview shared={shared} />

          <ProgressBar progress={secondsLeft / 15} tone="accent" height={4} />

          <View style={styles.btnRow}>
            <AppButton
              label={t('ride.decline')}
              variant="danger"
              icon="X"
              onPress={() => onDecline(ride.id, false)}
              style={{ flex: 1, minHeight: 52 }}
            />
            <AppButton
              label={t('shared.acceptSharedCta')}
              variant="primary"
              icon="Users"
              disabled={hasActiveTrip}
              onPress={() => onAccept(ride.id)}
              style={{ flex: 1.4, minHeight: 52 }}
            />
          </View>
        </Card>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={enterStyle}>
      <Card style={{ gap: spacing.sm }}>
        <View style={styles.reqTopRow}>
          <View style={styles.chipRow}>
            <StatusChip
              label={t('onlineRides.pickupDistance', { dist: formatDistance(pickupKm) })}
              tone="info"
              icon="Navigation"
            />
            {ride.fareBreakdown.surgeAmount > 0 ? (
              <StatusChip label={t('onlineRides.filterSurge')} tone="accent" icon="Flame" />
            ) : null}
          </View>
          <UrgentPulse active={urgent}>
<View style={[styles.timerPill, { backgroundColor: colors.primarySoft, borderRadius: radii.md }]}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: urgent ? colors.danger : colors.primary, fontWeight: '700' }]}>
              {secondsLeft}s
            </Text>
          </View>
</UrgentPulse>
        </View>

        <InnerTile padding={12} style={styles.riderTile}>
          <Avatar name={ride.rider.name} size={40} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={styles.nameRow}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                numberOfLines={1}
                style={[typography.bodyStrong, { color: colors.textPrimary, flexShrink: 1 }]}
              >
                {ride.rider.name}
              </Text>
              <StatusChip
                label={t('ride.estNetChip', { amount: formatINR(summary.estimatedNetRupees) })}
                tone="online"
              />
            </View>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
              {ride.rider.rating.toFixed(2)} ★ • {ride.paymentMethod.toUpperCase()}
            </Text>
          </View>
        </InnerTile>

        <View style={[styles.statsRow, { gap: spacing.xs }]}>
          <InnerTile padding={10} style={styles.statTile}>
            <Icon name="Route" size={15} color={colors.textSecondary} />
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>
              Distance
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              {formatDistance(ride.distanceKm)}
            </Text>
          </InnerTile>
          <InnerTile padding={10} style={styles.statTile}>
            <Icon name="Clock" size={15} color={colors.textSecondary} />
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>
              Est. time
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} numberOfLines={1} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              {formatMinutes(ride.etaMinutes)}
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

        <RouteTimeline
          pickupLabel={t('ride.pickup')}
          pickupAddress={ride.pickup.address}
          dropLabel={t('ride.drop')}
          dropAddress={ride.drop.address}
          singleLineAddresses
        />

        <View style={styles.carRow}>
          <SideProfileCarSvg width={110} height={42} />
          <View style={{ flex: 1, alignItems: 'flex-end', gap: 4 }}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textPrimary, fontWeight: '700' }]}>
              Pickup in {formatMinutes(ride.etaMinutes)}
            </Text>
            <View style={[styles.dashedLine, { borderColor: colors.borderStrong }]} />
          </View>
        </View>

        <ProgressBar progress={secondsLeft / 15} tone="primary" height={4} />

        <View style={styles.btnRow}>
          <AppButton
            label={t('ride.decline')}
            variant="danger"
            icon="X"
            onPress={() => onDecline(ride.id, false)}
            style={{ flex: 1, minHeight: 52 }}
          />
          <AppButton
            label={t('ride.accept')}
            variant="primary"
            icon="Check"
            disabled={hasActiveTrip}
            onPress={() => onAccept(ride.id)}
            style={{ flex: 1.4, minHeight: 52 }}
          />
        </View>
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  reqTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  chipRow: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  timerPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  riderTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
    gap: 10,
  },
});