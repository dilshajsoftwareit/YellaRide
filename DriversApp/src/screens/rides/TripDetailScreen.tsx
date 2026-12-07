import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  Avatar,
  AvatarStack,
  Card,
  EmptyState,
  getInitialSeatsForVehicle,
  Icon,
  IconButton,
  InnerTile,
  MapView,
  RouteTimeline,
  ScreenContainer,
  ScreenHeader,
  SeatDotsIndicator,
  SeatId,
  SharedRideChip,
  StatusChip,
  StepTimeline,
  TimelineStep,
  TopDownCarSvg,
  VehicleSeatSlot,
} from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { RidesStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { RideStatus } from '../../types';
import { formatINR, formatPaise, formatShortDate, formatTimeOnly } from '../../utils/format';

type Props = NativeStackScreenProps<RidesStackParamList, 'TripDetail'>;

export function TripDetailScreen({ navigation, route }: Props) {
  const { rideId } = route.params;
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const rideHistory = useAppStore((s) => s.rideHistory);
  const driver = useAppStore((s) => s.driver);
  const coords = useAppStore((s) => s.coords);
  const showToast = useAppStore((s) => s.showToast);

  const vehicleType = driver?.vehicle?.type ?? 'cab';
  const [seats, setSeats] = useState<VehicleSeatSlot[]>(() =>
    getInitialSeatsForVehicle(vehicleType),
  );

  const ride = rideHistory.find((r) => r.id === rideId);

  const counts = useMemo(
    () => ({
      reserved: seats.filter((s) => s.status === 'reserved').length,
      available: seats.filter((s) => s.status === 'available').length,
      selected: seats.filter((s) => s.status === 'selected').length,
    }),
    [seats],
  );

  if (!ride) {
    return (
      <ScreenContainer
        header={<ScreenHeader title={t('rides.detailTitle')} onBack={() => navigation.goBack()} />}
      >
        <EmptyState icon="Route" title="Trip not found" body="This ride record is unavailable." />
      </ScreenContainer>
    );
  }

  const b = ride.fareBreakdown;

  const handleToggleSeat = (seatId: SeatId) => {
    setSeats((prev) =>
      prev.map((s) => {
        if (s.id !== seatId || s.status === 'reserved') return s;
        return { ...s, status: s.status === 'selected' ? 'available' : 'selected' };
      }),
    );
  };

  const minsRemainingFormatted = `${String(Math.max(1, ride.etaMinutes)).padStart(2, '0')}:13`;
  const paymentMethods = [
    { key: 'cash', label: 'Cash', icon: 'Banknote' as const },
    { key: 'upi', label: 'UPI', icon: 'Smartphone' as const },
    { key: 'wallet', label: 'Card / Wallet', icon: 'CreditCard' as const },
  ];

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t('rides.detailTitle')}
          onBack={() => navigation.goBack()}
          right={
            <IconButton
              icon="Settings"
              accessibilityLabel="Seat settings"
              onPress={() => showToast('Tap any available seat to adjust selection.', 'info')}
            />
          }
        />
      }
    >
      {/* 2. Top-down Vehicle Graphic with Interactive Seat Tiles matching REF-4 */}
      <View style={{ marginBottom: spacing.sm }}>
        <TopDownCarSvg vehicleType={vehicleType} seats={seats} onToggleSeat={handleToggleSeat} />
      </View>

      {/* 3. Glass Card A: AvatarStack + '+' button & Passengers count + Reserved/Available/Selected tiles */}
      <Card animateIn style={{ gap: spacing.sm, marginBottom: spacing.md }}>
        <View style={styles.passengerHeaderRow}>
          <View style={styles.avatarPlusRow}>
            <AvatarStack
              people={[{ name: ride.rider.name }, { name: 'Asha' }, { name: 'Kiran' }]}
              size={30}
            />
            <View style={[styles.plusDarkBadge, { backgroundColor: colors.textPrimary }]}>
              <Icon name="Plus" size={14} color={colors.onPrimary} strokeWidth={2.2} />
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="Users" size={16} color={colors.textSecondary} />
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              Passengers: {counts.selected}
            </Text>
          </View>
        </View>

        <View style={[styles.seatSummaryRow, { gap: 10 }]}>
          {[
            { label: 'Reserved', val: counts.reserved, dot: colors.textMuted },
            { label: 'Available', val: counts.available, dot: colors.surfaceElevated, border: colors.borderStrong },
            { label: 'Selected', val: counts.selected, dot: colors.primary },
          ].map((item) => (
            <InnerTile key={item.label} style={styles.seatStatCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View
                  style={[
                    styles.smallDot,
                    {
                      backgroundColor: item.dot,
                      borderWidth: item.border ? 1 : 0,
                      borderColor: item.border,
                    },
                  ]}
                />
                <Text numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>
                  {item.label}
                </Text>
              </View>
              <Text style={[typography.mediumNumber, { color: colors.textPrimary, marginTop: 4 }]}>
                {item.val}
              </Text>
            </InnerTile>
          ))}
        </View>
      </Card>

      {/* 4 & 5. Glass Card B: Departure / Mins Remaining, RouteTimeline, Payment method chips, Rider Row */}
      <Card hero animateIn delayMs={40} style={{ gap: spacing.md, marginBottom: spacing.md }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <InnerTile style={{ flex: 1, gap: 4 }}>
            <Icon name="Calendar" size={16} color={colors.textSecondary} />
            <Text style={[typography.caption, { color: colors.textSecondary }]}>Departure:</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              {formatShortDate(ride.requestedAt)} • {formatTimeOnly(ride.requestedAt)}
            </Text>
          </InnerTile>
          <InnerTile style={{ flex: 1, gap: 4 }}>
            <Icon name="Clock" size={16} color={colors.textSecondary} />
            <Text style={[typography.caption, { color: colors.textSecondary }]}>Mins Remaining:</Text>
            <Text numberOfLines={1} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              {minsRemainingFormatted}
            </Text>
          </InnerTile>
        </View>

        <RouteTimeline
          singleLineAddresses
          pickupAddress={ride.pickup.address}
          dropAddress={ride.drop.address}
        />

        <View style={{ gap: spacing.xs }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textPrimary, fontWeight: '700' }]}>
            Payment method:
          </Text>
          <View style={styles.paymentChipRow}>
            {paymentMethods.map((pm) => {
              const isSelected = ride.paymentMethod === pm.key;
              return (
                <View
                  key={pm.key}
                  style={[
                    styles.payChip,
                    {
                      borderRadius: radii.pill,
                      backgroundColor: isSelected ? colors.primarySoft : colors.glassTile,
                      borderColor: isSelected ? colors.primary : colors.glassBorder,
                    },
                  ]}
                >
                  <Icon
                    name={pm.icon}
                    size={15}
                    color={isSelected ? colors.primary : colors.textSecondary}
                    strokeWidth={1.75}
                  />
                  <Text
                    style={[
                      typography.caption,
                      { color: isSelected ? colors.primary : colors.textSecondary, fontWeight: isSelected ? '700' : '500' },
                    ]}
                  >
                    {pm.label}
                  </Text>
                </View>
              );
            })}
            <View
              style={[
                styles.payPlusChip,
                {
                  borderRadius: radii.pill,
                  backgroundColor: colors.glassTile,
                  borderColor: colors.glassBorder,
                },
              ]}
            >
              <Icon name="Plus" size={15} color={colors.textPrimary} />
            </View>
          </View>
        </View>

        <InnerTile padding={12} style={styles.riderRow}>
          <Avatar name={ride.rider.name} size={42} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              numberOfLines={1}
              style={[typography.bodyStrong, { color: colors.textPrimary }]}
            >
              {ride.rider.name}
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
              Pickup Rider
            </Text>
          </View>
          <IconButton
            icon="MessageSquare"
            variant="surface"
            accessibilityLabel="Message rider"
            onPress={() => showToast(`Trip status: ${ride.status}`, 'info')}
          />
          <IconButton
            icon="Phone"
            variant="surface"
            accessibilityLabel="Rider contact"
            onPress={() => showToast(`Contact via Trip ${ride.id}`, 'info')}
          />
        </InnerTile>
      </Card>

      {/* Route Map + Existing Fare Receipt & Rating preserved cleanly */}
      <Card style={{ padding: 6, marginBottom: spacing.md }}>
        <MapView driverCoords={coords} pickup={ride.pickup} drop={ride.drop} height={156} />
      </Card>

      {ride.rideMode === 'shared' && ride.sharedRide ? (
        <Card
          style={{
            gap: spacing.sm,
            marginBottom: spacing.md,
            borderColor: colors.sharedBorder,
            borderWidth: 1.5,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <SharedRideChip />
            <SeatDotsIndicator
              filled={ride.sharedRide.seatsFilled}
              capacity={ride.sharedRide.seatCapacity}
            />
          </View>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.sectionTitle, { color: colors.textPrimary }]}>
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
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                    {pax.name} ({pax.seats})
                  </Text>
                  <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
                    {pax.pickup.address.split(',')[0]} → {pax.drop.address.split(',')[0]}
                  </Text>
                  <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textMuted }]}>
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
            <Text style={[typography.body, { color: colors.textSecondary }]}>{t('shared.sharedBonusLabel')}</Text>
            <Text style={[typography.bodyStrong, { color: colors.online }]}>+{formatPaise(ride.sharedRide.sharedBonusPaise)}</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={[typography.body, { color: colors.textSecondary }]}>{t('shared.driverNetLabel')}</Text>
            <Text style={[typography.subtitle, { color: colors.primary }]}>{formatPaise(ride.sharedRide.driverNetPaise)}</Text>
          </View>
        </Card>
      ) : null}

      <Card style={{ gap: spacing.xs, marginBottom: spacing.md }}>
        <View style={styles.rowBetween}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.sectionTitle, { color: colors.textPrimary }]}
          >
            {t('rides.receipt')}
          </Text>
          <StatusChip
            label={
              ride.status === RideStatus.CANCELLED
                ? t('rides.filterCancelled')
                : t('rides.filterCompleted')
            }
            tone={ride.status === RideStatus.CANCELLED ? 'danger' : 'online'}
          />
        </View>
        <View style={styles.rowBetween}>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            {t('ride.baseFare')}
          </Text>
          <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>
            {formatINR(b.baseFare)}
          </Text>
        </View>
        <View style={styles.rowBetween}>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            {t('ride.distanceFare')}
          </Text>
          <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>
            {formatINR(b.distanceFare)}
          </Text>
        </View>
        <View style={styles.rowBetween}>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            {t('ride.commission')}
          </Text>
          <Text style={[typography.bodyStrong, { color: colors.danger }]}>
            -{formatINR(b.platformCommission)}
          </Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.borderStrong }]} />
        <View style={styles.rowBetween}>
          <Text style={[typography.sectionTitle, { color: colors.textPrimary }]}>
            {t('ride.netEarnings')}
          </Text>
          <Text style={[typography.mediumNumber, { color: colors.primary }]}>
            {formatINR(b.netEarnings)}
          </Text>
        </View>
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
  passengerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatarPlusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  plusDarkBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatSummaryRow: {
    flexDirection: 'row',
  },
  seatStatCard: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingVertical: 10,
  },
  smallDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  paymentChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  payChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  payPlusChip: {
    width: 32,
    height: 32,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  riderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  divider: {
    height: 1,
    marginVertical: 6,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
});
