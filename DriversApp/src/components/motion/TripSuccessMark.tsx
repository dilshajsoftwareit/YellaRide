import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useReducedEffects } from '../glass/GlassBackground';
import { PulseHalo } from './PulseHalo';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Rough length of the check stroke inside a 100×100 box. */
const CHECK_LENGTH = 64;

interface TripSuccessMarkProps {
  size?: number;
  color: string;
  trackColor: string;
}

/** Ring that draws itself closed, then a check that strokes in, then one soft halo pulse. */
export function TripSuccessMark({ size = 84, color, trackColor }: TripSuccessMarkProps) {
  const reduced = useReducedEffects();
  const [ring] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const [check] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const [haloActive, setHaloActive] = useState(false);

  const stroke = 6;
  const r = 50 - stroke / 2;
  const circumference = 2 * Math.PI * r;

  useEffect(() => {
    if (reduced) {
      ring.setValue(1);
      check.setValue(1);
      return;
    }
    const seq = Animated.sequence([
      Animated.timing(ring, {
        toValue: 1,
        duration: 560,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(check, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }),
    ]);
    seq.start(({ finished }) => {
      if (finished) setHaloActive(true);
    });
    return () => seq.stop();
  }, [reduced, ring, check]);

  // Stop the halo after a couple of rings so the screen settles.
  useEffect(() => {
    if (!haloActive) return;
    const id = setTimeout(() => setHaloActive(false), 2600);
    return () => clearTimeout(id);
  }, [haloActive]);

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <PulseHalo color={color} size={size} active={haloActive} rings={2} spread={1.7}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={r} stroke={trackColor} strokeWidth={stroke} fill="none" />
          <AnimatedCircle
            cx={50}
            cy={50}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={ring.interpolate({
              inputRange: [0, 1],
              outputRange: [circumference, 0],
            })}
            transform="rotate(-90 50 50)"
          />
          <AnimatedPath
            d="M31 51 L44 64 L70 37"
            stroke={color}
            strokeWidth={7}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            strokeDasharray={`${CHECK_LENGTH} ${CHECK_LENGTH}`}
            strokeDashoffset={check.interpolate({
              inputRange: [0, 1],
              outputRange: [CHECK_LENGTH, 0],
            })}
          />
        </Svg>
      </PulseHalo>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
});
