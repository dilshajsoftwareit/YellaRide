import { SharedRideControl } from './SharedRideControl';
import { checkNetworkOffline } from '../../utils/networkReadiness';
import { useUiText } from '../../i18n/useUiText';
import { CompositeNavigationProp } from '@react-navigation/native';
import { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Animated, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  EmptyState,
  Icon,
  ScreenContainer,
  ScreenHeader,
  Skeleton,
  StatTile,
  StatusChip,
  StatusLight,
} from '../../components';
import { FadeUp, PulseRing } from '../../components/ScreenMotion';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { isDemoMode } from '../../config/policy';
import { useDebouncePress } from '../../hooks/useDebouncePress';
import { useTheme } from '../../hooks/useTheme';
import { defaultHotspots } from '../../mocks/defaults';
import { HomeStackParamList, MainTabsParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { deriveWalletState, useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { sharedEligible as selectSharedEligible } from '../../store/rideVehicle';
import { evaluateDriverOnlineAvailability } from '../../utils/goOnlineAvailability';
import { findImminentOnlineBlockingScheduledRide } from '../../utils/scheduledRideStateMachine';
import { GoOnlineChecklistSheet } from './GoOnlineChecklistSheet';
import { OnlineRequestCard } from './OnlineRequestCard';

type Props = NativeStackScreenProps<HomeStackParamList, 'OnlineRides'>;
type OnlineRidesNav = CompositeNavigationProp<
  NativeStackNavigationProp<HomeStackParamList, 'OnlineRides'>,
  NativeStackNavigationProp<MainTabsParamList>
>;
type FilterKey = 'all' | 'nearby' | 'high_fare' | 'surge';
type ModeFilter = 'all' | 'solo' | 'shared';
type SortKey = 'nearest' | 'highest_fare';

export function OnlineRidesScreen({ navigation, route }: { navigation: OnlineRidesNav } & Pick<Props, 'route'>) {
  const ui = useUiText();
  useKeepAwake();
  const { colors, layout, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const driver = useAppStore((s) => s.driver);
  const activeRide = useAppStore((s) => s.activeRide);
  const scheduledRides = useAppStore((s) => s.scheduledRides);
  const incomingRequests = useAppStore((s) => s.incomingRequests);
  const requestsSeenToday = useAppStore((s) => s.requestsSeenToday);
  const isOffline = useAppStore((s) => s.isOffline);
  const setOffline = useAppStore((s) => s.setOffline);
  const setOnline = useAppStore((s) => s.setOnline);
  const triggerSimulatedRequest = useAppStore((s) => s.triggerSimulatedRequest);
  const triggerSimulatedSharedRequest = useAppStore((s) => s.triggerSimulatedSharedRequest);
  const acceptSharedRides = useAppStore((s) => s.acceptSharedRides);
  const acceptIncomingRide = useAppStore((s) => s.acceptIncomingRide);
  const declineIncomingRide = useAppStore((s) => s.declineIncomingRide);
  const showToast = useAppStore((s) => s.showToast);
  const walletBalances = useWalletPrototypeStore((s) => s.balances);
  const walletConfig = useWalletPrototypeStore((s) => s.config);
  const demoControls = useWalletPrototypeStore((s) => s.demoControls);
  const walletMode = deriveWalletState(walletBalances, walletConfig, demoControls).mode;
  const duesPaise = walletBalances.duesPaise;
  const duesHardLimitPaise = walletConfig.duesHardLimitPaise;

  const onlineAvailability = evaluateDriverOnlineAvailability({
    isOffline,
    kycStatus: driver?.kycStatus,
    trainingCompleted: driver?.trainingCompleted,
    walletMode,
    duesPaise,
    duesHardLimitPaise,
    imminentScheduledRide: findImminentOnlineBlockingScheduledRide(scheduledRides),
  });

  const [filter, setFilter] = useState<FilterKey>('all');
  const modeFilter = route.params?.mode ?? 'all';
  const setModeFilter = (mode: ModeFilter) => navigation.setParams({ mode });
  const [sortBy, setSortBy] = useState<SortKey>('nearest');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [checklistVisible, setChecklistVisible] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [radarAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 220);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduceMotion)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(radarAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
        Animated.timing(radarAnim, { toValue: 0, duration: 1500, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [radarAnim, reduceMotion]);

  const requestCount = incomingRequests.length;
  const prevRequestCount = useRef(requestCount);
  useEffect(() => {
    if (requestCount > prevRequestCount.current) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    }
    prevRequestCount.current = requestCount;
  }, [requestCount]);

  const isOnline = Boolean(driver?.isOnline);
  const sharedEligible = useAppStore(selectSharedEligible);
  const nearestHotspot = defaultHotspots[0];

  const filteredRequests = useMemo(() => {
    const list = incomingRequests.filter(({ ride }) => {
      const mode = ride.rideMode === 'shared' ? 'shared' : 'solo';
      if (modeFilter === 'solo' && mode !== 'solo') return false;
      if (modeFilter === 'shared' && mode !== 'shared') return false;
      const pickupKm = ride.etaMinutes * 0.45;
      if (filter === 'nearby') return pickupKm < 2;
      if (filter === 'high_fare') return ride.fare >= 220;
      if (filter === 'surge') return ride.fareBreakdown.surgeAmount > 0;
      return true;
    });
    return [...list].sort((a, b) =>
      sortBy === 'highest_fare' ? b.ride.fare - a.ride.fare : a.ride.etaMinutes - b.ride.etaMinutes,
    );
  }, [incomingRequests, filter, modeFilter, sortBy]);

  const handleAccept = useDebouncePress(async (id: string) => {
    try {
      await acceptIncomingRide(id);
    } catch {
      showToast(ui("Unable to accept request. Try again before it expires."), 'warning');
    }
  });

  const handleDecline = useCallback(
    (id: string, missed: boolean) => {
      void declineIncomingRide(missed, id);
    },
    [declineIncomingRide],
  );

  const handleRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 350);
  };

  const confirmGoOnline = useDebouncePress(async () => {
    const res = await setOnline(true);
    setChecklistVisible(false);
    if (!res.ok) {
      showToast(`Cannot go online: ${res.reason ?? 'check readiness'}`, 'warning');
    }
  });

  const radarScale = radarAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] });
  const radarOpacity = radarAnim.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0.08] });

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={handleRefresh}
      contentStyle={{ paddingBottom: spacing.lg }}
      header={
        <ScreenHeader
          title={t('onlineRides.title')}
          onBack={() => navigation.goBack()}
          right={
            <StatusLight
              online={isOnline}
              label={isOnline ? t('onlineRides.statusOnline') : undefined}
            />
          }
        />
      }
    >
      {!onlineAvailability.canReceiveRides ? (
        <EmptyState compact
          icon="Lock"
          title={onlineAvailability.reasonTitle ?? t('onlineRides.offlineTitle')}
          body={onlineAvailability.reasonMessage ?? t('onlineRides.offlineBody')}
          actionLabel={onlineAvailability.fixActionLabel}
          onAction={() => {
            if (onlineAvailability.fixTarget === 'pay_dues') {
              navigation.navigate('EarningsTab', { screen: 'WalletDuesLimits', initial: false });
            } else if (onlineAvailability.fixTarget === 'kyc') {
              navigation.navigate('AccountTab', { screen: 'MyDocuments', initial: false });
            } else if (onlineAvailability.fixTarget === 'scheduled_ride') {
              navigation.navigate('ScheduledTab', {
                screen: 'ScheduledRideDetail',
                params: { rideId: onlineAvailability.scheduledRideId ?? '' },
                initial: false,
              });
            } else if (onlineAvailability.fixTarget === 'reconnect') {
              void checkNetworkOffline().then(setOffline);
            }
          }}
        />
      ) : !isOnline ? (
        <EmptyState compact
          icon="Radio"
          title={t('onlineRides.offlineTitle')}
          body={t('onlineRides.offlineBody')}
          actionLabel={t('home.goOnline')}
          onAction={() => setChecklistVisible(true)}
        />
      ) : loading ? (
        <View style={{ gap: spacing.sm }}>
          <Skeleton height={140} />
          <Skeleton height={180} />
        </View>
      ) : (
        <View style={{ gap: spacing.md }}>
          <View style={[styles.summaryRow, { gap: 10 }]}>
            <FadeUp delay={0} style={styles.summaryTile}>
<StatTile
              compactColumns
              label={t('onlineRides.onlineTime')}
              value={`${driver?.onlineHoursToday ?? 4.5}h`}
              icon="Clock"
              sparkline={[3.4, 4.1, 5.2, 4.8, 6.1, 5.0, Math.max(1, driver?.onlineHoursToday ?? 4.5)]}
              progressCaption={ui("today")}
              style={styles.summaryTile}
            />
</FadeUp>
            <FadeUp delay={90} style={styles.summaryTile}>
<StatTile
              compactColumns
              label={ui("Requests")}
              value={String(requestsSeenToday)}
              icon="Radio"
              sparkline={[3, 5, 4, 6, 5, 8, Math.max(1, requestsSeenToday)]}
              progressCaption={ui("seen today")}
              style={styles.summaryTile}
            />
</FadeUp>
            <FadeUp delay={180} style={styles.summaryTile}>
<StatTile
              compactColumns
              label={t('onlineRides.acceptanceRate')}
              value={`${driver?.acceptanceRate ?? 91}%`}
              icon="CheckCircle2"
              progress={(driver?.acceptanceRate ?? 91) / 100}
              tone="online"
              style={styles.summaryTile}
            />
</FadeUp>
          </View>

          {activeRide ? (
            <Card tinted style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <Icon name="AlertTriangle" size={18} color={colors.warning} />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.warning, fontWeight: '700', flex: 1 }]}
              >
                {t('onlineRides.activeTripWarning')}
              </Text>
            </Card>
          ) : null}

          {modeFilter === 'shared' && <SharedRideControl />}
          <GlassSegmented
            value={modeFilter}
            onChange={setModeFilter}
            options={[
              { value: 'all', label: t('common.all') },
              { value: 'solo', label: t('shared.filterSolo') },
              { value: 'shared', label: t('shared.filterShared') },
            ]}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScroll}
          >
            {(
              [
                { value: 'all', label: t('onlineRides.filterAll') },
                { value: 'nearby', label: t('onlineRides.filterNearby') },
                { value: 'high_fare', label: t('onlineRides.filterHighFare') },
                { value: 'surge', label: t('onlineRides.filterSurge') },
              ] as const
            ).map((opt) => {
              const selected = filter === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => setFilter(opt.value)}
                  style={[
                    styles.filterPill,
                    {
                      minHeight: layout.hitTargetMin,
                      borderRadius: radii.md,
                      backgroundColor: selected ? colors.primary : colors.glassTile,
                      borderColor: selected ? colors.primary : colors.glassBorder,
                    },
                  ]}
                >
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    numberOfLines={1}
                    style={[
                      typography.caption,
                      {
                        color: selected ? colors.onPrimary : colors.textPrimary,
                        fontWeight: selected ? '700' : '600',
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={styles.filterWrap}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setSortBy((s) => (s === 'nearest' ? 'highest_fare' : 'nearest'))}
              style={[
                styles.filterChip,
                {
                  minHeight: layout.hitTargetMin,
                  borderRadius: radii.md,
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Icon name="ListOrdered" size={15} color={colors.primary} />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.primaryDark, fontWeight: '700' }]}
              >
                {sortBy === 'nearest'
                  ? t('onlineRides.sortNearest')
                  : t('onlineRides.sortHighestFare')}
              </Text>
            </Pressable>
          </View>

          {filteredRequests.length === 0 ? (
            <FadeUp delay={150}>
            <Card hero style={{ alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.md }}>
              <View style={styles.radarBox}>
                {!reduceMotion ? (
                  <View style={styles.radarPulse}>
                    <PulseRing size={54} color={colors.primary} />
                  </View>
                ) : null}
                {!reduceMotion ? (
                  <Animated.View
                    style={[
                      styles.radarRing,
                      {
                        backgroundColor: colors.primarySoft,
                        transform: [{ scale: radarScale }],
                        opacity: radarOpacity,
                      },
                    ]}
                  />
                ) : null}
                <View
                  style={[
                    styles.radarCenter,
                    {
                      backgroundColor: colors.primary,
                      borderWidth: 1,
                      borderColor: colors.surface,
                      shadowColor: colors.primary,
                      shadowOpacity: 0.35,
                      shadowRadius: 12,
                      shadowOffset: { width: 0, height: 4 },
                    },
                  ]}
                >
                  <Icon name="Radio" size={26} color={colors.onPrimary} />
                </View>
              </View>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.subtitle, { color: colors.textPrimary, textAlign: 'center' }]}
              >
                {t('onlineRides.waitingTitle')}
              </Text>
              <StatusChip
                label={t('onlineRides.nearestHotspot', {
                  name: nearestHotspot.name,
                  multiplier: nearestHotspot.multiplier,
                })}
                tone="info"
                icon="MapPin"
              />
              {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' &&
              isDemoMode() &&
              onlineAvailability.canReceiveRides ? (
                <View style={{ width: '100%', gap: spacing.xs }}>
                  <AppButton
                    label={ui("Simulate Ride Request")}
                    variant="secondary"
                    icon="Sparkles"
                    onPress={() => void triggerSimulatedRequest({ manualDemo: true })}
                  />
                  <AppButton
                    label={t('ride.demoMultiStopRequest')}
                    variant="secondary"
                    icon="Route"
                    onPress={() => void triggerSimulatedRequest({ manualDemo: true, forceMode: 'solo', withStops: true })}
                  />
                  {sharedEligible && acceptSharedRides ? (
                    <AppButton
                      label={ui("Simulate Shared Request")}
                      variant="primary"
                      icon="Users"
                      onPress={() => void triggerSimulatedSharedRequest({ manualDemo: true })}
                    />
                  ) : null}
                </View>
              ) : null}
            </Card>
            </FadeUp>
          ) : (
            <View style={{ gap: spacing.sm }}>
              {filteredRequests.map(({ ride, expiresAt }) => (
                <OnlineRequestCard
                  key={ride.id}
                  ride={ride}
                  expiresAt={expiresAt}
                  hasActiveTrip={Boolean(activeRide)}
                  onAccept={(id) => void handleAccept(id)}
                  onDecline={handleDecline}
                />
              ))}
            </View>
          )}
        </View>
      )}

      <GoOnlineChecklistSheet
        visible={checklistVisible}
        onClose={() => setChecklistVisible(false)}
        onConfirm={() => void confirmGoOnline()}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  summaryRow: {
    flexDirection: 'row',
    width: '100%',
  },
  summaryTile: {
    flex: 1,
    minWidth: 0,
    minHeight: 144,
  },
  filterScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    paddingHorizontal: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  radarBox: {
    width: 86,
    height: 86,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarPulse: {
    position: 'absolute',
    width: 54,
    height: 54,
  },
  radarRing: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  radarCenter: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
});