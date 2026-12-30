import { useUiText } from '../../i18n/useUiText';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Linking from 'expo-linking';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  OTPInput,
  ScreenContainer,
  ScreenHeader,
} from '../../components';
import { apiService } from '../../services/api';
import { isDemoMode, SECURITY_POLICY } from '../../config/policy';
import { useAndroidBackGuard } from '../../hooks/useAndroidBackGuard';
import { useDebouncePress } from '../../hooks/useDebouncePress';
import { useTheme } from '../../hooks/useTheme';
import { RideOverlayStackParamList } from '../../navigation/types';
import { getNextPendingSharedStop } from '../../utils/rideStateMachine';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { setRidePanelTop } from '../../components/rideMapSignal';
import { RIDE_PANEL_STOPS } from '../../utils/ridePanelLayout';
import {
  isPinLockedOut,
  PinLockoutState,
  recordFailedPinAttempt,
} from '../../utils/rideVerification';

type Props = NativeStackScreenProps<RideOverlayStackParamList, 'VerifyRide'>;
const failedAttemptsByRide = new Map<string, PinLockoutState>();

export function VerifyRideScreen({ navigation }: Props) {
  const ui = useUiText();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const demoMode = isDemoMode() && apiService.mode === 'mock';
  const activeRide = useAppStore((s) => s.activeRide);
  const verifyAndStartRide = useAppStore((s) => s.verifyAndStartRide);

  const [verified, setVerified] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [cameraNeeded, setCameraNeeded] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { shown.remove(); hidden.remove(); };
  }, []);
  const [lockStateByRide, setLockStateByRide] = useState<PinLockoutState & { rideId?: string }>(() => ({
    rideId: activeRide?.id,
    ...((activeRide?.id ? failedAttemptsByRide.get(activeRide.id) : undefined) ?? { failedAttempts: 0, lockedUntilMs: null }),
  }));
  const scanLockedRef = useRef(false);
  const [camPerm, requestCamPerm] = useCameraPermissions();
  const focused = useIsFocused();
  useAndroidBackGuard(focused && loading);

  const lockState: PinLockoutState =
    lockStateByRide.rideId === activeRide?.id
      ? { failedAttempts: lockStateByRide.failedAttempts, lockedUntilMs: lockStateByRide.lockedUntilMs }
      : { failedAttempts: 0, lockedUntilMs: null };

  const locked = isPinLockedOut(lockState.lockedUntilMs);
  const lockUntil = lockState.lockedUntilMs;
  useEffect(() => {
    if (!lockUntil) return;
    const timer = setTimeout(() => {
      if (activeRide?.id && failedAttemptsByRide.get(activeRide.id)?.lockedUntilMs === lockUntil) failedAttemptsByRide.delete(activeRide.id);
      setLockStateByRide(current => current.lockedUntilMs === lockUntil
        ? { ...current, failedAttempts: 0, lockedUntilMs: null } : current);
      setError(undefined);
    }, Math.max(0, lockUntil - Date.now()) + 30);
    return () => clearTimeout(timer);
  }, [lockUntil, activeRide?.id]);

  const handleVerify = useDebouncePress(async (code: string, isQrScan = false) => {
    if (verified || loading || (!isQrScan && !/^\d{4}$/.test(code))) return;
    Keyboard.dismiss();
    if (!isQrScan && isPinLockedOut(lockState.lockedUntilMs)) {
      setError(
        `Too many incorrect PIN attempts (${SECURITY_POLICY.maxRidePinAttempts}/${SECURITY_POLICY.maxRidePinAttempts}). Please wait 5 minutes or contact support.`,
      );
      return;
    }
    setLoading(true);
    setError(undefined);
    try {
      const ok = await verifyAndStartRide(code);
      if (!ok) {
        if (isQrScan) {
          setError('Scanned QR code does not match this ride. Ask rider for their 4-digit PIN.');
        } else {
          const next = recordFailedPinAttempt(lockState);
          setPin('');
          if (activeRide?.id) failedAttemptsByRide.set(activeRide.id, next.nextState);
          setLockStateByRide({ rideId: activeRide?.id, ...next.nextState });
          setError(
            next.locked
              ? `Too many incorrect PIN attempts (${SECURITY_POLICY.maxRidePinAttempts}/${SECURITY_POLICY.maxRidePinAttempts}). PIN entry is temporarily locked.`
              : `${t('ride.invalidPin')} (${next.attemptsRemaining} attempt${next.attemptsRemaining === 1 ? '' : 's'} left)`,
          );
        }
        return;
      }
      if (activeRide?.id) failedAttemptsByRide.delete(activeRide.id);
      setLockStateByRide({ rideId: activeRide?.id, failedAttempts: 0, lockedUntilMs: null });
      setVerified(true);
      navigation.replace('ActiveTrip');
    } catch (err) { setError(err instanceof Error && /expir/i.test(err.message) ? 'Ride PIN expired. Ask the passenger for a new PIN.' : 'Verification unavailable. Please retry.'); } finally {
      setLoading(false);
    }
  });

  const openQrScanner = async () => {
    Keyboard.dismiss();
    setError(undefined);
    try {
      if (!camPerm?.granted) {
        const res = await requestCamPerm();
        if (!res.granted) {
          // Security invariant: never auto-verify with ride payload when camera permission is denied.
          setCameraNeeded(true);
          return;
        }
      }
      setCameraNeeded(false);
      scanLockedRef.current = false;
      setRidePanelTop(RIDE_PANEL_STOPS[0]);
      setScannerOpen(true);
    } catch {
      setCameraNeeded(true);
      setError('Camera unavailable. Ask the rider for their 4-digit PIN to start the trip.');
    }
  };

  const showDemo = process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && demoMode;
  const busy = loading || verified;
  const shared = activeRide?.rideMode === 'shared' ? activeRide.sharedRide : undefined;
  const nextStop = shared ? getNextPendingSharedStop(shared) : undefined;
  const boardingPassenger = shared
    ? (nextStop?.type === 'pickup' ? shared.passengers.find(p => p.id === nextStop.passengerId) : undefined)
      ?? shared.passengers.find(p => p.status === 'WAITING')
    : undefined;

  return (
    <ScreenContainer edges={keyboardVisible ? ['top', 'bottom'] : ['bottom']} nativeKeyboardResize
      contentStyle={{ paddingTop: 5, paddingBottom: 5 }}
      header={<ScreenHeader title={t('ride.verifyTitle')} onBack={() => { if (!busy) { Keyboard.dismiss(); navigation.goBack(); } }} />}
      footer={<View style={{ gap: spacing.xs }}>
        <AppButton label={ui("Verify PIN & start ride")} variant="primary" icon="Navigation"
          loading={loading} disabled={busy || pin.length !== 4 || locked || scannerOpen}
          onPress={() => void handleVerify(pin, false)} />
        {!keyboardVisible ? <AppButton label={t('ride.scanQr')} variant="secondary" icon="QrCode"
          disabled={busy || scannerOpen} onPress={() => void openQrScanner()} /> : null}
      </View>}
    >
      <View style={{ gap: spacing.xs }}>
        {!keyboardVisible ? <>
          <Card padding={10} style={{ gap: 3 }}>
            <Text numberOfLines={1} style={[typography.title, { color: colors.textPrimary }]}>{boardingPassenger?.name ?? activeRide?.rider.name}</Text>
            {activeRide ? <Text numberOfLines={2} style={[typography.caption, { color: colors.textSecondary }]}>{activeRide.id} · {activeRide.drop.address}</Text> : null}
            {boardingPassenger ? <Text style={[typography.caption, { color: colors.textSecondary }]}>{t('shared.verifyPassengerPrompt', { name: boardingPassenger.name, seats: boardingPassenger.seats })}</Text> : null}
          </Card>
          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
            <AppButton label={ui("Enter PIN")} variant={scannerOpen ? 'secondary' : 'primary'} style={{ flex: 1 }}
              size="compact" disabled={busy} onPress={() => setScannerOpen(false)} />
            <AppButton label={ui("Scan QR")} variant={scannerOpen ? 'primary' : 'secondary'} style={{ flex: 1 }}
              size="compact" disabled={busy || scannerOpen} onPress={() => void openQrScanner()} />
          </View>
        </> : null}

        <Card padding={keyboardVisible ? 8 : 12} style={{ gap: 7, alignItems: 'center' }}>
          {scannerOpen && focused ? <>
            <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{t('ride.scanQr')}</Text>
            <View style={{ width: '100%', height: 156, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.textPrimary }}>
              <CameraView
                style={StyleSheet.absoluteFill}
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={(result) => {
                  if (scanLockedRef.current) return;
                  scanLockedRef.current = true;
                  setScannerOpen(false);
                  void handleVerify(result.data, true);
                }}
              />
            </View>
            <AppButton size="compact" label={t('common.cancel')} variant="secondary" onPress={() => setScannerOpen(false)} />
          </> : <>
            {!keyboardVisible ? <>
              <IconBadge icon="QrCode" tone="primary" size={44} />
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}>{t('ride.verifySubtitle')}</Text>
            </> : null}
            <Text style={[typography.label, { color: colors.textSecondary }]}>{t('ride.enterPin')}</Text>
            <OTPInput length={4} value={pin} disabled={busy || locked}
              accessibilityLabel={t('ride.enterPin')}
              onInputFocus={() => setRidePanelTop(RIDE_PANEL_STOPS[0])}
              onChange={(code) => { setError(undefined); setPin(code); }}
              error={error ?? (locked ? ui("PIN entry is temporarily locked.") : undefined)} />
            {cameraNeeded ? <View style={{ gap: 3 }}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.warning }]}>{ui("Camera needed")}</Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>{ui("Allow camera permission in Settings to scan rider QR codes, or enter the 4-digit PIN below.")}</Text>
              <AppButton label={ui("Open Settings")} size="compact" variant="secondary" icon="Settings" onPress={() => void Linking.openSettings()} />
            </View> : null}
            {showDemo && !keyboardVisible ? <Card tinted padding={6} style={{ width: '100%', alignItems: 'center' }}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>{ui("Demo QR / OTP: 1234")}</Text>
              {activeRide?.qrPayload ? <AppButton size="compact" label={ui("Demo: Simulate QR Scan Match")} variant="ghost" disabled={busy} onPress={() => void handleVerify(activeRide.qrPayload, true)} /> : null}
            </Card> : null}
          </>}
        </Card>
      </View>
    </ScreenContainer>
  );
}
