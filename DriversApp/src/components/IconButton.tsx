import React from 'react';
import { StyleSheet, ViewStyle } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { GlassPressable as Pressable } from './glass/GlassPressable';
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

/** Circular 40px Drivio frosted glass button with >= 44px accessible hit target. */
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
  const { colors, layout, radii } = useTheme();
  const bg =
    variant === 'danger'
      ? colors.dangerSoft
      : variant === 'tinted'
        ? colors.glassTile
        : colors.glassFrosted;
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
        {
          width: layout.iconButtonSize,
          height: layout.iconButtonSize,
          borderRadius: radii.pill,
          opacity: disabled ? 0.45 : 1,
          backgroundColor: pressed ? colors.glassFallback : bg,
          borderColor: colors.glassBorder,
          shadowColor: colors.glassShadow,
          shadowOpacity: colors.mode === 'dark' ? 0.2 : 0.1,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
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
