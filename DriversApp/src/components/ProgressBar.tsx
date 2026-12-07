import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';

interface ProgressBarProps {
  progress: number;
  tone?: 'primary' | 'accent' | 'online';
  height?: number;
}

export function ProgressBar({ progress, tone = 'accent', height = 10 }: ProgressBarProps) {
  const { colors, radii } = useTheme();
  const clamped = Math.min(1, Math.max(0, progress));
  const gradient =
    tone === 'online'
      ? ([colors.onlineGradientStart, colors.onlineGradientEnd] as const)
      : tone === 'accent'
        ? ([colors.accent, colors.primaryGradientStart] as const)
        : ([colors.primaryGradientStart, colors.primaryGradientEnd] as const);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[
        styles.track,
        {
          height,
          borderRadius: radii.pill,
          backgroundColor: colors.surfaceTinted,
          borderColor: colors.border,
        },
      ]}
    >
      <View
        style={{
          width: `${Math.round(clamped * 100)}%`,
          height: '100%',
          borderRadius: radii.pill,
        }}
      >
        <LinearGradient
          colors={gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.fill, { borderRadius: radii.pill }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
    borderWidth: 1,
  },
  fill: {
    flex: 1,
  },
});
