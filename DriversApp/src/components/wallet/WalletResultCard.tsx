import React from 'react';
import { Text } from 'react-native';

import { Card, IconBadge } from '../index';
import { IconName } from '../Icon';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatPaise } from '../../utils/format';
import { WalletStatusChip } from './WalletStatusChip';

interface WalletResultCardProps {
  status: string;
  amountPaise: number;
  headline?: string;
  explanation: string;
  extraNote?: string;
}

/** Shared result hero pattern used across Payment Result (W8) and Withdrawal Status (W10). */
export function WalletResultCard({
  status,
  amountPaise,
  headline,
  explanation,
  extraNote,
}: WalletResultCardProps) {
  const { colors, spacing, typography } = useTheme();

  const isSuccess = status === 'SUCCESS';
  const isPending = status === 'PENDING' || status === 'PROCESSING' || status === 'CREATED';

  const icon: IconName = isSuccess
    ? 'CheckCircle2'
    : isPending
      ? 'Clock'
      : status === 'REVERSED'
        ? 'ArrowDownLeft'
        : 'XCircle';
  const tone = isSuccess ? 'online' : isPending ? 'warning' : 'danger';

  return (
    <Card hero style={{ alignItems: 'center', gap: spacing.xs }}>
      <IconBadge icon={icon} tone={tone} size={62} />
      <WalletStatusChip status={status} />
      {headline ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.subtitle, { color: colors.textPrimary, textAlign: 'center' }]}
        >
          {headline}
        </Text>
      ) : null}
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[typography.largeNumber, { color: colors.textPrimary }]}
      >
        {formatPaise(amountPaise)}
      </Text>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
        style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
      >
        {explanation}
      </Text>
      {extraNote ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.bodyStrong, { color: colors.online, textAlign: 'center' }]}
        >
          {extraNote}
        </Text>
      ) : null}
    </Card>
  );
}
