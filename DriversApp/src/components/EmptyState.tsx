import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../theme';
import { AppButton } from './AppButton';
import { Card } from './Card';
import { IconName } from './Icon';
import { IconBadge } from './IconBadge';

interface EmptyStateProps {
  icon: IconName;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}

export function EmptyState({ icon, title, body, actionLabel, onAction, compact = false }: EmptyStateProps) {
  const { colors, radii, spacing, typography } = useTheme();

  return (
    <Card hero style={[styles.wrap, { paddingVertical: spacing.xl, paddingHorizontal: spacing.md }]}>
      {compact ? (
        <View accessible={false} importantForAccessibility="no-hide-descendants"
          style={[styles.photoFrame, { borderRadius: radii.lg, backgroundColor: colors.surfaceTinted }]}>
          <Image source={require('../assets/premium/urban-hero.png')}
            style={styles.photo} resizeMode="cover" />
          <View style={[styles.photoBadge, { backgroundColor: colors.surface }]}>
            <IconBadge icon={icon} tone="primary" size={38} />
          </View>
        </View>
      ) : <IconBadge icon={icon} tone="primary" size={56} />}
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
          variant={compact ? "gold" : "secondary"}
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
  photoFrame: {
    width: '100%',
    aspectRatio: 1.82,
    maxWidth: 440,
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  photoBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    borderRadius: 24,
    padding: 3,
  },
});
