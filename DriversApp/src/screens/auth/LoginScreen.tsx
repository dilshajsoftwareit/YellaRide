import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  ScreenContainer,
  ScreenHeader,
  TextField,
} from '../../components';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { AuthStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { isValidIndianMobile, sanitizeMobile } from '../../utils/validators';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const sendOtp = useAppStore((s) => s.sendOtp);
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    const cleaned = sanitizeMobile(mobile);
    if (!isValidIndianMobile(cleaned)) {
      setError(t('auth.invalidMobile'));
      return;
    }
    setError(undefined);
    setLoading(true);
    try {
      await sendOtp(cleaned);
      navigation.navigate('OTP', { mobile: cleaned, flow: 'login' });
    } catch {
      setError(t('system.genericErrorBody'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      sceneVariant="welcome"
      header={<ScreenHeader title={t('auth.login')} onBack={() => navigation.goBack()} />}
      footer={
        <AppButton
          label={t('auth.sendOtp')}
          variant="primary"
          icon="ArrowRight"
          loading={loading}
          onPress={() => void handleSubmit()}
        />
      }
    >
      <Card hero animateIn style={{ gap: spacing.md }}>
        <View style={{ alignItems: 'center', gap: spacing.xs }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.primary, fontWeight: '700', letterSpacing: 0.6 }]}
          >
            {t('common.appName').toUpperCase()}
          </Text>
          <IconBadge icon="Smartphone" tone="primary" size={56} />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.display, { color: colors.textPrimary, textAlign: 'center' }]}
          >
            {t('auth.loginTitle')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {t('auth.loginSubtitle')}
          </Text>
        </View>

        <TextField
          label={t('auth.mobileLabel')}
          prefixText="+91"
          placeholder={t('auth.mobilePlaceholder')}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          maxLength={18}
          value={mobile}
          onChangeText={(txt) => {
            setError(undefined);
            setMobile(sanitizeMobile(txt));
          }}
          error={error}
        />

        {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() ? (
          <Card tinted>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
            >
              Demo login: 9876543210 • OTP: 123456
            </Text>
          </Card>
        ) : null}

        <AppButton
          label={t('auth.createAccount')}
          variant="ghost"
          onPress={() => navigation.navigate('Register')}
        />
      </Card>
    </ScreenContainer>
  );
}
