import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { useReducedEffects } from './glass/GlassBackground';

interface FadeUpProps {
  children: React.ReactNode;
  delay?: number;
  distance?: number;
  style?: StyleProp<ViewStyle>;
}

/** Fades and slides its children up once, after `delay` ms. */
export function FadeUp({ children, delay = 0, distance = 18, style }: FadeUpProps) {
  const reduced = useReducedEffects();
  const [v] = useState(() => new Animated.Value(reduced ? 1 : 0));

  useEffect(() => {
    if (reduced) {
      v.setValue(1);
      return;
    }
    const anim = Animated.timing(v, {
      toValue: 1,
      duration: 480,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [v, delay, reduced]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Springs its children in from small to full size. */
export function PopIn({ children, delay = 150 }: { children: React.ReactNode; delay?: number }) {
  const reduced = useReducedEffects();
  const [v] = useState(() => new Animated.Value(reduced ? 1 : 0));

  useEffect(() => {
    if (reduced) {
      v.setValue(1);
      return;
    }
    const anim = Animated.spring(v, {
      toValue: 1,
      delay,
      friction: 5,
      tension: 90,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [v, delay, reduced]);

  return (
    <Animated.View
      style={{
        opacity: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** Soft ring that expands and fades on a loop, drawn behind a badge of the same size. */
export function PulseRing({ size, color }: { size: number; color: string }) {
  const reduced = useReducedEffects();
  const [v] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.timing(v, {
        toValue: 1,
        duration: 1700,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [v, reduced]);

  if (reduced) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2,
        borderColor: color,
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) }],
      }}
    />
  );
}

const PIECE_COLORS = ['#F9B800', '#FFFFFF', '#2FBF71', '#4C9AFF', '#FF6B6B'];

/** One-shot confetti burst that falls from the top of its parent. */
export function Confetti({ count = 22, height = 320 }: { count?: number; height?: number }) {
  const reduced = useReducedEffects();
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      v: new Animated.Value(0),
      left: ((i * 37) % 100) / 100,
      drift: ((i * 53) % 80) - 40,
      spin: 180 + ((i * 29) % 360),
      delay: (i % 8) * 70,
      size: 6 + (i % 3) * 3,
      color: PIECE_COLORS[i % PIECE_COLORS.length],
    })),
  );

  useEffect(() => {
    if (reduced) return;
    const anim = Animated.parallel(
      pieces.map((p) =>
        Animated.timing(p.v, {
          toValue: 1,
          duration: 1800,
          delay: p.delay,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ),
    );
    anim.start();
    return () => anim.stop();
  }, [pieces, reduced]);

  if (reduced) return null;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { height }]}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            top: 0,
            left: `${p.left * 100}%`,
            width: p.size,
            height: p.size * 1.6,
            borderRadius: 2,
            backgroundColor: p.color,
            opacity: p.v.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [-20, height] }) },
              { translateX: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
              { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}