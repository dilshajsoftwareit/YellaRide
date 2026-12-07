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
import { useReducedEffects } from './GlassBackground';

export type GlassVariant = 'clear' | 'frosted' | 'strong' | 'solid' | 'tinted' | 'hero' | 'tile';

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

/** Shared Drivio frosted-glass surface with clipped inner layers and no sharp Android elevation/blur rect. */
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
  const { colors, layout } = useTheme();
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
      duration: 240,
      delay: delayMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [animateIn, delayMs, enterAnim, reduced]);

  const { outerStyle, innerStyle } = splitLayoutStyle(style);
  const isTile = variant === 'tile' || variant === 'tinted';
  const isHero = variant === 'hero';
  const isSolid = variant === 'solid' || variant === 'strong';
  const cardRadius =
    typeof innerStyle.borderRadius === 'number'
      ? innerStyle.borderRadius
      : (radius ?? (isTile ? layout.tileRadius : layout.cardRadius));
  const dark = colors.mode === 'dark';

  const bgColor = reduced
    ? colors.glassFallback
    : isSolid
      ? colors.glassStrong
      : isTile
        ? colors.glassTile
        : isHero
          ? colors.heroGradientStart
          : colors.glassFrosted;

  const webGlassStyle =
    Platform.OS === 'web' && blur && !reduced
      ? ({
          backdropFilter: 'blur(24px) saturate(140%)',
          WebkitBackdropFilter: 'blur(24px) saturate(140%)',
        } as unknown as ViewStyle)
      : null;

  const outerShadow: ViewStyle =
    Platform.OS === 'android'
      ? {
          borderRadius: cardRadius,
        }
      : {
          borderRadius: cardRadius,
          shadowColor: colors.glassShadow,
          shadowRadius: isTile ? 12 : isHero ? 26 : 20,
          shadowOffset: { width: 0, height: isTile ? 6 : 12 },
          shadowOpacity: dark ? 0.24 : isTile ? 0.06 : 0.1,
        };

  const surfaceBox: ViewStyle = {
    borderRadius: cardRadius,
    padding,
    backgroundColor: Platform.OS === 'android' ? colors.transparent : bgColor,
    borderWidth: 1,
    borderColor: isTile ? colors.glassBorderLight : colors.glassBorder,
    overflow: 'hidden',
  };

  const stretchesOuter =
    outerStyle.flex !== undefined || outerStyle.flexGrow !== undefined || outerStyle.width !== undefined;

  const handlePressIn = () => {
    if (reduced) return;
    Animated.timing(pressAnim, {
      toValue: 0.97,
      duration: 140,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.timing(pressAnim, {
      toValue: 1,
      duration: 200,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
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
      {Platform.OS === 'android' ? (
        <LinearGradient
          pointerEvents="none"
          colors={[reduced ? colors.glassFallback : colors.glassStrong, bgColor]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.4, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: cardRadius }]}
        />
      ) : blur && !reduced && Platform.OS === 'ios' ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: cardRadius, overflow: 'hidden' }]}
        >
          <BlurView
            intensity={isTile ? 18 : 24}
            tint={dark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
          />
        </View>
      ) : null}
      {children}
    </View>
  );

  const animatedContainerStyle = [
    outerShadow,
    outerStyle,
    {
      opacity: enterAnim,
      transform: [
        { scale: pressAnim },
        {
          translateY: enterAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [8, 0],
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
