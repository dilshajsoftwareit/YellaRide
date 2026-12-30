import { checkNetworkOffline } from '../../utils/networkReadiness';
import { useUiText } from '../../i18n/useUiText';
import NetInfo from '@react-native-community/netinfo';
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Animated, AppState, StyleSheet, View, Text } from 'react-native';

import { AppButton, BottomSheet, ListRow, StatusChip, Toggle } from '../../components';
import { useReducedEffects } from '../../components/glass/GlassBackground';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { locationService } from '../../services/location/locationService';
import { evaluateOngoingKycCompliance } from '../../services/kyc/ongoingKycMonitor';
import { useAppStore } from '../../store/useAppStore';
import { deriveWalletState, useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { sharedEligible as selectSharedEligible } from '../../store/rideVehicle';
import { evaluateDriverOnlineAvailability } from '../../utils/goOnlineAvailability';
import { evaluateGoOnlineReadiness, ReadinessEvaluation } from '../../utils/readiness';
import { findImminentOnlineBlockingScheduledRide } from '../../utils/scheduledRideStateMachine';

interface GoOnlineChecklistSheetProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/** Springs its child in with a small bounce, used for the green "OK" tick chips. */
function PopIn({ children }: { children: React.ReactNode }) {
  const reduced = useReducedEffects();
  const [scale] = useState(() => new Animated.Value(reduced ? 1 : 0.4));
  useEffect(() => {
    if (reduced) return;
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      damping: 8,
      stiffness: 220,
    }).start();
  }, [reduced, scale]);
  return (
    <Animated.View
      style={{
        transform: [{ scale }],
        opacity: scale.interpolate({ inputRange: [0.4, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
      }}
    >
      {children}
    </Animated.View>
  );
}

export function GoOnlineChecklistSheet({
  visible,
  onClose,
  onConfirm,
}: GoOnlineChecklistSheetProps) {
  const ui = useUiText();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const driver = useAppStore((s) => s.driver);
  const storeGpsEnabled = useAppStore((s) => s.gpsEnabled);
  const storeOffline = useAppStore((s) => s.isOffline);
  const kycDocuments = useAppStore((s) => s.kycDocuments);
  const kycVehicle = useAppStore((s) => s.kycVehicle);
  const kycProfile = useAppStore((s) => s.kycProfile);
  const scheduledRides = useAppStore((s) => s.scheduledRides);
  const coDriverOnlineMock = useAppStore((s) => s.coDriverOnlineMock);
  const setOffline = useAppStore((s) => s.setOffline);
  const setGpsEnabled = useAppStore((s) => s.setGpsEnabled);
  const acceptSharedRides = useAppStore((s) => s.acceptSharedRides);
  const setAcceptSharedRides = useAppStore((s) => s.setAcceptSharedRides);
  const sharedEligible = useAppStore(selectSharedEligible);
  const walletBalances = useWalletPrototypeStore((s) => s.balances);
  const walletConfig = useWalletPrototypeStore((s) => s.config);
  const demoControls = useWalletPrototypeStore((s) => s.demoControls);
  const walletMode = deriveWalletState(walletBalances, walletConfig, demoControls).mode;
  const duesPaise = walletBalances.duesPaise;
  const duesHardLimitPaise = walletConfig.duesHardLimitPaise;

  const compliance = evaluateOngoingKycCompliance({
    documents: kycDocuments,
    vehicle: kycVehicle ?? undefined,
    vehicleChangePending: kycProfile.vehicle_change_pending,
  });

  const availability = evaluateDriverOnlineAvailability({
    isOffline: storeOffline,
    kycStatus: driver?.kycStatus,
    trainingCompleted: driver?.trainingCompleted,
    kycComplianceBlocked: compliance.blocked,
    kycComplianceReason: compliance.blockReason,
    walletMode,
    duesPaise,
    duesHardLimitPaise,
    imminentScheduledRide: findImminentOnlineBlockingScheduledRide(scheduledRides),
  });

  const [checking, setChecking] = useState(true);
  const [evaluation, setEvaluation] = useState<ReadinessEvaluation>(() =>
    evaluateGoOnlineReadiness({ gpsEnabled: false, permissionGranted: false, online: false }),
  );

  const evaluateNow = useCallback(async () => {
    const [loc, net] = await Promise.all([
      locationService.checkLocationReadiness(),
      NetInfo.fetch().catch(() => ({ isConnected: false, isInternetReachable: false })),
    ]);
    const realOnline =
      net.isConnected === true && net.isInternetReachable !== false && !storeOffline;
    const realGps = loc.gpsEnabled && storeGpsEnabled;
    return evaluateGoOnlineReadiness({
      gpsEnabled: realGps,
      permissionGranted: loc.permissionGranted,
      online: realOnline,
    });
  }, [storeGpsEnabled, storeOffline]);

  const runChecks = useCallback(async () => {
    setChecking(true);
    try {
      const next = await evaluateNow();
      setEvaluation(next);
    } finally {
      setChecking(false);
    }
  }, [evaluateNow]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    void evaluateNow().then((next) => {
      if (active) {
        setEvaluation(next);
        setChecking(false);
      }
    });
    return () => {
      active = false;
    };
  }, [visible, evaluateNow]);

  useEffect(() => {
    if (!visible) return;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void runChecks();
      }
    });
    return () => sub.remove();
  }, [visible, runChecks]);

  const handleTurnOnGps = async () => {
    if (!storeGpsEnabled) {
      setGpsEnabled(true);
    }
    await locationService.ensureGpsPermissionOrOpenSettings();
    await runChecks();
  };

  const handleRetryInternet = async () => {
    if (storeOffline) {
      setOffline(await checkNetworkOffline());
    }
    await runChecks();
  };

  const gpsSubtitle = checking
    ? t('home.checkingStatus')
    : evaluation.gps.ok
      ? undefined
      : evaluation.gps.reason === 'permission_denied'
        ? t('home.gpsPermDenied')
        : t('home.gpsServiceOff');

  const netSubtitle = checking
    ? t('home.checkingStatus')
    : evaluation.internet.ok
      ? undefined
      : t('home.internetOffline');

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <FadeUp distance={10}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.title, { color: colors.textPrimary, marginBottom: spacing.sm }]}
        >
          {t('home.checklistTitle')}
        </Text>
      </FadeUp>

      <View style={{ marginBottom: spacing.md, gap: spacing.xs }}>
        <FadeUp delay={70} distance={14}>
        <ListRow
          title={t('home.checkGps')}
          subtitle={gpsSubtitle}
          icon={checking ? 'LocateFixed' : evaluation.gps.ok ? 'CheckCircle2' : 'AlertTriangle'}
          iconTone={checking ? 'primary' : evaluation.gps.ok ? 'online' : 'danger'}
          right={
            checking ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : evaluation.gps.ok ? (
              <PopIn>
                <StatusChip label={t('home.statusOk')} tone="online" />
              </PopIn>
            ) : (
              <View style={styles.actionWrap}>
                <AppButton
                  label={t('home.turnOnGps')}
                  variant="secondary"
                  onPress={() => void handleTurnOnGps()}
                />
              </View>
            )
          }
        />
        </FadeUp>

        <FadeUp delay={150} distance={14}>
        <ListRow
          title={t('home.checkInternet')}
          subtitle={netSubtitle}
          icon={checking ? 'RefreshCw' : evaluation.internet.ok ? 'CheckCircle2' : 'WifiOff'}
          iconTone={checking ? 'primary' : evaluation.internet.ok ? 'online' : 'danger'}
          right={
            checking ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : evaluation.internet.ok ? (
              <PopIn>
                <StatusChip label={t('home.statusOk')} tone="online" />
              </PopIn>
            ) : (
              <View style={styles.actionWrap}>
                <AppButton
                  label={t('common.retry')}
                  variant="secondary"
                  onPress={() => void handleRetryInternet()}
                />
              </View>
            )
          }
        />
        </FadeUp>

        {sharedEligible ? (
          <FadeUp delay={230} distance={14}>
          <ListRow
            title={t('shared.acceptToggleTitle')}
            subtitle={t('shared.acceptToggleSubtitle')}
            icon="Users"
            iconTone="accent"
            right={
              <Toggle
                value={acceptSharedRides}
                onValueChange={setAcceptSharedRides}
                accessibilityLabel={t('shared.acceptToggleTitle')}
              />
            }
          />
          </FadeUp>
        ) : null}

        {!availability.canGoOnline || coDriverOnlineMock ? (
          <FadeUp delay={300} distance={14}>
          <ListRow
            title={
              coDriverOnlineMock
                ? 'Vehicle In Use'
                : availability.reasonTitle ?? 'Account Readiness'
            }
            subtitle={
              coDriverOnlineMock
                ? 'Another driver is currently online on this vehicle RC.'
                : availability.reasonMessage
            }
            icon="AlertTriangle"
            iconTone="danger"
            hideDivider
            right={<StatusChip label={ui("Blocked")} tone="danger" />}
          />
          </FadeUp>
        ) : null}
      </View>

      <FadeUp delay={360} distance={14}>
        <AppButton
          label={t('home.goOnline')}
          variant="online"
          icon="Navigation"
          loading={checking}
          disabled={
            checking || !evaluation.canGoOnline || !availability.canGoOnline || coDriverOnlineMock
          }
          onPress={onConfirm}
        />
      </FadeUp>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  actionWrap: {
    minWidth: 112,
  },
});