import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useSyncExternalStore } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { useTheme } from '../../hooks/useTheme';

export const BLUR_BY_DEFAULT = true;

export function SceneProvider({ children }: React.PropsWithChildren) {
  return <>{children}</>;
}

let reduced = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  if (listeners.size === 1) startListening();
  return () => {
    listeners.delete(listener);
    if (!listeners.size) stopListening();
  };
};
let stopListening = () => {};
function startListening() {
  let active = true;
  const refresh = () =>
    Promise.all([
      AccessibilityInfo.isReduceMotionEnabled(),
      Platform.OS === 'ios'
        ? AccessibilityInfo.isReduceTransparencyEnabled()
        : Promise.resolve(false),
    ])
      .then((values) => {
        if (active && reduced !== values.some(Boolean)) {
          reduced = values.some(Boolean);
          listeners.forEach((fn) => fn());
        }
      })
      .catch(() => {});
  void refresh();
  const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', refresh);
  const transparency = AccessibilityInfo.addEventListener('reduceTransparencyChanged', refresh);
  stopListening = () => {
    active = false;
    motion.remove();
    transparency.remove();
  };
}

export function useReducedEffects() {
  return useSyncExternalStore(
    subscribe,
    () => reduced,
    () => false,
  );
}

export function GlassBackdrop({ intensity = 20, radius }: { intensity?: number; radius?: number }) {
  const { colors } = useTheme();
  const reduceEffects = useReducedEffects();

  if (reduceEffects || Platform.OS !== 'ios') {
    return (
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: colors.glassFallback, borderRadius: radius, overflow: 'hidden' },
        ]}
      />
    );
  }

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
    >
      <BlurView
        intensity={intensity}
        tint={colors.mode === 'dark' ? 'dark' : 'light'}
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: colors.glassFrosted, borderRadius: radius },
        ]}
      />
    </View>
  );
}

export function GlassBackground({
  variant = 'plain',
}: {
  variant?: 'plain' | 'home' | 'welcome';
  blur?: boolean;
}) {
  const { colors } = useTheme();
  const reduceEffects = useReducedEffects();

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={[colors.sceneStart, colors.sceneMid, colors.sceneEnd]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {!reduceEffects ? (
        <>
          <Orb id="orbA" color={colors.orbA} size={460} style={{ top: -170, right: -170 }} />
          <Orb id="orbB" color={colors.orbB} size={320} style={{ top: 10, left: -190 }} />
          <Orb
            id="orbC"
            color={variant === 'home' ? colors.orbC : colors.orbB}
            size={330}
            style={{ top: '30%', left: -160 }}
          />
          <Orb id="orbD" color={colors.orbD} size={420} style={{ bottom: -180, right: -140 }} />
          {Platform.OS === 'ios' ? (
            <BlurView
              intensity={48}
              tint={colors.mode === 'dark' ? 'dark' : 'light'}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/**
 * Soft light orb drawn with a radial gradient, so it stays blurred on Android too
 * (BlurView only runs on iOS, which left Android with hard-edged circles).
 */
function Orb({
  id,
  color,
  size,
  style,
}: {
  id: string;
  color: string;
  size: number;
  style: ViewStyle;
}) {
  const r = size / 2;
  return (
    <View pointerEvents="none" style={[styles.orb, { width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={`scene-${id}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="0.45" stopColor={color} stopOpacity={0.6} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill={`url(#scene-${id})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  orb: {
    position: 'absolute',
  },
});
