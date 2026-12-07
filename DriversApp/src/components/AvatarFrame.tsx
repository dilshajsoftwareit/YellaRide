import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';
import { SubscriptionTierId } from '../types';
import { useReducedEffects } from './glass/GlassBackground';
import { Icon } from './Icon';

interface AvatarFrameProps {
  tier: SubscriptionTierId;
  size?: number;
  showBadge?: boolean;
  children: React.ReactNode;
}

/**
 * Tier-matched metallic ring frame around the driver's own Avatar:
 * - none: clean glass/primary hairline border
 * - silver: brushed silver metallic gradient ring
 * - gold: warm gold gradient ring with soft ambient glow
 * - diamond: cyan-indigo gradient ring with gentle animated sparkle/shimmer (static under reduced motion)
 * Never applied to rider avatars.
 */
export function AvatarFrame({
  tier,
  size = 64,
  showBadge = true,
  children,
}: AvatarFrameProps) {
  const { colors, typography } = useTheme();
  const reduced = useReducedEffects();
  const [shimmer] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (tier !== 'diamond' || reduced) {
      shimmer.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [tier, reduced, shimmer]);

  if (tier === 'none') {
    return (
      <View
        style={[
          styles.plainRing,
          {
            borderColor: colors.glassBorder,
            borderRadius: (size + 8) / 2,
          },
        ]}
      >
        {children}
      </View>
    );
  }

  const ringPad = size >= 60 ? 3.5 : 2.5;
  const outerSize = size + ringPad * 2 + 4;

  const palette =
    tier === 'silver'
      ? {
          grad: [colors.tierSilverStart, colors.tierSilverEnd, colors.tierSilverStart] as const,
          border: colors.tierSilverBorder,
          badgeBg: colors.tierSilverStart,
          badgeText: colors.tierSilverText,
          icon: 'Award' as const,
          label: 'Silver',
        }
      : tier === 'gold'
        ? {
            grad: [colors.tierGoldStart, colors.tierGoldEnd, colors.tierGoldStart] as const,
            border: colors.tierGoldBorder,
            badgeBg: colors.tierGoldStart,
            badgeText: colors.tierGoldText,
            icon: 'Crown' as const,
            label: 'Gold',
          }
        : {
            grad: [colors.tierDiamondStart, colors.tierDiamondEnd, colors.tierDiamondStart] as const,
            border: colors.tierDiamondBorder,
            badgeBg: colors.tierDiamondStart,
            badgeText: colors.tierDiamondText,
            icon: 'Gem' as const,
            label: 'Diamond',
          };

  const sparkleOpacity = shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] });
  const sparkleScale = shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.15] });

  return (
    <View
      style={[
        styles.wrapper,
        tier === 'gold'
          ? {
              shadowColor: colors.tierGoldGlow,
              shadowOpacity: 0.45,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 2 },
            }
          : tier === 'diamond'
            ? {
                shadowColor: colors.tierDiamondEnd,
                shadowOpacity: 0.42,
                shadowRadius: 12,
                shadowOffset: { width: 0, height: 3 },
              }
            : null,
      ]}
      accessible
      accessibilityLabel={`${palette.label} member frame`}
    >
      <LinearGradient
        colors={palette.grad}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          width: outerSize,
          height: outerSize,
          borderRadius: outerSize / 2,
          padding: ringPad,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: palette.border,
        }}
      >
        <View
          style={{
            borderRadius: (size + 2) / 2,
            padding: 1,
            backgroundColor: colors.surfaceElevated,
          }}
        >
          {children}
        </View>
      </LinearGradient>

      {tier === 'diamond' ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.diamondSparkle,
            {
              opacity: reduced ? 0.9 : sparkleOpacity,
              transform: reduced ? [] : [{ scale: sparkleScale }],
            },
          ]}
        >
          <Icon name="Sparkle" size={size >= 60 ? 14 : 11} color={colors.tierDiamondShimmer} />
        </Animated.View>
      ) : null}

      {showBadge && size >= 44 ? (
        <View
          style={[
            styles.tierBadge,
            {
              backgroundColor: palette.badgeBg,
              borderColor: palette.border,
            },
          ]}
        >
          <Icon name={palette.icon} size={10} color={palette.badgeText} strokeWidth={2.2} />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            numberOfLines={1}
            style={[
              typography.caption,
              { color: palette.badgeText, fontWeight: '800', fontSize: 9, lineHeight: 11 },
            ]}
          >
            {palette.label.toUpperCase()}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  plainRing: {
    padding: 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diamondSparkle: {
    position: 'absolute',
    top: -2,
    right: -2,
  },
  tierBadge: {
    marginTop: -9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
});
