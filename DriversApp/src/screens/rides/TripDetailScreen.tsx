import { getRideStops } from '../../utils/rideStops';
import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import {
  Avatar,
  Card,
  EmptyState,
  Icon,
  InnerTile,
  MapView,
  RouteTimeline,
  ScreenContainer,
  ScreenHeader,
  SeatDotsIndicator,
  SharedRideChip,
  StatusChip,
  StepTimeline,
  TimelineStep,
} from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { RidesStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { RideStatus } from '../../types';
import { formatINR, formatPaise, formatShortDate, formatTimeOnly } from '../../utils/format';

type Props = NativeStackScreenProps<RidesStackParamList, 'TripDetail'>;

export function TripDetailScreen({ navigation, route }: Props) {
  const ui = useUiText();
  const { rideId } = route.params;
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const rideHistory = useAppStore((s) => s.rideHistory);
  const { height } = useWindowDimensions();
  const ride = rideHistory.find((r) => r.id === rideId);

  if (!ride) {
    return (
      <ScreenContainer
        header={<ScreenHeader title={t('rides.detailTitle')} onBack={() => navigation.goBack()} />}
      >
        <EmptyState compact icon="Route" title={ui("Trip not found")} body={ui("This ride record is unavailable.")} />
      </ScreenContainer>
    );
  }

  const b = ride.fareBreakdown;

  const cancelled = ride.status === RideStatus.CANCELLED;
  const statusLabel = cancelled ? t('rides.filterCancelled') : t('rides.filterCompleted');
  const finishedAt = ride.completedAt ?? ride.cancelledAt;
  const durationMs =
    ride.startedAt && finishedAt ? Date.parse(finishedAt) - Date.parse(ride.startedAt) : NaN;
  const facts = [
    { label: 'Distance', value: ride.distanceKm + ' km' },
    ...(Number.isFinite(durationMs) && durationMs >= 0
      ? [{ label: 'Duration', value: Math.round(durationMs / 60000) + ' min' }]
      : []),
    {
      label: 'Payment method',
      value: { upi: 'UPI', cash: 'Cash', wallet: 'Wallet' }[ride.paymentMethod],
    },
  ];
  const rows: [string, number][] = cancelled
    ? [['Cancellation fee', ride.cancellationFee ?? 0]]
    : [
        [t('ride.baseFare'), b.baseFare],
        [t('ride.distanceFare'), b.distanceFare],
        ['Time fare', b.timeFare],
        ['Surge', b.surgeAmount],
        ['Tip', b.tipAmount],
        ['Total fare', b.grossTotal],
        [t('ride.commission'), -b.platformCommission],
        ['GST on commission', -(b.gstOnCommission ?? 0)],
        ['TDS', -(b.tdsAmount ?? 0)],
      ];
  return (
    <ScreenContainer
      header={<ScreenHeader title={t('rides.detailTitle')} onBack={() => navigation.goBack()} />}
    >
      <View style={[styles.rowBetween, { marginBottom: spacing.md, flexWrap: 'wrap' }]}>
        <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>
          {formatShortDate(ride.requestedAt)} · {formatTimeOnly(ride.requestedAt)}
        </Text>
        <StatusChip label={statusLabel} tone={cancelled ? 'danger' : 'online'} />
      </View>
      <MapView
        driverCoords={ride.pickup}
        pickup={ride.pickup}
        drop={ride.drop}
        height={Math.min(230, Math.round(height * 0.24))}
      />
      <Card style={{ marginVertical: spacing.md, gap: spacing.md }}>
        <View style={[styles.passenger, { borderColor: colors.border, paddingBottom: spacing.sm }]}>
          <Avatar name={ride.rider.name} size={44} />
          <View style={{ flex: 1 }}>
            <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              {ride.rider.name}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Trip {ride.id}
            </Text>
          </View>
        </View>
        <RouteTimeline stops={getRideStops(ride)}
          pickupLabel={t('ride.pickup')}
          pickupAddress={ride.pickup.address}
          dropLabel={t('ride.drop')}
          dropAddress={ride.drop.address}
          pickupMeta={ride.startedAt ? formatTimeOnly(ride.startedAt) : undefined}
          dropMeta={ride.completedAt ? formatTimeOnly(ride.completedAt) : undefined}
        />
        <View style={[styles.facts, { borderColor: colors.border }]}>
          {facts.map((item) => (
            <View key={ui(item.label)} style={{ flexGrow: 1, flexBasis: 80, gap: 4 }}>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                {ui(item.label)}
              </Text>
              <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                {item.value}
              </Text>
            </View>
          ))}
        </View>
        {cancelled && ride.cancellationReason ? (
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            {ride.cancellationReason}
          </Text>
        ) : null}
      </Card>
      {ride.rideMode === 'shared' && ride.sharedRide ? (
        <Card
          style={{
            gap: spacing.sm,
            marginBottom: spacing.md,
            borderColor: colors.sharedBorder,
            borderWidth: 1,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <SharedRideChip />
            <SeatDotsIndicator
              filled={ride.sharedRide.seatsFilled}
              capacity={ride.sharedRide.seatCapacity}
            />
          </View>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.sectionTitle, { color: colors.textPrimary }]}
          >
            {t('shared.passengersHeader')}
          </Text>
          {ride.sharedRide.passengers.map((pax) => {
            const tone =
              pax.status === 'DROPPED'
                ? 'online'
                : pax.status === 'NO_SHOW' || pax.status === 'CANCELLED'
                  ? 'danger'
                  : 'info';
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
                    style={[typography.bodyStrong, { color: colors.textPrimary }]}
                  >
                    {pax.name} ({pax.seats})
                  </Text>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.caption, { color: colors.textSecondary }]}
                  >
                    {pax.pickup.address.split(',')[0]} → {pax.drop.address.split(',')[0]}
                  </Text>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.caption, { color: colors.textMuted }]}
                  >
                    {pax.paymentMethod.toUpperCase()} • {formatPaise(pax.fareSplitPaise)}
                  </Text>
                </View>
                <StatusChip label={pax.status} tone={tone} />
              </InnerTile>
            );
          })}
          <StepTimeline
            steps={ride.sharedRide.stops.map((st, idx): TimelineStep => ({
              label: `${idx + 1}. ${st.passengerName.split(' ')[0]} • ${st.type === 'pickup' ? t('ride.pickup') : t('ride.drop')}`,
              detail: st.address,
              state: st.cancelled ? 'danger' : st.completed ? 'done' : 'pending',
            }))}
          />
          <View style={styles.rowBetween}>
            <Text style={[typography.body, { color: colors.textSecondary }]}>
              {t('shared.sharedBonusLabel')}
            </Text>
            <Text style={[typography.bodyStrong, { color: colors.online }]}>
              +{formatPaise(ride.sharedRide.sharedBonusPaise)}
            </Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={[typography.body, { color: colors.textSecondary }]}>
              {t('shared.driverNetLabel')}
            </Text>
            <Text style={[typography.subtitle, { color: colors.primary }]}>
              {formatPaise(ride.sharedRide.driverNetPaise)}
            </Text>
          </View>
        </Card>
      ) : null}

      <Card style={{ marginBottom: spacing.md, gap: 8 }}>
        <Text style={[typography.sectionTitle, { color: colors.textPrimary }]}>
          {t('rides.receipt')}
        </Text>
        {rows
          .filter(([, amount]) => amount !== 0 || cancelled)
          .map(([label, amount]) => (
            <View
              key={label}
              style={[styles.rowBetween, styles.receiptLine, { borderColor: colors.border }]}
            >
              <Text style={[typography.body, { flex: 1, color: colors.textSecondary }]}>
                {label}
              </Text>
              <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                {formatINR(amount)}
              </Text>
            </View>
          ))}
        {!cancelled ? (
          <View style={[styles.rowBetween, { paddingTop: 8 }]}>
            <Text style={[typography.sectionTitle, { flex: 1, color: colors.textPrimary }]}>
              {t('ride.netEarnings')}
            </Text>
            <Text style={[typography.mediumNumber, { color: colors.textPrimary }]}>
              {formatINR(b.netEarnings)}
            </Text>
          </View>
        ) : null}
      </Card>
      {ride.riderRatingGiven ? (
        <Card tinted style={{ alignItems: 'center', gap: 4 }}>
          <Text style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}>
            {t('rides.riderRating')}
          </Text>
          <View style={styles.starsRow}>
            {Array.from({ length: 5 }).map((_, idx) => (
              <Icon
                key={idx}
                name="Star"
                size={18}
                color={
                  idx < (ride.riderRatingGiven ?? 0) ? colors.chartYellow : colors.borderStrong
                }
              />
            ))}
            <Text style={[typography.bodyStrong, { color: colors.textPrimary, marginStart: 6 }]}>
              ({ride.riderRatingGiven}/5)
            </Text>
          </View>
        </Card>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  passenger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 16,
  },
  receiptLine: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 8 },
  starsRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
