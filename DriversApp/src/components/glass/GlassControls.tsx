import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';

import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { IconButton } from '../IconButton';

export { IconButton as GlassIconButton } from '../IconButton';
export { StatusChip as GlassPill } from '../StatusChip';
export { Toggle as GlassToggle } from '../Toggle';

export function BentoRow({ children, style }: React.PropsWithChildren<{ style?: ViewStyle }>) {
  return <View style={[{ flexDirection: 'row', gap: 10 }, style]}>{children}</View>;
}

export function BentoColumn({ children, style }: React.PropsWithChildren<{ style?: ViewStyle }>) {
  return <View style={[{ flex: 1, gap: 10 }, style]}>{children}</View>;
}

interface NumericProps {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (n: number) => void;
  label: string;
}

export function GlassStepper({ value, min, max, step, onChange, label }: NumericProps) {
  const { colors, radii, spacing, typography } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: radii.lg,
        padding: spacing.xs,
        marginBottom: spacing.md,
      }}
    >
      <IconButton
        icon="Minus"
        variant="tinted"
        accessibilityLabel={'Decrease ' + label}
        onPress={() => onChange(Math.max(min, value - step))}
      />
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
      >
        ₹{value}
      </Text>
      <IconButton
        icon="Plus"
        variant="tinted"
        accessibilityLabel={'Increase ' + label}
        onPress={() => onChange(Math.min(max, value + step))}
      />
    </View>
  );
}

export function GlassSlider({ value, min, max, step, onChange, label }: NumericProps) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(1);
  const change = (x: number) =>
    onChange(
      Math.max(min, Math.min(max, min + Math.round(((x / width) * (max - min)) / step) * step)),
    );
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        onChange(
          Math.min(
            max,
            Math.max(min, value + (e.nativeEvent.actionName === 'increment' ? step : -step)),
          ),
        )
      }
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => change(e.nativeEvent.locationX)}
      onResponderMove={(e) => change(e.nativeEvent.locationX)}
      style={{ minHeight: 48, justifyContent: 'center' }}
    >
      <View
        pointerEvents="none"
        style={{
          height: 10,
          borderRadius: 999,
          backgroundColor: colors.surfaceTinted,
          borderWidth: 1,
          borderColor: colors.border,
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: ((100 * (value - min)) / Math.max(1, max - min) + '%') as `${number}%`,
            height: '100%',
            borderRadius: 999,
            overflow: 'hidden',
          }}
        >
          <LinearGradient
            colors={[colors.primaryGradientStart, colors.primaryGradientEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </View>
        <View
          style={{
            position: 'absolute',
            left: ((100 * (value - min)) / Math.max(1, max - min) + '%') as `${number}%`,
            marginLeft: -13,
            width: 26,
            height: 26,
            borderRadius: 13,
            backgroundColor: colors.surface,
            borderWidth: 2,
            borderColor: colors.primary,
            shadowColor: colors.glassShadow,
            shadowOpacity: 0.16,
            shadowRadius: 6,
            shadowOffset: { width: 0, height: 2 },
            elevation: 3,
          }}
        />
      </View>
    </View>
  );
}
