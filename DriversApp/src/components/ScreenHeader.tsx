import React from 'react';
import { I18nManager, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';
import { GlassPressable as Pressable } from './glass/GlassPressable';
import { Icon } from './Icon';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  align?: 'center' | 'start';
}

/** Airy Drivio floating header: circular 40px frosted glass back button + 17/600 title directly on canvas. */
export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right,
  align = 'center',
}: ScreenHeaderProps) {
  const { colors, layout, radii, spacing, typography } = useTheme();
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
          hitSlop={8}
          onPress={onBack}
          style={[
            styles.backBtn,
            {
              width: layout.iconButtonSize,
              height: layout.iconButtonSize,
              borderRadius: radii.pill,
              backgroundColor: colors.glassTile,
              borderColor: colors.glassBorder,
              shadowColor: colors.glassShadow,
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
          numberOfLines={1}
          style={[
            typography.title,
            { color: colors.textPrimary, textAlign: isCentered ? 'center' : 'auto' },
          ]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            numberOfLines={1}
            style={[
              typography.caption,
              {
                color: colors.textSecondary,
                textAlign: isCentered ? 'center' : 'auto',
                marginTop: 1,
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
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  sideSpacer: {
    width: 40,
    height: 40,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 2,
  },
});
