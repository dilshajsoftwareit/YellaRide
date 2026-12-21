import { BlurView } from 'expo-blur';
import React, { useSyncExternalStore } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';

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

export function GlassBackground(_props: { variant?: 'plain' | 'home' | 'welcome'; blur?: boolean }) {
  const { colors } = useTheme();
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} />;
}
