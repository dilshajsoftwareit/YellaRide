import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Text, View } from 'react-native';

import { AppButton, Card, IconBadge, OTPInput, ScreenContainer } from '../../components';
import { useErrorShake } from '../../components/auth/AuthMotion';
import { StepHeader } from '../../components/guided/StepWizard';
import { PhoneField } from '../../components/PhoneField';
import { useCountdown } from '../../hooks/useCountdown';
import { useTheme } from '../../hooks/useTheme';
import { useUiText } from '../../i18n/useUiText';
import { AuthStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { isValidIndianMobile, sanitizeMobile } from '../../utils/validators';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

/** Registration starts with only a verified phone number; profile and vehicle details belong to KYC. */
export function RegisterScreen({ navigation }: Props) {
  const ui = useUiText();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const language = useAppStore((s) => s.language);
  const register = useAppStore((s) => s.register);
  const sendOtp = useAppStore((s) => s.sendOtp);
  const verifyOtp = useAppStore((s) => s.verifyOtp);
  const completeRegistration = useAppStore((s) => s.completeRegistration);

  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<0 | 1>(0);
  const [focusRequest, setFocusRequest] = useState(0);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const { secondsLeft, restart } = useCountdown(30, false);
  const shake = useErrorShake(error);

  const cleanMobile = sanitizeMobile(mobile);
  const ready = !loading && (step === 0 ? isValidIndianMobile(cleanMobile) : otp.length === 6);

  const submit = async () => {
    if (step === 0) {
      if (!isValidIndianMobile(cleanMobile)) {
        setError(t('auth.invalidMobile'));
        return;
      }
      setLoading(true);
      setError(undefined);
      try {
        // Keep the API contract satisfied while collecting all user-facing details in KYC.
        await register({ name: 'New Driver Partner', mobile: cleanMobile, city: '', language });
        await sendOtp(cleanMobile);
        setStep(1);
        setFocusRequest((current) => current + 1);
        restart(30);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('system.genericErrorBody'));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (otp.length !== 6) {
      setError(ui('Enter the 6-digit verification code.'));
      return;
    }

    setLoading(true);
    setError(undefined);
    try {
      // Authenticate only after the phone challenge succeeds. RootNavigator then opens KYC.
      await verifyOtp(cleanMobile, otp, true);
      await completeRegistration();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : ui('Verification failed. Please retry.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      sceneVariant="welcome"
      header={
        <StepHeader
          title={step === 0 ? ui('Create account') : ui('Verify your number')}
          step={step + 1}
          total={2}
          onBack={() => (step === 1 ? setStep(0) : navigation.goBack())}
        />
      }
      footer={
        <AppButton
          label={step === 0 ? ui('Send verification code') : ui('Verify & create account')}
          variant="primary"
          icon="ArrowRight"
          loading={loading}
          disabled={!ready}
          onPress={() => void submit()}
        />
      }
    >
      <Animated.View style={{ transform: [{ translateX: shake }] }}>
        <Card hero style={{ gap: spacing.md }}>
          <View style={{ alignItems: 'center', gap: spacing.xs, marginBottom: spacing.xs }}>
            <IconBadge icon={step === 0 ? 'Phone' : 'ShieldCheck'} tone="primary" size={54} />
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
            >
              {step === 0 ? ui('Create your driver account') : ui('Enter the verification code')}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
            >
              {step === 0
                ? ui('Start with your mobile number. We will verify it with a one-time code.')
                : ui(`We sent a 6-digit code to +91 ${cleanMobile}.`)}
            </Text>
          </View>

          {step === 0 ? (
            <PhoneField
              label={t('auth.mobileLabel')}
              placeholder={t('auth.mobilePlaceholder')}
              textContentType="telephoneNumber"
              autoComplete="tel"
              returnKeyType="go"
              maxLength={10}
              value={mobile}
              onChangeText={(value) => {
                setMobile(sanitizeMobile(value));
                setError(undefined);
              }}
              onSubmitEditing={() => {
                if (ready) void submit();
              }}
              error={error}
            />
          ) : (
            <View style={{ gap: spacing.md }}>
              <OTPInput
                value={otp}
                onChange={(value) => {
                  setOtp(value);
                  setError(undefined);
                }}
                disabled={loading}
                focusRequest={focusRequest}
              />
              {error ? (
                <Text
                  accessibilityLiveRegion="polite"
                  style={[typography.caption, { color: colors.danger, textAlign: 'center' }]}
                >
                  {error}
                </Text>
              ) : null}
              <AppButton
                label={secondsLeft > 0 ? t('auth.resendIn', { seconds: secondsLeft }) : ui('Resend code')}
                variant="ghost"
                disabled={secondsLeft > 0 || loading}
                onPress={async () => {
                  setLoading(true);
                  try {
                    await sendOtp(cleanMobile);
                    setOtp('');
                    setError(undefined);
                    setFocusRequest((current) => current + 1);
                    restart(30);
                  } catch (err) {
                    setError(
                      err instanceof Error ? err.message : ui('Could not resend the code. Please retry.'),
                    );
                  } finally {
                    setLoading(false);
                  }
                }}
              />
            </View>
          )}

          {step === 0 && error ? (
            <Text
              accessibilityLiveRegion="polite"
              style={[typography.caption, { color: colors.danger, textAlign: 'center' }]}
            >
              {error}
            </Text>
          ) : null}
        </Card>
      </Animated.View>
    </ScreenContainer>
  );
}
