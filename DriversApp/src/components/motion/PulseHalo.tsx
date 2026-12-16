import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useReducedEffects } from '../glass/GlassBackground';

interface PulseHaloProps {
  color: string;
  /** Diameter of the child it surrounds. */
  size: number;
  active?: boolean;
  rings?: number;
  /** How far the rings grow, as a multiple of size. */
  spread?: number;
  children?: React.ReactNode;
}

/** Radar-style rings that radiate from a status badge while the driver is online. */
export function PulseHalo({
  color,
  size,
  active = true,
  rings = 2,
  spread = 2.1,
  children,
}: PulseHaloProps) {
  const reduced = useReducedEffects();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!active || reduced) {
      progress.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 2400,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [active, reduced, progress]);

  const showRings = active && !reduced;

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      {showRings
        ? Array.from({ length: rings }, (_, i) => {
            const phase = Animated.modulo(Animated.add(progress, i / rings), 1);
            return (
              <Animated.View
                key={i}
                pointerEvents="none"
                style={[
                  styles.ring,
                  {
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    borderColor: color,
                    backgroundColor: color,
                    opacity: phase.interpolate({
                      inputRange: [0, 0.15, 1],
                      outputRange: [0, 0.32, 0],
                    }),
                    transform: [
                      {
                        scale: phase.interpolate({
                          inputRange: [0, 1],
                          outputRange: [1, spread],
                        }),
                      },
                    ],
                  },
                ]}
              />
            );
          })
        : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1.5,
  },
});
