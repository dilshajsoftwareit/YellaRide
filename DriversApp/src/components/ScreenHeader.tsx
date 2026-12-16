import React from 'react';
import { I18nManager, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';
import { Icon } from './Icon';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  align?: 'center' | 'start';
}

/** Calm powder-blue header with accessible back button and wrapping subtitle. */
export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right,
  align = 'center',
}: ScreenHeaderProps) {
  const { colors, elevation, layout, radii, spacing, typography } = useTheme();
  const isCentered = align === 'center';

  return (
    <View
      style={[
        styles.wrap,
        {
          minHeight: layout.headerMinHeight,
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.xs,
          paddingBottom: spacing.xs,
        },
      ]}
    >
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={6}
          onPress={onBack}
          style={({ pressed }) => [
            styles.backBtn,
            elevation.sm,
            {
              width: layout.iconButtonSize,
              height: layout.iconButtonSize,
              borderRadius: radii.pill,
              backgroundColor: pressed ? colors.primarySoft : colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Icon
            name={I18nManager.isRTL ? 'ChevronRight' : 'ChevronLeft'}
            size={20}
            color={colors.textPrimary}
            strokeWidth={1.75}
          />
        </Pressable>
      ) : isCentered && right ? (
        <View style={styles.sideSpacer} />
      ) : null}

      <View style={[styles.titleWrap, { alignItems: isCentered ? 'center' : 'flex-start' }]}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[
            typography.title,
            {
              color: colors.textPrimary,
              textAlign: isCentered ? 'center' : 'auto',
              fontSize: 18,
            },
          ]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[
              typography.caption,
              {
                // Main text colour so the subtitle stays readable over the blue background.
                color: colors.textPrimary,
                opacity: 0.8,
                fontWeight: '600',
                textAlign: isCentered ? 'center' : 'auto',
                marginTop: 2,
              },
            ]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {right ? right : isCentered && onBack ? <View style={styles.sideSpacer} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sideSpacer: {
    width: 44,
    height: 44,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 2,
  },
});