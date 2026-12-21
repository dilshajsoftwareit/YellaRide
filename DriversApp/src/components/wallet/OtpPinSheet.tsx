import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AppButton, BottomSheet, IconBadge, OTPInput, TextField } from '../index';
import { isDemoMode } from '../../config/policy';
import { useCountdown } from '../../hooks/useCountdown';
import { useTheme } from '../../hooks/useTheme';
import { authorizationApi, WalletAuthPurpose } from '../../services/wallet';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';

interface OtpPinSheetProps {
  visible: boolean;
  title: string;
  subtitle: string;
  purpose?: WalletAuthPurpose;
  onClose: () => void;
  onConfirmed: () => Promise<void> | void;
  onNavigateSetupPin?: () => void;
}

export function OtpPinSheet({
  visible,
  title,
  subtitle,
  purpose = 'WITHDRAWAL',
  onClose,
  onConfirmed,
  onNavigateSetupPin,
}: OtpPinSheetProps) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const driver = useWalletPrototypeStore((s) => s.driver);

  const [otp, setOtp] = useState('');
  const [focusRequest, setFocusRequest] = useState(0);
  const [pin, setPin] = useState('');
  const [pinConfigured, setPinConfigured] = useState(true);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [devOtpPreview, setDevOtpPreview] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const { secondsLeft, restart } = useCountdown(30, false);

  const driverId = driver.id || 'drv';

  const handleClose = useCallback(() => {
    setChallengeId(null);
    setDevOtpPreview(undefined);
    setOtp('');
    setPin('');
    setError(undefined);
    onClose();
  }, [onClose]);

  const initChallenge = useCallback(async (focusAfterResend = false) => {
    const hasPin = await authorizationApi.hasWalletPin(driverId);
    setOtp('');
    setPin('');
    setError(undefined);
    setPinConfigured(hasPin);
    if (!hasPin) return;

    try {
      const challenge = await authorizationApi.requestOtp({
        driverId,
        purpose,
        destination: driver.mobile || '',
      });
      setChallengeId(challenge.challengeId);
      setDevOtpPreview(challenge.devOtpPreview);
      restart(challenge.cooldownSeconds);
      if (focusAfterResend) setFocusRequest((current) => current + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('wallet.pin.errRequestOtp'));
    }
  }, [driver.mobile, driverId, purpose, restart, t]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    void (async () => {
      if (active) {
        await initChallenge();
      }
    })();
    return () => {
      active = false;
    };
  }, [initChallenge, visible]);

  const handleConfirm = async () => {
    if (!challengeId) {
      setError(t('wallet.pin.errRequestOtp'));
      return;
    }
    setError(undefined);
    setLoading(true);
    try {
      const otpCheck = await authorizationApi.verifyOtp({
        challengeId,
        otp: otp.trim(),
      });
      if (!otpCheck.verified) {
        setError(otpCheck.reason ?? t('wallet.pin.errRequestOtp'));
        return;
      }

      const pinCheck = await authorizationApi.verifyWalletPin(driverId, pin.trim());
      if (!pinCheck.verified) {
        if (!pinCheck.pinConfigured) {
          setPinConfigured(false);
        }
        setError(pinCheck.reason ?? t('wallet.pin.errInvalidPin'));
        return;
      }

      setOtp('');
      setPin('');
      await onConfirmed();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('wallet.pin.errInvalidPin'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={handleClose} dismissible={!loading}
      maxHeightFraction={0.96}
      footer={pinConfigured ? <View style={{ flexDirection: "row", gap: spacing.xs }}>
            <AppButton
              label={t('wallet.pin.sheetVerifyCta')}
              style={{ flex: 2 }}
              variant="primary"
              icon="CheckCircle2"
              loading={loading}
              disabled={otp.length !== 6 || pin.length !== 4}
              onPress={() => void handleConfirm()}
            />
            <AppButton
              label={t('common.cancel')}
              style={{ flex: 1 }}
              variant="ghost"
              disabled={loading}
              onPress={handleClose}
            />
      </View> : undefined}>
      <View style={{ gap: spacing.sm }}>
        <View style={{ alignItems: 'center', gap: spacing.xs }}>
          <IconBadge icon="KeyRound" tone="primary" size={48} />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
          >
            {title}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {subtitle}
          </Text>
        </View>

        {!pinConfigured ? (
          <View style={{ gap: spacing.sm }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.body, { color: colors.warning, textAlign: 'center' }]}
            >
              {t('wallet.pin.sheetCreatePrompt')}
            </Text>
            {onNavigateSetupPin ? (
              <AppButton
                label={t('wallet.pin.sheetCreateCta')}
                variant="primary"
                icon="KeyRound"
                onPress={onNavigateSetupPin}
              />
            ) : null}
            <AppButton label={t('common.cancel')} variant="ghost" onPress={handleClose} />
          </View>
        ) : (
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
              length={6}
              onChange={(v) => {
                setOtp(v);
                setError(undefined);
              }}
            />

            {isDemoMode() && devOtpPreview ? (
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}
              >
                {t('wallet.pin.devOtpPreview', { otp: devOtpPreview })}
              </Text>
            ) : null}

            <AppButton
              label={
                secondsLeft > 0
                  ? t('wallet.pin.resendIn', { seconds: secondsLeft })
                  : t('wallet.pin.resendOtp')
              }
              variant="ghost"
              disabled={secondsLeft > 0 || loading}
              onPress={() => void initChallenge(true)}
            />

            <TextField
              label={t('wallet.pin.sheetPinLabel')}
              placeholder="••••"
              keyboardType="number-pad"
              maxLength={4}
              secureTextEntry
              value={pin}
              onChangeText={(v) => {
                setPin(v.replace(/\D/g, '').slice(0, 4));
                setError(undefined);
              }}
            />

            {error ? (
              <Text
                accessibilityRole="alert"
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.danger, textAlign: 'center' }]}
              >
                {error}
              </Text>
            ) : null}


          </>
        )}
      </View>
    </BottomSheet>
  );
}
