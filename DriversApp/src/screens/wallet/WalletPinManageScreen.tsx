import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  OTPInput,
  ScreenContainer,
  StatusChip,
  TextField,
} from '../../components';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { WalletHeader } from '../../components/wallet/WalletHeader';
import { useCountdown } from '../../hooks/useCountdown';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { authorizationApi, isValidWalletPinFormat } from '../../services/wallet';
import { useAppStore } from '../../store/useAppStore';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';

type Nav = NativeStackNavigationProp<EarningsStackParamList, 'WalletPinManage'>;
type Route = RouteProp<EarningsStackParamList, 'WalletPinManage'>;
type PinMode = 'create' | 'change' | 'reset';

export function WalletPinManageScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const showToast = useAppStore((s) => s.showToast);
  const driver = useWalletPrototypeStore((s) => s.driver);

  const [pinConfigured, setPinConfigured] = useState(false);
  const [mode, setMode] = useState<PinMode>(route.params?.initialMode ?? 'create');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [otp, setOtp] = useState('');
  const [focusRequest, setFocusRequest] = useState(0);
  const [requestingOtp, setRequestingOtp] = useState(false);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [devPreview, setDevPreview] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const { secondsLeft, restart } = useCountdown(30, false);

  useEffect(() => {
    let mounted = true;
    void authorizationApi.hasWalletPin(driver.id || 'drv').then((exists) => {
      if (!mounted) return;
      setPinConfigured(exists);
      if (!route.params?.initialMode) {
        setMode(exists ? 'change' : 'create');
      }
    });
    return () => {
      mounted = false;
    };
  }, [driver.id, route.params?.initialMode]);

  const handleRequestResetOtp = async () => {
    if (requestingOtp || loading || secondsLeft > 0) return;
    setRequestingOtp(true);
    setError(undefined);
    try {
      const challenge = await authorizationApi.requestOtp({
        driverId: driver.id || 'drv',
        purpose: 'PIN_RESET',
        destination: driver.mobile || '',
      });
      setChallengeId(challenge.challengeId);
      setOtp('');
      setFocusRequest((current) => current + 1);
      setDevPreview(challenge.devOtpPreview);
      restart(challenge.cooldownSeconds);
      showToast(t('wallet.pin.otpSentToast'), 'info');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('wallet.pin.errRequestOtp'));
    } finally {
      setRequestingOtp(false);
    }
  };

  const handleSubmit = async () => {
    setError(undefined);
    if (!isValidWalletPinFormat(newPin)) {
      setError(t('wallet.pin.errInvalidPin'));
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setError(t('wallet.pin.errPinMismatch'));
      return;
    }

    const driverId = driver.id || 'drv';
    setLoading(true);
    try {
      if (mode === 'create') {
        await authorizationApi.createWalletPin(driverId, newPin.trim());
        showToast(t('wallet.pin.createdToast'), 'success');
        safeGoBack(navigation, 'WalletHome');
        return;
      }

      if (mode === 'change') {
        const res = await authorizationApi.changeWalletPin(
          driverId,
          currentPin.trim(),
          newPin.trim(),
        );
        if (!res.ok) {
          setError(res.reason ?? t('wallet.pin.errInvalidPin'));
          return;
        }
        showToast(t('wallet.pin.updatedToast'), 'success');
        safeGoBack(navigation, 'WalletHome');
        return;
      }

      if (!challengeId) {
        setError(t('wallet.pin.errRequestOtp'));
        return;
      }
      const res = await authorizationApi.resetWalletPin({
        driverId,
        challengeId,
        otp: otp.trim(),
        newPin: newPin.trim(),
      });
      if (!res.ok) {
        setError(res.reason ?? t('wallet.pin.errInvalidPin'));
        return;
      }
      showToast(t('wallet.pin.resetToast'), 'success');
      safeGoBack(navigation, 'WalletHome');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('wallet.pin.errInvalidPin'));
    } finally {
      setLoading(false);
    }
  };

  const modeOptions: { value: PinMode; label: string }[] = pinConfigured
    ? [
        { value: 'change', label: t('wallet.pin.modeChange') },
        { value: 'reset', label: t('wallet.pin.modeReset') },
      ]
    : [
        { value: 'create', label: t('wallet.pin.modeCreate') },
        { value: 'reset', label: t('wallet.pin.modeReset') },
      ];

  return (
    <ScreenContainer
      header={
        <WalletHeader
          title={t('wallet.pin.screenTitle')}
          subtitle={t('wallet.pin.screenSub')}
          onBack={() => safeGoBack(navigation, 'WalletHome')}
          onHelpPress={() => navigation.navigate('WalletDisputes')}
        />
      }
      footer={
        <AppButton
          label={
            mode === 'create'
              ? t('wallet.pin.saveCta')
              : mode === 'change'
                ? t('wallet.pin.updateCta')
                : t('wallet.pin.resetCta')
          }
          variant="primary"
          icon="KeyRound"
          loading={loading}
          onPress={() => void handleSubmit()}
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        <Card hero style={{ alignItems: 'center', gap: spacing.xs }}>
          <IconBadge icon="ShieldCheck" tone="primary" size={52} />
          <StatusChip
            label={pinConfigured ? t('wallet.pin.pinSetChip') : t('wallet.pin.pinRequiredChip')}
            tone={pinConfigured ? 'online' : 'warning'}
          />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {t('wallet.pin.securityNote')}
          </Text>
        </Card>

        <GlassSegmented
          value={mode}
          onChange={(next) => {
            setMode(next);
            setError(undefined);
          }}
          options={modeOptions}
        />

        <Card style={{ gap: spacing.sm }}>
          {mode === 'change' ? (
            <TextField
              label={t('wallet.pin.currentPinLabel')}
              placeholder="••••"
              keyboardType="number-pad"
              maxLength={4}
              secureTextEntry
              value={currentPin}
              onChangeText={(v) => {
                setCurrentPin(v.replace(/\D/g, '').slice(0, 4));
                setError(undefined);
              }}
            />
          ) : null}

          {mode === 'reset' ? (
            <View style={{ gap: spacing.xs }}>
              <AppButton
                label={
                  challengeId
                    ? secondsLeft > 0
                      ? t('wallet.pin.resendIn', { seconds: secondsLeft })
                      : t('wallet.pin.resendOtp')
                    : t('wallet.pin.sendOtp')
                }
                variant="secondary"
                disabled={secondsLeft > 0 || requestingOtp || loading}
                onPress={() => void handleRequestResetOtp()}
              />
              {challengeId ? (
                <>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}
                  >
                    {t('wallet.pin.otpLabel')}
                  </Text>
                  <OTPInput
                    value={otp}
                    focusRequest={focusRequest}
                    disabled={loading || requestingOtp}
                    length={6}
                    onChange={(v) => {
                      setOtp(v);
                      setError(undefined);
                    }}
                  />
                  {devPreview ? (
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                      style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}
                    >
                      {t('wallet.pin.devOtpPreview', { otp: devPreview })}
                    </Text>
                  ) : null}
                </>
              ) : null}
            </View>
          ) : null}

          <TextField
            label={t('wallet.pin.newPinLabel')}
            placeholder="••••"
            keyboardType="number-pad"
            maxLength={4}
            secureTextEntry
            value={newPin}
            onChangeText={(v) => {
              setNewPin(v.replace(/\D/g, '').slice(0, 4));
              setError(undefined);
            }}
          />

          <TextField
            label={t('wallet.pin.confirmPinLabel')}
            placeholder="••••"
            keyboardType="number-pad"
            maxLength={4}
            secureTextEntry
            value={confirmPin}
            error={
              confirmPin.length === 4 && confirmPin !== newPin
                ? t('wallet.pin.errPinMismatch')
                : undefined
            }
            onChangeText={(v) => {
              setConfirmPin(v.replace(/\D/g, '').slice(0, 4));
              setError(undefined);
            }}
          />

          {error ? (
            <Text
              accessibilityRole="alert"
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.danger }]}
            >
              {error}
            </Text>
          ) : null}
        </Card>
      </View>
    </ScreenContainer>
  );
}
