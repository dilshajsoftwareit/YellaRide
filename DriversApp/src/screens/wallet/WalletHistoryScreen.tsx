import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  BottomSheet,
  Card,
  EmptyState,
  ListRow,
  ScreenContainer,
  StepTimeline,
  TextField,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { WalletHeader } from '../../components/wallet/WalletHeader';
import {
  useFirstOpenSkeleton,
  WalletSkeletonList,
} from '../../components/wallet/WalletLoadingAndError';
import { WalletStatusChip } from '../../components/wallet/WalletStatusChip';
import { useTheme } from '../../hooks/useTheme';
import { LedgerEntry } from '../../mock/wallet/types';
import { safeGoBack } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatPaise } from '../../utils/format';
import { formatIstDateTime, formatIstTime } from '../../utils/istDate';
import {
  buildReceiptShareText,
  exportOrShareContent,
} from '../../utils/statementExporter';
import { getDateGroupLabel } from '../../utils/walletCalculator';
import {
  buildUnifiedHistoryItems,
  filterWalletHistoryItems,
  HistoryTab,
  UnifiedHistoryItem,
} from '../../utils/walletUxHelpers';

export { buildUnifiedHistoryItems, filterWalletHistoryItems };
export type { HistoryTab, UnifiedHistoryItem };

type Nav = NativeStackNavigationProp<EarningsStackParamList, 'WalletHistory'>;
type Route = RouteProp<EarningsStackParamList, 'WalletHistory'>;

