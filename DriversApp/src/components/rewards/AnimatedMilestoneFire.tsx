import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Icon } from '../index';

interface AnimatedMilestoneFireProps {
  reached: boolean;
  triggerKey: number;
  reduceMotion: boolean;
  focused: boolean;
  inactiveColor: string;
  activeColor?: string;
  goldColor?: string;
}

const FIRE_ORANGE = '#EA580C';
const FIRE_GOLD = '#F59E0B';

/**
 * Lightweight native-driver milestone flame: bursts with short flicker + rising ember particles
 * on completion or tap replay, then settles into a calm static flame. Honors reduce-motion and blur.
 */
export function AnimatedMilestoneFire({
  reached,
  triggerKey,
  reduceMotion,
  focused,
  inactiveColor,
  activeColor = FIRE_ORANGE,
  goldColor = FIRE_GOLD,
}: AnimatedMilestoneFireProps) {
  const [flameScale] = useState(() => new Animated.Value(1));
  const [glowOpacity] = useState(() => new Animated.Value(0));
  const [ember1Y] = useState(() => new Animated.Value(0));
  const [ember1Op] = useState(() => new Animated.Value(0));
  const [ember2Y] = useState(() => new Animated.Value(0));
  const [ember2Op] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!reached || !focused || reduceMotion || triggerKey <= 0) {
      flameScale.stopAnimation();
      glowOpacity.stopAnimation();
      ember1Y.stopAnimation();
      ember1Op.stopAnimation();
      ember2Y.stopAnimation();
      ember2Op.stopAnimation();
      flameScale.setValue(1);
      glowOpacity.setValue(reached ? 0.25 : 0);
      ember1Op.setValue(0);
      ember2Op.setValue(0);
      return;
    }

    flameScale.setValue(0.88);
    glowOpacity.setValue(0.15);
    ember1Y.setValue(0);
    ember1Op.setValue(0.95);
    ember2Y.setValue(2);
    ember2Op.setValue(0.9);

    const anim = Animated.parallel([
      Animated.sequence([
        Animated.timing(flameScale, { toValue: 1.24, duration: 240, useNativeDriver: true }),
        Animated.timing(flameScale, { toValue: 0.96, duration: 220, useNativeDriver: true }),
        Animated.timing(flameScale, { toValue: 1.14, duration: 240, useNativeDriver: true }),
        Animated.timing(flameScale, { toValue: 1, duration: 260, useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.timing(glowOpacity, { toValue: 0.72, duration: 300, useNativeDriver: true }),
        Animated.timing(glowOpacity, { toValue: 0.28, duration: 660, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(ember1Y, { toValue: -20, duration: 920, useNativeDriver: true }),
        Animated.timing(ember1Op, { toValue: 0, duration: 920, useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.delay(140),
        Animated.parallel([
          Animated.timing(ember2Y, { toValue: -18, duration: 820, useNativeDriver: true }),
          Animated.timing(ember2Op, { toValue: 0, duration: 820, useNativeDriver: true }),
        ]),
      ]),
    ]);

    anim.start();
    return () => {
      anim.stop();
    };
  }, [
    reached,
    triggerKey,
    reduceMotion,
    focused,
    flameScale,
    glowOpacity,
    ember1Y,
    ember1Op,
    ember2Y,
    ember2Op,
  ]);

  if (!reached) {
    return (
      <View style={styles.wrap}>
        <Icon name="Lock" size={20} color={inactiveColor} />
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glowRing,
          {
            backgroundColor: goldColor,
            opacity: reduceMotion ? 0.22 : glowOpacity,
          },
        ]}
      />
      {!reduceMotion ? (
        <>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.ember,
              {
                left: 8,
                backgroundColor: goldColor,
                opacity: ember1Op,
                transform: [{ translateY: ember1Y }],
              },
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.ember,
              {
                right: 8,
                backgroundColor: activeColor,
                opacity: ember2Op,
                transform: [{ translateY: ember2Y }],
              },
            ]}
          />
        </>
      ) : null}
      <Animated.View style={{ transform: [{ scale: reduceMotion ? 1 : flameScale }] }}>
        <Icon name="Flame" size={24} color={activeColor} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowRing: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  ember: {
    position: 'absolute',
    top: 8,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
});
