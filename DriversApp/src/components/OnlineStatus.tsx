import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';
import { useReducedEffects } from './glass/GlassBackground';
import { Icon } from './Icon';

/* Tints used on the dark earnings card, so text stays readable in both states. */
const ONLINE_TINT = 'rgba(34,197,94,0.28)';
const OFFLINE_TINT = 'rgba(239,68,68,0.30)';
const ONLINE_LINE = 'rgba(74,222,128,0.75)';
const OFFLINE_LINE = 'rgba(248,113,113,0.75)';
const LIGHT_TEXT = '#FFFFFF';

/* ---------- shared animation hooks ---------- */

/** 0 = offline, 1 = online. JS-driven (animates colours), so it must never share a view with native animations. */
function useStateProgress(isOnline: boolean, reduced: boolean) {
  const [progress] = useState(() => new Animated.Value(isOnline ? 1 : 0));
  useEffect(() => {
    if (reduced) {
      progress.setValue(isOnline ? 1 : 0);
      return;
    }
    const a = Animated.timing(progress, {
      toValue: isOnline ? 1 : 0,
      duration: 380,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    a.start();
    return () => a.stop();
  }, [isOnline, reduced, progress]);
  return progress;
}

/** Looping 0 → 1 value (native driver). Only use on opacity/transform views. */
function useLoop(active: boolean, reduced: boolean, delayMs: number, durationMs: number) {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!active || reduced) {
      value.setValue(0);
      return;
    }
    const a = Animated.sequence([
      Animated.delay(delayMs),
      Animated.loop(
        Animated.timing(value, {
          toValue: 1,
          duration: durationMs,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ),
    ]);
    a.start();
    return () => {
      a.stop();
      value.setValue(0);
    };
  }, [active, reduced, delayMs, durationMs, value]);
  return value;
}

/* ---------- status pill ---------- */

/**
 * Green "Online" / red "Offline" pill. Colours fade between states, the dot sends out a
 * soft pulse while online, and the pill gives a small bounce when the state changes.
 * `header` is the tappable pill in the top bar; `compact` is the small badge inside cards.
 */
export function StatusPill({
  isOnline,
  variant = 'header',
  onPress,
  accessibilityLabel,
}: {
  isOnline: boolean;
  variant?: 'header' | 'compact';
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const { colors, typography } = useTheme();
  const reduced = useReducedEffects();
  const progress = useStateProgress(isOnline, reduced);
  const ring = useLoop(isOnline, reduced, 0, 1500);
  const [pop] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduced) return;
    pop.setValue(0.9);
    const a = Animated.spring(pop, {
      toValue: 1,
      friction: 5,
      tension: 170,
      useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [isOnline, reduced, pop]);

  const isHeader = variant === 'header';
  const dotSize = isHeader ? 8 : 7;

  const backgroundColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: isHeader ? [colors.offlineSoft, colors.onlineSoft] : [OFFLINE_TINT, ONLINE_TINT],
  });
  const borderColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: isHeader
      ? ['rgba(0,0,0,0)', 'rgba(0,0,0,0)']
      : [OFFLINE_LINE, ONLINE_LINE],
  });
  const dotColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.offlineDot, colors.onlineDot],
  });
  const textColor = isHeader
    ? progress.interpolate({
        inputRange: [0, 1],
        outputRange: [colors.offline, colors.online],
      })
    : LIGHT_TEXT;

  // Outer view = native animation only (bounce). Inner view = JS animation only (colours).
  const body = (
    <Animated.View style={{ transform: [{ scale: pop }] }}>
      <Animated.View
        style={[
          styles.pillBase,
          isHeader ? styles.pillHeader : styles.pillCompact,
          { backgroundColor, borderColor, borderWidth: isHeader ? 0 : 1 },
        ]}
      >
        <View style={{ width: dotSize, height: dotSize }}>
          {isOnline && !reduced ? (
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                width: dotSize,
                height: dotSize,
                borderRadius: dotSize,
                backgroundColor: colors.onlineDot,
                opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
                transform: [
                  { scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 3] }) },
                ],
              }}
            />
          ) : null}
          <Animated.View
            style={{
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize,
              backgroundColor: dotColor,
            }}
          />
        </View>
        <Animated.Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[
            typography.caption,
            { color: textColor, fontWeight: isHeader ? '700' : '700' },
          ]}
        >
          {isOnline ? 'Online' : 'Offline'}
        </Animated.Text>
      </Animated.View>
    </Animated.View>
  );

  if (!onPress) return body;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (isOnline ? 'Go offline' : 'Go online')}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
    >
      {body}
    </Pressable>
  );
}

