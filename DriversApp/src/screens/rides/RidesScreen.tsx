import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  Card,
  EmptyState,
  Icon,
  ScreenContainer,
  ScreenHeader,
  SeatDotsIndicator,
  SharedRideChip,
  Skeleton,
  StatusChip,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { useTheme } from '../../hooks/useTheme';
import { RidesStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { RideStatus } from '../../types';
import { formatDistance, formatINR, formatPaise, formatShortDate, formatTimeOnly } from '../../utils/format';
import { getIndiaDayKey } from '../../utils/istDate';

type Props = NativeStackScreenProps<RidesStackParamList, 'Rides'>;

type StatusFilter = 'all' | 'completed' | 'cancelled';
type ModeFilter = 'all' | 'solo' | 'shared';
type DateFilter = 'all' | 'today' | 'week';

export function RidesScreen({ navigation }: Props) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const rideHistory = useAppStore((s) => s.rideHistory);
  const loadRideHistory = useAppStore((s) => s.loadRideHistory);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [loading, setLoading] = useState(rideHistory.length === 0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void loadRideHistory().finally(() => setLoading(false));
  }, [loadRideHistory]);

  const handleRefresh = () => {
    setRefreshing(true);
    void loadRideHistory().finally(() => setRefreshing(false));
  };

  const [now] = useState(() => Date.now());
  const todayPrefix = getIndiaDayKey(now);
  const weekCutoff = now - 7 * 24 * 60 * 60 * 1000;
  const filtered = rideHistory.filter((ride) => {
    const mode = ride.rideMode === 'shared' ? 'shared' : 'solo';
    if (modeFilter === 'solo' && mode !== 'solo') return false;
    if (modeFilter === 'shared' && mode !== 'shared') return false;
    if (statusFilter === 'completed' && ride.status !== RideStatus.COMPLETED) return false;
    if (statusFilter === 'cancelled' && ride.status !== RideStatus.CANCELLED) return false;
    if (dateFilter === 'today' && getIndiaDayKey(ride.requestedAt) !== todayPrefix) return false;
    if (dateFilter === 'week' && new Date(ride.requestedAt).getTime() < weekCutoff) return false;
    return true;
  });

  return (
    <ScreenContainer
      edges={['top']}
      contentStyle={{ paddingBottom: 108 }}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      header={<ScreenHeader title={t('rides.title')} />}
    >
      <GlassSegmented
        value={modeFilter}
        onChange={setModeFilter}
        options={[
          { value: 'all', label: t('common.all') },
          { value: 'solo', label: t('shared.filterSolo') },
          { value: 'shared', label: t('shared.filterShared') },
        ]}
      />
      <GlassSegmented
        value={statusFilter}
        onChange={setStatusFilter}
        options={[
          { value: 'all', label: t('common.all') },
          { value: 'completed', label: t('rides.filterCompleted') },
          { value: 'cancelled', label: t('rides.filterCancelled') },
        ]}
      />
      <View style={[styles.filterRow, { marginBottom: spacing.xs }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            setDateFilter((d) => (d === 'all' ? 'today' : d === 'today' ? 'week' : 'all'))
          }
          style={[
            styles.chip,
            {
              minHeight: layout.hitTargetMin,
              borderRadius: radii.pill,
              backgroundColor: dateFilter !== 'all' ? colors.primarySoft : colors.glassTile,
              borderColor: dateFilter !== 'all' ? colors.primary : colors.glassBorder,
            },
          ]}
        >
          <Icon
            name="Calendar"
            size={15}
            color={dateFilter !== 'all' ? colors.accentText : colors.primary}
          />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[
              typography.caption,
              {
                color: dateFilter !== 'all' ? colors.accentText : colors.textPrimary,
                fontWeight: '700',
              },
            ]}
          >
            {dateFilter === 'today'
              ? t('common.today')
              : dateFilter === 'week'
                ? t('common.week')
                : 'All dates'}
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
          <Skeleton height={92} />
          <Skeleton height={92} />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState icon="Route" title={t('rides.emptyTitle')} body={t('rides.emptyBody')} />
      ) : (
        <Card style={{ paddingVertical: spacing.xs }}>
          {filtered.map((ride, idx) => {
            const isCancelled = ride.status === RideStatus.CANCELLED;
            const isLast = idx === filtered.length - 1;
            const isShared = ride.rideMode === 'shared' && Boolean(ride.sharedRide);
            return (
              <Pressable
                accessibilityRole="button"
                key={ride.id}
                onPress={() => navigation.navigate('TripDetail', { rideId: ride.id })}
                style={{
                  gap: spacing.xs,
                  paddingHorizontal: spacing.xs,
                  paddingVertical: spacing.sm,
                  borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                }}
              >
                {isShared && ride.sharedRide ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <SharedRideChip />
                    <SeatDotsIndicator
                      filled={ride.sharedRide.seatsFilled}
                      capacity={ride.sharedRide.seatCapacity}
                    />
                  </View>
                ) : null}
                <View style={styles.topLine}>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[
                      typography.bodyStrong,
                      { color: colors.textPrimary, flex: 1, minWidth: 0 },
                    ]}
                  >
                    {isShared && ride.sharedRide
                      ? t('shared.ridersTitle', { count: ride.sharedRide.passengers.length })
                      : ride.rider.name}
                  </Text>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[
                      typography.subtitle,
                      { color: isCancelled ? colors.danger : colors.primary },
                    ]}
                  >
                    {isShared && ride.sharedRide
                      ? formatPaise(ride.sharedRide.totalFarePaise)
                      : formatINR(ride.fare)}
                  </Text>
                </View>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.textSecondary }]}
                >
                  {ride.pickup.address} → {ride.drop.address}
                </Text>
                <View style={styles.topLine}>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.caption, { color: colors.textMuted, flex: 1 }]}
                  >
                    {formatShortDate(ride.requestedAt)} • {formatTimeOnly(ride.requestedAt)} •{' '}
                    {formatDistance(ride.distanceKm)}
                  </Text>
                  <StatusChip
                    label={isCancelled ? t('rides.filterCancelled') : t('rides.filterCompleted')}
                    tone={isCancelled ? 'danger' : 'online'}
                  />
                </View>
              </Pressable>
            );
          })}
        </Card>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chip: {
    paddingHorizontal: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  topLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
