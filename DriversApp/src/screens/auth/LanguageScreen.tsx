import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  Icon,
  IconBadge,
  InnerTile,
  ScreenContainer,
  ScreenHeader,
} from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { AuthStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { AppLanguage } from '../../types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Language'>;

const LANGUAGES: { code: AppLanguage; label: string; nativeLabel: string }[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
];

export function LanguageScreen({ navigation, route }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const language = useAppStore((s) => s.language);
  const setLanguage = useAppStore((s) => s.setLanguage);

  const handleSelect = async (code: AppLanguage) => {
    await setLanguage(code);
  };

  return (
    <ScreenContainer
      header={<ScreenHeader title={t('auth.selectLanguage')} onBack={() => navigation.goBack()} />}
      footer={
        <AppButton
          label={t('common.continue')}
          variant="primary"
          onPress={() => {
            const next = route.params?.nextRoute ?? 'Welcome';
            navigation.navigate(next);
          }}
        />
      }
    >
      <Card animateIn style={{ gap: spacing.md }}>
        <View style={{ alignItems: 'center', gap: spacing.xs }}>
          <IconBadge icon="Globe" tone="primary" size={52} />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {t('auth.languageSubtitle')}
          </Text>
        </View>
        <View style={{ gap: spacing.sm }}>
          {LANGUAGES.map((item) => {
            const selected = language === item.code;
            return (
              <InnerTile
                key={item.code}
                onPress={() => void handleSelect(item.code)}
                accessibilityLabel={`${item.nativeLabel} (${item.label})`}
                style={{
                  minHeight: 64,
                  borderColor: selected ? colors.primary : colors.glassBorder,
                  borderWidth: selected ? 1.5 : 1,
                  backgroundColor: selected ? colors.primarySoft : colors.glassTile,
                  flexDirection: 'row',
                  alignItems: 'center',
                }}
              >
                <View style={styles.textCol}>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.subtitle, { color: colors.textPrimary }]}
                  >
                    {item.nativeLabel}
                  </Text>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.caption, { color: colors.textSecondary }]}
                  >
                    {item.label}
                  </Text>
                </View>
                {selected ? <Icon name="CheckCircle2" size={22} color={colors.primary} /> : null}
              </InnerTile>
            );
          })}
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  textCol: {
    flex: 1,
  },
});
