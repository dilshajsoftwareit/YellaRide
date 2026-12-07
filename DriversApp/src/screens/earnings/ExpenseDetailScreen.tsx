import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Text, View } from 'react-native';

import {
  AppButton,
  BottomSheet,
  Card,
  EmptyState,
  IconBadge,
  ListRow,
  ScreenContainer,
  ScreenHeader,
  StatusChip,
} from '../../components';
import { EXPENSE_CATEGORY_MAP } from '../../config/expenseCategories';
import { useTheme } from '../../hooks/useTheme';
import { pushScreen, safeGoBack, useHardwareBackFallback } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatPaise } from '../../utils/format';

type Props = NativeStackScreenProps<EarningsStackParamList, 'ExpenseDetail'>;

export function ExpenseDetailScreen({ navigation, route }: Props) {
  const { expenseId } = route.params;
  useHardwareBackFallback(navigation, 'ExpenseHistory');
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const expenses = useAppStore((s) => s.expenses);
  const deleteExpense = useAppStore((s) => s.deleteExpense);
  const showToast = useAppStore((s) => s.showToast);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const expense = expenses.find((e) => e.id === expenseId);
  if (!expense) {
    return (
      <ScreenContainer
        header={<ScreenHeader title={t('expenses.detailTitle')} onBack={() => safeGoBack(navigation, 'ExpenseHistory')} />}
      >
        <EmptyState
          icon="Receipt"
          title={t('expenses.notFoundTitle')}
          body={t('expenses.notFoundBody')}
        />
      </ScreenContainer>
    );
  }

  const meta = EXPENSE_CATEGORY_MAP[expense.category];

  return (
    <ScreenContainer
      header={<ScreenHeader title={t('expenses.detailTitle')} onBack={() => safeGoBack(navigation, 'ExpenseHistory')} />}
      footer={
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <AppButton
            label={t('common.edit')}
            variant="secondary"
            icon="FileText"
            style={{ flex: 1 }}
            onPress={() => pushScreen(navigation, 'AddExpense', { expenseId: expense.id })}
          />
          <AppButton
            label={t('common.delete')}
            variant="danger"
            icon="Trash2"
            style={{ flex: 1 }}
            onPress={() => setConfirmDeleteOpen(true)}
          />
        </View>
      }
    >
      <Card hero style={{ alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg, marginBottom: spacing.md }}>
        <IconBadge icon={meta.icon} tone="primary" size={56} />
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.largeNumber, { color: colors.textPrimary }]}>
          {formatPaise(expense.amountPaise)}
        </Text>
        <StatusChip label={t(meta.labelKey)} tone="info" icon={meta.icon} />
      </Card>

      <Card style={{ marginBottom: spacing.md }}>
        <ListRow title={t('expenses.dateLabel')} right={<Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{expense.dateKey}</Text>} />
        <ListRow title={t('expenses.paymentModeLabel')} right={<Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{expense.paymentMode.toUpperCase()}</Text>} />
        <ListRow title={t('expenses.recurringLabel')} right={<Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{t(`expenses.recurrence.${expense.recurring}`)}</Text>} />
        <ListRow title={t('expenses.vehicleLabel')} hideDivider={!expense.note} right={<Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{expense.vehicleType.toUpperCase()}</Text>} />
        {expense.note ? (
          <ListRow title={t('expenses.noteLabel')} subtitle={expense.note} hideDivider />
        ) : null}
      </Card>

      {expense.receiptUri ? (
        <Card style={{ gap: spacing.xs }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
            {t('expenses.receiptLabel')}
          </Text>
          <Image
            source={{ uri: expense.receiptUri }}
            style={{ width: '100%', height: 220, borderRadius: radii.md }}
            resizeMode="cover"
          />
        </Card>
      ) : null}

      <BottomSheet visible={confirmDeleteOpen} onClose={() => setConfirmDeleteOpen(false)}>
        <View style={{ gap: spacing.sm }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}>
            {t('expenses.deleteConfirmTitle')}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}>
            {t('expenses.deleteConfirmBody')}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <AppButton
              label={t('common.cancel')}
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => setConfirmDeleteOpen(false)}
            />
            <AppButton
              label={t('common.delete')}
              variant="danger"
              style={{ flex: 1 }}
              onPress={() => {
                setConfirmDeleteOpen(false);
                deleteExpense(expense.id);
                showToast(t('expenses.deletedToast'), 'info');
                safeGoBack(navigation, 'ExpenseHistory');
              }}
            />
          </View>
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
}
