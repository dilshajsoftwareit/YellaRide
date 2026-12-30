import { SharedRideControl } from './SharedRideControl';
import { rideVehicleType } from '../../store/rideVehicle';
import { getRideStops, getNextRideStop, rideNavigationDestination, rideRouteLegKey } from '../../utils/rideStops';
import { checkNetworkOffline } from '../../utils/networkReadiness';
import { useUiText } from '../../i18n/useUiText';
import { CompositeNavigationProp, RouteProp, useIsFocused, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View, Pressable, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, BottomSheet, Icon, IconButton } from '../../components';
import { useRideMapSignal, useRideMapDemoSignal, publishRideRouteEstimate } from '../../components/rideMapSignal';
import { LiveNavMap, vehicleKindFromType } from '../../components/LiveNavMap';
import { useDebouncePress } from '../../hooks/useDebouncePress';
import { useDriverLocation } from '../../hooks/useDriverLocation';
import { useTheme } from '../../hooks/useTheme';
import { isDemoMode } from '../../config/policy';
import { HomeStackParamList, MainTabsParamList, RootStackParamList } from '../../navigation/types';
import { locationService } from '../../services/location/locationService';
import { schedulingApi } from '../../services/scheduling';
import { useAppStore } from '../../store/useAppStore';
import { deriveWalletState, useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY } from '../../theme';
import { evaluateDriverOnlineAvailability } from '../../utils/goOnlineAvailability';
import { findImminentOnlineBlockingScheduledRide } from '../../utils/scheduledRideStateMachine';
import { GoOnlineChecklistSheet } from './GoOnlineChecklistSheet';
import { RideStatus } from '../../types';
import { formatPaise } from '../../utils/format';
import { getIndiaDayKey } from '../../utils/istDate';
type HomeNav = CompositeNavigationProp<
  NativeStackNavigationProp<HomeStackParamList, 'Home'>,
  CompositeNavigationProp<
    NativeStackNavigationProp<MainTabsParamList>,
    NativeStackNavigationProp<RootStackParamList>
  >
>;

