import React, { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';

import { useTheme } from '../../hooks/useTheme';
import { useReducedEffects } from './GlassBackground';

const Ring = Animated.createAnimatedComponent(Circle);

export function ArcDial({
  progress,
  size = 160,
  strokeWidth = 9,
  colors: custom,
  children,
}: {
  progress: number;
  size?: number;
  strokeWidth?: number;
  colors?: { track: string; progress: string };
  children?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const reduced = useReducedEffects();
  const [amount] = useState(() => new Animated.Value(0));
  const radius = (size - strokeWidth * 2) / 2;
  const length = 2 * Math.PI * radius;

  useEffect(() => {
    const toValue = Math.min(1, Math.max(0, progress || 0));
    const animation = Animated.timing(amount, {
      toValue,
      duration: reduced ? 0 : 600,
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, amount, reduced]);

  const circle = {
    cx: size / 2,
    cy: size / 2,
    r: radius,
    fill: 'none',
    rotation: -90,
    originX: size / 2,
    originY: size / 2,
  };
  const offset = amount.interpolate({ inputRange: [0, 1], outputRange: [length, 0] });

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Defs>
          <SvgGradient id="arcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0" stopColor={colors.primaryGradientStart} />
            <Stop offset="1" stopColor={colors.primaryGradientEnd} />
          </SvgGradient>
        </Defs>
        <Circle
          {...circle}
          stroke={custom?.track ?? colors.border}
          strokeWidth={strokeWidth}
        />
        <Ring
          {...circle}
          stroke={custom?.progress ?? 'url(#arcGrad)'}
          strokeWidth={strokeWidth}
          strokeDasharray={[length, length]}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </Svg>
      {children}
    </View>
  );
}
