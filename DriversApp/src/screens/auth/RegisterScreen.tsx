import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  Checkbox,
  IconBadge,
  ScreenContainer,
  TextField,
  OTPInput,
} from '../../components';
import { ReadyPulse, SpringIn, StepSlide, useErrorShake } from '../../components/auth/AuthMotion';
import { PhoneField } from '../../components/PhoneField';
import { Confetti } from '../../components/ScreenMotion';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { useTheme } from '../../hooks/useTheme';
import { AuthStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { SignupDetails } from '../../components/guided/SignupDetails';
import { StepHeader } from '../../components/guided/StepWizard';
import { ReviewSummaryCard } from '../../components/guided/ReviewSummaryCard';
import { secureStorage } from '../../services/storage/secureStorage';
import { isDemoMode } from '../../config/policy';
import { useCountdown } from '../../hooks/useCountdown';
import { isValidIndianMobile, sanitizeMobile } from '../../utils/validators';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const ui = useUiText();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const register = useAppStore((s) => s.register);
  const language = useAppStore((s) => s.language);

  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [burst, setBurst] = useState(false);
  const goStep = (next: number) => {
    setDir(next >= step ? 1 : -1);
    setStep(next);
  };
  const [referral, setReferral] = useState('');
  const [otp, setOtp] = useState('');
  const [focusRequest, setFocusRequest] = useState(0);
  const [otpSent, setOtpSent] = useState(false);
  const [verifiedMobile, setVerifiedMobile] = useState('');
  const verifyOtp = useAppStore((s) => s.verifyOtp);
  const sendOtp = useAppStore((s) => s.sendOtp);
  const { secondsLeft, restart } = useCountdown(30, false);
  const [details, setDetails] = useState<Record<string, string>>({});
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const shake = useErrorShake(error);
  const formReady =
    name.trim().length >= 2 &&
    isValidIndianMobile(sanitizeMobile(mobile)) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email.trim()) &&
    acceptedTerms;
  const ctaReady =
    !loading && (step === 3 || (step === 0 && (otpSent ? otp.length === 6 : formReady)));

  const handleCreateAccount = async () => {
    const cleanedMobile = sanitizeMobile(mobile);
    if (name.trim().length < 2) {
      setError(t('auth.invalidName'));
      return;
    }
    if (!isValidIndianMobile(cleanedMobile)) {
      setError(t('auth.invalidMobile'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email.trim())) {
      setError(t('auth.invalidEmail'));
      return;
    }
    if (!acceptedTerms) {
      setError(t('auth.termsRequired'));
      return;
    }

    if (step === 0) {
      if (verifiedMobile !== cleanedMobile) {
        setLoading(true);
        setError(undefined);
        try {
          if (!otpSent) {
            await register({
              name: name.trim(),
              mobile: cleanedMobile,
              email: email.trim().toLowerCase(),
              city: '',
              language,
              referralCodeUsed: referral.trim() || undefined,
            });
            await sendOtp(cleanedMobile);
            setOtpSent(true);
            setFocusRequest((current) => current + 1);
            restart(30);
          } else {
            if (otp.length !== 6) throw Error('Enter the 6-digit verification code.');
            await verifyOtp(cleanedMobile, otp, true);
            setVerifiedMobile(cleanedMobile);
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
              () => undefined,
            );
            setBurst(true);
            setTimeout(() => setBurst(false), 2400);
            goStep(1);
          }
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Verification failed. Please retry.');
        } finally {
          setLoading(false);
        }
        return;
      }
      goStep(1);
      setError(undefined);
      return;
    }
    if (step === 1) {
      if (
        ['street', 'area', 'city', 'state'].some((k) => !details[k]?.trim()) ||
        !/^[1-9]\d{5}$/.test(details.pin ?? '')
      ) {
        setError(ui("Complete your address and enter a valid 6-digit PIN."));
        return;
      }
      goStep(2);
      setError(undefined);
      return;
    }
    if (step === 2) {
      if (
        !details.holder?.trim() ||
        !/^\d{9,18}$/.test(details.account ?? '') ||
        details.account !== details.confirm ||
        !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(details.ifsc ?? '') ||
        (details.upi && !/^[\w.\-]+@[\w]+$/.test(details.upi))
      ) {
        setError(ui("Check account holder, matching account numbers, IFSC and optional UPI ID."));
        return;
      }
      goStep(3);
      setError(undefined);
      return;
    }
    setError(undefined);
    setLoading(true);
    try {
      await secureStorage.setItem(
        'yellaride_signup_' + cleanedMobile,
        JSON.stringify({ ...details, confirm: undefined }),
      );
      useAppStore.getState().setPendingRegister({
        name: name.trim(),
        mobile: cleanedMobile,
        email: email.trim().toLowerCase(),
        city: details.city,
        language,
        referralCodeUsed: referral.trim() || undefined,
      });
      await useAppStore.getState().completeRegistration();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('system.genericErrorBody'));
      setVerifiedMobile('');
      setOtpSent(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      sceneVariant="welcome"
      header={
        <StepHeader
          title={ui(['Create account', 'Your address', 'Bank details', 'Review account'][step])}
          step={step + 1}
          total={4}
          onBack={() => (step ? goStep(step - 1) : navigation.goBack())}
        />
      }
      footer={
        <ReadyPulse active={ctaReady}>
        <AppButton
          label={
            step === 3
              ? t('auth.createAccount')
              : step === 0
                ? otpSent
                  ? ui('Verify & continue')
                  : ui('Send verification code')
                : ui('Continue')
          }
          variant="primary"
          icon="ArrowRight"
          loading={loading}
          onPress={() => void handleCreateAccount()}
        />
        </ReadyPulse>
      }
    >
      {burst ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 320 }}
        >
          <Confetti />
        </View>
      ) : null}
      <Animated.View style={{ transform: [{ translateX: shake }] }}>
      {step === 1 || step === 2 ? (
        <StepSlide key={step} dir={dir}>
        <SignupDetails
          step={step}
          values={details}
          onChange={(key, value) => {
            setDetails((current) => ({ ...current, [key]: value }));
            setError(undefined);
          }}
        />
        </StepSlide>
      ) : step === 3 ? (
        <StepSlide key="review" dir={dir} style={{ gap: 16 }}>
          <ReviewSummaryCard
            title={ui("Profile")}
            rows={[
              { label: 'Name', value: name },
              { label: 'Mobile', value: mobile },
              { label: 'Email', value: email },
            ]}
            onEdit={() => goStep(0)}
          />
          <ReviewSummaryCard
            title={ui("Address")}
            rows={[
              {
                label: 'Address',
                value: [
                  details.street,
                  details.area,
                  details.city,
                  details.state,
                  details.pin,
                ].join(', '),
              },
            ]}
            onEdit={() => goStep(1)}
          />
          <ReviewSummaryCard
            title={ui("Bank details")}
            rows={[
              { label: 'Account holder', value: details.holder },
              { label: 'Account', value: '•••• ' + details.account?.slice(-4) },
              { label: 'IFSC', value: details.ifsc },
              { label: 'UPI', value: details.upi },
            ]}
            onEdit={() => goStep(2)}
          />
        </StepSlide>
      ) : (
        <StepSlide key="form" dir={dir}>
        <Card hero style={{ gap: spacing.md }}>
          <View style={{ alignItems: 'center', gap: spacing.xs, marginBottom: spacing.xs }}>
            <IconBadge icon="User" tone="primary" size={54} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
            >
              {t('auth.registerTitle')}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
            >
              {t('auth.registerSubtitle')}
            </Text>
          </View>

          {isDemoMode() ? (
            <AppButton
              label={ui("Fill demo details")}
              variant="secondary"
              size="compact"
              icon="Sparkles"
              onPress={() => {
                setName('Demo Driver');
                setMobile('9876501234');
                setEmail('driver@example.com');
                setAcceptedTerms(true);
                setOtpSent(false);
                setOtp('');
                setVerifiedMobile('');
              }}
            />
          ) : null}
          <SpringIn delay={80}>
          <TextField
            label={t('auth.fullName')}
            placeholder={t('auth.fullNamePlaceholder')}
            leftIcon="User"
            value={name}
            onChangeText={(value) => {
              setName(value);
              setError(undefined);
            }}
            autoCapitalize="words"
            autoComplete="name"
            returnKeyType="next"
          />
          </SpringIn>
          <SpringIn delay={150}>
          <PhoneField
            label={t('auth.mobileLabel')}
            placeholder={t('auth.mobilePlaceholder')}
            textContentType="telephoneNumber"
            maxLength={18}
            value={mobile}
            onChangeText={(value) => {
              setMobile(sanitizeMobile(value));
              setOtpSent(false);
              setOtp('');
              setVerifiedMobile('');
              setError(undefined);
            }}
            autoComplete="tel"
            returnKeyType="next"
          />
          </SpringIn>
          <SpringIn delay={220}>
          <TextField
            label={t('auth.emailLabel')}
            placeholder={t('auth.emailPlaceholder')}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              setError(undefined);
            }}
            returnKeyType="done"
          />
          </SpringIn>

          <SpringIn delay={290}>
          <TextField
            label={ui("Referral code (optional)")}
            leftIcon="Gift"
            value={referral}
            onChangeText={setReferral}
            autoCapitalize="characters"
            placeholder={ui("Have a referral code?")}
          />
          </SpringIn>
          {otpSent ? (
            <SpringIn style={{ gap: 12 }}>
              <Text style={[typography.body, { color: colors.textSecondary }]}>
                Verify the code sent to +91 {mobile} before continuing.
              </Text>
              <OTPInput value={otp} onChange={setOtp} disabled={loading} focusRequest={focusRequest} />
              {isDemoMode() ? (
                <Text style={{ color: colors.textSecondary }}>{ui("Demo verification code: 123456")}</Text>
              ) : null}
              <AppButton
                label={secondsLeft > 0 ? t('auth.resendIn', { seconds: secondsLeft }) : ui('Resend code')}
                variant="ghost"
                disabled={secondsLeft > 0 || loading}
                onPress={async () => {
                  setLoading(true);
                  try {
                    await sendOtp(sanitizeMobile(mobile));
                    setOtp('');
                    setError(undefined);
                    setFocusRequest((current) => current + 1);
                    restart(30);
                  } catch {
                    setError(ui("Could not resend the code. Please retry."));
                  } finally {
                    setLoading(false);
                  }
                }}
              />
            </SpringIn>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <Checkbox
              checked={acceptedTerms}
              onToggle={() => {
                setAcceptedTerms((current) => !current);
                setError(undefined);
              }}
            />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              onPress={() => {
                setAcceptedTerms((current) => !current);
                setError(undefined);
              }}
              style={[typography.body, { color: colors.textPrimary, flex: 1 }]}
            >
              {t('auth.acceptTermsPrefix')}{' '}
              <Text
                onPress={() => navigation.navigate('Terms')}
                style={{
                  color: colors.primary,
                  fontWeight: '600',
                  textDecorationLine: 'underline',
                }}
              >
                {t('auth.termsLink')}
              </Text>
            </Text>
          </View>

          {error ? (
            <SpringIn key={error}>
            <Text
              accessibilityLiveRegion="polite"
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.danger, textAlign: 'center' }]}
            >
              {error}
            </Text>
            </SpringIn>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('Login')}
            style={({ pressed }) => ({
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
            >
              {t('auth.haveAccount')}{' '}
              <Text style={{ color: colors.primary, fontWeight: '600' }}>{t('auth.login')}</Text>
            </Text>
          </Pressable>
        </Card>
        </StepSlide>
      )}
      </Animated.View>
      {error && step > 0 ? (
        <Text accessibilityRole="alert" style={{ color: colors.danger, marginTop: 16 }}>
          {error}
        </Text>
      ) : null}
    </ScreenContainer>
  );
}