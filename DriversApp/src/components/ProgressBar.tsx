import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';

interface ProgressBarProps {
  progress: number;
  tone?: 'primary' | 'accent' | 'online' | 'gold' | 'powder';
  height?: number;
}

export function ProgressBar({ progress, tone = 'primary', height = 6 }: ProgressBarProps) {
  const { colors, radii } = useTheme();
  const clamped = Math.min(1, Math.max(0, progress));
  const fillColor =
    tone === 'online'
      ? colors.online
      : tone === 'powder' || tone === 'gold'
        ? colors.goldOnInk
        : colors.primary;
  const trackBg = tone === 'powder' ? 'rgba(241,247,252,0.22)' : colors.inputFill;
  const trackBorder = tone === 'powder' ? 'rgba(241,247,252,0.28)' : colors.border;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[
        styles.track,
        {
          height,
          borderRadius: radii.pill,
          backgroundColor: trackBg,
          borderColor: trackBorder,
        },
      ]}
    >
      <View
        style={{
          width: `${Math.round(clamped * 100)}%`,
          height: '100%',
          borderRadius: radii.pill,
          backgroundColor: fillColor,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
    borderWidth: 1,
  },
});
