import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';

import {
  AnimatedNumber,
  AppButton,
  Avatar,
  AvatarFrame,
  BarChart,
  BottomSheet,
  Card,
  GlassCard,
  Icon,
  IconBadge,
  IconButton,
  InnerTile,
  MapView,
  ProgressBar,
  ScreenContainer,
  SectionTitle,
  SideProfileCarSvg,
  StatTile,
  StatusChip,
  StatusLight,
  Toggle,
} from '../../components';
import { useReducedEffects } from '../../components/glass/GlassBackground';
import { BentoRow } from '../../components/glass/GlassControls';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { ScheduledReminderBanner } from '../../components/scheduled/ScheduledReminderBanner';
import { isDemoMode } from '../../config/policy';
import { useDebouncePress } from '../../hooks/useDebouncePress';
import { useDriverLocation } from '../../hooks/useDriverLocation';
import { useTheme } from '../../hooks/useTheme';
import { HomeStackParamList, MainTabsParamList, RootStackParamList } from '../../navigation/types';
import { locationService } from '../../services/location/locationService';
import { schedulingApi } from '../../services/scheduling';
import { useAppStore } from '../../store/useAppStore';
import { deriveWalletState, useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { demoGoal, earningsPeriod } from '../../utils/earningsPeriod';
import { isVehicleEligibleForShared } from '../../utils/fare';
import { formatINR } from '../../utils/format';
import { evaluateDriverOnlineAvailability } from '../../utils/goOnlineAvailability';
import { formatIstTime12h } from '../../utils/istDate';
import { resolveApprovedProfilePhotoUri } from '../../utils/profilePhoto';
import { evaluateSubscriptionStatus } from '../../utils/subscriptionHelpers';
import {
  findImminentOnlineBlockingScheduledRide,
  getMinutesUntilPickup,
  SCHEDULED_UPCOMING_STATUSES,
} from '../../utils/scheduledRideStateMachine';
import { GoOnlineChecklistSheet } from './GoOnlineChecklistSheet';

type HomeNav = CompositeNavigationProp<
  NativeStackNavigationProp<HomeStackParamList, 'Home'>,
  CompositeNavigationProp<
    NativeStackNavigationProp<MainTabsParamList>,
    NativeStackNavigationProp<RootStackParamList>
  >
>;

export function HomeScreen() {
  const {
    status: locationStatus,
    refresh: refreshLocation,
    locationRevision,
    refreshing: locationRefreshing,
  } = useDriverLocation();
  const navigation = useNavigation<HomeNav>();
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const driver = useAppStore((s) => s.driver);
  const coords = useAppStore((s) => s.coords);
  const todayEarnings = useAppStore((s) => s.todayEarnings);
  const todayTripsCount = useAppStore((s) => s.todayTripsCount);
  const notifications = useAppStore((s) => s.notifications);
  const streakState = useAppStore((s) => s.streakState);
  const incomingRequests = useAppStore((s) => s.incomingRequests);
  const kycDocuments = useAppStore((s) => s.kycDocuments);
  const kycVehicle = useAppStore((s) => s.kycVehicle);
  const kycProfile = useAppStore((s) => s.kycProfile);
  const scheduledRides = useAppStore((s) => s.scheduledRides);
  const isOffline = useAppStore((s) => s.isOffline);
  const setOffline = useAppStore((s) => s.setOffline);
  const runOngoingComplianceCheck = useAppStore((s) => s.runOngoingComplianceCheck);
  const setOnline = useAppStore((s) => s.setOnline);
  const triggerSimulatedRequest = useAppStore((s) => s.triggerSimulatedRequest);
  const triggerSimulatedSharedRequest = useAppStore((s) => s.triggerSimulatedSharedRequest);
  const acceptSharedRides = useAppStore((s) => s.acceptSharedRides);
  const setAcceptSharedRides = useAppStore((s) => s.setAcceptSharedRides);
  const subscription = useAppStore((s) => s.subscription);
  const showToast = useAppStore((s) => s.showToast);
  const walletBalances = useWalletPrototypeStore((s) => s.balances);
  const walletConfig = useWalletPrototypeStore((s) => s.config);
  const demoControls = useWalletPrototypeStore((s) => s.demoControls);
  const walletMode = deriveWalletState(walletBalances, walletConfig, demoControls).mode;
  const duesPaise = walletBalances.duesPaise;
  const duesHardLimitPaise = walletConfig.duesHardLimitPaise;

  const [checklistVisible, setChecklistVisible] = useState(false);
  const [confirmOfflineQueuedVisible, setConfirmOfflineQueuedVisible] = useState(false);
  const [offlineConfirmLoading, setOfflineConfirmLoading] = useState(false);
  const [mapRecenterSignal, setMapRecenterSignal] = useState(0);
  const [kycAlert, setKycAlert] = useState<{ blocked: boolean; reason?: string; reminderText?: string }>({
    blocked: false,
  });

  useEffect(() => {
    void runOngoingComplianceCheck().then((res) => {
      setKycAlert({
        blocked: res.blocked,
        reason: res.blockReason,
        reminderText:
          res.reminders.length > 0
            ? `${res.reminders[0].label} expires in ${res.reminders[0].daysLeft} days (${res.reminders[0].expiryDate})`
            : undefined,
      });
    });
  }, [kycDocuments, kycVehicle, kycProfile.vehicle_change_pending, runOngoingComplianceCheck]);

  const stats = earningsPeriod('today', todayEarnings, todayTripsCount, driver?.onlineHoursToday ?? 4.5);
  const weekStats = useMemo(
    () => earningsPeriod('week', todayEarnings, todayTripsCount, driver?.onlineHoursToday ?? 4.5),
    [todayEarnings, todayTripsCount, driver?.onlineHoursToday],
  );
  const isOnline = Boolean(driver?.isOnline);
  const sharedEligible = isVehicleEligibleForShared(driver?.vehicle?.type);
  const sharedActive = isOnline && sharedEligible && acceptSharedRides;
  const approvedAvatarUri = resolveApprovedProfilePhotoUri(driver);
  const subEval = evaluateSubscriptionStatus(subscription);
  const reduced = useReducedEffects();
  const [onlineBlend] = useState(() => new Animated.Value(isOnline ? 1 : 0));

  useEffect(() => {
    Animated.timing(onlineBlend, {
      toValue: isOnline ? 1 : 0,
      duration: reduced ? 0 : 220,
      useNativeDriver: false,
    }).start();
  }, [isOnline, onlineBlend, reduced]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const goalProgress = Math.min(1, Math.max(0, stats.net / Math.max(1, demoGoal.today)));
  const onlineHoursNum = driver?.onlineHoursToday ?? 4.5;
  const acceptanceVal = driver?.acceptanceRate ?? 92;
  const ratingVal = driver?.rating ?? 4.86;
  const streakDays = streakState.currentStreak;
  const streakNextMilestone = streakDays >= 20 ? 30 : streakDays >= 10 ? 20 : 10;

  const handleMapRecenter = () => setMapRecenterSignal((signal) => signal + 1);

  const handleLocationAction = async () => {
    try {
      await locationService.ensureGpsPermissionOrOpenSettings();
    } catch {
      // Keep the map visible and let the refreshed location status explain what is available.
    }
    await refreshLocation();
  };

  const scheduledNowMs = schedulingApi.nowMs();
  const nextScheduledRide = useMemo(
    () =>
      scheduledRides
        .filter((r) => SCHEDULED_UPCOMING_STATUSES.includes(r.status))
        .sort((a, b) => Date.parse(a.pickupAt) - Date.parse(b.pickupAt))[0] ?? null,
    [scheduledRides],
  );
  const imminentScheduledRide = useMemo(
    () => findImminentOnlineBlockingScheduledRide(scheduledRides, scheduledNowMs),
    [scheduledNowMs, scheduledRides],
  );

  const onlineAvailability = evaluateDriverOnlineAvailability({
    isOffline,
    kycStatus: driver?.kycStatus,
    trainingCompleted: driver?.trainingCompleted,
    kycComplianceBlocked: kycAlert.blocked,
    kycComplianceReason: kycAlert.reason,
    walletMode,
    duesPaise,
    duesHardLimitPaise,
    imminentScheduledRide,
  });

  const handleFixAvailability = () => {
    switch (onlineAvailability.fixTarget) {
      case 'reconnect':
        setOffline(false);
        break;
      case 'kyc':
        navigation.navigate('AccountTab', { screen: 'MyDocuments', initial: false });
        break;
      case 'pay_dues':
        navigation.navigate('EarningsTab', { screen: 'WalletDuesLimits', initial: false });
        break;
      case 'scheduled_ride':
        if (onlineAvailability.scheduledRideId) {
          navigation.navigate('ScheduledTab', {
            screen: 'ScheduledRideDetail',
            params: { rideId: onlineAvailability.scheduledRideId },
            initial: false,
          });
        } else {
          navigation.navigate('ScheduledTab', { screen: 'ScheduledRides', initial: false });
        }
        break;
      case 'training':
        showToast(onlineAvailability.reasonMessage ?? 'Complete training in onboarding.', 'warning');
        break;
    }
  };

  const handleToggleOnline = useDebouncePress(async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    if (!isOnline) {
      if (!onlineAvailability.canGoOnline) {
        if (onlineAvailability.reasonMessage) {
          showToast(onlineAvailability.reasonMessage, 'warning');
        }
        return;
      }
      setChecklistVisible(true);
      return;
    }
    const res = await setOnline(false);
    if (!res.ok && res.reason === 'queued_ride_cancel_required') {
      setConfirmOfflineQueuedVisible(true);
      return;
    }
    if (res.ok) {
      showToast(t('home.youAreOffline'), 'info');
    }
  });

  const confirmGoOfflineCancellingQueued = useDebouncePress(async () => {
    setOfflineConfirmLoading(true);
    try {
      const res = await setOnline(false, { confirmCancelQueued: true });
      setConfirmOfflineQueuedVisible(false);
      if (res.ok) {
        showToast(t('home.offlineCancelledQueuedToast'), 'info');
      } else {
        showToast(t('system.genericErrorBody'), 'warning');
      }
    } finally {
      setOfflineConfirmLoading(false);
    }
  });

  const confirmGoOnline = useDebouncePress(async () => {
    const res = await setOnline(true);
    setChecklistVisible(false);
    if (!res.ok) {
      showToast(`Cannot go online: ${res.reason ?? 'check readiness'}`, 'warning');
      return;
    }
    showToast(t('home.youAreOnline'), 'success');
  });

  const toggleButtonBg = onlineBlend.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.onlineDot, colors.danger],
  });

  return (
    <ScreenContainer
      sceneVariant="home"
      edges={['top']}
      contentStyle={{ paddingTop: spacing.xs, paddingBottom: 108 }}
      header={
        <View
          style={[
            styles.headerBar,
            {
              paddingHorizontal: spacing.md,
              paddingTop: 4,
              paddingBottom: 6,
              minHeight: 54,
            },
          ]}
        >
          <View style={styles.headerLeft}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('subscription.menuTitle')}
              onPress={() =>
                navigation.navigate('AccountTab', { screen: 'Subscription', initial: false })
              }
            >
              <AvatarFrame tier={subEval.effectiveTier} size={36} showBadge={false}>
                <Avatar name={driver?.name ?? 'Driver'} uri={approvedAvatarUri} size={36} />
              </AvatarFrame>
            </Pressable>
            <View style={styles.headerMeta}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                numberOfLines={1}
                ellipsizeMode="tail"
                style={[typography.sectionTitle, { color: colors.textPrimary, flexShrink: 1 }]}
              >
                {t('home.greeting', { name: driver?.name.split(' ')[0] ?? t('common.appName') })}
              </Text>
              <View style={styles.headerStatusRow}>
                <StatusLight online={isOnline} />
                {sharedActive ? (
                  <StatusChip label={t('shared.onChip')} tone="shared" icon="Users" />
                ) : null}
              </View>
            </View>
          </View>
          <View style={[styles.headerActions, { gap: 8 }]}>
            <IconButton
              icon="Wallet"
              variant="tinted"
              accessibilityLabel={t('home.wallet')}
              onPress={() =>
                navigation.navigate('EarningsTab', { screen: 'WalletHome', initial: false })
              }
            />
            <IconButton
              icon="ShieldAlert"
              variant="danger"
              accessibilityLabel={t('ride.sos')}
              onPress={() => navigation.navigate('SOS')}
            />
            <View>
              <IconButton
                icon="Bell"
                variant="surface"
                accessibilityLabel={t('home.notifications')}
                onPress={() => navigation.navigate('Notifications')}
              />
              {unreadCount > 0 ? (
                <View
                  style={[
                    styles.dotBadge,
                    {
                      backgroundColor: colors.dangerDot,
                      borderColor: colors.surfaceElevated,
                    },
                  ]}
                />
              ) : null}
            </View>
          </View>
        </View>
      }
    >
      {/* TASK 2: Drivio Earnings Section (directly on gradient canvas) */}
      <View style={{ alignItems: 'center', gap: spacing.xs, marginBottom: spacing.xs }}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.caption, { color: colors.textSecondary }]}
        >
          Net payout
        </Text>
        <AnimatedNumber
          value={stats.net}
          format={(n) => formatINR(Math.round(n))}
          style={[typography.heroNumber, { color: colors.textPrimary, textAlign: 'center' }]}
        />
        <View
          style={[
            styles.deltaPill,
            {
              backgroundColor: colors.glassTile,
              borderColor: colors.glassBorder,
              borderRadius: radii.pill,
            },
          ]}
        >
          <Icon name="BarChart2" size={14} color={colors.primary} strokeWidth={2} />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.textPrimary, fontWeight: '700' }]}
          >
            +12.8%
          </Text>
        </View>

        <View style={[styles.goalWrap, { gap: 4 }]}>
          <View style={styles.goalLabelRow}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
              {t('home.goal', { amount: formatINR(demoGoal.today) })}
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>
              {Math.round(goalProgress * 100)}%
            </Text>
          </View>
          <ProgressBar progress={goalProgress} tone="primary" height={6} />
        </View>
      </View>

      {/* 1. Weekly Multi-Bar & Dual Curve Chart (Earnings section first) */}
      <View style={{ marginBottom: spacing.md }}>
        <BarChart data={weekStats.bars} height={164} />
      </View>

      {/* 2. Trips & Activity Stats (2x2 Bento Stat Tiles right after earnings) */}
      <BentoRow style={{ gap: 12, marginBottom: 12 }}>
        <StatTile
          label={t('home.trips')}
          value={String(stats.trips)}
          icon="Route"
          tone="primary"
          sparkline={[2, 4, 3, 5, 4, 3, Math.max(1, stats.trips)]}
          deltaText="+2 vs yesterday"
        />
        <StatTile
          label={t('home.rating')}
          value={ratingVal.toFixed(2)}
          icon="Star"
          progress={ratingVal / 5}
          ringSize={64}
          progressCaption="Top-rated partner"
          tone="primary"
        />
      </BentoRow>
      <BentoRow style={{ gap: 12, marginBottom: spacing.md }}>
        <StatTile
          label={t('home.onlineHrs')}
          value={stats.hours}
          icon="Clock"
          tone="primary"
          sparkline={[3.2, 4.8, 5.1, 3.9, 6.0, 5.4, Math.max(1, onlineHoursNum)]}
          progressCaption="Online today"
        />
        <StatTile
          label={t('home.acceptance')}
          value={`${acceptanceVal}%`}
          icon="CheckCircle2"
          progress={acceptanceVal / 100}
          ringSize={64}
          progressCaption="High reliability"
          tone="online"
        />
      </BentoRow>

      {/* 3. Next Action: Clear Online/Offline control, unavailability reason + 1-tap fix, live map */}
      <View style={{ gap: spacing.xs, marginBottom: spacing.lg }}>
        <ScheduledReminderBanner
          onOpenRide={(rideId) =>
            navigation.navigate('ScheduledTab', {
              screen: 'ScheduledRideDetail',
              params: { rideId },
              initial: false,
            })
          }
          onStartedHeading={() =>
            navigation.navigate('RideFlow', { screen: 'NavigateToPickup' })
          }
        />

        {nextScheduledRide ? (
          (() => {
            const minsUntil = Math.max(0, getMinutesUntilPickup(nextScheduledRide.pickupAt, scheduledNowMs));
            const leaveSoon = minsUntil <= 30;
            const pickupTime = formatIstTime12h(nextScheduledRide.pickupAt);
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('scheduled.homeBanner', {
                  time: pickupTime,
                  minutes: minsUntil,
                })}
                onPress={() =>
                  navigation.navigate('ScheduledTab', {
                    screen: 'ScheduledRideDetail',
                    params: { rideId: nextScheduledRide.id },
                    initial: false,
                  })
                }
                style={{ minHeight: 48 }}
              >
                <InnerTile
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.sm,
                    borderColor: leaveSoon ? colors.warning : colors.primary,
                    borderWidth: 1,
                  }}
                >
                  <IconBadge
                    icon={leaveSoon ? 'AlertTriangle' : 'Calendar'}
                    tone={leaveSoon ? 'warning' : 'primary'}
                    size={38}
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                      style={[
                        typography.bodyStrong,
                        { color: leaveSoon ? colors.warning : colors.textPrimary },
                      ]}
                    >
                      {t('scheduled.homeBanner', { time: pickupTime, minutes: minsUntil })}
                    </Text>
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                      numberOfLines={1}
                      style={[typography.caption, { color: colors.textSecondary }]}
                    >
                      {leaveSoon
                        ? t('scheduled.homeLeaveSoon')
                        : nextScheduledRide.pickup.address.split(',')[0]}
                    </Text>
                  </View>
                  <Icon name="ChevronRight" size={18} color={colors.textSecondary} />
                </InnerTile>
              </Pressable>
            );
          })()
        ) : null}

        <Animated.View
          style={[
            styles.animatedToggleWrap,
            {
              backgroundColor:
                !isOnline && !onlineAvailability.canGoOnline ? colors.textMuted : toggleButtonBg,
              borderRadius: radii.pill,
              borderWidth: 1,
              borderColor: colors.glassBorder,
              shadowColor: isOnline ? colors.danger : colors.onlineDot,
              shadowOpacity: !isOnline && !onlineAvailability.canGoOnline ? 0.08 : 0.28,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 8 },
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isOnline ? t('home.goOffline') : t('home.goOnline')}
            onPress={() => void handleToggleOnline()}
            style={({ pressed }) => [styles.toggleBtn, { opacity: pressed ? 0.92 : 1 }]}
          >
            <Icon
              name={isOnline ? 'Ban' : !onlineAvailability.canGoOnline ? 'Lock' : 'Navigation'}
              size={19}
              color={isOnline ? colors.onDanger : colors.onOnline}
              strokeWidth={1.75}
            />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[
                typography.bodyStrong,
                { color: isOnline ? colors.onDanger : colors.onOnline, fontWeight: '700' },
              ]}
            >
              {isOnline ? t('home.goOffline') : t('home.goOnline')}
            </Text>
          </Pressable>
        </Animated.View>

        {!isOnline && !onlineAvailability.canGoOnline ? (
          <InnerTile
            style={{
              gap: spacing.xs,
              borderColor: colors.danger,
              borderWidth: 1,
              marginTop: spacing.xs,
            }}
          >
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.bodyStrong, { color: colors.danger }]}
            >
              {onlineAvailability.reasonTitle}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {onlineAvailability.reasonMessage}
            </Text>
            {onlineAvailability.fixActionLabel ? (
              <AppButton
                label={onlineAvailability.fixActionLabel}
                variant="danger"
                onPress={handleFixAvailability}
              />
            ) : null}
          </InnerTile>
        ) : null}

        {isOnline ? (
          <AppButton
            label={`${t('home.viewLiveRequests')} (${incomingRequests.length})`}
            variant="secondary"
            icon="Radio"
            onPress={() => navigation.navigate('OnlineRides')}
          />
        ) : null}

        {sharedEligible ? (
          <InnerTile
            padding={12}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: spacing.sm,
              borderColor: acceptSharedRides ? colors.sharedBorder : colors.glassBorder,
              borderWidth: 1,
            }}
          >
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name="Users" size={16} color={colors.sharedAccent} />
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.bodyStrong, { color: colors.textPrimary }]}
                >
                  {t('shared.acceptToggleTitle')}
                </Text>
              </View>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                {t('shared.acceptToggleSubtitle')}
              </Text>
            </View>
            <Toggle
              value={acceptSharedRides}
              onValueChange={setAcceptSharedRides}
              accessibilityLabel={t('shared.acceptToggleTitle')}
            />
          </InnerTile>
        ) : null}

        {!kycAlert.blocked && kycAlert.reminderText ? (
          <InnerTile
            style={{
              gap: spacing.xs,
              borderColor: colors.warningDot,
              borderWidth: 1,
              marginTop: spacing.xs,
            }}
          >
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.warning, fontWeight: '700' }]}
            >
              {kycAlert.reminderText}
            </Text>
            <AppButton
              label="Renew Document"
              variant="secondary"
              onPress={() =>
                navigation.navigate('AccountTab', { screen: 'MyDocuments', initial: false })
              }
            />
          </InnerTile>
        ) : null}

        {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' &&
        isDemoMode() &&
        isOnline &&
        onlineAvailability.canReceiveRides ? (
          <View style={{ gap: spacing.xs }}>
            <AppButton
              label="Simulate Ride Request"
              variant="ghost"
              icon="Sparkles"
              onPress={() => void triggerSimulatedRequest({ manualDemo: true })}
            />
            {sharedEligible && acceptSharedRides ? (
              <AppButton
                label="Simulate Shared Request"
                variant="secondary"
                icon="Users"
                onPress={() => void triggerSimulatedSharedRequest({ manualDemo: true })}
              />
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Location Map Card */}
      <SectionTitle title={t('home.mapTitle')} />
      <Card animateIn delayMs={40} padding={12} style={{ gap: spacing.xs, marginBottom: spacing.md }}>
        <View style={styles.nextRideSplit}>
          <View style={styles.nextRideLeftCol}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
              Active Vehicle
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              {driver?.vehicle?.registrationNumber ?? 'TS09EF4821'}
            </Text>
            <View style={{ marginTop: 6 }}>
              <SideProfileCarSvg width={128} height={52} />
            </View>
          </View>

          <View style={styles.miniMapCol}>
            <MapView
              driverCoords={coords}
              isOnline={isOnline}
              height={118}
              showDriverLocation={locationStatus === 'ready'}
              recenterSignal={locationRevision + mapRecenterSignal}
            />
            {locationStatus === 'ready' ? (
              <IconButton
                icon="LocateFixed"
                variant="surface"
                size={16}
                accessibilityLabel={t('home.mapCenterOnDriver')}
                onPress={handleMapRecenter}
                style={styles.miniRecenterBtn}
              />
            ) : null}
          </View>
        </View>

        {locationStatus !== 'ready' ? (
          <View
            accessibilityLiveRegion="polite"
            accessibilityRole={locationStatus === 'loading' || locationRefreshing ? undefined : 'alert'}
            style={[styles.locationStatus, { borderColor: colors.borderStrong, marginTop: spacing.xs }]}
          >
            <View style={styles.locationStatusMessage}>
              {locationStatus === 'loading' || locationRefreshing ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Icon name="LocateFixed" size={18} color={colors.primary} />
              )}
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textSecondary, flex: 1 }]}
              >
                {locationStatus === 'loading' || locationRefreshing
                  ? t('home.mapFindingLocation')
                  : locationStatus === 'permission-denied'
                    ? t('home.mapPermissionNeeded')
                    : locationStatus === 'services-disabled'
                      ? t('home.mapServicesOff')
                      : t('home.mapLocationUnavailable')}
              </Text>
            </View>
            {locationStatus !== 'loading' ? (
              <AppButton
                label={
                  locationStatus === 'unavailable' ? t('common.retry') : t('home.turnOnGps')
                }
                variant="secondary"
                icon={locationStatus === 'unavailable' ? 'RefreshCw' : 'MapPin'}
                loading={locationRefreshing}
                onPress={() => void handleLocationAction()}
              />
            ) : null}
          </View>
        ) : null}
      </Card>

      {/* TASK 3: Filled Streak Card with unclipped title, 7-day dots & progress bar */}
      <GlassCard
        animateIn
        delayMs={90}
        padding={16}
        style={{ gap: spacing.sm, marginBottom: spacing.md }}
        onPress={() => navigation.navigate('Streaks')}
      >
        <View style={styles.streakTopRow}>
          <IconBadge icon="Flame" tone="accent" size={44} />
          <View style={{ flex: 1, minWidth: 0, justifyContent: 'center' }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[
                typography.title,
                { color: colors.textPrimary, lineHeight: 24, paddingVertical: 1 },
              ]}
            >
              {t('home.streakChip', { count: streakDays })}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.primary, marginTop: 1 }]}
            >
              {t('streaks.title')} • {streakNextMilestone - streakDays} days to bonus
            </Text>
          </View>
          <Icon name="ChevronRight" size={20} color={colors.textSecondary} />
        </View>

        <View style={styles.streakDotsRow}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((dayLetter, idx) => {
            const completed = idx < Math.min(6, streakDays);
            const isToday = idx === 6;
            return (
              <View key={idx} style={styles.streakDayCol}>
                <View
                  style={[
                    styles.streakDotPill,
                    {
                      backgroundColor: completed
                        ? colors.primary
                        : isToday
                          ? colors.primarySoft
                          : colors.glassTile,
                      borderColor: completed || isToday ? colors.primary : colors.borderStrong,
                    },
                  ]}
                >
                  {completed ? (
                    <Icon name="Check" size={12} color={colors.onPrimary} strokeWidth={2.2} />
                  ) : (
                    <Icon
                      name="Flame"
                      size={12}
                      color={isToday ? colors.primary : colors.textMuted}
                      strokeWidth={1.75}
                    />
                  )}
                </View>
                <Text style={[typography.caption, { color: colors.textSecondary, fontSize: 10 }]}>
                  {dayLetter}
                </Text>
              </View>
            );
          })}
        </View>

        <ProgressBar
          progress={Math.min(1, streakDays / streakNextMilestone)}
          tone="primary"
          height={6}
        />
      </GlassCard>

      {/* Quick Action tiles (Safety & Rewards) */}
      <BentoRow style={{ gap: 12, marginBottom: spacing.sm }}>
        {[
          {
            label: t('home.safety'),
            caption: 'SOS & contacts',
            icon: 'ShieldCheck' as const,
            tone: 'primary' as const,
            onPress: () => navigation.navigate('SafetyCentre'),
          },
          {
            label: t('home.rewards'),
            caption: 'Points & offers',
            icon: 'Gift' as const,
            tone: 'accent' as const,
            onPress: () => navigation.navigate('Rewards'),
          },
        ].map((item) => (
          <InnerTile
            key={item.label}
            onPress={item.onPress}
            accessibilityLabel={item.label}
            style={styles.quickTile}
          >
            <IconBadge icon={item.icon} tone={item.tone} size={56} iconSize={28} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              numberOfLines={1}
              style={[styles.quickLabel, { color: colors.textPrimary }]}
            >
              {item.label}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              numberOfLines={1}
              style={[styles.quickCaption, { color: colors.textSecondary }]}
            >
              {item.caption}
            </Text>
          </InnerTile>
        ))}
      </BentoRow>

      <GoOnlineChecklistSheet
        visible={checklistVisible}
        onClose={() => setChecklistVisible(false)}
        onConfirm={() => void confirmGoOnline()}
      />

      <BottomSheet
        visible={confirmOfflineQueuedVisible}
        onClose={() => {
          if (!offlineConfirmLoading) setConfirmOfflineQueuedVisible(false);
        }}
      >
        <View style={{ gap: spacing.md }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.sectionTitle, { color: colors.textPrimary }]}
          >
            {t('home.offlineCancelQueuedTitle')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary }]}
          >
            {t('home.offlineCancelQueuedBody')}
          </Text>
          <View style={{ gap: spacing.xs }}>
            <AppButton
              label={t('home.confirmOfflineCancelQueued')}
              variant="danger"
              loading={offlineConfirmLoading}
              onPress={() => void confirmGoOfflineCancellingQueued()}
            />
            <AppButton
              label={t('ride.keepQueuedRide')}
              variant="secondary"
              disabled={offlineConfirmLoading}
              onPress={() => setConfirmOfflineQueuedVisible(false)}
            />
          </View>
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  headerStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  dotBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
  },
  deltaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
  },
  goalWrap: {
    width: '72%',
    maxWidth: 240,
    marginTop: 6,
  },
  goalLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  animatedToggleWrap: {
    width: '100%',
  },
  toggleBtn: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  nextRideSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  nextRideLeftCol: {
    flex: 1,
    justifyContent: 'space-between',
  },
  miniMapCol: {
    width: '48%',
    position: 'relative',
  },
  miniRecenterBtn: {
    position: 'absolute',
    bottom: 8,
    right: 8,
  },
  locationStatus: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingTop: 10,
    gap: 10,
  },
  locationStatusMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  streakTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  streakDotsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  streakDayCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  streakDotPill: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTile: {
    flex: 1,
    minWidth: 0,
    minHeight: 122,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 10,
    gap: 6,
  },
  quickLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    textAlign: 'center',
  },
  quickCaption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
});
