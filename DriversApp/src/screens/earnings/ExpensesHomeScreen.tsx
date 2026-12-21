import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  BottomSheet,
  Card,
  EmptyState,
  Icon,
  InnerTile,
  ListRow,
  ScreenContainer,
  ScreenHeader,
  Skeleton,
  StatusChip,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { EXPENSE_CATEGORY_MAP } from '../../config/expenseCategories';
import { useTheme } from '../../hooks/useTheme';
import {
  pushScreen,
  safeGoBack,
  useHardwareBackFallback,
} from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { ExpenseCategory } from '../../types';
import { earningsPeriod } from '../../utils/earningsPeriod';
import {
  computeExpensePeriodSummary,
  computeMonthExpenseSummary,
  listAvailableExpenseMonths,
} from '../../utils/expenseAnalytics';
import { formatPaise } from '../../utils/format';
import { getIndiaDayKey } from '../../utils/istDate';

type Props = NativeStackScreenProps<EarningsStackParamList, 'ExpensesHome'>;
type ViewMode = 'today' | 'month';

const QUICK_ADD_CATEGORIES: ExpenseCategory[] = [
  'fuel',
  'maintenance',
  'toll',
  'parking',
  'food_tea',
  'other',
];

export function ExpensesHomeScreen({ navigation, route }: Props) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const driver = useAppStore((s) => s.driver);
  const todayEarnings = useAppStore((s) => s.todayEarnings);
  const todayTripsCount = useAppStore((s) => s.todayTripsCount);
  const expenses = useAppStore((s) => s.expenses);
  const expensesLoading = useAppStore((s) => s.expensesLoading);
  const expensesError = useAppStore((s) => s.expensesError);
  const expenseDemoForceEmpty = useAppStore((s) => s.expenseDemoForceEmpty);
  const expenseDemoForceError = useAppStore((s) => s.expenseDemoForceError);
  const retryLoadExpenses = useAppStore((s) => s.retryLoadExpenses);

  const [nowMs] = useState(() => Date.now());
  const todayKey = useMemo(() => getIndiaDayKey(nowMs), [nowMs]);
  const currentMonthKey = useMemo(() => todayKey.slice(0, 7), [todayKey]);

  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(currentMonthKey);
  const [monthSheetOpen, setMonthSheetOpen] = useState(false);

  const fromAccount = Boolean(route.params?.fromAccount);

  const handleBackToOrigin = useCallback(() => {
    if (fromAccount && !navigation.getState().routeNames.some(name => String(name) === 'Account')) {
      const parent = navigation.getParent() as
        | { navigate?: (tab: string, params?: Record<string, unknown>) => void }
        | undefined;
      if (parent && typeof parent.navigate === 'function') {
        parent.navigate('AccountTab', { screen: 'Account', initial: false });
        return true;
      }
    }
    return false;
  }, [fromAccount, navigation]);

  useHardwareBackFallback(navigation, 'Earnings', handleBackToOrigin);

  const onHeaderBack = () => {
    if (handleBackToOrigin()) return;
    safeGoBack(navigation, 'Earnings');
  };

  const visibleExpenses = useMemo(
    () => (expenseDemoForceEmpty ? [] : expenses),
    [expenseDemoForceEmpty, expenses],
  );

  const availableMonths = useMemo(
    () => listAvailableExpenseMonths(visibleExpenses, nowMs, 6),
    [visibleExpenses, nowMs],
  );

  const activeMonthIndex = availableMonths.findIndex((m) => m.monthKey === selectedMonthKey);
  const selectedMonthSummary = useMemo(
    () => computeMonthExpenseSummary(visibleExpenses, selectedMonthKey),
    [visibleExpenses, selectedMonthKey],
  );

  const todaySummary = useMemo(
    () => computeExpensePeriodSummary(visibleExpenses, 'today', nowMs),
    [visibleExpenses, nowMs],
  );

  const periodEarningsPaise = useMemo(() => {
    const hours = driver?.onlineHoursToday ?? 4.5;
    if (viewMode === 'today') {
      return Math.round(earningsPeriod('today', todayEarnings, todayTripsCount, hours).net * 100);
    }
    return Math.round(earningsPeriod('month', todayEarnings, todayTripsCount, hours).net * 100);
  }, [driver?.onlineHoursToday, todayEarnings, todayTripsCount, viewMode]);

  const isCurrentMonth = selectedMonthKey === currentMonthKey;
  const activeSpentPaise =
    viewMode === 'today' ? todaySummary.totalPaise : selectedMonthSummary.totalPaise;
  const activeCount =
    viewMode === 'today' ? todaySummary.count : selectedMonthSummary.count;
  const activeNetPaise = periodEarningsPaise - activeSpentPaise;

  const recentExpenses = useMemo(() => {
    const base =
      viewMode === 'today'
        ? visibleExpenses.filter((e) => e.dateKey === todayKey)
        : selectedMonthSummary.items;
    return [...base]
      .sort((a, b) =>
        b.dateKey !== a.dateKey
          ? b.dateKey.localeCompare(a.dateKey)
          : b.createdAt.localeCompare(a.createdAt),
      )
      .slice(0, 5);
  }, [selectedMonthSummary.items, todayKey, viewMode, visibleExpenses]);

  const stepMonth = (delta: 1 | -1) => {
    if (activeMonthIndex < 0) return;
    // availableMonths is sorted descending (0 = newest)
    const nextIdx = activeMonthIndex - delta;
    if (nextIdx >= 0 && nextIdx < availableMonths.length) {
      setSelectedMonthKey(availableMonths[nextIdx].monthKey);
    }
  };

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t('expenses.title')}
          onBack={onHeaderBack}
          right={
            <AppButton
              label={t('expenses.historyBtn')}
              variant="secondary"
              icon="Clock"
              onPress={() => pushScreen(navigation, 'ExpenseHistory')}
              style={{ minHeight: 40, paddingHorizontal: 12 }}
            />
          }
        />
      }
    >
      {expensesLoading ? (
        <View style={{ gap: spacing.sm }}>
          <Skeleton height={116} />
          <Skeleton height={120} />
          <Skeleton height={140} />
        </View>
      ) : expenseDemoForceError || expensesError ? (
        <EmptyState
          icon="AlertTriangle"
          title={t('expenses.errorTitle')}
          body={expensesError ?? t('expenses.errorBody')}
          actionLabel={t('common.retry')}
          onAction={retryLoadExpenses}
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          {/* Today | Month Segmented Switch */}
          <GlassSegmented
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'today', label: t('common.today') },
              { value: 'month', label: t('common.month') },
            ]}
          />

          {/* Month Filter Bar + Quick Preview (shown in Month mode) */}
          {viewMode === 'month' ? (
            <View style={styles.monthFilterRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('expenses.prevMonth')}
                disabled={activeMonthIndex < 0 || activeMonthIndex >= availableMonths.length - 1}
                onPress={() => stepMonth(-1)}
                style={[
                  styles.monthNavBtn,
                  {
                    minWidth: layout.hitTargetMin,
                    minHeight: 44,
                    borderRadius: radii.md,
                    backgroundColor: colors.glassTile,
                    borderColor: colors.glassBorder,
                    opacity:
                      activeMonthIndex < 0 || activeMonthIndex >= availableMonths.length - 1
                        ? 0.4
                        : 1,
                  },
                ]}
              >
                <Icon name="ChevronLeft" size={18} color={colors.textPrimary} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('expenses.filterMonthBtn')}
                onPress={() => setMonthSheetOpen(true)}
                style={[
                  styles.monthPickerBtn,
                  {
                    minHeight: 44,
                    borderRadius: radii.md,
                    backgroundColor: colors.primarySoft,
                    borderColor: colors.primary,
                  },
                ]}
              >
                <Icon name="Calendar" size={16} color={colors.primary} />
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.bodyStrong, { color: colors.primary }]}
                >
                  {selectedMonthSummary.label}
                </Text>
                <Icon name="ChevronDown" size={16} color={colors.primary} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('expenses.nextMonth')}
                disabled={activeMonthIndex <= 0}
                onPress={() => stepMonth(1)}
                style={[
                  styles.monthNavBtn,
                  {
                    minWidth: layout.hitTargetMin,
                    minHeight: 44,
                    borderRadius: radii.md,
                    backgroundColor: colors.glassTile,
                    borderColor: colors.glassBorder,
                    opacity: activeMonthIndex <= 0 ? 0.4 : 1,
                  },
                ]}
              >
                <Icon name="ChevronRight" size={18} color={colors.textPrimary} />
              </Pressable>
            </View>
          ) : null}

          {/* (a) Today / Selected Month Expense Hero + Add CTA */}
          <Card hero style={{ alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg }}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
              {viewMode === 'today'
                ? t('expenses.todayTotal')
                : isCurrentMonth
                  ? t('expenses.thisMonthTotal')
                  : t('expenses.monthPreviewLabel', { month: selectedMonthSummary.label })}
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.heroNumber, { color: colors.textPrimary }]}>
              {formatPaise(activeSpentPaise)}
            </Text>
            <StatusChip
              label={t('expenses.entriesCount', { count: activeCount })}
              tone="info"
            />
            <AppButton
              label={t('expenses.addCta')}
              variant="primary"
              icon="Plus"
              onPress={() => pushScreen(navigation, 'AddExpense')}
              style={{ marginTop: spacing.xs, alignSelf: 'stretch' }}
            />
          </Card>

          {/* (b) Earnings vs Expense / Net Card */}
          {viewMode === 'today' || isCurrentMonth ? (
            <Card style={{ gap: spacing.sm }}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.sectionTitle, { color: colors.textPrimary }]}>
                {viewMode === 'today'
                  ? t('expenses.todayEarnedVsSpentTitle')
                  : t('expenses.earnedVsSpentTitle')}
              </Text>
              <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                <InnerTile padding={10} style={{ flex: 1 }}>
                  <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
                    {t('expenses.earnedLabel')}
                  </Text>
                  <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                    {formatPaise(periodEarningsPaise)}
                  </Text>
                </InnerTile>
                <InnerTile padding={10} style={{ flex: 1 }}>
                  <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
                    {t('expenses.spentLabel')}
                  </Text>
                  <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.danger }]}>
                    {formatPaise(activeSpentPaise)}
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
                      { color: activeNetPaise >= 0 ? colors.online : colors.danger },
                    ]}
                  >
                    {formatPaise(activeNetPaise)}
                  </Text>
                </InnerTile>
              </View>
            </Card>
          ) : null}

          {/* (c) Quick-Add 6 Category Buttons */}
          <Card style={{ gap: spacing.sm }}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.sectionTitle, { color: colors.textPrimary }]}>
              {t('expenses.quickAddTitle')}
            </Text>
            <View style={styles.quickGrid}>
              {QUICK_ADD_CATEGORIES.map((catId) => {
                const meta = EXPENSE_CATEGORY_MAP[catId];
                return (
                  <Pressable
                    key={catId}
                    accessibilityRole="button"
                    accessibilityLabel={t(meta.labelKey)}
                    onPress={() => pushScreen(navigation, 'AddExpense', { presetCategory: catId })}
                    style={[
                      styles.quickBtn,
                      {
                        minHeight: layout.hitTargetMin,
                        borderRadius: radii.md,
                        backgroundColor: colors.glassTile,
                        borderColor: colors.glassBorder,
                      },
                    ]}
                  >
                    <Icon name={meta.icon} size={18} color={colors[meta.colorKey]} />
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                      numberOfLines={1}
                      style={[typography.caption, { color: colors.textPrimary, fontWeight: '700' }]}
                    >
                      {t(meta.labelKey)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          {/* (d) Last 5 Expenses + View All */}
          {recentExpenses.length === 0 ? (
            <EmptyState
              icon="Receipt"
              title={t('expenses.emptyTitle')}
              body={t('expenses.emptyBody')}
              actionLabel={t('expenses.addCta')}
              onAction={() => pushScreen(navigation, 'AddExpense')}
            />
          ) : (
            <Card style={{ gap: spacing.xs }}>
              <View style={styles.sectionHeader}>
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.sectionTitle, { color: colors.textPrimary }]}>
                  {t('expenses.recentTitle')}
                </Text>
                <AppButton
                  label={t('common.viewAll')}
                  variant="ghost"
                  onPress={() => pushScreen(navigation, 'ExpenseHistory')}
                />
              </View>
              {recentExpenses.map((exp, idx) => {
                const meta = EXPENSE_CATEGORY_MAP[exp.category];
                return (
                  <ListRow
                    key={exp.id}
                    title={t(meta.labelKey)}
                    subtitle={`${exp.dateKey}${exp.note ? ` • ${exp.note}` : ''}`}
                    icon={meta.icon}
                    hideDivider={idx === recentExpenses.length - 1}
                    right={
                      <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                        {formatPaise(exp.amountPaise)}
                      </Text>
                    }
                    onPress={() => pushScreen(navigation, 'ExpenseDetail', { expenseId: exp.id })}
                  />
                );
              })}
            </Card>
          )}
        </View>
      )}

      {/* Month Filter & Preview Bottom Sheet */}
      <BottomSheet visible={monthSheetOpen} onClose={() => setMonthSheetOpen(false)}>
        <View style={{ gap: spacing.xs }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.title, { color: colors.textPrimary, marginBottom: 4 }]}>
            {t('expenses.filterMonthTitle')}
          </Text>
          {availableMonths.map((item, idx) => {
            const selected = item.monthKey === selectedMonthKey;
            return (
              <ListRow
                key={item.monthKey}
                title={item.label}
                subtitle={t('expenses.entriesCount', { count: item.count })}
                icon={selected ? 'CheckCircle2' : 'Calendar'}
                iconTone={selected ? 'primary' : 'neutral'}
                hideDivider={idx === availableMonths.length - 1}
                right={
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[
                      typography.bodyStrong,
                      { color: selected ? colors.primary : colors.textPrimary },
                    ]}
                  >
                    {formatPaise(item.totalPaise)}
                  </Text>
                }
                onPress={() => {
                  setSelectedMonthKey(item.monthKey);
                  setMonthSheetOpen(false);
                }}
              />
            );
          })}
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  monthFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  monthNavBtn: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthPickerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickBtn: {
    width: '31%',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    gap: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});