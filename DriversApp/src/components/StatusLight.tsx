import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Animated, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';

interface StatusLightProps {
  online: boolean;
  label?: string;
}

export function StatusLight({ online, label }: StatusLightProps) {
  const { colors, radii, typography } = useTheme();
  const { t } = useTranslation();

  const [reduceMotion, setReduceMotion] = useState(false);
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(enabled);
      })
      .catch(() => undefined);

    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (enabled) => {
      setReduceMotion(enabled);
    });

    return () => {
      active = false;
      sub?.remove?.();
    };
  }, []);

  useEffect(() => {
    if (!online || reduceMotion) {
      pulse.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1100, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [online, reduceMotion, pulse]);

  const text = label ?? (online ? t('home.youAreOnline') : t('home.youAreOffline'));
  const bg = online ? colors.onlineSoft : colors.dangerSoft;
  const fg = online ? colors.online : colors.textSecondary;
  const dotColor = online ? colors.onlineDot : colors.offlineDot;

  const haloScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] });
  const haloOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] });

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={online ? 'Status: online' : 'Status: offline'}
      style={[
        styles.pill,
        {
          backgroundColor: bg,
          borderColor: online ? colors.online : colors.border,
          borderRadius: radii.pill,
        },
      ]}
    >
      <View style={styles.dotWrap}>
        {online && !reduceMotion ? (
          <Animated.View
            style={[
              styles.halo,
              {
                backgroundColor: dotColor,
                transform: [{ scale: haloScale }],
                opacity: haloOpacity,
              },
            ]}
          />
        ) : null}
        <View style={[styles.dot, { backgroundColor: dotColor }]} />
      </View>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        numberOfLines={1}
        style={[typography.caption, styles.label, { color: fg }]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    gap: 6,
    marginTop: 2,
  },
  dotWrap: {
    width: 12,
    height: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontWeight: '600',
    flexShrink: 0,
  },
});
