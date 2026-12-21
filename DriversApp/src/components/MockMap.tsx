import { useUiText } from '../i18n/useUiText';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Svg, { G, Line, Path, Rect } from 'react-native-svg';


import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';
import { GeoPoint, HotspotZone } from '../types';
import { useReducedEffects } from './glass/GlassBackground';
import { Icon } from './Icon';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const ROUTE_D = 'M 85 65 L 130 90 L 150 130 L 210 130 L 250 165';
/** Length of ROUTE_D in viewBox units (sum of its four segments). */
const ROUTE_LENGTH = 210;

export interface UnifiedMapProps {
  driverCoords: { latitude: number; longitude: number };
  pickup?: GeoPoint;
  drop?: GeoPoint;
  hotspots?: HotspotZone[];
  isOnline?: boolean;
  showDriverLocation?: boolean;
  mapLabel?: string;
  height?: number;
  style?: ViewStyle;
  recenterSignal?: number;
  topLeftOverlay?: React.ReactNode;
  topRightOverlay?: React.ReactNode;
  leftStackOverlay?: React.ReactNode;
}

/**
 * Illustrated fallback map (used when native maps aren't available, e.g. Expo Go).
 * The route draws in, then dashes flow toward the destination; the car uses theme colors.
 */
export function MockMap({
  pickup,
  drop,
  hotspots = [],
  showDriverLocation = true,
  mapLabel = 'Beach Road, Visakhapatnam',
  height = 240,
  style,
  topLeftOverlay,
  topRightOverlay,
  leftStackOverlay,
}: UnifiedMapProps) {
  const ui = useUiText();
  const { colors, radii, typography } = useTheme();
  const reduced = useReducedEffects();
  const [ringAnim] = useState(() => new Animated.Value(0));
  const [routeDraw] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const [routeFlow] = useState(() => new Animated.Value(0));
  const hasRoute = Boolean(pickup || drop);

  // The route draws itself in once, then light dashes flow along it toward the destination.
  useEffect(() => {
    if (!hasRoute) return;
    if (reduced) {
      routeDraw.setValue(1);
      return;
    }
    routeDraw.setValue(0);
    const draw = Animated.timing(routeDraw, {
      toValue: 1,
      duration: 900,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    });
    const flow = Animated.loop(
      Animated.timing(routeFlow, {
        toValue: 1,
        duration: 1400,
        easing: Easing.linear,
        useNativeDriver: false,
      }),
    );
    draw.start(({ finished }) => {
      if (finished) flow.start();
    });
    return () => {
      draw.stop();
      flow.stop();
    };
  }, [hasRoute, reduced, routeDraw, routeFlow]);

  useEffect(() => {
    if (reduced) {
      ringAnim.setValue(0.35);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(ringAnim, {
        toValue: 1,
        duration: 1800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, ringAnim]);

  const pulseScale = ringAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 2.35] });
  const pulseOpacity = ringAnim.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [0.42, 0.16, 0],
  });

  return (
    <View
      accessible
      accessibilityLabel={ui("Interactive driver map")}
      style={[
        styles.container,
        {
          height,
          backgroundColor: colors.mapBlock,
          borderColor: colors.glassBorder,
          borderRadius: radii.lg,
          shadowColor: colors.glassShadow,
          shadowOpacity: 0,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
        },
        style,
      ]}
    >
      <Svg width="100%" height="100%" viewBox="0 0 360 220" preserveAspectRatio="none">
        <Rect x="0" y="0" width="360" height="220" fill={colors.mapBlock} />
        <Rect x="16" y="14" width="92" height="58" rx="14" fill={colors.mapPark} />
        <Rect x="225" y="112" width="128" height="104" rx="18" fill={colors.mapWater} />
        <Line x1="0" y1="54" x2="360" y2="66" stroke={colors.mapRoad} strokeWidth="9" />
        <Line x1="0" y1="122" x2="360" y2="112" stroke={colors.mapRoad} strokeWidth="7" />
        <Line x1="0" y1="176" x2="360" y2="168" stroke={colors.mapRoad} strokeWidth="6" />
        <Line x1="88" y1="0" x2="108" y2="220" stroke={colors.mapRoad} strokeWidth="8" />
        <Line x1="176" y1="0" x2="164" y2="220" stroke={colors.mapRoad} strokeWidth="9" />
        <Line x1="258" y1="0" x2="238" y2="220" stroke={colors.mapRoad} strokeWidth="8" />
        {hasRoute ? (
          <>
            <Path
              d={ROUTE_D}
              stroke={colors.surfaceElevated}
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <AnimatedPath
              d={ROUTE_D}
              stroke={colors.primary}
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              strokeDasharray={`${ROUTE_LENGTH} ${ROUTE_LENGTH}`}
              strokeDashoffset={routeDraw.interpolate({
                inputRange: [0, 1],
                outputRange: [ROUTE_LENGTH, 0],
              })}
            />
            {!reduced ? (
              <AnimatedPath
                d={ROUTE_D}
                stroke={colors.onPrimary}
                strokeOpacity={0.85}
                strokeWidth="1.6"
                strokeLinecap="round"
                fill="none"
                strokeDasharray="2 12"
                strokeDashoffset={routeFlow.interpolate({
                  inputRange: [0, 1],
                  outputRange: [14, 0],
                })}
              />
            ) : null}
            <G transform="translate(157 115) rotate(-35 10 16)">
              <Rect x={-1} y={3} width={22} height={30} rx={6} fill="rgba(0,0,0,0.18)" />
              <Rect
                x={1}
                y={0}
                width={18}
                height={32}
                rx={6}
                fill={colors.primary}
                stroke={colors.surfaceElevated}
                strokeWidth={1.5}
              />
              <Rect x={4} y={6} width={12} height={7} rx={2} fill={colors.onPrimary} opacity={0.9} />
              <Rect x={4} y={22} width={12} height={5} rx={1.5} fill={colors.onPrimary} opacity={0.55} />
            </G>
          </>
        ) : null}
      </Svg>

      {/* Two nearby secondary pulsing dots matching REF-5 */}
      <Animated.View
        style={[
          styles.secondaryNode,
          {
            top: '24%',
            left: '68%',
            backgroundColor: colors.primarySoft,
            transform: [
              {
                scale: pulseScale.interpolate({
                  inputRange: [0.9, 2.35],
                  outputRange: [0.95, 1.25],
                }),
              },
            ],
          },
        ]}
      >
        <View style={[styles.secondaryInner, { backgroundColor: colors.primary }]} />
      </Animated.View>
      <Animated.View
        style={[
          styles.secondaryNode,
          {
            top: '52%',
            left: '16%',
            backgroundColor: colors.primarySoft,
            transform: [
              {
                scale: pulseScale.interpolate({
                  inputRange: [0.9, 2.35],
                  outputRange: [0.95, 1.2],
                }),
              },
            ],
          },
        ]}
      >
        <View style={[styles.secondaryInner, { backgroundColor: colors.primary }]} />
      </Animated.View>

      {hotspots.map((zone) => (
        <View
          key={zone.id}
          style={[
            styles.hotspot,
            {
              left: `${zone.xPercent}%`,
              top: `${zone.yPercent}%`,
              backgroundColor: colors.primarySoft,
              borderColor: colors.primary,
            },
          ]}
        >
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.primaryDark, fontWeight: '700' }]}
          >
            {zone.multiplier}
          </Text>
        </View>
      ))}

      {showDriverLocation ? (
        <View style={styles.driverMarkerWrap}>
          <Animated.View
            style={[
              styles.pulseRing,
              {
                borderColor: colors.primary,
                backgroundColor: colors.primarySoft,
                opacity: pulseOpacity,
                transform: [{ scale: pulseScale }],
              },
            ]}
          />
          <View
            style={[
              styles.midRing,
              {
                borderColor: colors.glassBorder,
                backgroundColor: colors.primarySoft,
              },
            ]}
          />
          <View
            style={[
              styles.driverMarker,
              {
                backgroundColor: colors.primary,
                borderColor: colors.surfaceElevated,
                shadowColor: colors.primary,
                shadowOpacity: 0.45,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 2 },
              },
            ]}
          />
        </View>
      ) : null}

      {pickup ? (
        <View style={[styles.pin, { top: '26%', left: '64%', backgroundColor: colors.online }]}>
          <Icon name="MapPin" size={14} color={colors.onOnline} strokeWidth={1.75} />
        </View>
      ) : null}

      {drop ? (
        <View style={[styles.pin, { top: '58%', left: '74%', backgroundColor: colors.danger }]}>
          <Icon name="MapPin" size={14} color={colors.onDanger} strokeWidth={1.75} />
        </View>
      ) : null}

      {/* Upper-center locality pin + bold navy text matching REF-5 */}
      <View
        style={[
          styles.badge,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.pill,
          },
        ]}
      >
        <Icon name="MapPin" size={13} color={colors.textPrimary} strokeWidth={2} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          numberOfLines={1}
          style={[typography.caption, { color: colors.textPrimary, fontWeight: '700' }]}
        >
          {mapLabel}
        </Text>
      </View>

      {topLeftOverlay ? <View style={styles.topLeftSlot}>{topLeftOverlay}</View> : null}
      {topRightOverlay ? <View style={styles.topRightSlot}>{topRightOverlay}</View> : null}
      {leftStackOverlay ? <View style={styles.leftStackSlot}>{leftStackOverlay}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
  },
  hotspot: {
    position: 'absolute',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  secondaryNode: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryInner: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
  },
  driverMarkerWrap: {
    position: 'absolute',
    left: '43%',
    top: '46%',
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
  },
  midRing: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
  },
  driverMarker: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 3,
  },
  pin: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 14,
    alignSelf: 'center',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '62%',
  },
  topLeftSlot: {
    position: 'absolute',
    top: 12,
    left: 12,
  },
  topRightSlot: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  leftStackSlot: {
    position: 'absolute',
    bottom: 14,
    left: 12,
  },
});
