import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Animated, Easing, StyleSheet, Text, View } from 'react-native';

import {
  AnimatedNumber,
  AppButton,
  Avatar,
  AvatarFrame,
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
  Toggle,
} from '../../components';
import { useReducedEffects } from '../../components/glass/GlassBackground';
import { BentoRow } from '../../components/glass/GlassControls';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { LiveStatusStrip, StatusPill } from '../../components/OnlineStatus';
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
import { resolveProfilePhotoUri } from '../../utils/profilePhoto';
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

/** A soft ring that breathes around the Go online button to draw the eye. */
function PulseRing({
  active,
  color,
  radius,
  children,
}: {
  active: boolean;
  color: string;
  radius: number;
  children: React.ReactNode;
}) {
  const reduced = useReducedEffects();
  const [pulse] = useState(() => new Animated.Value(0));
  const running = active && !reduced;

  useEffect(() => {
    if (!running) return;
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1600,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => {
      loop.stop();
      pulse.setValue(0);
    };
  }, [running, pulse]);

  return (
    <View>
      {running ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              borderWidth: 2,
              borderColor: color,
              borderRadius: radius,
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
              transform: [
                { scaleX: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) },
                { scaleY: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.28] }) },
              ],
            },
          ]}
        />
      ) : null}
      {children}
    </View>
  );
}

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
  const [kycAlert, setKycAlert] = useState<{
    blocked: boolean;
    reason?: string;
    reminderText?: string;
  }>({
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

  const stats = earningsPeriod(
    'today',
    todayEarnings,
    todayTripsCount,
    driver?.onlineHoursToday ?? 4.5,
  );
  const isOnline = Boolean(driver?.isOnline);
  const sharedEligible = isVehicleEligibleForShared(driver?.vehicle?.type);
  const approvedAvatarUri = resolveProfilePhotoUri(driver);
  const subEval = evaluateSubscriptionStatus(subscription);
  const unreadCount = notifications.filter((n) => !n.read).length;
  const goalProgress = Math.min(1, Math.max(0, stats.net / Math.max(1, demoGoal.today)));
  const onlineHoursNum = driver?.onlineHoursToday ?? 4.5;
  const acceptanceVal = driver?.acceptanceRate ?? 92;
  const ratingVal = driver?.rating ?? 4.86;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const goalRemaining = Math.max(0, demoGoal.today - stats.net);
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
        showToast(
          onlineAvailability.reasonMessage ?? 'Complete training in onboarding.',
          'warning',
        );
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

  return (
    <ScreenContainer
      sceneVariant="home"
      edges={['top']}
      contentStyle={{ paddingTop: spacing.xs, paddingBottom: spacing.lg }}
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
            <StatusPill
              variant="header"
              isOnline={isOnline}
              accessibilityLabel={isOnline ? 'Go offline' : 'Go online'}
              onPress={() => void handleToggleOnline()}
            />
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
      <View style={{ marginBottom: 12, gap: 2 }}>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
          style={[
            typography.title,
            { color: colors.textPrimary, fontSize: 18, lineHeight: 24, fontWeight: '600' },
          ]}
        >
          {greeting}, {driver?.name.split(' ')[0] ?? 'Driver'}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          numberOfLines={1}
          style={[typography.caption, { color: colors.textSecondary }]}
        >
          {isOnline
            ? 'You are online. Ready for rides.'
            : 'You are offline. Go online to accept rides.'}
        </Text>
      </View>

      <Card ink animateIn padding={16} style={{ gap: 8, marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.onInkMuted }]}
          >
            Today’s net earnings
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.onInk, fontWeight: '700' }]}
          >
            {Math.round(goalProgress * 100)}% of goal
          </Text>
        </View>
        <AnimatedNumber
          value={stats.net}
          format={formatINR}
          style={[
            typography.largeNumber,
            { color: colors.onInk, fontSize: 32, lineHeight: 36 },
          ]}
        />
        <View style={{ gap: 6 }}>
          <ProgressBar progress={goalProgress} tone="powder" height={5} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              numberOfLines={1}
              style={[typography.caption, { color: colors.onInkMuted, flexShrink: 1 }]}
            >
              {stats.trips} trips today •{' '}
              {goalRemaining > 0 ? `${formatINR(goalRemaining)} to go` : 'Goal reached'}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              numberOfLines={1}
              style={[typography.caption, { color: colors.onInk, fontWeight: '500' }]}
            >
              {t('home.goal', { amount: formatINR(demoGoal.today) })}
            </Text>
          </View>
        </View>
        {isOnline ? <LiveStatusStrip isOnline={isOnline} /> : null}
        <PulseRing
          active={!isOnline && onlineAvailability.canGoOnline}
          color={colors.onInk}
          radius={radii.xl}
        >
          <AppButton
            label={isOnline ? t('home.goOffline') : t('home.goOnline')}
            variant={isOnline ? 'danger' : 'online'}
            icon={isOnline ? 'Moon' : 'Navigation'}
            haptic={false}
            style={{ height: 52 }}
            hitSlop={{ top: 2, bottom: 2 }}
            onPress={() => void handleToggleOnline()}
          />
        </PulseRing>
      </Card>

      {driver?.kycStatus !== 'APPROVED' ? (
        <Card padding={14} style={{ gap: 10, marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <IconBadge icon="ShieldCheck" tone="primary" size={38} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.title, { color: colors.textPrimary }]}
              >
                Welcome aboard. Complete your verification.
              </Text>
            </View>
          </View>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary }]}
          >
            Your account is ready. Add your identity and vehicle documents to start accepting rides.
          </Text>
          <AppButton
            label="Complete driver KYC"
            icon="ArrowRight"
            onPress={() => navigation.navigate('Onboarding', { screen: 'KycHub' })}
          />
        </Card>
      ) : null}
      <View style={{ gap: spacing.xs, marginBottom: spacing.lg }}>
        <ScheduledReminderBanner
          onOpenRide={(rideId) =>
            navigation.navigate('ScheduledTab', {
              screen: 'ScheduledRideDetail',
              params: { rideId },
              initial: false,
            })
          }
          onStartedHeading={() => navigation.navigate('RideFlow', { screen: 'NavigateToPickup' })}
        />

        {nextScheduledRide
          ? (() => {
              const minsUntil = Math.max(
                0,
                getMinutesUntilPickup(nextScheduledRide.pickupAt, scheduledNowMs),
              );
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
          : null}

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

      <Card animateIn delayMs={60} padding={14} style={{ gap: 8, marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.subtitle, { color: colors.textPrimary, flexShrink: 1 }]}
          >
            Nearby ride demand
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            numberOfLines={1}
            style={[typography.caption, { color: colors.textSecondary }]}
          >
            {isDemoMode() ? 'Demo demand preview' : 'Live demand unavailable'}
          </Text>
        </View>
        <View>
        <MapView
          driverCoords={coords}
          isOnline={isOnline}
          recenterSignal={locationRevision + mapRecenterSignal}
          height={180}
          showDriverLocation={locationStatus === 'ready'}
          hotspots={
            isDemoMode()
              ? [
                  {
                    id: 'demo-a',
                    name: 'Busy area',
                    multiplier: 'High',
                    xPercent: 30,
                    yPercent: 35,
                    latitude: coords.latitude + 0.006,
                    longitude: coords.longitude - 0.005,
                  },
                  {
                    id: 'demo-b',
                    name: 'Ride hotspot',
                    multiplier: 'High',
                    xPercent: 65,
                    yPercent: 65,
                    latitude: coords.latitude - 0.004,
                    longitude: coords.longitude + 0.006,
                  },
                ]
              : []
          }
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
        <View style={styles.vehicleRow}>
          <SideProfileCarSvg width={96} height={40} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              Active Vehicle
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.bodyStrong, { color: colors.textPrimary }]}
            >
              {driver?.vehicle?.registrationNumber ?? 'AP31EF4821'}
            </Text>
          </View>
        </View>
        {locationStatus !== 'ready' ? (
          <View
            accessibilityLiveRegion="polite"
            accessibilityRole={
              locationStatus === 'loading' || locationRefreshing ? undefined : 'alert'
            }
            style={[
              styles.locationStatus,
              { borderColor: colors.borderStrong, marginTop: spacing.xs },
            ]}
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
                label={locationStatus === 'unavailable' ? t('common.retry') : t('home.turnOnGps')}
                variant="secondary"
                icon={locationStatus === 'unavailable' ? 'RefreshCw' : 'MapPin'}
                loading={locationRefreshing}
                onPress={() => void handleLocationAction()}
              />
            ) : null}
          </View>
        ) : null}
      </Card>

      <SectionTitle title="Today’s summary" />
      <BentoRow style={{ gap: 12, marginBottom: 12 }}>
        <StatTile
          label={t('home.trips')}
          value={String(stats.trips)}
          icon="Route"
          tone="primary"
          sparkline={[2, 4, 3, 5, 4, 3, Math.max(1, stats.trips)]}
        />
        <StatTile
          label={t('home.rating')}
          value={ratingVal.toFixed(2)}
          icon="Star"
          progress={ratingVal / 5}
          ringSize={64}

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

          tone="online"
        />
      </BentoRow>

      {/* TASK 3: Filled Streak Card with unclipped title, 7-day dots & progress bar */}
      <GlassCard
        animateIn
        delayMs={90}
        padding={16}
        style={{ gap: spacing.sm, marginBottom: spacing.md }}
        onPress={() => navigation.navigate('Streaks')}
      >
        <View style={styles.streakTopRow}>
          <IconBadge icon="Flame" tone="primary" size={46} />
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
              style={[typography.caption, { color: colors.primary, marginTop: 1, fontWeight: '500' }]}
            >
              {t('streaks.title')} • {Math.max(0, streakNextMilestone - streakDays)} days to bonus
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
            tone: 'primary' as const,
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
    borderWidth: 1,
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
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
    borderWidth: 1,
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
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  quickCaption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
});