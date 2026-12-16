import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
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
  blur = true,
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
  const isSolid = variant === 'solid' || variant === 'strong';
  const cardRadius =
    typeof innerStyle.borderRadius === 'number'
      ? innerStyle.borderRadius
      : (radius ?? (isTile ? layout.tileRadius : isHero || isInk ? layout.heroRadius : layout.cardRadius));
  const dark = colors.mode === 'dark';

  const bgColor = isInk
    ? colors.inkMid
    : reduced
      ? colors.glassFallback
      : isSolid
        ? colors.glassStrong
        : isTile
          ? colors.surfaceTinted
          : isHero
            ? colors.heroGradientStart
            : colors.glassFrosted;

  const webGlassStyle =
    Platform.OS === 'web' && blur && !reduced && !isInk
      ? ({
          backdropFilter: 'blur(20px) saturate(135%)',
          WebkitBackdropFilter: 'blur(20px) saturate(135%)',
        } as unknown as ViewStyle)
      : null;

  const borderColor = isInk ? colors.inkBorder : colors.border;
  const sheenColors = (
    isInk
      ? ['rgba(255,255,255,0.24)', 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0)']
      : dark
        ? ['rgba(255,255,255,0.09)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.14)']
        : ['rgba(255,255,255,0.9)', 'rgba(255,255,255,0)', 'rgba(18,100,232,0.07)']
  ) as readonly [string, string, string];
  // Small tiles get a gentler sheen than cards, so their text stays easy to read.
  const tileSheenColors = (
    dark
      ? ['rgba(255,255,255,0.07)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.08)']
      : ['rgba(255,255,255,0.75)', 'rgba(255,255,255,0)', 'rgba(18,100,232,0.05)']
  ) as readonly [string, string, string];
  const isGlossyTile = variant === 'tile' || variant === 'tinted';
  // Tiles sit flat; standard cards get a soft lift; hero/ink surfaces get more depth (ink glows blue).
  const shadowStyle = isTile
    ? elevation.none
    : isInk
      ? elevation.glow
      : isHero
        ? elevation.md
        : elevation.sm;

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
        webGlassStyle,
        stretchesOuter ? { flex: 1 } : null,
        innerStyle,
        { borderRadius: cardRadius, overflow: 'hidden' },
      ]}
    >
      {isInk ? (
        <LinearGradient
          pointerEvents="none"
          colors={[colors.inkStart, colors.inkMid, colors.inkEnd]}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : blur && !reduced && Platform.OS === 'ios' ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: cardRadius, overflow: 'hidden' }]}
        >
          <BlurView
            intensity={isTile ? 16 : 22}
            tint={dark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
          />
        </View>
      ) : null}

      {/* Glossy finish: a diagonal light sheen and soft shading make cards feel polished. */}
      {(!isTile || isGlossyTile) && !reduced ? (
        <LinearGradient
          pointerEvents="none"
          colors={isGlossyTile ? tileSheenColors : sheenColors}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      {!isInk && (!isTile || isGlossyTile) && !reduced ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: cardRadius * 0.6,
            right: cardRadius * 0.6,
            height: 1,
            backgroundColor: colors.hairlineTop,
          }}
        />
      ) : null}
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