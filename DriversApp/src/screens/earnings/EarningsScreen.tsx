import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AnimatedNumber,
  AppButton,
  BarChart,
  Card,
  Icon,
  InnerTile,
  ScreenContainer,
  ScreenHeader,
  StatTile,
  StatusChip,
} from '../../components';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { COMMISSION_POLICY } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { pushScreen } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { earningsPeriod, Period } from '../../utils/earningsPeriod';
import { computeExpensePeriodSummary } from '../../utils/expenseAnalytics';
import { formatINR, formatPaise } from '../../utils/format';
import { getEffectiveCommissionPct } from '../../utils/subscriptionHelpers';

type Props = NativeStackScreenProps<EarningsStackParamList, 'Earnings'>;

export function EarningsScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const todayEarnings = useAppStore((s) => s.todayEarnings);
  const todayTripsCount = useAppStore((s) => s.todayTripsCount);
  const driver = useAppStore((s) => s.driver);
  const rideHistory = useAppStore((s) => s.rideHistory);
  const expenses = useAppStore((s) => s.expenses);
  const expenseDemoForceEmpty = useAppStore((s) => s.expenseDemoForceEmpty);
  const subscription = useAppStore((s) => s.subscription);

  const [period, setPeriod] = useState<Period>('week');

  const stats = earningsPeriod(
    period,
    todayEarnings,
    todayTripsCount,
    driver?.onlineHoursToday ?? 4.5,
  );
  const subComm = getEffectiveCommissionPct(COMMISSION_POLICY.commissionPct, subscription);

  const soloVsShared = useMemo(() => {
    const sharedFromHistory = rideHistory
      .filter((r) => r.rideMode === 'shared' && r.status === 'COMPLETED')
      .reduce((s, r) => s + (r.sharedRide?.driverNetPaise ?? Math.round(r.fareBreakdown.netEarnings * 100)), 0);
    const totalNetPaise = Math.round(stats.net * 100);
    const sharedPaise =
      period === 'today'
        ? Math.min(totalNetPaise, Math.round(totalNetPaise * 0.25))
        : Math.min(totalNetPaise, Math.max(sharedFromHistory, Math.round(totalNetPaise * 0.22)));
    const soloPaise = Math.max(0, totalNetPaise - sharedPaise);
    const soloPct = totalNetPaise > 0 ? Math.round((soloPaise / totalNetPaise) * 100) : 100;
    const sharedPct = 100 - soloPct;
    return { soloPaise, sharedPaise, soloPct, sharedPct };
  }, [period, rideHistory, stats.net]);

  const monthExpenseSummary = useMemo(
    () =>
      computeExpensePeriodSummary(
        expenseDemoForceEmpty ? [] : expenses,
        period === 'today' ? 'today' : period === 'week' ? 'week' : 'month',
      ),
    [expenseDemoForceEmpty, expenses, period],
  );
  const netProfitPaise = Math.round(stats.net * 100) - monthExpenseSummary.totalPaise;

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
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.xs, marginTop: 4 }}>
          <StatusChip label="+12.8%" tone="online" icon="TrendingUp" />
          <StatusChip
            label={`${t('earnings.grossEarnings')}: ${formatINR(stats.gross)}`}
            tone="info"
            icon="Wallet"
          />
          {subComm.tierBadgeLabel ? (
            <StatusChip
              label={`${t('ride.commission')} ${subComm.effectivePct}% (${subComm.tierBadgeLabel})`}
              tone={subComm.tier === 'silver' ? 'silver' : subComm.tier === 'gold' ? 'gold' : 'diamond'}
            />
          ) : null}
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

      {/* Solo vs Shared Earnings Split */}
      <Card style={{ gap: spacing.xs, marginBottom: spacing.md }}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.sectionTitle, { color: colors.textPrimary }]}
        >
          {t('shared.earningsSplitTitle')}
        </Text>
        <View style={[styles.splitBarTrack, { backgroundColor: colors.chartBar }]}>
          <View
            style={[
              styles.splitBarSeg,
              { width: `${soloVsShared.soloPct}%`, backgroundColor: colors.primary },
            ]}
          />
          <View
            style={[
              styles.splitBarSeg,
              { width: `${soloVsShared.sharedPct}%`, backgroundColor: colors.sharedAccent },
            ]}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          <InnerTile padding={10} style={{ flex: 1 }}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>
              {t('shared.filterSolo')} ({soloVsShared.soloPct}%)
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              {formatPaise(soloVsShared.soloPaise)}
            </Text>
          </InnerTile>
          <InnerTile padding={10} style={{ flex: 1 }}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.sharedAccent, fontWeight: '700' }]}>
              {t('shared.filterShared')} ({soloVsShared.sharedPct}%)
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              {formatPaise(soloVsShared.sharedPaise)}
            </Text>
          </InnerTile>
        </View>
      </Card>

      <View style={[styles.statRow, { gap: spacing.sm, marginBottom: spacing.md }]}>
        <StatTile label={t('home.trips')} value={String(stats.trips)} icon="Route" />
        <StatTile label={t('home.onlineHrs')} value={stats.hours} icon="Clock" tone="online" />
      </View>

      {/* Earned vs Spent Entry Card -> Expense Tracker */}
      <Card
        onPress={() => pushScreen(navigation, 'ExpensesHome')}
        style={{ gap: spacing.xs, marginBottom: spacing.md }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="Receipt" size={18} color={colors.primary} />
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.sectionTitle, { color: colors.textPrimary }]}>
              {t('expenses.earnedVsSpentTitle')}
            </Text>
          </View>
          <Icon name="ChevronRight" size={18} color={colors.textSecondary} />
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          <InnerTile padding={10} style={{ flex: 1 }}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
              {t('expenses.spentLabel')}
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.danger }]}>
              {formatPaise(monthExpenseSummary.totalPaise)}
            </Text>
          </InnerTile>
          <InnerTile padding={10} style={{ flex: 1 }}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
              {t('expenses.netProfitLabel')}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[
                typography.bodyStrong,
                { color: netProfitPaise >= 0 ? colors.online : colors.danger },
              ]}
            >
              {formatPaise(netProfitPaise)}
            </Text>
          </InnerTile>
        </View>
      </Card>

      <View style={{ gap: spacing.xs }}>
        <AppButton
          label={t('earnings.openWallet')}
          variant="primary"
          icon="Wallet"
          onPress={() => pushScreen(navigation, 'WalletHome')}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  statRow: {
    flexDirection: 'row',
  },
  splitBarTrack: {
    height: 10,
    borderRadius: 5,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  splitBarSeg: {
    height: '100%',
  },
});
