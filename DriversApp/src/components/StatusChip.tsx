import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';
import { Icon, IconName } from './Icon';

export type StatusTone =
  | 'online'
  | 'offline'
  | 'warning'
  | 'danger'
  | 'info'
  | 'accent'
  | 'shared'
  | 'silver'
  | 'gold'
  | 'diamond';

interface StatusChipProps {
  label: string;
  tone: StatusTone;
  icon?: IconName;
}

const DEFAULT_ICONS: Record<StatusTone, IconName> = {
  online: 'CheckCircle2',
  offline: 'Clock',
  warning: 'AlertTriangle',
  danger: 'XCircle',
  info: 'Info',
  accent: 'Sparkles',
  shared: 'Users',
  silver: 'Award',
  gold: 'Crown',
  diamond: 'Gem',
};

/** Soft tinted status pill matching semantic status and powder-blue tokens. */
export function StatusChip({ label, tone, icon }: StatusChipProps) {
  const { colors, radii, spacing, typography } = useTheme();

  const palette = {
    online: { bg: colors.onlineSoft, fg: colors.online, border: colors.online },
    offline: { bg: colors.inputFill, fg: colors.textSecondary, border: colors.border },
    warning: { bg: colors.warningSoft, fg: colors.warning, border: colors.warning },
    danger: { bg: colors.dangerSoft, fg: colors.danger, border: colors.danger },
    info: { bg: colors.infoSoft, fg: colors.info, border: colors.border },
    accent: { bg: colors.accentSoft, fg: colors.accentText, border: colors.border },
    shared: { bg: colors.sharedSoft, fg: colors.sharedAccent, border: colors.sharedBorder },
    silver: { bg: colors.tierSilverSoft, fg: colors.tierSilverText, border: colors.tierSilverBorder },
    gold: { bg: colors.tierGoldSoft, fg: colors.tierGoldText, border: colors.tierGoldBorder },
    diamond: { bg: colors.tierDiamondSoft, fg: colors.tierDiamondText, border: colors.tierDiamondBorder },
  }[tone];

  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[
        styles.chip,
        {
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: palette.bg,
          borderRadius: radii.pill,
          paddingHorizontal: spacing.sm,
          paddingVertical: 5,
          gap: 5,
          maxWidth: '100%',
        },
      ]}
    >
      <Icon name={icon ?? DEFAULT_ICONS[tone]} size={13} color={palette.fg} strokeWidth={1.75} />
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[typography.caption, { color: palette.fg, fontWeight: '500', flexShrink: 1 }]}
      >
        {label}
      </Text>
    </View>
  );
}

export const Chip = StatusChip;
export const Pill = StatusChip;

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    flexShrink: 1,
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
});
