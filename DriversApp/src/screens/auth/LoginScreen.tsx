import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Text, View, useWindowDimensions } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  ScreenContainer,
  ScreenHeader,
} from '../../components';
import { PhoneField } from '../../components/PhoneField';
import { ReadyPulse, SpringIn, useErrorShake } from '../../components/auth/AuthMotion';
import { IntroScene } from '../../components/intro/IntroScenes';
import { ReferenceHeading } from '../../components/ReferenceHeading';
import { FadeUp } from '../../components/ScreenMotion';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { AuthStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { isValidIndianMobile, sanitizeMobile } from '../../utils/validators';

export function LoginScreen({ navigation }: NativeStackScreenProps<AuthStackParamList, 'Login'>) {
  const { colors, typography } = useTheme();
  const { height } = useWindowDimensions();
  const { t } = useTranslation();
  const sendOtp = useAppStore((s) => s.sendOtp);
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const shake = useErrorShake(error);
  const ready = isValidIndianMobile(sanitizeMobile(mobile)) && !loading;

  const submit = async () => {
    const clean = sanitizeMobile(mobile);
    if (!isValidIndianMobile(clean)) {
      setError(t('auth.invalidMobile'));
      return;
    }
    setLoading(true);
    setError(undefined);
    try {
      useAppStore.getState().setPendingRegister(null);
      await sendOtp(clean);
      navigation.navigate('OTP', { mobile: clean, flow: 'login' });
    } catch {
      setError(t('system.genericErrorBody'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      header={<ScreenHeader title="" onBack={() => navigation.goBack()} />}
      contentStyle={{ paddingTop: 8 }}
    >
      <FadeUp>
        <ReferenceHeading
          title={'Login or\nsign up'}
          subtitle="Enter your mobile number to continue as a driver."
        />
      </FadeUp>
      <FadeUp delay={120} distance={26} style={{ marginBottom: 12 }}>
        <IntroScene kind="taxi" height={Math.min(220, Math.max(190, Math.round(height * 0.25)))} />
      </FadeUp>
      <SpringIn delay={420}>
        <Animated.View style={{ transform: [{ translateX: shake }] }}>
          <Card padding={14} style={{ gap: 10 }}>
            <PhoneField
              label={t('auth.mobileLabel')}
              value={mobile}
              placeholder="Enter mobile number"
              autoComplete="tel"
              returnKeyType="go"
              onSubmitEditing={() => {
                if (!loading) void submit();
              }}
              maxLength={10}
              onChangeText={(v) => {
                setMobile(sanitizeMobile(v));
                setError(undefined);
              }}
              error={error}
            />
            <ReadyPulse active={ready}>
              <AppButton label="Continue" loading={loading} onPress={() => void submit()} />
            </ReadyPulse>
          </Card>
        </Animated.View>
      </SpringIn>
      <View style={{ gap: 8, paddingTop: 8 }}>
        <SpringIn delay={560}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginVertical: 8 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.borderStrong }} />
            <Text style={[typography.caption, { color: colors.textMuted }]}>or</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.borderStrong }} />
          </View>
        </SpringIn>
        <SpringIn delay={640}>
          <AppButton
            label="Create a driver account"
            variant="secondary"
            icon="UserPlus"
            onPress={() => navigation.navigate('Register')}
          />
        </SpringIn>
        {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() ? (
          <Text style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}>
            Demo: 9876543210 · OTP 123456
          </Text>
        ) : null}
        <SpringIn delay={720}>
          <Card tinted style={{ flexDirection: 'row', gap: 14, alignItems: 'center', marginTop: 8 }}>
            <IconBadge icon="ShieldCheck" tone="primary" size={46} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                Your data is safe with us
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                Secure OTP login. Your mobile number is used to verify your driver account.
              </Text>
            </View>
          </Card>
        </SpringIn>
        <FadeUp delay={800}>
          <AppButton
            label="Terms & Privacy"
            variant="ghost"
            onPress={() => navigation.navigate('Terms')}
          />
        </FadeUp>
      </View>
    </ScreenContainer>
  );
}