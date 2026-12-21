import { useUiText } from '../../i18n/useUiText';
import { CompositeNavigationProp } from '@react-navigation/native';
import { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  EmptyState,
  Icon,
  ScreenContainer,
  ScreenHeader,
  Skeleton,
} from '../../components';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { ScheduledReminderBanner } from '../../components/scheduled/ScheduledReminderBanner';
import { ScheduledRideCard } from '../../components/scheduled/ScheduledRideCard';
import { isDemoMode, SCHEDULED_RIDE_POLICY } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import {
  MainTabsParamList,
  RootStackParamList,
  ScheduledStackParamList,
} from '../../navigation/types';
import { mockSchedulingApi, schedulingApi } from '../../services/scheduling';
import { useAppStore } from '../../store/useAppStore';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import {
  groupScheduledRidesByIstDay,
  SCHEDULED_PAST_STATUSES,
  SCHEDULED_UPCOMING_STATUSES,
} from '../../utils/scheduledRideStateMachine';

type Props = NativeStackScreenProps<ScheduledStackParamList, 'ScheduledRides'>;
type Nav = CompositeNavigationProp<
  NativeStackNavigationProp<ScheduledStackParamList, 'ScheduledRides'>,
  CompositeNavigationProp<
    NativeStackNavigationProp<MainTabsParamList>,
    NativeStackNavigationProp<RootStackParamList>
  >
>;

type SegmentKey = 'upcoming' | 'available' | 'past';

