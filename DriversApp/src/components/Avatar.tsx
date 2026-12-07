import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';

interface AvatarProps {
  name: string;
  uri?: string;
  size?: number;
}

export function Avatar({ name, uri, size = 48 }: AvatarProps) {
  const { colors, typography } = useTheme();
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const accessibleName = name.trim() || 'Driver';
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0]?.toLocaleUpperCase() ?? '')
    .join('');

  const imageFailed = Boolean(uri && failedUri === uri);

  if (uri && !imageFailed) {
    return (
      <Image
        source={{ uri }}
        accessible
        accessibilityLabel={`${accessibleName} avatar`}
        onError={() => setFailedUri(uri)}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 1.5,
          borderColor: colors.glassBorder,
          backgroundColor: colors.glassTile,
        }}
      />
    );
  }

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${accessibleName} avatar`}
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: colors.glassBorder,
          overflow: 'hidden',
          shadowColor: colors.glassShadow,
          shadowOpacity: colors.mode === 'dark' ? 0.22 : 0.14,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 4 },
        },
      ]}
    >
      <LinearGradient
        colors={[colors.primaryGradientStart, colors.primaryGradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[
          typography.bodyStrong,
          { color: colors.onPrimary, fontSize: Math.round(size * 0.36), fontWeight: '700' },
        ]}
      >
        {initials || 'DR'}
      </Text>
    </View>
  );
}

interface AvatarStackProps {
  people: { name: string; uri?: string }[];
  size?: number;
  max?: number;
}

/** Overlapping row of glass-bordered circular avatars (for co-riders / seat groups). */
export function AvatarStack({ people, size = 32, max = 3 }: AvatarStackProps) {
  const { colors, typography } = useTheme();
  const visible = people.slice(0, max);
  const overflow = Math.max(0, people.length - visible.length);

  return (
    <View style={styles.stackRow}>
      {visible.map((p, i) => (
        <View
          key={`${p.name}-${i}`}
          style={{
            marginLeft: i === 0 ? 0 : -Math.round(size * 0.28),
            borderRadius: size / 2,
            borderWidth: 1.5,
            borderColor: colors.surfaceElevated,
          }}
        >
          <Avatar name={p.name} uri={p.uri} size={size} />
        </View>
      ))}
      {overflow > 0 ? (
        <View
          style={[
            styles.overflowPill,
            {
              marginLeft: -Math.round(size * 0.24),
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: colors.primarySoft,
              borderColor: colors.glassBorder,
            },
          ]}
        >
          <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>
            +{overflow}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  overflowPill: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
