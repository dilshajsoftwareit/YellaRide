import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Animated, ViewStyle } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { useReducedEffects } from './glass/GlassBackground';

interface SkeletonProps {
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export function Skeleton({ width = '100%', height = 20, borderRadius = 14, style }: SkeletonProps) {
  const { colors } = useTheme();
  const reduced = useReducedEffects();
  const [opacity] = useState(() => new Animated.Value(0.55));

  useEffect(() => {
    if (reduced) {
      opacity.setValue(0.8);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.95, duration: 750, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 750, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduced]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surfaceTinted,
          opacity,
        },
        style,
      ]}
    >
      <LinearGradient
        colors={[colors.surfaceTinted, colors.surface, colors.surfaceTinted]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flex: 1 }}
      />
    </Animated.View>
  );
}
