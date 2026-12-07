import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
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

export function GlassBackdrop({ intensity = 24, radius }: { intensity?: number; radius?: number }) {
  const { colors } = useTheme();
  const reduceEffects = useReducedEffects();

  if (reduceEffects) {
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
      {Platform.OS === 'ios' ? (
        <BlurView
          intensity={intensity}
          tint={colors.mode === 'dark' ? 'dark' : 'light'}
          style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
        />
      ) : null}
      {Platform.OS === 'android' ? (
        <LinearGradient
          colors={[colors.glassStrong, colors.glassFrosted]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.4, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.glassFrosted, borderRadius: radius }]} />
      )}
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
        colors={
          variant === 'welcome'
            ? [colors.sceneStart, colors.sceneMid, colors.sceneEnd]
            : [colors.sceneStart, colors.sceneMid, colors.sceneEnd]
        }
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {!reduceEffects ? (
        <>
          <View
            style={[
              styles.blobTopRight,
              { backgroundColor: colors.orbA },
            ]}
          />
          <View
            style={[
              styles.blobMidLeft,
              { backgroundColor: variant === 'home' ? colors.orbC : colors.orbB },
            ]}
          />
          <View
            style={[
              styles.blobBottomRight,
              { backgroundColor: colors.orbD },
            ]}
          />
          {Platform.OS !== 'web' ? (
            <BlurView
              intensity={42}
              tint={colors.mode === 'dark' ? 'dark' : 'light'}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  blobTopRight: {
    position: 'absolute',
    top: -60,
    right: -70,
    width: 260,
    height: 260,
    borderRadius: 130,
  },
  blobMidLeft: {
    position: 'absolute',
    top: '32%',
    left: -90,
    width: 240,
    height: 240,
    borderRadius: 120,
  },
  blobBottomRight: {
    position: 'absolute',
    bottom: -70,
    right: -40,
    width: 220,
    height: 220,
    borderRadius: 110,
  },
});
