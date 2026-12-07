import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Card, IconBadge, ScreenContainer, ScreenHeader } from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { AuthStackParamList } from '../../navigation/types';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Terms'>;

export function TermsScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  return (
    <ScreenContainer
      header={<ScreenHeader title={t('auth.termsTitle')} onBack={() => navigation.goBack()} />}
    >
      <Card animateIn style={{ gap: spacing.md }}>
        <View style={{ alignItems: 'center', gap: spacing.xs }}>
          <IconBadge icon="ShieldCheck" tone="primary" size={52} />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.subtitle, { color: colors.textPrimary, textAlign: 'center' }]}
          >
            {t('auth.termsTitle')}
          </Text>
        </View>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.body, { color: colors.textPrimary, lineHeight: 24 }]}
        >
          {t('auth.termsBody')}
        </Text>
      </Card>
    </ScreenContainer>
  );
}
