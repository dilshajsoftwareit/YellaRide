import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AnimatedNumber,
  AppButton,
  BarChart,
  Card,
  ScreenContainer,
  ScreenHeader,
  StatTile,
  StatusChip,
} from '../../components';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { useTheme } from '../../hooks/useTheme';
import { EarningsStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { earningsPeriod, Period } from '../../utils/earningsPeriod';
import { formatINR } from '../../utils/format';

type Props = NativeStackScreenProps<EarningsStackParamList, 'Earnings'>;

export function EarningsScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const todayEarnings = useAppStore((s) => s.todayEarnings);
  const todayTripsCount = useAppStore((s) => s.todayTripsCount);
  const driver = useAppStore((s) => s.driver);

  const [period, setPeriod] = useState<Period>('week');

  const stats = earningsPeriod(
    period,
    todayEarnings,
    todayTripsCount,
    driver?.onlineHoursToday ?? 4.5,
  );

  return (
    <ScreenContainer
      edges={['top']}
      contentStyle={{ paddingBottom: 108 }}
      header={<ScreenHeader title={t('earnings.title')} />}
    >
      <GlassSegmented
        value={period}
        onChange={setPeriod}
        options={(['today', 'week', 'month'] as const).map((value) => ({
          value,
          label: t('common.' + value),
        }))}
      />
      <View
        style={{
          alignItems: 'center',
          marginVertical: spacing.sm,
          gap: spacing.xxs,
        }}
      >
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
        >
          {t('earnings.netEarnings')}
        </Text>
        <AnimatedNumber
          value={stats.net}
          format={(n) => formatINR(Math.round(n))}
          style={[typography.heroNumber, { color: colors.textPrimary, textAlign: 'center' }]}
        />
        <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: 4 }}>
          <StatusChip label="+12.8%" tone="online" icon="TrendingUp" />
          <StatusChip
            label={`${t('earnings.grossEarnings')}: ${formatINR(stats.gross)}`}
            tone="info"
            icon="Wallet"
          />
        </View>
      </View>

      <Card animateIn style={{ marginBottom: spacing.md }}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.sectionTitle, { color: colors.textPrimary, marginBottom: spacing.xs }]}
        >
          {t('earnings.weeklyTrend')}
        </Text>
        <BarChart data={stats.bars} />
      </Card>

      <View style={[styles.statRow, { gap: spacing.sm, marginBottom: spacing.md }]}>
        <StatTile label={t('home.trips')} value={String(stats.trips)} icon="Route" />
        <StatTile label={t('home.onlineHrs')} value={stats.hours} icon="Clock" tone="online" />
      </View>

      <View style={{ gap: spacing.xs }}>
        <AppButton
          label={t('earnings.openWallet')}
          variant="primary"
          icon="Wallet"
          onPress={() => navigation.navigate('WalletHome')}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  statRow: {
    flexDirection: 'row',
  },
});
