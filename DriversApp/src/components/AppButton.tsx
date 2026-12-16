import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  GestureResponderEvent,
  Insets,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE, duration, easing, pressScale, spring } from '../theme';
import { haptics } from '../utils/haptics';
import { useReducedEffects } from './glass/GlassBackground';
import { Icon, IconName } from './Icon';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'accent'
  | 'online'
  | 'gold';

type HapticKind = 'tap' | 'press' | 'success' | false;

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: 'default' | 'compact';
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  /** Icon after the label (e.g. ArrowRight on "Continue"). */
  trailingIcon?: IconName;
  style?: ViewStyle;
  hitSlop?: Insets | number;
  accessibilityLabel?: string;
  testID?: string;
  /**
   * Haptic on press. Defaults to a light tap for filled buttons and none for
   * secondary/ghost. Pass 'press' for weighty actions (accept ride, go online).
   */
  haptic?: HapticKind;
}

const FILLED: ButtonVariant[] = ['primary', 'gold', 'accent', 'online', 'danger'];

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  size = 'default',
  loading = false,
  disabled = false,
  icon,
  trailingIcon,
  style,
  hitSlop,
  accessibilityLabel,
  testID,
  haptic,
}: AppButtonProps) {
  const { colors, elevation, layout, radii, spacing, typography } = useTheme();
  const reduced = useReducedEffects();
  const [scale] = useState(() => new Animated.Value(1));
  const [contentFade] = useState(() => new Animated.Value(loading ? 0 : 1));
  const isDisabled = disabled || loading;
  const isCompact = size === 'compact';
  const isFilled = FILLED.includes(variant);

  // Cross-fade label ↔ spinner so the button never jumps in size.
  useEffect(() => {
    Animated.timing(contentFade, {
      toValue: loading ? 0 : 1,
      duration: reduced ? 0 : duration.fast,
      easing: easing.out,
      useNativeDriver: true,
    }).start();
  }, [contentFade, loading, reduced]);

  const palette = {
    primary: {
      gradient: [colors.primaryGradientStart, colors.primaryGradientEnd] as const,
      solid: colors.primary,
      pressed: colors.primaryDark,
      text: colors.onPrimary,
      border: 'transparent',
    },
    gold: {
      gradient: [
        colors.premiumGradientStart,
        colors.premiumGradientMid,
        colors.premiumGradientEnd,
      ] as const,
      solid: colors.primary,
      pressed: colors.primaryDark,
      text: colors.onPrimary,
      border: 'transparent',
    },
    accent: {
      gradient: [colors.accentHover, colors.accent] as const,
      solid: colors.accent,
      pressed: colors.primaryDark,
      text: colors.onAccent,
      border: 'transparent',
    },
    danger: {
      gradient: [colors.dangerGradientStart, colors.dangerGradientEnd] as const,
      solid: colors.danger,
      pressed: colors.offline,
      text: colors.onDanger,
      border: 'transparent',
    },
    online: {
      gradient: [colors.onlineGradientStart, colors.onlineGradientEnd] as const,
      solid: colors.online,
      pressed: colors.online,
      text: colors.onOnline,
      border: 'transparent',
    },
    secondary: {
      gradient: null,
      solid: colors.surface,
      pressed: colors.surfaceTinted,
      text: colors.primary,
      border: colors.borderStrong,
    },
    ghost: {
      gradient: null,
      solid: 'transparent',
      pressed: colors.primarySoft,
      text: colors.primary,
      border: 'transparent',
    },
  }[variant];

  const gradient = !isDisabled && palette.gradient ? palette.gradient : null;

  const isDark = colors.mode === 'dark';
  const glossTop = isDark ? 'rgba(255,255,255,0.20)' : 'rgba(255,255,255,0.40)';
  const glossBottom = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)';
  const shadeBottom = isDark ? 'rgba(0,0,0,0.22)' : 'rgba(0,20,70,0.16)';
  const edgeLight = isDark ? 'rgba(255,255,255,0.30)' : 'rgba(255,255,255,0.65)';

  const resolvedBorder = isDisabled
    ? variant === 'ghost'
      ? 'transparent'
      : colors.disabledBorder
    : palette.border;

  const resolvedText = isDisabled
    ? variant === 'ghost'
      ? colors.textMuted
      : colors.disabledText
    : palette.text;

  const shadow = isDisabled
    ? elevation.none
    : variant === 'primary' || variant === 'gold' || variant === 'accent'
      ? elevation.glow
      : isFilled
        ? elevation.sm
        : elevation.none;

  const handlePressIn = () => {
    if (reduced || isDisabled) return;
    Animated.spring(scale, { toValue: pressScale.button, ...spring.press }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, { toValue: 1, ...spring.release }).start();
  };

  const handlePress = (_e: GestureResponderEvent) => {
    const kind: HapticKind = haptic ?? (isFilled ? 'tap' : false);
    if (kind) haptics[kind]();
    onPress();
  };

  const minHeight =
    typeof style?.height === 'number'
      ? style.height
      : isCompact || variant === 'ghost'
        ? layout.hitTargetMin
        : layout.primaryButtonHeight;

  const radius = isCompact ? radii.sm : radii.md;
  const iconSize = isCompact ? 16 : 20;
  const labelStyle = isCompact ? typography.buttonCompact : typography.button;

  return (
    <Animated.View
      style={[
        {
          transform: [{ scale }],
          borderRadius: radius,
          alignSelf: isCompact ? 'flex-start' : undefined,
        },
        shadow,
        style,
      ]}
    >
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        disabled={isDisabled}
        hitSlop={hitSlop}
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={({ pressed }) => [
          styles.button,
          {
            minHeight,
            height: style?.height,
            backgroundColor: gradient
              ? palette.solid
              : isDisabled
                ? variant === 'ghost'
                  ? 'transparent'
                  : colors.disabledBg
                : pressed
                  ? palette.pressed
                  : palette.solid,
            borderColor: resolvedBorder,
            borderWidth: resolvedBorder === 'transparent' ? 0 : 1,
            borderRadius: radius,
            paddingHorizontal: isCompact ? spacing.md : spacing.xl,
            paddingVertical: isCompact ? spacing.xs : spacing.sm,
          },
        ]}
      >
        {({ pressed }) => (
          <>
            {gradient ? (
              <>
                <LinearGradient
                  pointerEvents="none"
                  colors={gradient}
                  start={{ x: 0, y: 0.2 }}
                  end={{ x: 1, y: 0.8 }}
                  style={StyleSheet.absoluteFill}
                />
                {/* Glossy finish: bright upper half, soft shade at the base, crisp top edge. */}
                <LinearGradient
                  pointerEvents="none"
                  colors={[glossTop, glossBottom]}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                  style={styles.glossHalf}
                />
                <LinearGradient
                  pointerEvents="none"
                  colors={['rgba(0,0,0,0)', shadeBottom]}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                  style={styles.shadeBase}
                />
                <View pointerEvents="none" style={[styles.topEdge, { backgroundColor: edgeLight }]} />
                {pressed ? (
                  <View
                    pointerEvents="none"
                    style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.10)' }]}
                  />
                ) : null}
              </>
            ) : null}

            <Animated.View style={[styles.row, { gap: spacing.xs, opacity: contentFade }]}>
              {icon ? (
                <Icon name={icon} size={iconSize} color={resolvedText} strokeWidth={2.2} />
              ) : null}
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                numberOfLines={1}
                style={[
                  labelStyle,
                  {
                    color: resolvedText,
                    flexShrink: 1,
                    textAlign: 'center',
                  },
                ]}
              >
                {label}
              </Text>
              {trailingIcon ? (
                <Icon name={trailingIcon} size={iconSize} color={resolvedText} strokeWidth={2.2} />
              ) : null}
            </Animated.View>

            {loading ? (
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
                <ActivityIndicator color={resolvedText} size="small" />
              </View>
            ) : null}
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glossHalf: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '52%',
  },
  shadeBase: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '45%',
  },
  topEdge: {
    position: 'absolute',
    top: 0,
    left: 10,
    right: 10,
    height: 1,
  },
});