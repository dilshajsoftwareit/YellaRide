import { Animated, Easing } from 'react-native';

/**
 * Motion tokens — one place for timing so the whole app moves the same way.
 * Built on the React Native Animated API the project already uses (no new deps).
 *
 * Rules:
 *  - Taps respond in under 120 ms.
 *  - Content enters in 220–320 ms, never longer than 400 ms.
 *  - Critical ride actions are never delayed by an animation.
 *  - Always check `useReducedEffects()` before starting decorative motion.
 */
export const duration = {
  instant: 90,
  fast: 140,
  base: 220,
  enter: 280,
  slow: 380,
  /** Number counters (earnings). */
  count: 900,
  /** Splash total budget. */
  splash: 2000,
} as const;

export const easing = {
  /** Default for elements entering. */
  out: Easing.bezier(0.22, 1, 0.36, 1),
  /** Elements leaving. */
  in: Easing.bezier(0.4, 0, 1, 1),
  /** Moving between two on-screen positions. */
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  /** Ambient loops (pulses, floating pins). */
  sine: Easing.inOut(Easing.sin),
} as const;

/** Spring presets for Animated.spring. */
export const spring = {
  /** Button / card press. Snappy, no wobble. */
  press: { speed: 40, bounciness: 0, useNativeDriver: true },
  /** Release after press: a tiny settle. */
  release: { speed: 22, bounciness: 6, useNativeDriver: true },
  /** Indicators that slide (tab pill, segmented control). */
  slide: { damping: 18, stiffness: 220, mass: 0.9, useNativeDriver: true },
  /** Sheets and large surfaces. */
  sheet: { damping: 22, stiffness: 190, mass: 1, useNativeDriver: true },
  /** Celebratory pop (success check, milestone). */
  pop: { damping: 9, stiffness: 240, mass: 0.8, useNativeDriver: true },
} as const;

/** Press scale used by every pressable surface. */
export const pressScale = {
  button: 0.96,
  card: 0.98,
  icon: 0.88,
} as const;

/** Delay for the n-th item in a staggered list (caps so long lists don't lag). */
export function stagger(index: number, step = 55, max = 6): number {
  return Math.min(index, max) * step;
}

/**
 * Fade + rise entrance. Returns the Animated.Value (0→1) plus a style to spread.
 * Usage: const { style, start } = makeEnter(); useEffect(() => start(delay), []);
 */
export function makeEnter(distance = 12) {
  const value = new Animated.Value(0);
  return {
    value,
    style: {
      opacity: value,
      transform: [
        {
          translateY: value.interpolate({
            inputRange: [0, 1],
            outputRange: [distance, 0],
          }),
        },
      ],
    },
    start(delay = 0, reduced = false, cb?: () => void) {
      if (reduced) {
        value.setValue(1);
        cb?.();
        return;
      }
      Animated.timing(value, {
        toValue: 1,
        duration: duration.enter,
        delay,
        easing: easing.out,
        useNativeDriver: true,
      }).start(() => cb?.());
    },
  };
}

/** Gentle infinite pulse (0→1→0). Remember to `.stop()` on unmount. */
export function loopPulse(value: Animated.Value, period = 1600) {
  return Animated.loop(
    Animated.sequence([
      Animated.timing(value, {
        toValue: 1,
        duration: period / 2,
        easing: easing.sine,
        useNativeDriver: true,
      }),
      Animated.timing(value, {
        toValue: 0,
        duration: period / 2,
        easing: easing.sine,
        useNativeDriver: true,
      }),
    ]),
  );
}

export const motion = { duration, easing, spring, pressScale, stagger } as const;
