import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Card, IconBadge, ScreenContainer, ScreenHeader, StatusChip } from '../../components';
import { FadeUp, PopIn, PulseRing } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack, useHardwareBackFallback } from '../../navigation/safeGoBack';
import { AccountStackParamList } from '../../navigation/types';
import { isMockBackend } from '../../services/api';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';

type Props = NativeStackScreenProps<AccountStackParamList, 'About'>;

export function AboutScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  useHardwareBackFallback(navigation, 'Account');
  const { t } = useTranslation();

  return (
    <ScreenContainer
      header={<ScreenHeader title={t('account.about')} onBack={() => safeGoBack(navigation, 'Account')} />}
    >
      <View style={{ gap: spacing.md }}>
        <Card hero style={{ alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg }}>
          <View style={{ width: 56, height: 56 }}>
            <PulseRing size={56} color={colors.primary} />
            <PopIn>
              <IconBadge icon="CarFront" tone="primary" size={56} />
            </PopIn>
          </View>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
          >
            YellaRide Driver v1.0.0
          </Text>
          <StatusChip
            label={isMockBackend() ? 'Local Mock Adapter (Demo)' : 'Live REST/WebSocket Adapter'}
            tone="info"
            icon="Info"
          />
        </Card>

        <FadeUp delay={250}>
        <Card style={{ gap: spacing.xs }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.subtitle, { color: colors.textPrimary, textAlign: 'center' }]}
          >
            {t('auth.termsTitle')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary, lineHeight: 22 }]}
          >
            {t('auth.termsBody')}
          </Text>
        </Card>
        </FadeUp>
      </View>
    </ScreenContainer>
  );
}