export function ScheduledRidesScreen({ navigation }: { navigation: Nav } & Pick<Props, 'route'>) {
  const ui = useUiText();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const scheduledRides = useAppStore((s) => s.scheduledRides);
  const scheduledOffers = useAppStore((s) => s.scheduledOffers);
  const scheduledLoading = useAppStore((s) => s.scheduledLoading);
  const scheduledError = useAppStore((s) => s.scheduledError);
  const refreshScheduledOffers = useAppStore((s) => s.refreshScheduledOffers);
  const handleScheduledServerEvent = useAppStore((s) => s.handleScheduledServerEvent);
  const evaluateScheduledRemindersNow = useAppStore((s) => s.evaluateScheduledRemindersNow);
  const showToast = useAppStore((s) => s.showToast);
  const hasPan = useWalletPrototypeStore((s) => s.driver.panPresent);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [segment, setSegment] = useState<SegmentKey>('upcoming');
  const [refreshing, setRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState(() => schedulingApi.nowMs());

  const showPreviewControls =
    process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode();

  useEffect(() => {
    void refreshScheduledOffers();
    const timer = setInterval(() => {
      const current = schedulingApi.nowMs();
      setNowMs(current);
      evaluateScheduledRemindersNow(current);
    }, 15_000);
    return () => clearInterval(timer);
  }, [evaluateScheduledRemindersNow, refreshScheduledOffers]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshScheduledOffers();
      setNowMs(schedulingApi.nowMs());
    } finally {
      setRefreshing(false);
    }
  }, [refreshScheduledOffers]);

  const upcomingRides = useMemo(
    () => scheduledRides.filter((r) => SCHEDULED_UPCOMING_STATUSES.includes(r.status)),
    [scheduledRides],
  );
  const pastRides = useMemo(
    () =>
      scheduledRides
        .filter((r) => SCHEDULED_PAST_STATUSES.includes(r.status))
        .sort((a, b) => Date.parse(b.pickupAt) - Date.parse(a.pickupAt)),
    [scheduledRides],
  );
  const upcomingGroups = useMemo(
    () => groupScheduledRidesByIstDay(upcomingRides, nowMs),
    [nowMs, upcomingRides],
  );

  const openRideDetail = (rideId: string) => {
    navigation.navigate('ScheduledRideDetail', { rideId });
  };

  return (
    <ScreenContainer
      edges={['top']}
      contentStyle={{ paddingBottom: spacing.lg }}
      refreshing={refreshing}
      onRefresh={() => void handleRefresh()}
      header={
        <ScreenHeader
          title={t('scheduled.title')}
          onBack={() => { if (navigation.canGoBack()) navigation.goBack(); else navigation.navigate('RidesTab', { screen: 'Rides' }); }}
          subtitle={t('scheduled.subtitle')}
          right={
            scheduledOffers.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('scheduled.offersBadge', { count: scheduledOffers.length })}
                onPress={() => setSegment('available')}
                style={[
                  styles.offersPill,
                  { backgroundColor: colors.surface, borderColor: colors.primary },
                ]}
              >
                <Icon name="Bell" size={16} color={colors.primary} strokeWidth={2.2} />
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}
                >
                  {t('scheduled.offersBadge', { count: scheduledOffers.length })}
                </Text>
              </Pressable>
            ) : undefined
          }
        />
      }
    >
      <ScheduledReminderBanner
        onOpenRide={openRideDetail}
        onStartedHeading={() =>
          navigation.navigate('RideFlow', { screen: 'NavigateToPickup' })
        }
      />

      <GlassSegmented
        value={segment}
        onChange={setSegment}
        options={[
          {
            value: 'upcoming',
            label: `${t('scheduled.tabUpcoming')} (${upcomingRides.length})`,
          },
          {
            value: 'available',
            label: `${t('scheduled.tabAvailable')} (${scheduledOffers.length})`,
          },
          {
            value: 'past',
            label: `${t('scheduled.tabPast')} (${pastRides.length})`,
          },
        ]}
      />

      {scheduledLoading && scheduledOffers.length === 0 && segment === 'available' ? (
        <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
          <Skeleton height={138} />
          <Skeleton height={138} />
        </View>
      ) : scheduledError && segment === 'available' ? (
        <EmptyState compact
          icon="WifiOff"
          title={t('scheduled.errorTitle')}
          body={scheduledError}
          actionLabel={t('common.retry')}
          onAction={() => void refreshScheduledOffers()}
        />
      ) : segment === 'upcoming' ? (
        upcomingGroups.length === 0 ? (
          <EmptyState compact
            icon="Calendar"
            title={t('scheduled.emptyTitle')}
            body={t('scheduled.emptyBody', {
              minutes: SCHEDULED_RIDE_POLICY.broadcastLeadMinutes,
            })}
            actionLabel={
              scheduledOffers.length > 0 ? t('scheduled.viewOffersCta') : undefined
            }
            onAction={
              scheduledOffers.length > 0 ? () => setSegment('available') : undefined
            }
          />
        ) : (
          <View style={{ gap: spacing.md, marginTop: spacing.xs }}>
            {upcomingGroups.map((group) => {
              const heading =
                group.kind === 'today'
                  ? t('common.today')
                  : group.kind === 'tomorrow'
                    ? t('scheduled.tomorrow')
                    : group.formattedDate;
              return (
                <View key={group.key} style={{ gap: spacing.xs }}>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[
                      typography.caption,
                      { color: colors.textSecondary, fontWeight: '700' },
                    ]}
                  >
                    {heading}
                  </Text>
                  <View style={{ gap: spacing.sm }}>
                    {group.rides.map((ride) => (
                      <ScheduledRideCard
                        key={ride.id}
                        ride={ride}
                        nowMs={nowMs}
                        hasPan={hasPan}
                        onPress={() => openRideDetail(ride.id)}
                      />
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        )
      ) : segment === 'available' ? (
        scheduledOffers.length === 0 ? (
          <EmptyState compact
            icon="Calendar"
            title={t('scheduled.emptyTitle')}
            body={t('scheduled.emptyBody', {
              minutes: SCHEDULED_RIDE_POLICY.broadcastLeadMinutes,
            })}
            actionLabel={t('common.retry')}
            onAction={() => void refreshScheduledOffers()}
          />
        ) : (
          <View style={{ gap: spacing.sm, marginTop: spacing.xs }}>
            {scheduledOffers.map((offer) => (
              <ScheduledRideCard
                key={offer.id}
                ride={offer}
                nowMs={nowMs}
                hasPan={hasPan}
                onPress={() => openRideDetail(offer.id)}
              />
            ))}
          </View>
        )
      ) : pastRides.length === 0 ? (
        <EmptyState compact
          icon="Clock"
          title={t('scheduled.pastEmptyTitle')}
          body={t('scheduled.pastEmptyBody')}
        />
      ) : (
        <View style={{ gap: spacing.sm, marginTop: spacing.xs }}>
          {pastRides.map((ride) => (
            <ScheduledRideCard
              key={ride.id}
              ride={ride}
              nowMs={nowMs}
              hasPan={hasPan}
              showReferenceId
              onPress={() => openRideDetail(ride.id)}
            />
          ))}
        </View>
      )}

      {showPreviewControls ? <AppButton label={previewOpen ? ui("Hide demo timeline tools") : ui("Demo timeline tools")} variant="ghost" onPress={() => setPreviewOpen(v => !v)} /> : null}
      {showPreviewControls && previewOpen ? (
        <Card tinted style={{ marginTop: spacing.lg, gap: spacing.xs }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}
          >
            {t('scheduled.previewControlsTitle')}
          </Text>
          <View style={[styles.previewRow, { gap: spacing.xs }]}>
            <AppButton
              label={t('scheduled.previewAdvance15')}
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => {
                mockSchedulingApi.advanceClockMinutes(15);
                const shifted = mockSchedulingApi.nowMs();
                setNowMs(shifted);
                evaluateScheduledRemindersNow(shifted);
                void refreshScheduledOffers();
                showToast(t('scheduled.previewClockShifted'), 'info');
              }}
            />
            <AppButton
              label={t('scheduled.previewResetClock')}
              variant="ghost"
              onPress={() => {
                mockSchedulingApi.resetMockState();
                setNowMs(mockSchedulingApi.nowMs());
                void refreshScheduledOffers();
              }}
            />
          </View>
          {upcomingRides.length > 0 ? (
            <View style={[styles.previewRow, { gap: spacing.xs }]}>
              <AppButton
                label={t('scheduled.previewRiderCancel')}
                variant="ghost"
                style={{ flex: 1 }}
                onPress={() =>
                  void handleScheduledServerEvent({
                    type: 'ride_cancelled',
                    rideId: upcomingRides[0].id,
                    reason: t('scheduled.riderCancelledBanner'),
                  })
                }
              />
              <AppButton
                label={t('scheduled.previewReassign')}
                variant="ghost"
                style={{ flex: 1 }}
                onPress={() =>
                  void handleScheduledServerEvent({
                    type: 'ride_reassigned',
                    rideId: upcomingRides[0].id,
                    reason: t('scheduled.reassignedBanner'),
                  })
                }
              />
            </View>
          ) : null}
        </Card>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  offersPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  previewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
});
