import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { useAppStore } from '../store/useAppStore';
import { CONTENT_MAX_WIDTH, MAX_FONT_SCALE_DENSE } from '../theme';
import { Icon } from './Icon';

export function OfflineBanner() {
  const isOffline = useAppStore((s) => s.isOffline);
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  if (!isOffline) return null;

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
          backgroundColor: colors.warningSoft,
          borderColor: colors.border,
          borderRadius: spacing.sm,
          width: '90%',
          maxWidth: CONTENT_MAX_WIDTH,
          alignSelf: 'center',
          marginVertical: spacing.xs,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.xs + 2,
          gap: spacing.xs,
        },
      ]}
    >
      <Icon name="WifiOff" size={16} color={colors.warning} />
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[typography.caption, { color: colors.warning, flex: 1, fontWeight: '600' }]}
      >
        {t('common.offlineBanner')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
});
