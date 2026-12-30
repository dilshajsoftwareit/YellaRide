import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, Text, View } from 'react-native';

import { AppButton, Icon, OTPInput } from '../../components';
import { useErrorShake } from '../../components/auth/AuthMotion';
import { UrbanAuthLayout, urban } from '../../components/auth/UrbanAuthLayout';
import { isDemoMode } from '../../config/policy';
import { useCountdown } from '../../hooks/useCountdown';
import { useTheme } from '../../hooks/useTheme';
import { AuthStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { SecureStorageUnavailableError } from '../../services/storage/secureStorage';
import { createOtpAttemptState, evaluateOtpAttempt } from '../../utils/otpAuth';

type Props = NativeStackScreenProps<AuthStackParamList, 'OTP'>;

export function OTPScreen({ navigation, route }: Props) {
  const ui = useUiText();
  const { mobile } = route.params;
  const { colors } = useTheme();
  const { t } = useTranslation();
  const verifyOtp = useAppStore((s) => s.verifyOtp);
  const sendOtp = useAppStore((s) => s.sendOtp);

  const [focusRequest, setFocusRequest] = useState(1);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [resendStatus, setResendStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [attemptState, setAttemptState] = useState(() => createOtpAttemptState());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const { secondsLeft, restart } = useCountdown(30, true);
  // Wrong or locked code: error vibration and a short side-to-side shake of the boxes.
  const shake = useErrorShake(error);

  const locked = attemptState.lockedUntilMs !== null && nowMs < attemptState.lockedUntilMs;
  const lockedRemainingSec = locked
    ? Math.max(1, Math.ceil(((attemptState.lockedUntilMs ?? nowMs) - nowMs) / 1000))
    : 0;

  useEffect(() => {
    if (!locked) return;
    const timer = setInterval(() => {
      const nextNow = Date.now();
      setNowMs(nextNow);
      if (attemptState.lockedUntilMs !== null && nextNow >= attemptState.lockedUntilMs) {
        setAttemptState(createOtpAttemptState());
        setError(undefined);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [attemptState.lockedUntilMs, locked]);

  const submitCode = useCallback(
    async (code: string) => {
      if (code.length !== 6 || loading || resending || locked) return;
      setLoading(true);
      setError(undefined);
      setResendStatus(null);
      try {
        await verifyOtp(mobile, code);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => undefined,
        );
        setAttemptState(createOtpAttemptState());
      } catch (err) {
        if (err instanceof SecureStorageUnavailableError) {
          setError(t('auth.secureStorageRequired'));
          return;
        }
        const message = err instanceof Error ? err.message : '';
        const now = Date.now();
        setNowMs(now);
        const evalRes = evaluateOtpAttempt(attemptState, false, now);
        setAttemptState(evalRes.nextState);
        // Clear boxes and return cursor focus to first digit box on wrong OTP
        setOtp('');
        setFocusRequest((current) => current + 1);
        if (evalRes.locked || message.startsWith('OTP_LOCKED')) {
          setError(
            t('auth.otpLocked', {
              seconds: evalRes.lockedRemainingSeconds || 300,
            }),
          );
        } else {
          setError(
            t('auth.otpErrorWithAttempts', {
              remaining: evalRes.attemptsRemaining,
            }),
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [attemptState, loading, locked, mobile, resending, t, verifyOtp],
  );

  const handleResend = async () => {
    if (secondsLeft > 0 || resending || loading || locked) return;
    setResending(true);
    setResendStatus(null);
    setError(undefined);
    try {
      await sendOtp(mobile);
      setOtp('');
      restart(30);
      setResendStatus({ type: 'success', text: t('auth.otpResentSuccess') });
      setFocusRequest((current) => current + 1);
    } catch {
      setResendStatus({ type: 'error', text: t('auth.otpResendFailed') });
    } finally {
      setResending(false);
    }
  };

  return (
    <UrbanAuthLayout back={() => navigation.goBack()} compact>
      <View style={{ alignItems: 'center', gap: 7 }}>
        <View style={{ backgroundColor: '#E9EFF7', padding: 12, borderRadius: 16 }}>
          <Icon name="ShieldCheck" size={30} color={urban.blue} />
        </View>
        <Text accessibilityRole="header" style={{ color: urban.ink, fontSize: 29, fontWeight: '800' }}>{ui("Verify OTP")}</Text>
        <Text style={{ color: urban.muted, textAlign: 'center', lineHeight: 20 }}>{ui("Enter the 6-digit OTP sent to")}</Text>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
          <Text style={{ color: urban.ink, fontWeight: '700', fontSize: 16 }}>{mobile.includes('@') ? mobile : '+91 ' + mobile}</Text>
          <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={{ paddingVertical: 7 }}><Text style={{ color: urban.blue, fontWeight: '600' }}>{t('auth.editNumber')}</Text></Pressable>
        </View>
        {locked ? <Text accessibilityLiveRegion="polite" style={{ color: colors.danger }}>{t('auth.otpLocked', { seconds: lockedRemainingSec })}</Text> : null}
      </View>
      <Animated.View style={{ transform: [{ translateX: shake }] }}>
        <OTPInput focusRequest={focusRequest} value={otp} disabled={locked || loading || resending} onChange={(code) => { setError(undefined); setOtp(code); }} error={error} />
      </Animated.View>
      {resendStatus ? <Text accessibilityLiveRegion="polite" style={{ color: resendStatus.type === 'success' ? colors.online : colors.danger, fontSize: 13, textAlign: 'center' }}>{resendStatus.text}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ color: urban.muted, fontSize: 13 }}>{secondsLeft > 0 ? t('auth.resendIn', { seconds: secondsLeft }) : t('auth.didNotReceiveCode')}</Text>
        <AppButton label={t('auth.resendOtp')} variant="ghost" size="compact" disabled={secondsLeft > 0 || locked || loading} loading={resending} onPress={() => void handleResend()} />
      </View>
      <AppButton label={t('common.continue')} trailingIcon="ArrowRight" loading={loading} disabled={otp.length !== 6 || locked || resending} onPress={() => void submitCode(otp)} />
      <Text style={{ color: urban.muted, textAlign: 'center', fontSize: 13, lineHeight: 19 }}>{ui("Never share your OTP with anyone.")}</Text>
      {isDemoMode() && process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' ? <Text style={{ color: urban.muted, fontSize: 12, textAlign: 'center' }}>{ui("Development OTP: 123456")}</Text> : null}
    </UrbanAuthLayout>
  );
}
