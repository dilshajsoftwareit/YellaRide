import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../theme';
import { AppButton } from './AppButton';
import { Card } from './Card';
import { Icon, IconName } from './Icon';
import { IconBadge } from './IconBadge';

interface EmptyStateProps {
  icon: IconName;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon, title, body, actionLabel, onAction }: EmptyStateProps) {
  const { colors, radii, spacing, typography } = useTheme();

  return (
    <Card hero style={[styles.wrap, { paddingVertical: spacing.xl, paddingHorizontal: spacing.md }]}>
      <View
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.routeScene,
          {
            backgroundColor: colors.surfaceTinted,
            borderColor: colors.border,
            borderRadius: radii.xl,
          },
        ]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 280 112" preserveAspectRatio="none">
          <Path
            d="M 12 86 C 56 86 48 24 105 24 S 154 87 202 87 S 227 34 268 34"
            fill="none"
            stroke={colors.primary}
            strokeWidth="3"
            strokeDasharray="5 7"
            strokeLinecap="round"
            opacity={0.54}
          />
          <Circle cx="18" cy="86" r="6" fill={colors.online} />
          <Circle cx="262" cy="34" r="6" fill={colors.accent} />
        </Svg>
        <View style={styles.routeBadge}>
          <IconBadge icon={icon} tone="primary" size={52} />
        </View>
        <View style={[styles.carBadge, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Icon name="CarFront" size={18} color={colors.primary} />
        </View>
      </View>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[
          typography.subtitle,
          { color: colors.textPrimary, marginTop: spacing.md, textAlign: 'center' },
        ]}
      >
        {title}
      </Text>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
        style={[
          typography.body,
          { color: colors.textSecondary, marginTop: spacing.xs, textAlign: 'center' },
        ]}
      >
        {body}
      </Text>
      {actionLabel && onAction ? (
        <AppButton
          label={actionLabel}
          onPress={onAction}
          variant="secondary"
          style={{ marginTop: spacing.md, minWidth: 180 }}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    gap: 0,
  },
  routeScene: {
    width: '100%',
    maxWidth: 280,
    height: 112,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeBadge: {
    position: 'absolute',
  },
  carBadge: {
    position: 'absolute',
    right: 12,
    bottom: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