export function WalletHistoryScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const showToast = useAppStore((s) => s.showToast);
  const { loading } = useFirstOpenSkeleton(380);

  const ledger = useWalletPrototypeStore((s) => s.ledger);
  const transactions = useWalletPrototypeStore((s) => s.transactions);
  const rides = useWalletPrototypeStore((s) => s.rides);
  const emptyState = useWalletPrototypeStore((s) => s.demoControls.emptyState);

  const [tab, setTab] = useState<HistoryTab>(route.params?.initialTab ?? 'ALL');
  const [bucketFilter, setBucketFilter] = useState<string>(route.params?.initialBucket ?? 'ALL');
  const [search, setSearch] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateDays, setDateDays] = useState<number>(0);
  const [minRupees, setMinRupees] = useState('');
  const [limit, setLimit] = useState(15);
  const [anchorNow] = useState(() => Date.now());

  const allItems = useMemo(
    () =>
      emptyState
        ? []
        : buildUnifiedHistoryItems(ledger, transactions, rides, {
            onlineMode: t('wallet.history.onlineMode'),
            cashMode: t('wallet.history.cashMode'),
          }),
    [emptyState, ledger, rides, t, transactions],
  );

  const [selectedItem, setSelectedItem] = useState<UnifiedHistoryItem | null>(() => {
    const targetEntryId = route.params?.entryId;
    if (!targetEntryId) return null;
    return (
      allItems.find(
        (i) => i.id === targetEntryId || i.ledgerEntry?.id === targetEntryId,
      ) ?? null
    );
  });

  const filtered = useMemo(
    () =>
      filterWalletHistoryItems(allItems, {
        tab,
        statusFilter,
        bucketFilter,
        dateDays,
        minRupees,
        search,
        anchorNowMs: anchorNow,
      }),
    [allItems, anchorNow, bucketFilter, dateDays, minRupees, search, statusFilter, tab],
  );

  const pinnedPending = useMemo(
    () => filtered.filter((item) => item.status === 'PENDING' || item.status === 'PROCESSING'),
    [filtered],
  );
  const regular = useMemo(
    () =>
      filtered
        .filter((item) => item.status !== 'PENDING' && item.status !== 'PROCESSING')
        .slice(0, limit),
    [filtered, limit],
  );

  const grouped = useMemo(() => {
    const map: Record<string, UnifiedHistoryItem[]> = {};
    regular.forEach((item) => {
      const label = getDateGroupLabel(item.createdAt);
      map[label] = [...(map[label] ?? []), item];
    });
    return Object.entries(map);
  }, [regular]);

  const bucketFriendlyLabel = (bucket?: LedgerEntry['bucket']) => {
    if (!bucket) return t('wallet.bucket.ALL');
    return t(`wallet.bucket.${bucket}`);
  };

  const renderRow = (item: UnifiedHistoryItem, isLast: boolean) => {
    const isCredit = item.signedAmountPaise >= 0;
    const isDebitDanger = item.status === 'FAILED' || item.signedAmountPaise < 0;
    return (
      <ListRow
        key={item.id}
        title={item.title}
        subtitle={`${getDateGroupLabel(item.createdAt)} • ${formatIstTime(item.createdAt)} • ${item.reference}`}
        icon={isCredit ? 'ArrowDownLeft' : 'ArrowUpRight'}
        iconTone={item.status === 'FAILED' ? 'danger' : isCredit ? 'online' : 'primary'}
        hideDivider={isLast}
        accessibilityLabel={`${item.title} ${formatPaise(item.signedAmountPaise, { signed: true })}`}
        right={
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[
                typography.bodyStrong,
                { color: isDebitDanger && !isCredit ? colors.danger : isCredit ? colors.online : colors.textPrimary },
              ]}
            >
              {formatPaise(item.signedAmountPaise, { signed: true })}
            </Text>
            <WalletStatusChip status={item.status} />
          </View>
        }
        onPress={() => setSelectedItem(item)}
      />
    );
  };

  const handleShareReceipt = async (item: UnifiedHistoryItem) => {
    const text = item.ledgerEntry
      ? buildReceiptShareText(item.ledgerEntry)
      : `${item.title}\n${formatPaise(item.signedAmountPaise, { signed: true })}\n${item.reference}\n${formatIstDateTime(item.createdAt)}`;
    const res = await exportOrShareContent({
      filename: `Receipt_${item.reference}.txt`,
      content: text,
      title: t('wallet.history.detailTitle'),
    });
    if (res.ok) {
      showToast(t('wallet.history.receiptShared', { ref: item.reference }), 'success');
    } else if (res.cancelled) {
      showToast(t('wallet.history.receiptShareCancelled'), 'info');
    } else if (res.error) {
      showToast(res.error, 'danger');
    }
  };

  const selectedEntry = selectedItem?.ledgerEntry;
  const selectedBreakdown =
    selectedEntry?.breakdown ??
    (selectedItem?.rideRecord
      ? {
          farePaise: selectedItem.rideRecord.farePaise,
          commissionPct: selectedItem.rideRecord.commissionPct,
          commissionPaise: selectedItem.rideRecord.commissionPaise,
          gstPct: selectedItem.rideRecord.gstPct,
          gstPaise: selectedItem.rideRecord.gstPaise,
          tdsPct: selectedItem.rideRecord.tdsPct,
          tdsPaise: selectedItem.rideRecord.tdsPaise,
          netPaise:
            selectedItem.rideRecord.farePaise -
            selectedItem.rideRecord.commissionPaise -
            selectedItem.rideRecord.gstPaise -
            selectedItem.rideRecord.tdsPaise,
        }
      : undefined);

  return (
    <ScreenContainer
      header={
        <WalletHeader
          title={t('wallet.history.title')}
          subtitle={t('wallet.history.subtitle', { count: filtered.length })}
          onBack={() => safeGoBack(navigation, 'WalletHome')}
          onHelpPress={() => navigation.navigate('WalletDisputes')}
          onNotificationsPress={() => navigation.navigate('WalletNotifications')}
        />
      }
    >
      <View style={{ gap: spacing.sm, marginBottom: spacing.md }}>
        <GlassSegmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'ALL', label: t('wallet.history.tabAll') },
            { value: 'EARNINGS', label: t('wallet.history.tabEarnings') },
            { value: 'PAYMENTS', label: t('wallet.history.tabPayments') },
            { value: 'WITHDRAWALS', label: t('wallet.history.tabWithdrawals') },
          ]}
        />

        <Card style={{ gap: spacing.xs }}>
          <TextField
            label={t('wallet.history.searchLabel')}
            placeholder={t('wallet.history.searchPlaceholder')}
            leftIcon="Search"
            value={search}
            onChangeText={setSearch}
          />
          <AppButton
            label={t('wallet.history.filtersButton')}
            variant="secondary"
            icon="Settings"
            onPress={() => setFilterOpen(true)}
          />
        </Card>
      </View>

      {loading ? (
        <WalletSkeletonList rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="Wallet"
          title={t('wallet.history.emptyTitle')}
          body={t('wallet.history.emptyBody')}
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          {pinnedPending.length > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.warning, fontWeight: '700' }]}
              >
                {t('wallet.history.pendingHeading', { count: pinnedPending.length })}
              </Text>
              <Card tinted style={{ borderWidth: 1, borderColor: colors.warning }}>
                {pinnedPending.map((item, idx) => renderRow(item, idx === pinnedPending.length - 1))}
              </Card>
            </View>
          ) : null}

          {grouped.map(([day, dayItems]) => (
            <View key={day} style={{ gap: spacing.xs }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textMuted, fontWeight: '700' }]}
              >
                {day}
              </Text>
              <Card>
                {dayItems.map((item, idx) => renderRow(item, idx === dayItems.length - 1))}
              </Card>
            </View>
          ))}

          {limit < filtered.length - pinnedPending.length ? (
            <AppButton
              label={t('wallet.history.loadMore', {
                count: Math.max(0, filtered.length - pinnedPending.length - limit),
              })}
              variant="secondary"
              onPress={() => setLimit((n) => n + 15)}
            />
          ) : null}
        </View>
      )}

      {/* Filter Sheet */}
      <BottomSheet visible={filterOpen} onClose={() => setFilterOpen(false)}>
        <View style={{ gap: spacing.sm }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.textPrimary }]}
          >
            {t('wallet.history.filterSheetTitle')}
          </Text>

          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}
          >
            {t('wallet.history.dateRangeLabel')}
          </Text>
          <View style={styles.chipRow}>
            {[
              { days: 0, label: t('wallet.history.allTime') },
              { days: 7, label: t('wallet.history.last7Days') },
              { days: 30, label: t('wallet.history.last30Days') },
            ].map((d) => {
              const selected = dateDays === d.days;
              return (
                <Pressable
                  key={d.label}
                  accessibilityRole="radio"
                  accessibilityLabel={d.label}
                  accessibilityState={{ selected }}
                  onPress={() => setDateDays(d.days)}
                  style={[
                    styles.chip,
                    {
                      borderRadius: radii.pill,
                      borderColor: selected ? colors.primary : colors.glassBorder,
                      backgroundColor: selected ? colors.primarySoft : colors.glassTile,
                    },
                  ]}
                >
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[
                      typography.caption,
                      { color: selected ? colors.primary : colors.textPrimary, fontWeight: '700' },
                    ]}
                  >
                    {d.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}
          >
            {t('wallet.history.statusLabel')}
          </Text>
          <View style={styles.chipRow}>
            {(['ALL', 'PENDING', 'PROCESSING', 'SUCCESS', 'FAILED', 'REVERSED', 'EXPIRED'] as const).map(
              (st) => {
                const selected = statusFilter === st;
                const label = st === 'ALL' ? t('common.all') : t(`wallet.status.${st}`);
                return (
                  <Pressable
                    key={st}
                    accessibilityRole="radio"
                    accessibilityLabel={label}
                    accessibilityState={{ selected }}
                    onPress={() => setStatusFilter(st)}
                    style={[
                      styles.chip,
                      {
                        borderRadius: radii.pill,
                        borderColor: selected ? colors.primary : colors.glassBorder,
                        backgroundColor: selected ? colors.primarySoft : colors.glassTile,
                      },
                    ]}
                  >
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                      style={[
                        typography.caption,
                        { color: selected ? colors.primary : colors.textPrimary, fontWeight: '700' },
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              },
            )}
          </View>

          <TextField
            label={t('wallet.history.minAmountLabel')}
            placeholder="0"
            keyboardType="number-pad"
            value={minRupees}
            onChangeText={(v) => setMinRupees(v.replace(/\D/g, ''))}
          />

          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
            <AppButton
              label={t('wallet.history.resetFilters')}
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => {
                setDateDays(0);
                setStatusFilter('ALL');
                setBucketFilter('ALL');
                setMinRupees('');
                setFilterOpen(false);
              }}
            />
            <AppButton
              label={t('wallet.history.applyFilters')}
              variant="primary"
              style={{ flex: 1 }}
              onPress={() => setFilterOpen(false)}
            />
          </View>
        </View>
      </BottomSheet>

      {/* In-Item Detail Sheet (replaces standalone W5 screen) */}
      <BottomSheet visible={selectedItem !== null} onClose={() => setSelectedItem(null)}>
        {selectedItem ? (
          <View style={{ gap: spacing.sm }}>
            <View style={{ alignItems: 'center', gap: spacing.xs }}>
              <WalletStatusChip status={selectedItem.status} />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[
                  typography.largeNumber,
                  { color: selectedItem.signedAmountPaise >= 0 ? colors.online : colors.danger },
                ]}
              >
                {formatPaise(selectedItem.signedAmountPaise, { signed: true })}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
              >
                {selectedItem.title}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
              >
                {formatIstDateTime(selectedItem.createdAt)} • {selectedItem.reference}
              </Text>
            </View>

            <Card tinted>
              <ListRow
                title={t('wallet.history.categoryRow')}
                subtitle={bucketFriendlyLabel(selectedItem.bucket)}
                icon="Wallet"
              />
              {selectedEntry ? (
                <ListRow
                  title={t('wallet.history.balanceAfterRow')}
                  subtitle={formatPaise(selectedEntry.bucketBalanceAfterPaise)}
                  icon="TrendingUp"
                />
              ) : null}
              <ListRow
                title={t('wallet.history.referenceRow')}
                subtitle={selectedItem.reference}
                icon="KeyRound"
                hideDivider
              />
            </Card>

            {selectedBreakdown ? (
              <Card tinted style={{ gap: 2 }}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.subtitle, { color: colors.textPrimary }]}
                >
                  {t('wallet.history.fareSplitTitle')}
                </Text>
                <ListRow
                  title={t('wallet.history.grossFare')}
                  right={<Text style={typography.bodyStrong}>{formatPaise(selectedBreakdown.farePaise)}</Text>}
                />
                <ListRow
                  title={t('wallet.history.commissionRow', { pct: selectedBreakdown.commissionPct })}
                  right={
                    <Text style={[typography.bodyStrong, { color: colors.danger }]}>
                      -{formatPaise(selectedBreakdown.commissionPaise)}
                    </Text>
                  }
                />
                <ListRow
                  title={t('wallet.history.gstRow', { pct: selectedBreakdown.gstPct })}
                  right={
                    <Text style={[typography.bodyStrong, { color: colors.danger }]}>
                      -{formatPaise(selectedBreakdown.gstPaise)}
                    </Text>
                  }
                />
                <ListRow
                  title={t('wallet.history.tdsRow', { pct: selectedBreakdown.tdsPct })}
                  right={
                    <Text style={[typography.bodyStrong, { color: colors.danger }]}>
                      -{formatPaise(selectedBreakdown.tdsPaise)}
                    </Text>
                  }
                />
                <ListRow
                  title={
                    selectedItem.signedAmountPaise >= 0
                      ? t('wallet.history.netCredited')
                      : t('wallet.history.walletDebit')
                  }
                  hideDivider
                  right={
                    <Text style={[typography.title, { color: colors.online }]}>
                      {formatPaise(selectedBreakdown.netPaise)}
                    </Text>
                  }
                />
              </Card>
            ) : null}

            {selectedEntry && selectedEntry.timeline.length > 0 ? (
              <Card>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.subtitle, { color: colors.textPrimary, marginBottom: spacing.xs }]}
                >
                  {t('wallet.history.timelineTitle')}
                </Text>
                <StepTimeline
                  steps={selectedEntry.timeline.map((step) => ({
                    label: step.label,
                    time: formatIstDateTime(step.timestamp),
                    state: step.state,
                  }))}
                />
              </Card>
            ) : null}

            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              <AppButton
                label={t('wallet.history.copyRef')}
                variant="secondary"
                icon="Copy"
                style={{ flex: 1 }}
                onPress={() =>
                  showToast(t('wallet.history.refCopied', { ref: selectedItem.reference }), 'info')
                }
              />
              <AppButton
                label={t('wallet.history.shareReceipt')}
                variant="secondary"
                icon="Share2"
                style={{ flex: 1 }}
                onPress={() => void handleShareReceipt(selectedItem)}
              />
            </View>

            {selectedItem.withdrawalId ? (
              <AppButton
                label={t('wallet.history.trackWithdrawal')}
                variant="primary"
                icon="ArrowUpRight"
                onPress={() => {
                  const wId = selectedItem.withdrawalId!;
                  setSelectedItem(null);
                  navigation.navigate('WalletWithdrawalTracker', { withdrawalId: wId });
                }}
              />
            ) : null}

            <AppButton
              label={t('wallet.history.reportIssue')}
              variant="danger"
              icon="HelpCircle"
              onPress={() => {
                const entryId = selectedEntry?.id;
                const ref = selectedItem.reference;
                const reason = selectedItem.suggestedDisputeReason;
                setSelectedItem(null);
                navigation.navigate('WalletDisputes', {
                  entryId,
                  reference: ref,
                  category: reason,
                  openNew: true,
                });
              }}
            />
          </View>
        ) : null}
      </BottomSheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
