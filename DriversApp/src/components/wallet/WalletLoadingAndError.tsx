import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AppButton, Card, IconBadge, Skeleton } from '../index';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';

/** Simulates realistic first-open skeleton loading (400-600ms) for static prototype screens. */
export function useFirstOpenSkeleton(delayMs = 450) {
  const [loading, setLoading] = useState(process.env.NODE_ENV !== 'test');
  const [errorMode, setErrorMode] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV === 'test') return;
    const t = setTimeout(() => setLoading(false), delayMs);
    return () => clearTimeout(t);
  }, [delayMs]);

  const retry = () => {
    setErrorMode(false);
    setLoading(true);
    setTimeout(() => setLoading(false), delayMs);
  };

  return { loading, errorMode, setErrorMode, retry };
}

export function WalletSkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <View style={{ gap: 12 }}>
      <Skeleton height={110} />
      {Array.from({ length: rows }).map((_, idx) => (
        <Skeleton key={idx} height={72} />
      ))}
    </View>
  );
}

export function WalletErrorCard({
  message,
  onRetry,
}: {
  message?: string;
  onRetry: () => void;
}) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  return (
    <Card hero style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl }}>
      <IconBadge icon="AlertTriangle" tone="danger" size={56} />
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[typography.subtitle, { color: colors.textPrimary, textAlign: 'center' }]}
      >
        {t('wallet.loader.unableToLoad')}
      </Text>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
        style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
      >
        {message ?? t('wallet.loader.defaultError')}
      </Text>
      <AppButton label={t('common.retry')} variant="primary" icon="RefreshCw" onPress={onRetry} />
    </Card>
  );
}
