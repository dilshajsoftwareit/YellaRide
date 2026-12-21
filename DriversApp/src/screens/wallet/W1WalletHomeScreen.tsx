import { useUiText } from '../../i18n/useUiText';
import { W9WithdrawScreen } from './W9WithdrawScreen';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  EmptyState,
  ListRow,
  ScreenContainer,
  StatusChip,
} from '../../components';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { EarningsChart } from '../../components/wallet/EarningsChart';
import { WalletHeader } from '../../components/wallet/WalletHeader';
import {
  useFirstOpenSkeleton,
  WalletErrorCard,
  WalletSkeletonList,
} from '../../components/wallet/WalletLoadingAndError';
import { WalletStatusChip } from '../../components/wallet/WalletStatusChip';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { LedgerEntry } from '../../mock/wallet/types';
import { safeGoBack, useHardwareBackFallback, openAccountDocuments } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import {
  computeNetWithdrawablePaise,
  computePeriodMetrics,
  deriveWalletState,
  useWalletPrototypeStore,
} from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatPaise } from '../../utils/format';
import { formatIstTime } from '../../utils/istDate';
import { getEffectiveCommissionPct } from '../../utils/subscriptionHelpers';
import { getDateGroupLabel } from '../../utils/walletCalculator';
import { buildPeriodChartData, WalletChartPeriod } from '../../utils/walletUxHelpers';

export { buildPeriodChartData };
export type { WalletChartPeriod };

type Nav = NativeStackNavigationProp<EarningsStackParamList, 'WalletHome'>;

function getFriendlyEntryLabel(entry: LedgerEntry, t: (k: string) => string): string {
  if (entry.title && !/^[A-Z0-9_]+$/.test(entry.title)) {
    return entry.title;
  }
  switch (entry.type) {
    case 'FARE':
    case 'HOLD_RELEASED':
      return entry.type === 'HOLD_RELEASED'
        ? t('wallet.bucket.holdRelease')
        : t('wallet.bucket.onlineCredit');
    case 'CASH_DEDUCTION':
      return t('wallet.bucket.cashCommission');
    case 'DUES_CLEARED':
      return t('wallet.bucket.duesCleared');
    case 'DUES_CREATED':
      return t('wallet.bucket.duesCreated');
    case 'TOPUP':
      return t('wallet.bucket.topup');
    case 'WITHDRAWAL':
      return t('wallet.bucket.withdrawal');
    case 'REVERSAL':
      return t('wallet.bucket.withdrawalReversal');
    default:
      return entry.title;
  }
}

export function W1WalletHomeScreen() { return <W9WithdrawScreen asHome />; }

