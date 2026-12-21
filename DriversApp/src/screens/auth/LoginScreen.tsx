import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, Text, View } from 'react-native';

import { AppButton } from '../../components';
import { PhoneField } from '../../components/PhoneField';
import { useErrorShake } from '../../components/auth/AuthMotion';
import { UrbanAuthLayout, urban } from '../../components/auth/UrbanAuthLayout';
import { isDemoMode } from '../../config/policy';
import { AuthStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { isValidIndianMobile, sanitizeMobile } from '../../utils/validators';

export function LoginScreen({ navigation }: NativeStackScreenProps<AuthStackParamList, 'Login'>) {
  const ui = useUiText();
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
    <UrbanAuthLayout back={() => navigation.goBack()}>
      <View style={{ gap: 5 }}>
        <Text accessibilityRole="header" style={{ color: urban.ink, fontWeight: '800', fontSize: 30 }}>{ui("Welcome back!")}</Text>
        <View style={{ width: 40, height: 3, backgroundColor: urban.yellow, borderRadius: 2 }} />
        <Text style={{ color: urban.muted, fontSize: 15, lineHeight: 22 }}>{ui("Enter your mobile number to continue your YellaRide driver journey.")}</Text>
      </View>
      <Animated.View style={{ transform: [{ translateX: shake }] }}>
        <PhoneField label={t('auth.mobileLabel')} value={mobile} placeholder={ui("Enter mobile number")}
          autoComplete="tel" returnKeyType="go" maxLength={10}
          onSubmitEditing={() => { if (!loading) void submit(); }}
          onChangeText={(v) => { setMobile(sanitizeMobile(v)); setError(undefined); }} error={error} />
      </Animated.View>
      <AppButton label={t('common.continue')} trailingIcon="ArrowRight" loading={loading} disabled={!ready} onPress={() => void submit()} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
        <Text style={{ color: urban.muted }}>{ui("New to YellaRide?")}</Text>
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Register')} style={{ paddingVertical: 10 }}>
          <Text style={{ color: urban.blue, fontWeight: '700' }}>{ui("Create driver account")}</Text>
        </Pressable>
      </View>
      {isDemoMode() && process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' ? (
        <View style={{ backgroundColor: '#F1F5FA', borderRadius: 10, borderWidth: 1, borderColor: urban.border, padding: 14, gap: 5 }}>
          <Text style={{ color: urban.blue, fontWeight: '700', fontSize: 12 }}>{ui("DEVELOPMENT MODE")}</Text>
          <Text style={{ color: urban.muted, fontSize: 13, lineHeight: 20 }}>{ui("Test mobile: 9876543210 · OTP: 123456")}</Text>
        </View>
      ) : null}
      <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Terms')} style={{ alignSelf: 'center', padding: 10 }}>
        <Text style={{ color: urban.muted, textDecorationLine: 'underline' }}>{ui("Terms & privacy")}</Text>
      </Pressable>
    </UrbanAuthLayout>
  );
}
