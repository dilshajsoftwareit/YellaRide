import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Animated, I18nManager, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { useReducedEffects } from './glass/GlassBackground';

interface ToggleProps {
  value: boolean;
  onValueChange: (val: boolean) => void;
  accessibilityLabel: string;
  disabled?: boolean;
}

const W = 54;
const H = 32;
const PAD = 3;
const THUMB = H - PAD * 2;

/** Crisp switch with 48dp accessible hit area, radiant active fill, and RTL support. */
export function Toggle({ value, onValueChange, accessibilityLabel, disabled }: ToggleProps) {
  const { colors, layout } = useTheme();
  const reduced = useReducedEffects();
  const [x] = useState(() => new Animated.Value(value ? 1 : 0));

  useEffect(() => {
    if (reduced) {
      x.setValue(value ? 1 : 0);
      return;
    }
    const a = Animated.spring(x, {
      toValue: value ? 1 : 0,
      useNativeDriver: true,
      speed: 24,
      bounciness: 6,
    });
    a.start();
    return () => a.stop();
  }, [value, x, reduced]);

  const startX = PAD;
  const endX = W - THUMB - PAD - 2;
  const outputRange = I18nManager.isRTL ? [-startX, -endX] : [startX, endX];

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={() => onValueChange(!value)}
      style={[
        styles.touchWrap,
        { minHeight: layout.hitTargetMin, minWidth: W, opacity: disabled ? 0.5 : 1 },
      ]}
    >
      <View
        style={[
          styles.track,
          {
            backgroundColor: colors.surfaceTinted,
            borderColor: value ? colors.primary : colors.borderStrong,
          },
        ]}
      >
        <Animated.View
          style={[StyleSheet.absoluteFill, { opacity: x, borderRadius: H / 2, overflow: 'hidden' }]}
        >
          <LinearGradient
            colors={[colors.primaryGradientStart, colors.primaryGradientEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <Animated.View
          style={[
            styles.thumb,
            {
              backgroundColor: colors.surface,
              borderColor: value ? 'transparent' : colors.border,
              borderWidth: value ? 0 : 1,
              shadowColor: colors.glassShadow,
              transform: [
                {
                  translateX: x.interpolate({
                    inputRange: [0, 1],
                    outputRange,
                  }),
                },
              ],
            },
          ]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touchWrap: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  track: {
    width: W,
    height: H,
    borderRadius: H / 2,
    borderWidth: 1.5,
    justifyContent: 'center',
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    shadowOpacity: 0.22,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});
