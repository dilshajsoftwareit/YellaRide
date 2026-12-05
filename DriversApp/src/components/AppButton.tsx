import React, { useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';
import { useReducedEffects } from './glass/GlassBackground';
import { Icon, IconName } from './Icon';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent' | 'online';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  style?: ViewStyle;
  accessibilityLabel?: string;
  testID?: string;
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  style,
  accessibilityLabel,
  testID,
}: AppButtonProps) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  const reduced = useReducedEffects();
  const [scaleAnim] = useState(() => new Animated.Value(1));
  const isDisabled = disabled || loading;

  const palette = {
    primary: {
      background: colors.primary,
      pressedBackground: colors.primaryDark,
      text: colors.onPrimary,
      glow: colors.primary,
      border: colors.primary,
    },
    accent: {
      background: colors.accent,
      pressedBackground: colors.accentHover,
      text: colors.onAccent,
      glow: colors.accent,
      border: colors.accent,
    },
    danger: {
      background: colors.danger,
      pressedBackground: colors.dangerGradientEnd,
      text: colors.onDanger,
      glow: colors.dangerGradientEnd,
      border: colors.danger,
    },
    online: {
      background: colors.onlineDot,
      pressedBackground: colors.onlineGradientEnd,
      text: colors.onOnline,
      glow: colors.onlineGradientEnd,
      border: colors.onlineDot,
    },
    secondary: {
      background: colors.glassTile,
      pressedBackground: colors.glassFallback,
      text: colors.textPrimary,
      glow: colors.glassShadow,
      border: colors.glassBorder,
    },
    ghost: {
      background: 'transparent',
      pressedBackground: colors.primarySoft,
      text: colors.primary,
      glow: colors.glassShadow,
      border: 'transparent',
    },
  }[variant];

  const handlePressIn = () => {
    if (reduced) return;
    Animated.timing(scaleAnim, {
      toValue: 0.97,
      duration: 130,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.timing(scaleAnim, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View
      style={[
        {
          transform: [{ scale: scaleAnim }],
          borderRadius: radii.pill,
          shadowColor: palette.glow,
          shadowOpacity: variant === 'ghost' ? 0 : variant === 'secondary' ? 0.08 : 0.24,
          shadowRadius: variant === 'secondary' ? 14 : 18,
          shadowOffset: { width: 0, height: variant === 'secondary' ? 6 : 10 },
        },
        style,
      ]}
    >
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        disabled={isDisabled}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={({ pressed }) => [
          styles.button,
          {
            minHeight: variant === 'ghost' ? layout.hitTargetMin : layout.primaryButtonHeight,
            backgroundColor: pressed ? palette.pressedBackground : palette.background,
            borderColor: palette.border,
            borderRadius: radii.pill,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.sm,
            opacity: isDisabled ? 0.55 : 1,
          },
        ]}
      >
        {loading ? (
          <ActivityIndicator color={palette.text} size="small" />
        ) : (
          <View style={[styles.row, { gap: spacing.xs }]}>
            {icon ? <Icon name={icon} size={20} color={palette.text} strokeWidth={1.75} /> : null}
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[
                typography.bodyStrong,
                { color: palette.text, flexShrink: 1, textAlign: 'center', fontWeight: '700' },
              ]}
            >
              {label}
            </Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

export function PrimaryButton(props: Omit<AppButtonProps, 'variant'>) {
  return <AppButton variant="primary" {...props} />;
}

export function SecondaryButton(props: Omit<AppButtonProps, 'variant'>) {
  return <AppButton variant="secondary" {...props} />;
}

const styles = StyleSheet.create({
  button: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
