import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { Icon, IconName } from './Icon';

interface IconBadgeProps {
  icon: IconName;
  tone?: 'primary' | 'accent' | 'online' | 'warning' | 'danger' | 'neutral' | 'gold';
  size?: number;
  iconSize?: number;
  style?: ViewStyle;
}

export function IconBadge({ icon, tone = 'primary', size = 40, iconSize, style }: IconBadgeProps) {
  const { colors } = useTheme();

  const toneMap = {
    primary: { bg: colors.primarySoft, fg: colors.primary },
    accent: { bg: colors.accentSoft, fg: colors.accentText },
    online: { bg: colors.onlineSoft, fg: colors.online },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    neutral: { bg: colors.inputFill, fg: colors.textSecondary },
    gold: { bg: colors.primarySoft, fg: colors.primary },
  }[tone];

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.34),
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: toneMap.bg,
          overflow: 'hidden',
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
