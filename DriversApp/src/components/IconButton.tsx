import React from 'react';
import { Pressable, StyleSheet, ViewStyle } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { Icon, IconName } from './Icon';

interface IconButtonProps {
  icon: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  variant?: 'surface' | 'tinted' | 'danger';
  size?: number;
  disabled?: boolean;
  style?: ViewStyle;
  testID?: string;
}

/** Circular 44px button with >= 48px accessible hit target. */
export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  variant = 'surface',
  size = 20,
  disabled = false,
  style,
  testID,
}: IconButtonProps) {
  const { colors, elevation, layout, radii } = useTheme();
  const bg =
    variant === 'danger'
      ? colors.dangerSoft
      : variant === 'tinted'
        ? colors.inputFill
        : colors.surface;
  const fg = variant === 'danger' ? colors.danger : colors.textPrimary;

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        elevation.sm,
        {
          width: layout.iconButtonSize,
          height: layout.iconButtonSize,
          borderRadius: radii.pill,
          opacity: disabled ? 0.5 : 1,
          backgroundColor: pressed ? colors.primarySoft : bg,
          borderColor: variant === 'danger' ? colors.danger : colors.border,
        },
        style,
      ]}
    >
      <Icon name={icon} size={size} color={fg} strokeWidth={1.75} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
