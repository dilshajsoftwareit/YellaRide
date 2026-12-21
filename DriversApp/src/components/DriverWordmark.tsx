import { useUiText } from '../i18n/useUiText';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '../hooks/useTheme';

/** App mark: a Y-shaped road fork ending in a powder-blue pickup dot. */
export function LogoMark({ size = 64 }: { size?: number }) {
  const { colors, elevation } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        elevation.sm,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.primary,
          borderWidth: 1,
          borderColor: colors.border,
        },
      ]}
    >
      <Svg width={size * 0.62} height={size * 0.62} viewBox="0 0 40 40">
        <Path
          d="M9 8 L20 21 L31 8 M20 21 V32"
          fill="none"
          stroke={colors.onPrimary}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx="20" cy="35" r="3" fill="#F6C544" />
      </Svg>
    </View>
  );
}

export function DriverWordmark({ onDark = false }: { onDark?: boolean }) {
  const ui = useUiText();
  const { colors, typography } = useTheme();
  const ink = onDark ? colors.onInk : colors.textPrimary;
  return (
    <View accessible accessibilityLabel={ui("YellaRide Driver")} style={styles.wordmark}>
      <LogoMark size={64} />
      <Text style={[typography.largeNumber, styles.name, { color: ink }]}>
        Yella<Text style={{ color: onDark ? '#F6C544' : colors.primary }}>Ride</Text>
      </Text>
      <View
        style={[
          styles.pill,
          {
            borderColor: onDark ? colors.inkBorder : colors.border,
            backgroundColor: onDark ? colors.inkStart : colors.primarySoft,
          },
        ]}
      >
        <Text
          style={[
            typography.caption,
            styles.subtitle,
            { color: onDark ? colors.onInk : colors.primary },
          ]}
        >{ui("Driver")}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wordmark: { alignItems: 'center', gap: 10 },
  name: { fontStyle: 'normal', letterSpacing: -1.2, fontSize: 36, lineHeight: 42 },
  pill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  subtitle: { fontWeight: '600', letterSpacing: 1 },
});
