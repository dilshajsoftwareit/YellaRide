import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  OTPInput,
  OTPInputHandle,
  ScreenContainer,
  ScreenHeader,
  StatusChip,
} from '../../components';
import { ReadyPulse, useErrorShake } from '../../components/auth/AuthMotion';
import { PopIn } from '../../components/ScreenMotion';
import { isDemoMode } from '../../config/policy';
import { useCountdown } from '../../hooks/useCountdown';
import { useTheme } from '../../hooks/useTheme';
import { AuthStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { SecureStorageUnavailableError } from '../../services/storage/secureStorage';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { createOtpAttemptState, evaluateOtpAttempt } from '../../utils/otpAuth';

type Props = NativeStackScreenProps<AuthStackParamList, 'OTP'>;

export function OTPScreen({ navigation, route }: Props) {
  const { mobile } = route.params;
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const verifyOtp = useAppStore((s) => s.verifyOtp);
  const sendOtp = useAppStore((s) => s.sendOtp);

  const otpRef = useRef<OTPInputHandle>(null);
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
      if (code.length !== 6 || loading || locked) return;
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
        setTimeout(() => otpRef.current?.focus(), 20);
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
    [attemptState, loading, locked, mobile, t, verifyOtp],
  );

  const handleResend = async () => {
    if (secondsLeft > 0 || resending || locked) return;
    setResending(true);
    setResendStatus(null);
    setError(undefined);
    try {
      await sendOtp(mobile);
      setOtp('');
      restart(30);
      setResendStatus({ type: 'success', text: t('auth.otpResentSuccess') });
      setTimeout(() => otpRef.current?.focus(), 20);
    } catch {
      setResendStatus({ type: 'error', text: t('auth.otpResendFailed') });
    } finally {
      setResending(false);
    }
  };

  return (
    <ScreenContainer
      sceneVariant="welcome"
      header={<ScreenHeader title={t('auth.otpTitle')} onBack={() => navigation.goBack()} />}
      footer={
        <ReadyPulse active={otp.length === 6 && !locked && !loading}>
          <AppButton
            label={t('common.continue')}
            variant="primary"
            loading={loading}
            disabled={otp.length !== 6 || locked}
            onPress={() => void submitCode(otp)}
          />
        </ReadyPulse>
      }
    >
      <Card hero animateIn style={{ gap: spacing.lg }}>
        <View style={{ alignItems: 'center', gap: spacing.xs }}>
          <PopIn key={locked ? 'locked' : 'open'}>
            <IconBadge icon={locked ? 'Lock' : 'KeyRound'} tone={locked ? 'danger' : 'primary'} size={56} />
          </PopIn>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {t('auth.otpSubtitle', { mobile })}
          </Text>
          {locked ? (
            <StatusChip
              label={t('auth.otpLocked', { seconds: lockedRemainingSec })}
              tone="danger"
            />
          ) : null}
        </View>

        <Animated.View style={{ transform: [{ translateX: shake }] }}>
        <OTPInput
          ref={otpRef}
          value={otp}
          disabled={locked}
          onChange={(code) => {
            setError(undefined);
            setOtp(code);
            if (code.length === 6 && !locked) {
              void submitCode(code);
            }
          }}
          error={error}
        />
        </Animated.View>

        {resendStatus ? (
          <Card tinted>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[
                typography.caption,
                {
                  color: resendStatus.type === 'success' ? colors.online : colors.danger,
                  textAlign: 'center',
                  fontWeight: '600',
                },
              ]}
            >
              {resendStatus.text}
            </Text>
          </Card>
        ) : null}

        {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() ? (
          <Card tinted>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
            >
              Demo login: 9876543210 • OTP: 123456
            </Text>
          </Card>
        ) : null}

        <View style={[styles.actionsRow, { gap: spacing.sm }]}>
          <AppButton
            label={
              secondsLeft > 0 ? t('auth.resendIn', { seconds: secondsLeft }) : t('auth.resendOtp')
            }
            variant="secondary"
            loading={resending}
            disabled={secondsLeft > 0 || locked}
            onPress={() => void handleResend()}
            style={styles.actionBtn}
          />
          <AppButton
            label={t('auth.editNumber')}
            variant="ghost"
            onPress={() => navigation.goBack()}
            style={styles.actionBtn}
          />
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  actionBtn: {
    flex: 1,
    minWidth: 130,
  },
});