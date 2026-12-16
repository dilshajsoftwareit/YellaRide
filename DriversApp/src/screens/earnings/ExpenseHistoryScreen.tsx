import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import {
  BottomSheet,
  Card,
  EmptyState,
  Icon,
  ListRow,
  ScreenContainer,
  ScreenHeader,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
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
import { DriverExpense } from '../../types';
import {
  ExpenseDateGroup,
  groupExpensesByDate,
  listAvailableExpenseMonths,
} from '../../utils/expenseAnalytics';
import { formatPaise } from '../../utils/format';
import { getIndiaDayKey } from '../../utils/istDate';
import { addIndiaDays } from '../../utils/streak';

type Props = NativeStackScreenProps<EarningsStackParamList, 'ExpenseHistory'>;

export function ExpenseHistoryScreen({ navigation }: Props) {
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();

  useHardwareBackFallback(navigation, 'ExpensesHome');

  const expenses = useAppStore((s) => s.expenses);
  const [nowMs] = useState(() => Date.now());
  const todayKey = useMemo(() => getIndiaDayKey(nowMs), [nowMs]);
  const yesterdayKey = useMemo(() => addIndiaDays(todayKey, -1), [todayKey]);

  const [selectedMonthKey, setSelectedMonthKey] = useState<string>('all');
  const [monthSheetOpen, setMonthSheetOpen] = useState(false);

  const availableMonths = useMemo(
    () => listAvailableExpenseMonths(expenses, nowMs, 6),
    [expenses, nowMs],
  );

  const filteredExpenses = useMemo(
    () =>
      selectedMonthKey === 'all'
        ? expenses
        : expenses.filter((e) => e.dateKey.startsWith(selectedMonthKey)),
    [expenses, selectedMonthKey],
  );

  const dateGroups = useMemo(
    () => groupExpensesByDate(filteredExpenses),
    [filteredExpenses],
  );

  const activeMonthLabel =
    selectedMonthKey === 'all'
      ? t('expenses.allMonths')
      : availableMonths.find((m) => m.monthKey === selectedMonthKey)?.label ?? selectedMonthKey;

  const renderGroup = useCallback(
    ({ item: group }: { item: ExpenseDateGroup }) => {
      const dateLabel =
        group.dateKey === todayKey
          ? t('common.today')
          : group.dateKey === yesterdayKey
            ? t('expenses.yesterday')
            : group.dateKey;

      return (
        <Card style={{ marginBottom: spacing.sm, gap: spacing.xs }}>
          <View style={styles.dateHeader}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.subtitle, { color: colors.textPrimary }]}>
              {dateLabel}
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.primary }]}>
              {formatPaise(group.totalPaise)}
            </Text>
          </View>

          {group.items.map((exp: DriverExpense, idx: number) => {
            const meta = EXPENSE_CATEGORY_MAP[exp.category];
            return (
              <ListRow
                key={exp.id}
                title={t(meta.labelKey)}
                subtitle={exp.note ? `${exp.note} • ${exp.paymentMode.toUpperCase()}` : exp.paymentMode.toUpperCase()}
                icon={meta.icon}
                hideDivider={idx === group.items.length - 1}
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
      );
    },
    [colors, navigation, spacing.sm, spacing.xs, t, todayKey, typography, yesterdayKey],
  );

  return (
    <ScreenContainer
      scroll={false}
      header={
        <ScreenHeader
          title={t('expenses.historyTitle')}
          onBack={() => safeGoBack(navigation, 'ExpensesHome')}
        />
      }
    >
      <FlatList
        data={dateGroups}
        keyExtractor={(g) => g.dateKey}
        renderItem={renderGroup}
        contentContainerStyle={{ paddingBottom: spacing.lg }}
        ListHeaderComponent={
          <View style={{ marginBottom: spacing.sm }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('expenses.filterMonthBtn')}
              onPress={() => setMonthSheetOpen(true)}
              style={[
                styles.filterBtn,
                {
                  minHeight: 44,
                  borderRadius: radii.md,
                  backgroundColor: colors.glassTile,
                  borderColor: colors.glassBorder,
                },
              ]}
            >
              <Icon name="Calendar" size={16} color={colors.primary} />
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                {activeMonthLabel}
              </Text>
              <Icon name="ChevronDown" size={16} color={colors.textSecondary} />
            </Pressable>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="Receipt"
            title={t('expenses.emptyTitle')}
            body={t('expenses.emptyBody')}
            actionLabel={t('expenses.addCta')}
            onAction={() => pushScreen(navigation, 'AddExpense')}
          />
        }
      />

      <BottomSheet visible={monthSheetOpen} onClose={() => setMonthSheetOpen(false)}>
        <View style={{ gap: spacing.xs }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.title, { color: colors.textPrimary, marginBottom: 4 }]}>
            {t('expenses.filterMonthTitle')}
          </Text>
          <ListRow
            title={t('expenses.allMonths')}
            subtitle={t('expenses.entriesCount', { count: expenses.length })}
            icon={selectedMonthKey === 'all' ? 'CheckCircle2' : 'Calendar'}
            iconTone={selectedMonthKey === 'all' ? 'primary' : 'neutral'}
            onPress={() => {
              setSelectedMonthKey('all');
              setMonthSheetOpen(false);
            }}
          />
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
                  <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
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
  dateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignSelf: 'flex-start',
  },
});