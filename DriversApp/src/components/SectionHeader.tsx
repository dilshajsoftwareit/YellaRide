import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';
import { GlassPressable as Pressable } from './glass/GlassPressable';

interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  centered?: boolean;
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
  centered = false,
}: SectionHeaderProps) {
  const { colors, spacing, typography } = useTheme();

  return (
    <View style={[styles.row, { marginBottom: spacing.sm, marginTop: spacing.xs }]}>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[
          typography.sectionTitle,
          { color: colors.textPrimary, flex: 1, textAlign: centered ? 'center' : 'auto' },
        ]}
      >
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          hitSlop={8}
          style={{
            backgroundColor: colors.primarySoft,
            borderRadius: 999,
            paddingHorizontal: 12,
            paddingVertical: 6,
            minHeight: 36,
            justifyContent: 'center',
          }}
        >
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.primary, fontWeight: '500' }]}
          >
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export const SectionTitle = SectionHeader;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