export function WalletActivityOverview() {
  const ui = useUiText();
  const navigation = useNavigation<Nav>();
  useHardwareBackFallback(navigation, 'Earnings');
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const { loading, errorMode, retry } = useFirstOpenSkeleton(420);

  const config = useWalletPrototypeStore((s) => s.config);
  const balances = useWalletPrototypeStore((s) => s.balances);
  const rides = useWalletPrototypeStore((s) => s.rides);
  const ledger = useWalletPrototypeStore((s) => s.ledger);
  const lastUpdatedAt = useWalletPrototypeStore((s) => s.lastUpdatedAt);
  const demoControls = useWalletPrototypeStore((s) => s.demoControls);
  const subscription = useAppStore((s) => s.subscription);
  const subComm = getEffectiveCommissionPct(config.commissionPct, subscription);

  const [period, setPeriod] = useState<WalletChartPeriod>('WEEK');
  const [anchorNow] = useState(() => Date.now());
  const [activityFilter, setActivityFilter] = useState<'ALL' | 'IN' | 'OUT'>('ALL');

  const walletState = deriveWalletState(balances, config, demoControls);
  const netAvailablePaise = computeNetWithdrawablePaise(balances);
  const daysBack = period === 'TODAY' ? 1 : period === 'WEEK' ? 7 : 30;
  const metrics = useMemo(
    () => computePeriodMetrics(rides, ledger, daysBack),
    [rides, ledger, daysBack],
  );
  const todayMetrics = useMemo(() => computePeriodMetrics(rides, ledger, 1), [rides, ledger]);

  const chartData = useMemo(
    () => buildPeriodChartData(rides, period, anchorNow),
    [anchorNow, period, rides],
  );

  const recentEntries = isDemoMode() && demoControls.emptyState
    ? []
    : ledger
        .filter(
          (e) =>
            activityFilter === 'ALL' ||
            (activityFilter === 'IN' ? e.overallDeltaPaise >= 0 : e.overallDeltaPaise < 0),
        )
        .slice(0, 12);
  const showHoldCard = config.holdHours > 0 || balances.onHoldPaise > 0;
  const stateTone =
    walletState.mode === 'NORMAL'
      ? 'online'
      : walletState.mode === 'WARNING'
        ? 'warning'
        : 'danger';

  const updatedMins = Math.max(
    0,
    Math.floor((anchorNow - new Date(lastUpdatedAt || anchorNow).getTime()) / 60000),
  );
  const updatedText =
    updatedMins <= 1
      ? t('wallet.home.updatedJustNow')
      : t('wallet.home.updatedMinutesAgo', { mins: updatedMins });

  const stateReasonText = demoControls.walletFrozen
    ? t('wallet.state.frozenReason')
    : walletState.mode === 'OFFLINE_BLOCKED'
      ? t('wallet.state.offlineBlockedReason')
      : walletState.mode === 'CASH_DISABLED'
        ? t('wallet.state.cashDisabledReason')
        : walletState.mode === 'WARNING'
          ? t('wallet.state.warningReason')
          : t('wallet.state.normalReason');

  return (
    <ScreenContainer
      header={
        <WalletHeader
          title={t('wallet.header.title')}
          onBack={() => safeGoBack(navigation, 'Earnings')}
          onHelpPress={() => navigation.navigate('WalletDisputes')}
          onNotificationsPress={() => navigation.navigate('WalletNotifications')}
        />
      }
    >
      {loading ? (
        <WalletSkeletonList rows={4} />
      ) : errorMode ? (
        <WalletErrorCard onRetry={retry} />
      ) : (
        <View style={{ gap: spacing.md }}>
          {/* Primary Hero Card: Available to withdraw + single primary CTA (+ single Pay Dues when dues > 0) */}
          <Card ink padding={22} style={{ gap: spacing.sm }}>
            <View style={styles.rowBetween}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.bodyStrong, { color: colors.onInkMuted, flexShrink: 1 }]}
              >
                {t('wallet.home.availableToWithdraw')}
              </Text>
              <StatusChip
                label={t(`wallet.state.${walletState.mode}`)}
                tone={stateTone}
                icon={stateTone === 'online' ? 'CheckCircle2' : 'AlertTriangle'}
              />
            </View>
            {subComm.tierBadgeLabel ? (
              <StatusChip
                label={`${t('ride.commission')} ${subComm.effectivePct}% (${subComm.tierBadgeLabel})`}
                tone={
                  subComm.tier === 'silver'
                    ? 'silver'
                    : subComm.tier === 'gold'
                      ? 'gold'
                      : 'diamond'
                }
              />
            ) : null}

            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              adjustsFontSizeToFit
              numberOfLines={1}
              style={[styles.heroBalance, { color: colors.onInk }]}
            >
              {formatPaise(netAvailablePaise)}
            </Text>

            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.onInkMuted }]}
            >
              {updatedText} • {stateReasonText}
            </Text>

            <AppButton
              label={ui("Add bank")}
              variant="secondary"
              icon="Landmark"
              onPress={() => navigation.navigate('WalletAddPayoutMethod', { initialKind: 'BANK' })}
            />
            <View style={styles.ctaRow}>
              <AppButton
                label={t('wallet.home.withdrawCta')}
                accessibilityLabel={t('wallet.home.withdrawCta')}
                variant="primary"
                icon="ArrowUpRight"
                style={{ flex: 1, borderColor: colors.accentHover }}
                onPress={() => navigation.navigate('WalletWithdraw')}
              />
              {balances.duesPaise > 0 ? (
                <AppButton
                  label={t('wallet.home.payDuesCta')}
                  accessibilityLabel={t('wallet.home.payDuesCta')}
                  variant="secondary"
                  icon="Plus"
                  style={{ flex: 1 }}
                  onPress={() =>
                    navigation.navigate('WalletAddMoney', { prefillPaise: balances.duesPaise })
                  }
                />
              ) : null}
            </View>
          </Card>

          {/* KYC / PAN Compliance Notices (shown only when required) */}
          {!demoControls.kycApproved ? (
            <Card tinted style={{ borderWidth: 1, borderColor: colors.danger, gap: spacing.xs }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.bodyStrong, { color: colors.danger }]}
              >
                {t('wallet.home.kycRequiredTitle')}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                {t('wallet.home.kycRequiredBody')}
              </Text>
              <AppButton
                label={t('wallet.home.goToKyc')}
                variant="danger"
                onPress={() =>
                  openAccountDocuments(navigation)
                }
              />
            </Card>
          ) : null}

          {!demoControls.panPresent ? (
            <Card tinted style={{ borderWidth: 1, borderColor: colors.warning, gap: spacing.xs }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.bodyStrong, { color: colors.warning }]}
              >
                {t('wallet.home.panMissingTitle', { rate: config.noPanTdsPct })}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                {t('wallet.home.panMissingBody', {
                  noPan: config.noPanTdsPct,
                  withPan: config.tdsPct,
                })}
              </Text>
            </Card>
          ) : null}

          {/* Two Small Cards: Dues & On hold (On hold shown only if active hold/policy > 0) */}
          <View style={styles.bucketRow}>
            <Card
              onPress={() => navigation.navigate('WalletDuesLimits')}
              accessibilityLabel={`${t('wallet.home.duesCardTitle')} ${formatPaise(balances.duesPaise)}`}
              style={styles.bucketCard}
            >
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.bodyStrong, { color: colors.textPrimary }]}
              >
                {t('wallet.home.duesCardTitle')}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                adjustsFontSizeToFit
                numberOfLines={1}
                style={[
                  typography.title,
                  { color: balances.duesPaise > 0 ? colors.danger : colors.textPrimary },
                ]}
              >
                {formatPaise(balances.duesPaise)}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                {balances.duesPaise > 0
                  ? t('wallet.home.duesActiveDesc')
                  : t('wallet.home.duesNoneDesc')}
              </Text>
            </Card>

            {showHoldCard ? (
              <Card
                onPress={() => navigation.navigate('WalletHistory', { initialBucket: 'ON_HOLD' })}
                accessibilityLabel={`${t('wallet.home.onHoldCardTitle')} ${formatPaise(balances.onHoldPaise)}`}
                style={styles.bucketCard}
              >
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.bodyStrong, { color: colors.textPrimary }]}
                >
                  {t('wallet.home.onHoldCardTitle')}
                </Text>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  adjustsFontSizeToFit
                  numberOfLines={1}
                  style={[typography.title, { color: colors.info }]}
                >
                  {formatPaise(balances.onHoldPaise)}
                </Text>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.caption, { color: colors.textSecondary }]}
                >
                  {t('wallet.home.onHoldDesc', { hours: config.holdHours })}
                </Text>
              </Card>
            ) : null}
          </View>

          {/* Earnings Summary & Policy-Driven Chart */}
          <Card style={{ gap: spacing.sm }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.subtitle, { color: colors.textPrimary }]}
            >
              {t('wallet.home.summaryAndChart')}
            </Text>
            <GlassSegmented
              value={period}
              onChange={setPeriod}
              options={[
                { value: 'TODAY', label: t('common.today') },
                { value: 'WEEK', label: t('common.week') },
                { value: 'MONTH', label: t('common.month') },
              ]}
            />
            <View style={styles.metricsGrid}>
              {[
                {
                  label: t('wallet.home.earned'),
                  val: formatPaise(metrics.earnedPaise),
                  color: colors.textPrimary,
                },
                {
                  label: t('wallet.home.commission'),
                  val: `-${formatPaise(metrics.commissionPaise)}`,
                  color: colors.danger,
                },
                {
                  label: t('wallet.home.gstLabel', { pct: config.gstPct }),
                  val: `-${formatPaise(metrics.gstPaise)}`,
                  color: colors.danger,
                },
                {
                  label: t('wallet.home.tdsLabel'),
                  val: `-${formatPaise(metrics.tdsPaise)}`,
                  color: colors.danger,
                },
                {
                  label: t('wallet.home.withdrawn'),
                  val: formatPaise(metrics.withdrawnPaise),
                  color: colors.info,
                },
                {
                  label: t('wallet.home.netLabel'),
                  val: formatPaise(metrics.netPaise),
                  color: colors.online,
                },
              ].map((m) => (
                <View key={m.label} style={styles.metricCell}>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.caption, { color: colors.textMuted }]}
                  >
                    {m.label}
                  </Text>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.bodyStrong, { color: m.color }]}
                  >
                    {m.val}
                  </Text>
                </View>
              ))}
            </View>
            <EarningsChart data={chartData} />
          </Card>

          {/* Today's Earnings + Recent 3 Transactions */}
          <Card style={{ gap: spacing.xs }}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.subtitle, { color: colors.textPrimary }]}
                >
                  {t('wallet.home.todaySection')}
                </Text>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.caption, { color: colors.textSecondary }]}
                >
                  {t('wallet.home.todayEarnedLabel')}: {formatPaise(todayMetrics.netPaise)}
                </Text>
              </View>
              <AppButton
                label={t('wallet.home.viewAll')}
                variant="ghost"
                accessibilityLabel={t('wallet.home.viewAll')}
                onPress={() => navigation.navigate('WalletHistory')}
              />
            </View>

            <GlassSegmented
              value={activityFilter}
              onChange={setActivityFilter}
              options={[
                { value: 'ALL', label: 'All' },
                { value: 'IN', label: 'Credits' },
                { value: 'OUT', label: 'Debits' },
              ]}
            />
            {recentEntries.length === 0 ? (
              <EmptyState
                icon="Wallet"
                title={t('wallet.home.noActivityTitle')}
                body={t('wallet.home.noActivityBody')}
              />
            ) : (
              recentEntries.map((entry, idx) => (
                <ListRow
                  key={entry.id}
                  title={getFriendlyEntryLabel(entry, t)}
                  subtitle={`${getDateGroupLabel(entry.createdAt)} • ${formatIstTime(entry.createdAt)}`}
                  icon={entry.overallDeltaPaise >= 0 ? 'ArrowDownLeft' : 'ArrowUpRight'}
                  iconTone={entry.overallDeltaPaise >= 0 ? 'online' : 'danger'}
                  hideDivider={idx === recentEntries.length - 1}
                  right={
                    <View style={{ alignItems: 'flex-end', gap: 3 }}>
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                        style={[
                          typography.bodyStrong,
                          { color: entry.overallDeltaPaise >= 0 ? colors.online : colors.danger },
                        ]}
                      >
                        {formatPaise(entry.overallDeltaPaise, { signed: true })}
                      </Text>
                      <WalletStatusChip status={entry.status} />
                    </View>
                  }
                  onPress={() => navigation.navigate('WalletHistory', { entryId: entry.id })}
                />
              ))
            )}
          </Card>
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  heroBalance: {
    fontSize: 40,
    lineHeight: 46,
    fontWeight: '600',
    letterSpacing: -1.0,
    fontVariant: ['tabular-nums'],
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  bucketRow: {
    flexDirection: 'row',
    gap: 10,
  },
  bucketCard: {
    flex: 1,
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricCell: {
    width: '30%',
    minWidth: 92,
    gap: 2,
  },
});