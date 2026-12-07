import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  AppButton,
  Card,
  Checkbox,
  IconBadge,
  ScreenContainer,
  ScreenHeader,
  TextField,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { useTheme } from '../../hooks/useTheme';
import { AuthStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { isValidIndianMobile, sanitizeMobile } from '../../utils/validators';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const register = useAppStore((s) => s.register);
  const language = useAppStore((s) => s.language);

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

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

    setError(undefined);
    setLoading(true);
    try {
      await register({
        name: name.trim(),
        mobile: cleanedMobile,
        email: email.trim().toLowerCase(),
        city: 'Hyderabad',
        language,
      });
      navigation.navigate('OTP', { mobile: cleanedMobile, flow: 'register' });
    } catch {
      setError(t('system.genericErrorBody'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      sceneVariant="welcome"
      header={<ScreenHeader title={t('auth.registerTitle')} onBack={() => navigation.goBack()} />}
      footer={
        <AppButton
          label={t('auth.createAccount')}
          variant="primary"
          icon="ArrowRight"
          loading={loading}
          onPress={() => void handleCreateAccount()}
        />
      }
    >
      <Card hero animateIn style={{ gap: spacing.md }}>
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
        <TextField
          label={t('auth.mobileLabel')}
          prefixText="+91"
          placeholder={t('auth.mobilePlaceholder')}
          leftIcon="Smartphone"
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          maxLength={18}
          value={mobile}
          onChangeText={(value) => {
            setMobile(sanitizeMobile(value));
            setError(undefined);
          }}
          autoComplete="tel"
          returnKeyType="next"
        />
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
              style={{ color: colors.primary, fontWeight: '700', textDecorationLine: 'underline' }}
            >
              {t('auth.termsLink')}
            </Text>
          </Text>
        </View>

        {error ? (
          <Text
            accessibilityLiveRegion="polite"
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.danger, textAlign: 'center' }]}
          >
            {error}
          </Text>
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
            <Text style={{ color: colors.primary, fontWeight: '700' }}>{t('auth.login')}</Text>
          </Text>
        </Pressable>
      </Card>
    </ScreenContainer>
  );
}
