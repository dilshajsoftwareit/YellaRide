import React from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { Card } from '..';
import { IconName } from '../Icon';
import { useTheme } from '../../hooks/useTheme';
import { TrainingArtwork, TrainingTopic } from './TrainingArtwork';
import { ReferenceArtwork } from '../ReferenceArtwork';
export function DriverIllustration({
  kind = 'CarFront',
  height = 200,
}: {
  kind?: IconName;
  height?: number;
}) {
  return (
    <ReferenceArtwork
      height={height}
      variant={
        kind === 'CarFront'
          ? 'taxi'
          : kind === 'TrendingUp' || kind === 'Coins'
            ? 'earnings'
            : kind === 'ShieldCheck' || kind === 'ShieldAlert'
              ? 'safety'
              : 'driver'
      }
    />
  );
}
export function IllustrationCard({
  title,
  subtitle,
  quote,
  kind,
  topic,
  children,
}: React.PropsWithChildren<{
  title: string;
  subtitle?: string;
  quote?: string;
  kind?: IconName;
  topic?: TrainingTopic;
}>) {
  const { colors, typography } = useTheme();
  const { height } = useWindowDimensions();
  const artHeight = Math.min(216, Math.round(height * 0.23));
  return (
    <Card style={{ gap: 16 }}>
      {topic && topic !== 'driving' ? (
        <TrainingArtwork topic={topic} height={artHeight} />
      ) : (
        <DriverIllustration kind={topic === 'driving' ? 'User' : kind} height={artHeight} />
      )}
      <Text accessibilityRole="header" style={[typography.display, { color: colors.textPrimary }]}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={[typography.body, { color: colors.textSecondary }]}>{subtitle}</Text>
      ) : null}
      {children}
      {quote ? (
        <View
          style={{
            padding: 16,
            backgroundColor: colors.primarySoft,
            borderLeftWidth: 3,
            borderColor: colors.primary,
          }}
        >
          <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{quote}</Text>
        </View>
      ) : null}
    </Card>
  );
}
