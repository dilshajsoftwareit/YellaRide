import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Icon } from '../../components';
import { GlassBackground } from '../../components/glass/GlassBackground';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../../theme';

export function SplashScreen() {
  const { colors, spacing, typography } = useTheme();

  return (
    <View style={styles.root}>
      <GlassBackground variant="welcome" />
      <View
        style={[
          styles.badge,
          {
            borderColor: colors.glassBorder,
            shadowColor: colors.glassShadow,
            shadowOpacity: colors.mode === 'dark' ? 0.28 : 0.22,
            shadowRadius: 24,
            shadowOffset: { width: 0, height: 12 },
            marginBottom: spacing.md,
          },
        ]}
      >
        <LinearGradient
          colors={[colors.primaryGradientStart, colors.primaryGradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <Icon name="CarFront" size={38} color={colors.onPrimary} strokeWidth={1.75} />
      </View>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[typography.display, { color: colors.textPrimary, textAlign: 'center' }]}
      >
        YellaRide Driver
      </Text>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[
          typography.caption,
          { color: colors.textSecondary, marginTop: spacing.xs, textAlign: 'center' },
        ]}
      >
        Frosted Driver Experience
      </Text>
      <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: spacing.xl }} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  badge: {
    width: 88,
    height: 88,
    borderRadius: 28,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
  },
});
