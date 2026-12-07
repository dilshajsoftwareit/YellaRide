import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Linking from 'expo-linking';
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  MapView,
  OTPInput,
  QueuedNextRideBanner,
  ScreenContainer,
  ScreenHeader,
  SeatDotsIndicator,
  SharedRideChip,
} from '../../components';
import { isDemoMode, SECURITY_POLICY } from '../../config/policy';
import { useDebouncePress } from '../../hooks/useDebouncePress';
import { useTheme } from '../../hooks/useTheme';
import { RideOverlayStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { getNextPendingSharedStop } from '../../utils/rideStateMachine';
import {
  isPinLockedOut,
  PinLockoutState,
  recordFailedPinAttempt,
} from '../../utils/rideVerification';

type Props = NativeStackScreenProps<RideOverlayStackParamList, 'VerifyRide'>;

export function VerifyRideScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const demoMode = isDemoMode();
  const coords = useAppStore((s) => s.coords);
  const activeRide = useAppStore((s) => s.activeRide);
  const verifyAndStartRide = useAppStore((s) => s.verifyAndStartRide);

  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [cameraNeeded, setCameraNeeded] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [lockStateByRide, setLockStateByRide] = useState<PinLockoutState & { rideId?: string }>({
    rideId: activeRide?.id,
    failedAttempts: 0,
    lockedUntilMs: null,
  });
  const scanLockedRef = useRef(false);
  const [camPerm, requestCamPerm] = useCameraPermissions();

  const lockState: PinLockoutState =
    lockStateByRide.rideId === activeRide?.id
      ? { failedAttempts: lockStateByRide.failedAttempts, lockedUntilMs: lockStateByRide.lockedUntilMs }
      : { failedAttempts: 0, lockedUntilMs: null };

  const locked = isPinLockedOut(lockState.lockedUntilMs);

  const handleVerify = useDebouncePress(async (code: string, isQrScan = false) => {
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
          setLockStateByRide({ rideId: activeRide?.id, ...next.nextState });
          setError(
            next.locked
              ? `Too many incorrect PIN attempts (${SECURITY_POLICY.maxRidePinAttempts}/${SECURITY_POLICY.maxRidePinAttempts}). PIN entry is temporarily locked.`
              : `${t('ride.invalidPin')} (${next.attemptsRemaining} attempt${next.attemptsRemaining === 1 ? '' : 's'} left)`,
          );
        }
        return;
      }
      setLockStateByRide({ rideId: activeRide?.id, failedAttempts: 0, lockedUntilMs: null });
      navigation.replace('ActiveTrip');
    } finally {
      setLoading(false);
    }
  });

  const openQrScanner = async () => {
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
      setScannerOpen(true);
    } catch {
      setCameraNeeded(true);
      setError('Camera unavailable. Ask the rider for their 4-digit PIN to start the trip.');
    }
  };

  return (
    <ScreenContainer
      header={<ScreenHeader title={t('ride.verifyTitle')} onBack={() => navigation.goBack()} />}
      footer={
        <View style={{ gap: spacing.xs }}>
          <AppButton
            label={t('ride.startTrip')}
            variant="primary"
            icon="Navigation"
            loading={loading}
            disabled={pin.length !== 4 || locked}
            onPress={() => void handleVerify(pin, false)}
          />
          <AppButton
            label={t('ride.scanQr')}
            variant="secondary"
            icon="QrCode"
            onPress={() => void openQrScanner()}
          />
        </View>
      }
    >
      <QueuedNextRideBanner />

      {activeRide?.rideMode === 'shared' && activeRide.sharedRide ? (
        (() => {
          const shared = activeRide.sharedRide;
          const nextStop = getNextPendingSharedStop(shared);
          const firstWaiting =
            (nextStop?.type === 'pickup'
              ? shared.passengers.find((p) => p.id === nextStop.passengerId)
              : undefined) ?? shared.passengers.find((p) => p.status === 'WAITING');
          return (
            <Card
              style={{
                gap: spacing.xs,
                marginBottom: spacing.md,
                borderColor: colors.sharedBorder,
                borderWidth: 1,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <SharedRideChip />
                <SeatDotsIndicator filled={shared.seatsFilled} capacity={shared.seatCapacity} />
              </View>
              {firstWaiting ? (
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.bodyStrong, { color: colors.textPrimary }]}
                >
                  {t('shared.verifyPassengerPrompt', {
                    name: firstWaiting.name,
                    seats: firstWaiting.seats,
                  })}
                </Text>
              ) : null}
            </Card>
          );
        })()
      ) : null}

      {activeRide ? (
        <Card style={{ padding: 6, marginBottom: spacing.md }}>
          <MapView
            driverCoords={coords}
            pickup={activeRide.pickup}
            drop={activeRide.drop}
            isOnline
            height={150}
          />
        </Card>
      ) : null}

      <Card hero style={{ gap: spacing.md, alignItems: 'center' }}>
        <IconBadge icon="QrCode" tone="primary" size={52} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
        >
          {t('ride.verifySubtitle')}
        </Text>

        {cameraNeeded ? (
          <Card tinted style={{ width: '100%', borderWidth: 1, borderColor: colors.warning, gap: spacing.xs }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.bodyStrong, { color: colors.warning, textAlign: 'center' }]}
            >
              Camera needed
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
            >
              Allow camera permission in Settings to scan rider QR codes, or enter the 4-digit PIN
              below.
            </Text>
            <AppButton
              label="Open Settings"
              variant="secondary"
              icon="Settings"
              onPress={() => void Linking.openSettings()}
            />
          </Card>
        ) : null}

        <View style={{ width: '100%', gap: spacing.xs }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {t('ride.enterPin')}
          </Text>
          <OTPInput
            length={4}
            value={pin}
            onChange={(code) => {
              if (!locked) {
                setError(undefined);
              }
              setPin(code);
            }}
            error={error}
          />
        </View>

        {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && demoMode ? (
          <Card tinted style={{ width: '100%', gap: spacing.xs }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
            >
              Demo QR / OTP: 1234
            </Text>
            {demoMode && activeRide?.qrPayload ? (
              <AppButton
                label="Demo: Simulate QR Scan Match"
                variant="ghost"
                onPress={() => void handleVerify(activeRide.qrPayload, true)}
              />
            ) : null}
          </Card>
        ) : null}
      </Card>

      <Modal
        visible={scannerOpen}
        animationType="slide"
        onRequestClose={() => setScannerOpen(false)}
      >
        <View style={[styles.camWrap, { backgroundColor: colors.textPrimary }]}>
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
          <View style={styles.camOverlay}>
            <AppButton
              label={t('common.cancel')}
              variant="secondary"
              onPress={() => setScannerOpen(false)}
            />
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  camWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  camOverlay: {
    padding: 24,
  },
});
