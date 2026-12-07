import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  AppButton,
  Card,
  Icon,
  ScreenContainer,
  ScreenHeader,
  TextField,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { EXPENSE_CATEGORIES } from '../../config/expenseCategories';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack, useHardwareBackFallback } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import {
  ExpenseCategory,
  ExpensePaymentMode,
  ExpenseRecurrence,
} from '../../types';
import { validateExpenseInput } from '../../utils/expenseAnalytics';
import { getIndiaDayKey } from '../../utils/istDate';
import { addIndiaDays } from '../../utils/streak';
import { rupeesInputToPaise, sanitizeRupeeInput } from '../../utils/walletCalculator';

type Props = NativeStackScreenProps<EarningsStackParamList, 'AddExpense'>;

const PRIMARY_CATEGORIES: ExpenseCategory[] = [
  'fuel',
  'maintenance',
  'toll',
  'parking',
  'food_tea',
  'other',
];
const PAYMENT_MODES: ExpensePaymentMode[] = ['upi', 'cash', 'card', 'wallet'];
const RECURRENCES: ExpenseRecurrence[] = ['none', 'weekly', 'monthly'];

export function AddExpenseScreen({ navigation, route }: Props) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  useHardwareBackFallback(navigation, 'ExpensesHome');
  const { t } = useTranslation();

  const expenses = useAppStore((s) => s.expenses);
  const driver = useAppStore((s) => s.driver);
  const addExpense = useAppStore((s) => s.addExpense);
  const updateExpense = useAppStore((s) => s.updateExpense);
  const showToast = useAppStore((s) => s.showToast);

  const existing = route.params?.expenseId
    ? expenses.find((e) => e.id === route.params?.expenseId)
    : undefined;
  const [todayKey] = useState(() => getIndiaDayKey(Date.now()));
  const yesterdayKey = useMemo(() => addIndiaDays(todayKey, -1), [todayKey]);

  const [amountInput, setAmountInput] = useState(
    existing ? (existing.amountPaise / 100).toFixed(2).replace(/\.00$/, '') : '',
  );
  const [category, setCategory] = useState<ExpenseCategory>(
    existing?.category ?? route.params?.presetCategory ?? 'fuel',
  );
  const [dateKey, setDateKey] = useState(existing?.dateKey ?? todayKey);
  const [paymentMode, setPaymentMode] = useState<ExpensePaymentMode>(
    existing?.paymentMode ?? 'upi',
  );
  const [recurring, setRecurring] = useState<ExpenseRecurrence>(
    existing?.recurring ?? 'none',
  );
  const [note, setNote] = useState(existing?.note ?? '');
  const [receiptUri, setReceiptUri] = useState<string | undefined>(existing?.receiptUri);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [moreExpanded, setMoreExpanded] = useState(() =>
    Boolean(
      existing &&
        (!PRIMARY_CATEGORIES.includes(existing.category) ||
          existing.paymentMode !== 'upi' ||
          existing.recurring !== 'none' ||
          existing.receiptUri ||
          (existing.dateKey !== todayKey && existing.dateKey !== yesterdayKey)),
    ),
  );

  const visiblePrimaryCategories = useMemo(() => {
    const items = EXPENSE_CATEGORIES.filter((c) => PRIMARY_CATEGORIES.includes(c.id));
    if (moreExpanded) return EXPENSE_CATEGORIES;
    if (!PRIMARY_CATEGORIES.includes(category)) {
      const selectedMeta = EXPENSE_CATEGORIES.find((c) => c.id === category);
      if (selectedMeta) return [...items, selectedMeta];
    }
    return items;
  }, [category, moreExpanded]);

  const handlePickReceipt = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(t('expenses.receiptPermissionDenied'), 'warning');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setReceiptUri(res.assets[0].uri);
      }
    } catch {
      showToast(t('expenses.receiptPickerError'), 'warning');
    }
  };

  const handleSave = () => {
    const amountPaise = rupeesInputToPaise(amountInput);
    const validation = validateExpenseInput({ amountPaise, dateKey, todayKey });
    if (!validation.valid) {
      setErrorMsg(t(validation.errorKey ?? 'expenses.validation.amountRequired'));
      return;
    }
    setErrorMsg(null);
    const vehicleType = driver?.vehicle?.type ?? 'cab';
    if (existing) {
      updateExpense(existing.id, {
        amountPaise,
        category,
        dateKey,
        paymentMode,
        recurring,
        note: note.trim() || undefined,
        receiptUri,
        vehicleType,
      });
      showToast(t('expenses.updatedToast'), 'success');
    } else {
      addExpense({
        amountPaise,
        category,
        dateKey,
        paymentMode,
        recurring,
        note: note.trim() || undefined,
        receiptUri,
        vehicleType,
      });
      showToast(t('expenses.savedToast'), 'success');
    }
    safeGoBack(navigation, 'ExpensesHome');
  };

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={existing ? t('expenses.editTitle') : t('expenses.addTitle')}
          onBack={() => safeGoBack(navigation, 'ExpensesHome')}
        />
      }
      footer={
        <AppButton
          label={t('common.save')}
          variant="primary"
          icon="Check"
          onPress={handleSave}
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        {/* 1. Large numeric Amount input (auto-focused on quick add) */}
        <Card hero style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
            {t('expenses.amountLabel')}
          </Text>
          <View style={styles.amountRow}>
            <Text style={[typography.heroNumber, { color: colors.textSecondary }]}>₹</Text>
            <TextInput
              autoFocus={!existing}
              value={amountInput}
              onChangeText={(txt) => {
                setErrorMsg(null);
                setAmountInput(sanitizeRupeeInput(txt));
              }}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t('expenses.amountLabel')}
              style={[
                typography.heroNumber,
                styles.bigInput,
                { color: colors.textPrimary, borderBottomColor: colors.primary },
              ]}
            />
          </View>
          {errorMsg ? (
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.danger, fontWeight: '700' }]}>
              {errorMsg}
            </Text>
          ) : null}
        </Card>

        {/* 2. Category chips */}
        <Card style={{ gap: spacing.sm }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.sectionTitle, { color: colors.textPrimary }]}>
            {t('expenses.categoryLabel')}
          </Text>
          <View style={styles.chipWrap}>
            {visiblePrimaryCategories.map((item) => {
              const selected = category === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setCategory(item.id)}
                  style={[
                    styles.catChip,
                    {
                      minHeight: layout.hitTargetMin,
                      borderRadius: radii.pill,
                      backgroundColor: selected ? colors.primarySoft : colors.glassTile,
                      borderColor: selected ? colors.primary : colors.glassBorder,
                    },
                  ]}
                >
                  <Icon
                    name={item.icon}
                    size={16}
                    color={selected ? colors.primary : colors[item.colorKey]}
                  />
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[
                      typography.caption,
                      {
                        color: selected ? colors.primary : colors.textPrimary,
                        fontWeight: selected ? '700' : '600',
                      },
                    ]}
                  >
                    {t(item.labelKey)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        {/* 3. Date (default today) & optional Note */}
        <Card style={{ gap: spacing.sm }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.sectionTitle, { color: colors.textPrimary }]}>
            {t('expenses.dateLabel')}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[
              { key: todayKey, label: t('common.today') },
              { key: yesterdayKey, label: t('expenses.yesterday') },
            ].map((preset) => {
              const selected = dateKey === preset.key;
              return (
                <Pressable
                  key={preset.key}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setErrorMsg(null);
                    setDateKey(preset.key);
                  }}
                  style={[
                    styles.pillBtn,
                    {
                      minHeight: layout.hitTargetMin,
                      borderRadius: radii.pill,
                      backgroundColor: selected ? colors.primary : colors.glassTile,
                      borderColor: selected ? colors.primary : colors.glassBorder,
                    },
                  ]}
                >
                  <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: selected ? colors.onPrimary : colors.textPrimary, fontWeight: '700' }]}>
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextField
            label={t('expenses.noteLabel')}
            value={note}
            onChangeText={setNote}
            placeholder={t('expenses.notePlaceholder')}
            maxLength={120}
          />
        </Card>

        {/* 4. Optional "More details" collapsible */}
        <Card style={{ gap: spacing.sm }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: moreExpanded }}
            onPress={() => setMoreExpanded((v) => !v)}
            style={[styles.moreHeader, { minHeight: layout.hitTargetMin }]}
          >
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.primary }]}>
              {moreExpanded ? t('expenses.hideDetails') : t('expenses.moreDetails')}
            </Text>
            <Icon
              name={moreExpanded ? 'ChevronUp' : 'ChevronDown'}
              size={18}
              color={colors.primary}
            />
          </Pressable>

          {moreExpanded ? (
            <View style={{ gap: spacing.sm }}>
              <TextField
                label={t('expenses.dateInputHint')}
                value={dateKey}
                onChangeText={(txt) => {
                  setErrorMsg(null);
                  setDateKey(txt);
                }}
                placeholder="YYYY-MM-DD"
              />

              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}>
                {t('expenses.paymentModeLabel')}
              </Text>
              <View style={styles.chipWrap}>
                {PAYMENT_MODES.map((mode) => {
                  const selected = paymentMode === mode;
                  return (
                    <Pressable
                      key={mode}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      onPress={() => setPaymentMode(mode)}
                      style={[
                        styles.pillBtn,
                        {
                          minHeight: layout.hitTargetMin,
                          borderRadius: radii.pill,
                          backgroundColor: selected ? colors.primary : colors.glassTile,
                          borderColor: selected ? colors.primary : colors.glassBorder,
                        },
                      ]}
                    >
                      <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: selected ? colors.onPrimary : colors.textPrimary, fontWeight: '700' }]}>
                        {mode.toUpperCase()}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}>
                {t('expenses.recurringLabel')}
              </Text>
              <View style={styles.chipWrap}>
                {RECURRENCES.map((rec) => {
                  const selected = recurring === rec;
                  return (
                    <Pressable
                      key={rec}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      onPress={() => setRecurring(rec)}
                      style={[
                        styles.pillBtn,
                        {
                          minHeight: layout.hitTargetMin,
                          borderRadius: radii.pill,
                          backgroundColor: selected ? colors.primary : colors.glassTile,
                          borderColor: selected ? colors.primary : colors.glassBorder,
                        },
                      ]}
                    >
                      <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: selected ? colors.onPrimary : colors.textPrimary, fontWeight: '700' }]}>
                        {t(`expenses.recurrence.${rec}`)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}>
                {t('expenses.receiptLabel')}
              </Text>
              {receiptUri ? (
                <View style={{ gap: spacing.xs }}>
                  <Image
                    source={{ uri: receiptUri }}
                    style={{ width: '100%', height: 150, borderRadius: radii.md }}
                    resizeMode="cover"
                  />
                  <AppButton
                    label={t('expenses.removeReceiptCta')}
                    variant="ghost"
                    icon="Trash2"
                    onPress={() => setReceiptUri(undefined)}
                  />
                </View>
              ) : (
                <AppButton
                  label={t('expenses.attachReceiptCta')}
                  variant="secondary"
                  icon="Camera"
                  onPress={() => void handlePickReceipt()}
                />
              )}
            </View>
          ) : null}
        </Card>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  bigInput: {
    minWidth: 120,
    textAlign: 'center',
    borderBottomWidth: 2,
    paddingVertical: 4,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  pillBtn: {
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