/* ---------- live status strip (radar illustration) ---------- */

const RADAR = 60;

/**
 * Small illustration + status line. Online: green radar rings spread out from a
 * navigation badge and ride blips flicker nearby. Offline: a calm red power badge.
 * Text is always white on a tinted background so it stays readable on the dark card.
 */
export function LiveStatusStrip({
  isOnline,
  onlineTitle = 'Finding rides near you',
  onlineCaption = 'Requests will appear here',
  offlineTitle = 'You are offline',
  offlineCaption = 'Go online to start earning',
}: {
  isOnline: boolean;
  onlineTitle?: string;
  onlineCaption?: string;
  offlineTitle?: string;
  offlineCaption?: string;
}) {
  const { colors, typography } = useTheme();
  const reduced = useReducedEffects();
  const progress = useStateProgress(isOnline, reduced);

  const ring0 = useLoop(isOnline, reduced, 0, 1900);
  const ring1 = useLoop(isOnline, reduced, 630, 1900);
  const ring2 = useLoop(isOnline, reduced, 1260, 1900);
  const blipA = useLoop(isOnline, reduced, 400, 2600);
  const blipB = useLoop(isOnline, reduced, 1600, 2800);

  const backgroundColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [OFFLINE_TINT, ONLINE_TINT],
  });
  const borderColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [OFFLINE_LINE, ONLINE_LINE],
  });
  const coreColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.danger, colors.online],
  });
  const powerOpacity = progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

  const rings = [ring0, ring1, ring2];
  const showRings = isOnline && !reduced;

  const blip = (v: Animated.Value) => ({
    opacity: v.interpolate({ inputRange: [0, 0.2, 0.7, 1], outputRange: [0, 1, 1, 0] }),
    transform: [
      { scale: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.4, 1, 0.8] }) },
    ],
  });

  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[styles.strip, { backgroundColor, borderColor }]}
    >
      <View style={styles.radar}>
        {showRings
          ? rings.map((v, i) => (
              <Animated.View
                key={i}
                pointerEvents="none"
                style={[
                  styles.ring,
                  {
                    borderColor: ONLINE_LINE,
                    opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
                    transform: [
                      { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.15] }) },
                    ],
                  },
                ]}
              />
            ))
          : null}
        {isOnline && reduced ? (
          <View
            pointerEvents="none"
            style={[
              styles.ring,
              { borderColor: ONLINE_LINE, opacity: 0.5, transform: [{ scale: 0.85 }] },
            ]}
          />
        ) : null}

        {showRings ? (
          <>
            <Animated.View
              pointerEvents="none"
              style={[styles.blip, { top: 6, right: 4 }, blip(blipA)]}
            />
            <Animated.View
              pointerEvents="none"
              style={[styles.blip, { bottom: 9, left: 2 }, blip(blipB)]}
            />
          </>
        ) : null}

        <Animated.View style={[styles.core, { backgroundColor: coreColor }]}>
          <Animated.View
            style={[StyleSheet.absoluteFill, styles.coreIcon, { opacity: powerOpacity }]}
          >
            <Icon name="Power" size={18} color={LIGHT_TEXT} strokeWidth={2.2} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, styles.coreIcon, { opacity: progress }]}>
            <Icon name="Navigation" size={18} color={LIGHT_TEXT} strokeWidth={2.2} />
          </Animated.View>
        </Animated.View>
      </View>

      <View style={styles.stripText}>
        <Animated.Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          numberOfLines={1}
          style={[typography.bodyStrong, { color: LIGHT_TEXT, fontWeight: '700' }]}
        >
          {isOnline ? onlineTitle : offlineTitle}
        </Animated.Text>
        <Animated.Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          numberOfLines={2}
          style={[typography.caption, { color: 'rgba(255,255,255,0.88)' }]}
        >
          {isOnline ? onlineCaption : offlineCaption}
        </Animated.Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pillBase: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pillHeader: {
    gap: 6,
    minHeight: 44,
    borderRadius: 22,
    paddingHorizontal: 12,
  },
  pillCompact: {
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 76,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  radar: {
    width: RADAR,
    height: RADAR,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: RADAR,
    height: RADAR,
    borderRadius: RADAR / 2,
    borderWidth: 1.5,
  },
  blip: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#4ADE80',
  },
  core: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coreIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  stripText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
});