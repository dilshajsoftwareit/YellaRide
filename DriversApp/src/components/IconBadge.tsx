import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { Icon, IconName } from './Icon';

interface IconBadgeProps {
  icon: IconName;
  tone?: 'primary' | 'accent' | 'online' | 'warning' | 'danger' | 'neutral';
  size?: number;
  iconSize?: number;
  style?: ViewStyle;
}

export function IconBadge({ icon, tone = 'primary', size = 40, iconSize, style }: IconBadgeProps) {
  const { colors } = useTheme();

  const toneMap = {
    primary: { bg: colors.primarySoft, fg: colors.primary, border: colors.border },
    accent: { bg: colors.accentSoft, fg: colors.accentText, border: colors.border },
    online: { bg: colors.onlineSoft, fg: colors.online, border: colors.border },
    warning: { bg: colors.warningSoft, fg: colors.warning, border: colors.border },
    danger: { bg: colors.dangerSoft, fg: colors.danger, border: colors.border },
    neutral: { bg: colors.surfaceTinted, fg: colors.textSecondary, border: colors.border },
  }[tone];

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 1,
          borderColor: toneMap.border,
          backgroundColor: toneMap.bg,
        },
        style,
      ]}
    >
      <Icon name={icon} size={iconSize ?? Math.round(size * 0.48)} color={toneMap.fg} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
