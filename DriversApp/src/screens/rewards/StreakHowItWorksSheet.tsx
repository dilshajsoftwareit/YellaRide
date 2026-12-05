import React from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AppButton, BottomSheet, Card } from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';

interface StreakHowItWorksSheetProps {
  visible: boolean;
  onClose: () => void;
  onContactSupport: () => void;
  exclusionReason?: string;
  resetReason?: string;
}

export function StreakHowItWorksSheet({
  visible,
  onClose,
  onContactSupport,
  exclusionReason,
  resetReason,
}: StreakHowItWorksSheetProps) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[
          typography.title,
          { color: colors.textPrimary, marginBottom: spacing.sm, textAlign: 'center' },
        ]}
      >
        {t('streaks.howItWorks')}
      </Text>

      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
        style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.md }]}
      >
        {t('streaks.howItWorksBody')}
      </Text>

      {exclusionReason || resetReason ? (
        <Card tinted style={{ marginBottom: spacing.md, gap: 4 }}>
          {resetReason ? (
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.warning, fontWeight: '700' }]}
            >
              {resetReason}
            </Text>
          ) : null}
          {exclusionReason ? (
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {exclusionReason}
            </Text>
          ) : null}
        </Card>
      ) : null}

      <View style={{ gap: spacing.xs }}>
        <AppButton
          label={t('streaks.contactSupport')}
          variant="secondary"
          icon="HelpCircle"
          onPress={() => {
            onClose();
            onContactSupport();
          }}
        />
        <AppButton label={t('common.close')} variant="primary" onPress={onClose} />
      </View>
    </BottomSheet>
  );
}