export function HomeScreen() {
  const ui = useUiText();
  const {
    status: locationStatus,
    refresh: refreshLocation,
    locationRevision,
    refreshing: locationRefreshing,
  } = useDriverLocation();
  const navigation = useNavigation<HomeNav>();
  const { params } = useRoute<RouteProp<HomeStackParamList, 'Home'>>();
  const focused = useIsFocused();
  const { colors, spacing, typography } = useTheme();
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? i18n.language ?? "en").split("-")[0];
  const confirmationCopy = language === "te"
    ? { online: "ఆన్‌లైన్‌లోకి వెళ్లాలా?", offline: "ఆఫ్‌లైన్‌లోకి వెళ్లాలా?", onlineBody: "తనిఖీలు పూర్తయిన తర్వాత సమీప రైడ్ అభ్యర్థనలు అందుతాయి.", offlineBody: "కొత్త రైడ్ అభ్యర్థనలు రావడం ఆగిపోతుంది." }
    : language === "hi"
      ? { online: "ऑनलाइन जाएँ?", offline: "ऑफलाइन जाएँ?", onlineBody: "जाँच पूरी होने के बाद आपको आस-पास की राइड के अनुरोध मिलेंगे।", offlineBody: "आपको नए राइड अनुरोध मिलना बंद हो जाएगा।" }
      : { online: "Go online?", offline: "Go offline?", onlineBody: "After the readiness checks, you can receive nearby ride requests.", offlineBody: "You will stop receiving new ride requests." };

  const driver = useAppStore((s) => s.driver);
  const coords = useAppStore((s) => s.coords);
  const todayEarnings = useAppStore((s) => s.todayEarnings);
  const rideHistory = useAppStore((s) => s.rideHistory);
  const todayKey = getIndiaDayKey();
  const distanceToday = rideHistory.filter(r => r.status === RideStatus.COMPLETED && r.completedAt && Number.isFinite(Date.parse(r.completedAt)) && getIndiaDayKey(r.completedAt) === todayKey)
    .reduce((total, r) => total + (Number.isFinite(r.distanceKm) ? Math.max(0, r.distanceKm) : 0), 0);
  const onlineMinutes = Math.max(0, Math.round((Number.isFinite(driver?.onlineHoursToday) ? driver?.onlineHoursToday ?? 0 : 0) * 60));
  const onlineDuration = onlineMinutes >= 60 ? Math.floor(onlineMinutes / 60) + 'h ' + onlineMinutes % 60 + 'm' : onlineMinutes + 'm';
  const notifications = useAppStore((s) => s.notifications);
  const kycDocuments = useAppStore((s) => s.kycDocuments);
  const kycVehicle = useAppStore((s) => s.kycVehicle);
  const kycProfile = useAppStore((s) => s.kycProfile);
  const scheduledRides = useAppStore((s) => s.scheduledRides);
  const isOffline = useAppStore((s) => s.isOffline);
  const setOffline = useAppStore((s) => s.setOffline);
  const runOngoingComplianceCheck = useAppStore((s) => s.runOngoingComplianceCheck);
  const setOnline = useAppStore((s) => s.setOnline);
  const showToast = useAppStore((s) => s.showToast);
  const walletBalances = useWalletPrototypeStore((s) => s.balances);
  const walletConfig = useWalletPrototypeStore((s) => s.config);
  const demoControls = useWalletPrototypeStore((s) => s.demoControls);
  const walletMode = deriveWalletState(walletBalances, walletConfig, demoControls).mode;
  const duesPaise = walletBalances.duesPaise;
  const duesHardLimitPaise = walletConfig.duesHardLimitPaise;

  const [statusConfirmation, setStatusConfirmation] = useState<"online" | "offline" | null>(null);
  const [statusChanging, setStatusChanging] = useState(false);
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

  const vehicleType = useAppStore(rideVehicleType);
  const isOnline = Boolean(driver?.isOnline);
  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeRide = useAppStore((s) => s.activeRide);
  const incomingRide = useAppStore((s) => s.incomingRide);
  const [mapHeight, setMapHeight] = useState(400);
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
        void checkNetworkOffline().then(setOffline);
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

  const handleToggleOnline = useDebouncePress(() => {
    if (activeRide || statusConfirmation || statusChanging || checklistVisible || confirmOfflineQueuedVisible) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    if (!isOnline && !onlineAvailability.canGoOnline) {
      if (onlineAvailability.reasonMessage) showToast(onlineAvailability.reasonMessage, 'warning');
      return;
    }
    setStatusConfirmation(isOnline ? 'offline' : 'online');
  });

  const confirmStatusChange = useDebouncePress(async () => {
    if (!statusConfirmation || statusChanging) return;
    const current = useAppStore.getState();
    if (current.activeRide || Boolean(current.driver?.isOnline) !== (statusConfirmation === 'offline')) {
      setStatusConfirmation(null);
      return;
    }
    if (statusConfirmation === 'online') {
      setStatusConfirmation(null);
      if (!onlineAvailability.canGoOnline) {
        if (onlineAvailability.reasonMessage) showToast(onlineAvailability.reasonMessage, 'warning');
        return;
      }
      setChecklistVisible(true);
      return;
    }
    setStatusChanging(true);
    try {
      const res = await setOnline(false);
      setStatusConfirmation(null);
      if (!res.ok && res.reason === 'queued_ride_cancel_required') {
        setConfirmOfflineQueuedVisible(true);
      } else if (res.ok) {
        showToast(t('home.youAreOffline'), 'info');
      } else {
        showToast(t('system.genericErrorBody'), 'warning');
      }
    } catch {
      showToast(t('system.genericErrorBody'), 'warning');
    } finally {
      setStatusChanging(false);
    }
  });

  // Consume a bottom-bar request only on the focused Home screen. The normal
  // readiness, compliance and queued-ride confirmation handlers remain authoritative.
  const onlineAction = params?.onlineAction;
  useEffect(() => {
    if (!focused || !onlineAction) return;
    const task = setTimeout(() => {
      navigation.setParams({ onlineAction: undefined });
      if (!activeRide && (onlineAction === 'online') !== isOnline) {
        void handleToggleOnline();
      }
    }, 0);
    return () => clearTimeout(task);
  }, [focused, onlineAction, activeRide, isOnline, navigation, handleToggleOnline]);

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

  const rideMapSignal = useRideMapSignal();
  const [zoomCommand, setZoomCommand] = useState<{ sequence: number; delta: 1 | -1 }>({ sequence: 0, delta: 1 });
  const changeZoom = (delta: 1 | -1) => setZoomCommand((prev) => ({ sequence: prev.sequence + 1, delta }));
  const demoMapSignal = useRideMapDemoSignal();
  const { height: windowHeight } = useWindowDimensions();
  const ride = activeRide ?? incomingRide;
  const destination = rideNavigationDestination(ride);
  const pendingStops = getRideStops(ride).filter(stop => !stop.completedAt);
  const nextStop = ride?.status === RideStatus.STARTED ? getNextRideStop(ride) : undefined;
  const routeMarkers = [
    ...pendingStops.filter(stop => stop.id !== nextStop?.id).map(stop => ({ latitude: stop.latitude, longitude: stop.longitude, color: '#D5A51C' })),
    ...(ride && pendingStops.length ? [{ ...ride.drop, color: '#D93B47' }] : []),
  ];
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: activeRide ? colors.surface : '#083D91' }}>
      <View style={{ flex: 1 }} onLayout={(e) => setMapHeight(e.nativeEvent.layout.height)}>
        {activeRide?.status !== RideStatus.COMPLETED ? <LiveNavMap driverCoords={locationStatus === 'ready' || ride ? coords : null}
          destination={destination} markers={routeMarkers} zoom={15} zoomCommand={zoomCommand} vehicleKind={vehicleKindFromType(vehicleType)}
          height={activeRide ? Math.max(180, windowHeight * 0.46 - 24) : mapHeight} style={{ borderRadius: 0 }} recenterSignal={locationRevision + mapRecenterSignal + rideMapSignal}
          showBanner={Boolean(activeRide)} bannerTop={12} onRouteInfo={info => { if (activeRide) publishRideRouteEstimate({ rideId: rideRouteLegKey(activeRide), ...info }); }} hideDemoButton demoSignal={isDemoMode() ? demoMapSignal : undefined} /> : <View style={{ flex: 1, backgroundColor: colors.background }} />}
        {!activeRide ? <>
          <View pointerEvents="box-none" style={styles.header}>
            <View style={styles.headerRow}>
              <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Icon name="MapPin" color="#FFD34A" size={20} />
                  <Text numberOfLines={1} style={{ color: '#FFFFFF', fontWeight: '900', fontStyle: 'italic', fontSize: 22, letterSpacing: -0.8 }}>Yella<Text style={{ color: '#FFD34A' }}>Ride</Text></Text>
                </View>
                <View style={styles.onlineChip}>
                  <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: isOnline ? '#42DA95' : '#BBC9DA' }} />
                  <Text numberOfLines={1} style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>{t(isOnline ? 'home.youAreOnline' : 'home.youAreOffline')}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 9, alignItems: 'center' }}>
                <Pressable accessibilityRole="button" accessibilityLabel={t('home.notifications')} onPress={() => navigation.navigate('Notifications')} style={styles.headerButton}>
                  <Icon name="Bell" size={21} color="#0A3471" />
                  {unreadCount > 0 ? <View style={[styles.dot, { backgroundColor: '#FFC928' }]} /> : null}
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={ui("Account")} onPress={() => navigation.navigate('AccountTab', { screen: 'Account' })} style={styles.headerButton}>
                  <Icon name="User" size={21} color="#0A3471" />
                </Pressable>
              </View>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t('home.todayEarnings')} onPress={() => navigation.navigate('AccountTab', { screen: 'Earnings', initial: false })} style={[styles.earnings, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: '#FFF1B9', alignItems: 'center', justifyContent: 'center' }}><Icon name="Wallet" size={19} color="#144581" /></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>{t('home.todayEarnings')}</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ color: colors.textPrimary, fontSize: 23, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{formatPaise(Math.round(todayEarnings * 100))}</Text>
              </View>
              <Icon name="ChevronRight" size={17} color={colors.textSecondary} />
            </Pressable>
          </View>
          <View pointerEvents="box-none" style={{ position: 'absolute', right: 14, top: 168, gap: 8 }}>
            <IconButton icon="LocateFixed" variant="surface" accessibilityLabel={t('home.mapCenterOnDriver')} onPress={locationStatus === 'ready' ? handleMapRecenter : () => void handleLocationAction()} />
            <IconButton icon="Plus" variant="surface" accessibilityLabel={ui("Zoom in")} onPress={() => changeZoom(1)} />
            <IconButton icon="Minus" variant="surface" accessibilityLabel={ui("Zoom out")} onPress={() => changeZoom(-1)} />
          </View>
        </> : null}
        {!activeRide ? <View pointerEvents="box-none" style={styles.bottom}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate('OnlineRides', {mode:'all'})} style={[styles.nearby, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Icon name="MapPin" size={19} color="#C38B08" /><Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{ui("Nearby rides")}</Text>
              <Icon name="ChevronRight" size={15} color={colors.textSecondary} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={ui("Open emergency SOS")} onPress={() => navigation.navigate('SOS')} style={[styles.sos, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Icon name="ShieldAlert" color={colors.danger} size={20} /><Text style={{ color: colors.danger, fontSize: 12, fontWeight: '800' }}>SOS</Text>
            </Pressable>
          </View>
          <View style={[styles.bottomCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={styles.stat}><Icon name="Clock" size={22} color={colors.primary} /><View style={{ flex: 1 }}><Text numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>{t('home.onlineHrs')}</Text><Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{onlineDuration}</Text></View></View>
              <View style={{ height: 32, width: 1, backgroundColor: colors.border }} />
              <View style={styles.stat}><Icon name="Route" size={22} color={colors.primary} /><View style={{ flex: 1 }}><Text numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>{t('home.distanceToday')}</Text><Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{distanceToday.toFixed(1)} km</Text></View></View>
            </View>
            <SharedRideControl onOpen={() => navigation.navigate('OnlineRides', {mode:'shared'})} />
            {!isOnline && !onlineAvailability.canGoOnline ? <Pressable onPress={handleFixAvailability}><Text style={{ color: colors.textPrimary }}>{onlineAvailability.reasonMessage}</Text></Pressable> : null}
            {locationRefreshing ? <Text style={{ color: colors.textSecondary }}>{ui("Updating location…")}</Text> : null}
          </View>
        </View> : null}
      </View>
      <BottomSheet
        visible={statusConfirmation !== null}
        onClose={() => { if (!statusChanging) setStatusConfirmation(null); }}
      >
        <View style={{ gap: spacing.md }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.sectionTitle, { color: colors.textPrimary }]}>
            {statusConfirmation === 'online' ? confirmationCopy.online : confirmationCopy.offline}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textSecondary }]}>
            {statusConfirmation === 'online' ? confirmationCopy.onlineBody : confirmationCopy.offlineBody}
          </Text>
          <AppButton
            label={t(statusConfirmation === 'online' ? 'home.goOnline' : 'home.goOffline')}
            variant={statusConfirmation === 'online' ? 'online' : 'danger'}
            loading={statusChanging}
            disabled={statusChanging}
            onPress={() => void confirmStatusChange()}
          />
          <AppButton label={t('common.cancel')} variant="secondary" disabled={statusChanging} onPress={() => setStatusConfirmation(null)} />
        </View>
      </BottomSheet>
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
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  header: { position: 'absolute', top: 0, left: 0, right: 0 },
  headerRow: { backgroundColor: '#0B3475', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 28, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 2, borderBottomColor: '#FFC928' },
  onlineChip: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, backgroundColor: '#28528C' },
  headerButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', right: 5, top: 4, width: 9, height: 9, borderRadius: 5 },
  earnings: { alignSelf: 'center', marginTop: -17, minWidth: 206, maxWidth: '70%', flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 15, borderWidth: 1, elevation: 3 },
  bottom: { position: 'absolute', bottom: 18, left: 14, right: 14, gap: 9 },
  nearby: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 22, borderWidth: 1, elevation: 2 },
  sos: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 12, borderRadius: 14, borderWidth: 1, elevation: 2 },
  bottomCard: { padding: 10, gap: 9, borderRadius: 17, borderWidth: 1, elevation: 3 },
  stat: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 9 },
});
