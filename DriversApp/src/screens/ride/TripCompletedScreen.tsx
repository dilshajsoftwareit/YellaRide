import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  ListRow,
  QueuedNextRideBanner,
  ScreenContainer,
  ScreenHeader,
} from '../../components';
import { COMMISSION_POLICY } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { RideOverlayStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatINR } from '../../utils/format';
import { formatPaise } from '../../utils/walletCalculator';

type Props = NativeStackScreenProps<RideOverlayStackParamList, 'TripCompleted'>;

export function TripCompletedScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const activeRide = useAppStore((s) => s.activeRide);
  const rewardSummary = useAppStore((s) => s.lastTripRewardSummary);

  if (!activeRide) return null;
  const b = activeRide.fareBreakdown;
  const commissionPaise = b.commissionPaise ?? Math.round(b.platformCommission * 100);
  const gstPaise = b.gstPaise ?? Math.round((b.gstOnCommission ?? 0) * 100);
  const tdsPaise = b.tdsPaise ?? Math.round((b.tdsAmount ?? 0) * 100);
  const netPaise = b.netPaise ?? Math.round(b.netEarnings * 100);

  const lines = [
    { label: t('ride.baseFare'), value: formatINR(b.baseFare) },
    { label: t('ride.distanceFare'), value: formatINR(b.distanceFare) },
    { label: t('ride.timeFare'), value: formatINR(b.timeFare) },
    { label: t('ride.surge'), value: formatINR(b.surgeAmount) },
    { label: t('ride.tip'), value: formatINR(b.tipAmount) },
    {
      label: `${t('ride.commission')} (${COMMISSION_POLICY.commissionPct}%)`,
      value: `-${formatPaise(commissionPaise)}`,
      isNegative: true,
    },
    ...(gstPaise > 0
      ? [
          {
            label: `GST on Commission (${COMMISSION_POLICY.gstPct}%)`,
            value: `-${formatPaise(gstPaise)}`,
            isNegative: true,
          },
        ]
      : []),
    ...(tdsPaise > 0
      ? [
          {
            label: 'TDS',
            value: `-${formatPaise(tdsPaise)}`,
            isNegative: true,
          },
        ]
      : []),
  ];

  return (
    <ScreenContainer
      header={<ScreenHeader title={t('ride.tripCompleted')} />}
      footer={
        <AppButton
          label={t('ride.paymentTitle')}
          variant="primary"
          icon="ArrowRight"
          onPress={() => navigation.replace('Payment')}
        />
      }
    >
      <Card
        hero
        animateIn
        style={{
          alignItems: 'center',
          marginBottom: spacing.md,
          gap: spacing.xs,
          paddingVertical: spacing.lg,
        }}
      >
        <IconBadge icon="CheckCircle2" tone="online" size={60} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
        >
          {t('ride.netEarnings')}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.largeNumber, { color: colors.textPrimary, textAlign: 'center' }]}
        >
          {formatPaise(netPaise)}
        </Text>
      </Card>

      {rewardSummary ? (
        <Card tinted style={{ marginBottom: spacing.md }}>
          <ListRow
            title={t('streaks.tripCardTitle')}
            subtitle={t('streaks.tripCardBody', {
              streak: rewardSummary.currentStreak,
              km: rewardSummary.kmAdded.toFixed(1),
              coins: rewardSummary.coinsEarned,
            })}
            icon="Flame"
            iconTone="accent"
            hideDivider
          />
        </Card>
      ) : null}

      <QueuedNextRideBanner />

      <Card style={{ gap: spacing.xs }}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.subtitle, { color: colors.textPrimary, marginBottom: spacing.xs }]}
        >
          {t('ride.fareBreakdown')}
        </Text>
        {lines.map((row) => (
          <View key={row.label} style={styles.line}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.body, { color: colors.textSecondary }]}
            >
              {row.label}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[
                typography.bodyStrong,
                { color: row.isNegative ? colors.danger : colors.textPrimary },
              ]}
            >
              {row.value}
            </Text>
          </View>
        ))}
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.line}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.subtitle, { color: colors.textPrimary }]}
          >
            {t('ride.netEarnings')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.primary }]}
          >
            {formatPaise(netPaise)}
          </Text>
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  divider: {
    height: 1,
    marginVertical: 8,
  },
});
