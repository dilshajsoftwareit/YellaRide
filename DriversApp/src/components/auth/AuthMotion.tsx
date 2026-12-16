import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { useTheme } from '../../hooks/useTheme';
import { useReducedEffects } from '../glass/GlassBackground';

/** Error vibration plus a short side-to-side shake whenever `error` becomes set. */
export function useErrorShake(error: string | undefined, haptic = true) {
  const reduced = useReducedEffects();
  const [shake] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!error) return;
    if (haptic) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
    }
    if (reduced) return;
    const anim = Animated.sequence([
      Animated.timing(shake, { toValue: 12, duration: 55, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -12, duration: 75, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 8, duration: 65, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -4, duration: 55, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [error, haptic, reduced, shake]);

  return shake;
}

/** Springs in from below with a slight scale, after `delay` ms. */
export function SpringIn({
  children,
  delay = 0,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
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
      friction: 7,
      tension: 60,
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
          opacity: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) },
            { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Slides in sideways. `dir` is 1 when moving forward and -1 when moving back. Remount it with a new key per step. */
export function StepSlide({
  children,
  dir,
  style,
}: {
  children: React.ReactNode;
  dir: 1 | -1;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedEffects();
  const [v] = useState(() => new Animated.Value(reduced ? 1 : 0));

  useEffect(() => {
    if (reduced) {
      v.setValue(1);
      return;
    }
    const anim = Animated.spring(v, { toValue: 1, friction: 8, tension: 70, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [v, reduced]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] }),
          transform: [
            { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [dir * 56, 0] }) },
            { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Wraps a primary button. While `active` it breathes a soft glow and a light sweep crosses it,
 * so the next action is obvious once the form is ready.
 */
export function ReadyPulse({
  active,
  children,
  style,
}: {
  active: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, radii } = useTheme();
  const reduced = useReducedEffects();
  const [pulse] = useState(() => new Animated.Value(0));
  const [sweep] = useState(() => new Animated.Value(0));
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!active || reduced) {
      pulse.setValue(0);
      sweep.setValue(0);
      return;
    }
    const glow = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const shine = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, { toValue: 1, duration: 850, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.delay(1500),
      ]),
    );
    glow.start();
    shine.start();
    return () => {
      glow.stop();
      shine.stop();
    };
  }, [active, reduced, pulse, sweep]);

  const show = active && !reduced;

  return (
    <View style={style} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {show ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -5,
            bottom: -5,
            left: -5,
            right: -5,
            borderRadius: radii.md + 5,
            backgroundColor: colors.primary,
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.06, 0.28] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.99, 1.03] }) }],
          }}
        />
      ) : null}
      {children}
      {show && width > 0 ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: radii.md, overflow: 'hidden' }]}
        >
          <Animated.View
            style={{
              width: 70,
              height: '100%',
              transform: [
                { translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-90, width + 20] }) },
                { skewX: '-18deg' },
              ],
            }}
          >
            <LinearGradient
              colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0)']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={{ flex: 1 }}
            />
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}