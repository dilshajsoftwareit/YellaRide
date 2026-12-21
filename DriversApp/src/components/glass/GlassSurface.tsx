import React, { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';

import { useTheme } from '../../hooks/useTheme';
import { pressScale, spring } from '../../theme';
import { useReducedEffects } from './GlassBackground';

export type GlassVariant =
  | 'clear'
  | 'frosted'
  | 'strong'
  | 'solid'
  | 'tinted'
  | 'hero'
  | 'tile'
  | 'ink';

interface Props {
  children: React.ReactNode;
  variant?: GlassVariant;
  blur?: boolean;
  radius?: number;
  padding?: number;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
  animateIn?: boolean;
  delayMs?: number;
}

const OUTER_LAYOUT_KEYS = new Set<keyof ViewStyle>([
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'width',
  'minWidth',
  'maxWidth',
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
  'marginStart',
  'marginEnd',
  'alignSelf',
]);

function splitLayoutStyle(style?: StyleProp<ViewStyle>): {
  outerStyle: ViewStyle;
  innerStyle: ViewStyle;
} {
  const flat = StyleSheet.flatten(style) ?? {};
  const outerStyle: ViewStyle = {};
  const innerStyle: ViewStyle = {};
  for (const [k, v] of Object.entries(flat)) {
    if (v === undefined) continue;
    if (OUTER_LAYOUT_KEYS.has(k as keyof ViewStyle)) {
      (outerStyle as Record<string, unknown>)[k] = v;
    } else {
      (innerStyle as Record<string, unknown>)[k] = v;
    }
  }
  return { outerStyle, innerStyle };
}

/** Frosted-glass card surface with translucent iOS/web blur, crisp Android fallback, and thin highlight. */
export function GlassSurface({
  children,
  variant = 'frosted',
  radius,
  padding = 16,
  style,
  onPress,
  accessibilityLabel,
  animateIn = false,
  delayMs = 0,
}: Props) {
  const { colors, elevation, layout } = useTheme();
  const reduced = useReducedEffects();
  const [enterAnim] = useState(() => new Animated.Value(animateIn && !reduced ? 0 : 1));
  const [pressAnim] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!animateIn || reduced) {
      enterAnim.setValue(1);
      return;
    }
    Animated.timing(enterAnim, {
      toValue: 1,
      duration: 280,
      delay: delayMs,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: true,
    }).start();
  }, [animateIn, delayMs, enterAnim, reduced]);

  const { outerStyle, innerStyle } = splitLayoutStyle(style);
  const isTile = variant === 'tile' || variant === 'tinted' || variant === 'clear';
  const isHero = variant === 'hero';
  const isInk = variant === 'ink';
  const cardRadius =
    typeof innerStyle.borderRadius === 'number'
      ? innerStyle.borderRadius
      : (radius ?? (isTile ? layout.tileRadius : isHero || isInk ? layout.heroRadius : layout.cardRadius));
  const bgColor = isInk ? colors.inkStart : isTile ? colors.surfaceTinted : colors.surface;
  const borderColor = isInk ? colors.inkBorder : colors.border;
  const shadowStyle = isTile ? elevation.none : elevation.sm;
  const stretchesOuter =
    outerStyle.flex !== undefined ||
    outerStyle.flexGrow !== undefined ||
    outerStyle.width !== undefined;

  const handlePressIn = () => {
    if (reduced) return;
    Animated.spring(pressAnim, { toValue: pressScale.card, ...spring.press }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressAnim, { toValue: 1, ...spring.release }).start();
  };

  const surfaceBox: ViewStyle = {
    borderRadius: cardRadius,
    padding,
    backgroundColor: bgColor,
    borderWidth: 1,
    borderColor,
    overflow: 'hidden',
  };

  const innerContent = (
    <View
      style={[
        surfaceBox,
        stretchesOuter ? { flex: 1 } : null,
        innerStyle,
        { borderRadius: cardRadius, overflow: 'hidden' },
      ]}
    >
      {children}
    </View>
  );

  const animatedContainerStyle = [
    { borderRadius: cardRadius },
    shadowStyle,
    outerStyle,
    {
      opacity: enterAnim,
      transform: [
        { scale: pressAnim },
        {
          translateY: enterAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [12, 0],
          }),
        },
      ],
    },
  ];

  if (onPress) {
    return (
      <Animated.View style={animatedContainerStyle}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          style={[
            { borderRadius: cardRadius, overflow: 'hidden' },
            stretchesOuter ? { flex: 1 } : null,
          ]}
        >
          {innerContent}
        </Pressable>
      </Animated.View>
    );
  }

  return <Animated.View style={animatedContainerStyle}>{innerContent}</Animated.View>;
}