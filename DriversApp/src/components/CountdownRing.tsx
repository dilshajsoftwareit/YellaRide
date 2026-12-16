import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';
import { useReducedEffects } from './glass/GlassBackground';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface CountdownRingProps {
  totalSeconds: number;
  remainingSeconds: number;
  size?: number;
  strokeWidth?: number;
  /** Seconds left at which the ring turns red and starts to pulse. */
  urgentAt?: number;
  /** Overrides for use on the blue hero cards. */
  trackColor?: string;
  labelColor?: string;
}

/**
 * Countdown ring that sweeps smoothly between ticks instead of jumping once a second,
 * then turns red and pulses in the last few seconds.
 */
export function CountdownRing({
  totalSeconds,
  remainingSeconds,
  size = 64,
  strokeWidth = 6,
  urgentAt = 5,
  trackColor,
  labelColor,
}: CountdownRingProps) {
  const { colors, typography } = useTheme();
  const reduced = useReducedEffects();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = totalSeconds > 0 ? Math.max(0, Math.min(1, remainingSeconds / totalSeconds)) : 0;
  const urgent = remainingSeconds > 0 && remainingSeconds <= urgentAt;
  const ringColor = urgent ? colors.danger : colors.primary;

  const [progress] = useState(() => new Animated.Value(ratio));
  const [pulse] = useState(() => new Animated.Value(0));

  // Each tick: snap to the true value, then glide toward the next second.
  useEffect(() => {
    progress.setValue(ratio);
    if (reduced || totalSeconds <= 0 || remainingSeconds <= 0) return;
    const anim = Animated.timing(progress, {
      toValue: Math.max(0, (remainingSeconds - 1) / totalSeconds),
      duration: 1000,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [ratio, remainingSeconds, totalSeconds, reduced, progress]);

  useEffect(() => {
    if (!urgent || reduced) return;
    const beat = Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 110, useNativeDriver: true }),
      Animated.timing(pulse, {
        toValue: 0,
        duration: 320,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    beat.start();
    return () => beat.stop();
  }, [urgent, remainingSeconds, reduced, pulse]);

  const dashOffset = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0],
  });
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  return (
    <Animated.View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={`${remainingSeconds} seconds remaining`}
      style={[styles.wrap, { width: size, height: size, transform: [{ scale }] }]}
    >
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor ?? colors.border}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={ringColor}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.labelWrap}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[
            typography.subtitle,
            {
              color: urgent ? colors.danger : (labelColor ?? colors.textPrimary),
              fontWeight: '700',
              textAlign: 'center',
              fontVariant: ['tabular-nums'],
              fontSize: Math.round(size * 0.28),
              lineHeight: Math.round(size * 0.34),
            },
          ]}
        >
          {remainingSeconds}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
