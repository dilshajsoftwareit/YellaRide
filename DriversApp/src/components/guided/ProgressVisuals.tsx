import React, { useEffect, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../../hooks/useTheme';
import { useReducedEffects } from '../glass/GlassBackground';
export function ProgressRing({ completed, total }: { completed: number; total: number }) {
  const { colors } = useTheme();
  const r = 28;
  const circumference = 2 * Math.PI * r;
  return (
    <View
      accessibilityLabel={`${completed} of ${total} steps completed`}
      style={{ width: 72, height: 72, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={72} height={72} style={{ position: 'absolute' }}>
        <Circle cx={36} cy={36} r={r} stroke={colors.border} strokeWidth={6} fill="none" />
        <Circle
          cx={36}
          cy={36}
          r={r}
          stroke={colors.primary}
          strokeWidth={6}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - completed / total)}
          rotation={-90}
          origin="36,36"
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      <Text style={{ fontWeight: '700', color: colors.textPrimary }}>
        {completed}/{total}
      </Text>
    </View>
  );
}
export function PageDot({ active }: { active: boolean }) {
  const { colors } = useTheme();
  const reduce = useReducedEffects();
  const [anim] = useState(() => new Animated.Value(active ? 24 : 8));
  useEffect(() => {
    Animated.timing(anim, {
      toValue: active ? 24 : 8,
      duration: reduce ? 0 : 220,
      useNativeDriver: false,
    }).start();
  }, [active, anim, reduce]);
  return (
    <Animated.View
      style={{
        width: anim,
        height: 8,
        borderRadius: 4,
        backgroundColor: active ? colors.primary : colors.borderStrong,
      }}
    />
  );
}
