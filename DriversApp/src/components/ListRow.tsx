import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GlassPressable as Pressable } from './glass/GlassPressable';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../theme';
import { Icon, IconName } from './Icon';
import { IconBadge } from './IconBadge';

interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  iconTone?: 'primary' | 'accent' | 'online' | 'warning' | 'danger' | 'neutral' | 'gold';
  right?: React.ReactNode;
  onPress?: () => void;
  showChevron?: boolean;
  hideDivider?: boolean;
  accessibilityLabel?: string;
}

export function ListRow({
  title,
  subtitle,
  icon,
  iconTone = 'primary',
  right,
  onPress,
  showChevron = Boolean(onPress),
  hideDivider = false,
  accessibilityLabel,
}: ListRowProps) {
  const { colors, spacing, typography } = useTheme();

  const content = (
    <View
      style={[
        styles.row,
        {
          borderBottomWidth: hideDivider ? 0 : StyleSheet.hairlineWidth,
          borderBottomColor: colors.borderStrong,
          paddingVertical: spacing.sm,
          gap: spacing.sm,
        },
      ]}
    >
      {icon ? <IconBadge icon={icon} tone={iconTone} size={42} /> : null}
      <View style={styles.textWrap}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.bodyStrong, { color: colors.textPrimary }]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[
              typography.caption,
              {
                // Main text colour at reduced strength so subtitles stay readable on glass.
                color: colors.textPrimary,
                opacity: 0.78,
                fontSize: 13,
                lineHeight: 18,
                marginTop: 2,
              },
            ]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      {showChevron ? <Icon name="ChevronRight" size={18} color={colors.textSecondary} /> : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        onPress={onPress}
        style={({ pressed }) => [styles.pressable, { opacity: pressed ? 0.8 : 1 }]}
      >
        {content}
      </Pressable>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  pressable: {
    minHeight: 48,
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
  },
});