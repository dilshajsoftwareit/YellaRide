import { useReducedMotion } from 'react-native-reanimated';
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from '../i18n/Localized';
import { useLanguage } from '../i18n/LanguageProvider';
import { useAppTheme } from '../theme/ThemeProvider';
import { useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '../theme/colors';
import { getLatestSelectableDobDate, MIN_AGE } from '../utils/dob';
import { themedStyles } from '../theme/runtime';

type Props = { visible: boolean; value: string; onSelect: (value: string) => void; onClose: () => void };
type PickerMode = 'days' | 'months' | 'years';

const MIN_YEAR_OFFSET = 100;
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseValue(value: string): Date | null {
  const slashDate = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  const isoDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const namedDate = /^(\d{2}) ([A-Za-z]{3}) (\d{4})$/.exec(value);

  let year: number;
  let month: number;
  let day: number;
  if (slashDate) {
    day = Number(slashDate[1]);
    month = Number(slashDate[2]);
    year = Number(slashDate[3]);
  } else if (isoDate) {
    year = Number(isoDate[1]);
    month = Number(isoDate[2]);
    day = Number(isoDate[3]);
  } else if (namedDate) {
    const monthIndex = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
      .indexOf(namedDate[2].toLowerCase());
    if (monthIndex < 0) return null;
    day = Number(namedDate[1]);
    month = monthIndex + 1;
    year = Number(namedDate[3]);
  } else {
    return null;
  }

  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : null;
}

function sameDate(left: Date, right: Date): boolean {
  return left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate();
}

function CalendarHeader({
  monthName,
  year,
  minYear,
  maxYear,
  previousMonthDisabled,
  nextMonthDisabled,
  onPreviousMonth,
  onNextMonth,
  onOpenMonths,
  onPreviousYear,
  onNextYear,
  onOpenYears,
}: {
  monthName: string;
  year: number;
  minYear: number;
  maxYear: number;
  previousMonthDisabled: boolean;
  nextMonthDisabled: boolean;
  onPreviousMonth: () => void;
  onNextMonth: () => void;
  onOpenMonths: () => void;
  onPreviousYear: () => void;
  onNextYear: () => void;
  onOpenYears: () => void;
}) {
  return (
    <View style={styles().calendarHeader}>
      <View style={styles().controlGroup}>
        <Pressable
          style={styles().controlArrow}
          onPress={onPreviousMonth}
          disabled={previousMonthDisabled}
          accessibilityRole="button"
          accessibilityState={{ disabled: previousMonthDisabled }}
          accessibilityLabel="Previous month"
        >
          <Ionicons name="chevron-back" size={20} color={previousMonthDisabled ? colors.muted : colors.ink} />
        </Pressable>
        <Pressable
          style={styles().controlLabel}
          onPress={onOpenMonths}
          accessibilityRole="button"
          accessibilityLabel={`Choose month, ${monthName}`}
        >
          <Text style={styles().controlText} numberOfLines={1}>{monthName}</Text>
        </Pressable>
        <Pressable
          style={styles().controlArrow}
          onPress={onNextMonth}
          disabled={nextMonthDisabled}
          accessibilityRole="button"
          accessibilityState={{ disabled: nextMonthDisabled }}
          accessibilityLabel="Next month"
        >
          <Ionicons name="chevron-forward" size={20} color={nextMonthDisabled ? colors.muted : colors.ink} />
        </Pressable>
      </View>

      <View style={styles().controlGroup}>
        <Pressable
          style={styles().controlArrow}
          onPress={onPreviousYear}
          disabled={year <= minYear}
          accessibilityRole="button"
          accessibilityLabel="Previous year"
        >
          <Ionicons name="chevron-back" size={20} color={year <= minYear ? colors.muted : colors.ink} />
        </Pressable>
        <Pressable
          style={styles().controlLabel}
          onPress={onOpenYears}
          accessibilityRole="button"
          accessibilityLabel={`Choose year, ${year}`}
        >
          <Text style={styles().controlText}>{year}</Text>
        </Pressable>
        <Pressable
          style={styles().controlArrow}
          onPress={onNextYear}
          disabled={year >= maxYear}
          accessibilityRole="button"
          accessibilityLabel="Next year"
        >
          <Ionicons name="chevron-forward" size={20} color={year >= maxYear ? colors.muted : colors.ink} />
        </Pressable>
      </View>
    </View>
  );
}

function WeekdayRow({ cellWidth, width }: { cellWidth: number; width: number }) {
  return (
    <View style={[styles().weekdayRow, { width }]}>
      {WEEKDAYS.map((day, index) => (
        <Text
          key={`${day}-${index}`}
          style={[styles().weekday, { width: cellWidth }]}
          numberOfLines={1}
          accessibilityRole="text"
        >
          {day}
        </Text>
      ))}
    </View>
  );
}

function DayCell({
  date,
  cellWidth,
  maxDate,
  today,
  selectedDate,
  monthName,
  onSelect,
}: {
  date: Date | null;
  cellWidth: number;
  maxDate: Date;
  today: Date;
  selectedDate: Date | null;
  monthName: string;
  onSelect: (date: Date) => void;
}) {
  if (!date) {
    return <View style={[styles().dayCell, { width: cellWidth, height: cellWidth }]} />;
  }

  const disabled = date > maxDate;
  const selected = !!selectedDate && sameDate(date, selectedDate);
  const isToday = sameDate(date, today);
  const label = `${date.getDate()} ${monthName} ${date.getFullYear()}`;

  return (
    <Pressable
      style={({ pressed }) => [
        styles().dayCell,
        { width: cellWidth, height: cellWidth },
        pressed && !disabled && styles().pressedDayCell,
      ]}
      onPress={() => onSelect(date)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={`${label}${disabled ? ', unavailable' : ''}`}
    >
      <View style={[
        styles().dayCircle,
        isToday && !disabled && styles().todayCircle,
        selected && styles().selectedCircle,
      ]}>
        <Text style={[
          styles().dayText,
          disabled && styles().disabledDayText,
          selected && styles().selectedDayText,
        ]}>
          {date.getDate()}
        </Text>
      </View>
    </Pressable>
  );
}

function YearPicker({
  year,
  minYear,
  maxYear,
  onSelect,
}: {
  year: number;
  minYear: number;
  maxYear: number;
  onSelect: (year: number) => void;
}) {
  const years = Array.from({ length: maxYear - minYear + 1 }, (_, index) => maxYear - index);
  return (
    <ScrollView style={styles().yearList} showsVerticalScrollIndicator>
      {years.map((item) => (
        <Pressable
          key={item}
          style={[styles().yearOption, item === year && styles().selectedPickerOption]}
          onPress={() => onSelect(item)}
          accessibilityRole="button"
          accessibilityState={{ selected: item === year }}
          accessibilityLabel={`${item}`}
        >
          <Text style={[styles().yearOptionText, item === year && styles().selectedPickerText]}>
            {item}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function MonthPicker({
  month,
  monthNames,
  width,
  onSelect,
}: {
  month: number;
  monthNames: string[];
  width: number;
  onSelect: (month: number) => void;
}) {
  const monthWidth = Math.floor(width / 3);
  return (
    <View style={[styles().monthGrid, { width }]}>
      {monthNames.map((name, index) => (
        <Pressable
          key={name}
          style={[
            styles().monthOption,
            { width: monthWidth },
            index === month && styles().selectedPickerOption,
          ]}
          onPress={() => onSelect(index)}
          accessibilityRole="button"
          accessibilityState={{ selected: index === month }}
          accessibilityLabel={name}
        >
          <Text style={[styles().monthOptionText, index === month && styles().selectedPickerText]}>
            {name}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export default function DobDatePicker({ visible, value, onSelect, onClose }: Props) {
  const reduced = useReducedMotion();
  useAppTheme();
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const locale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US';
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const maxDobDate = getLatestSelectableDobDate(todayStart);
  const currentSelection = parseValue(value);
  const currentYear = today.getFullYear();
  const minYear = currentYear - MIN_YEAR_OFFSET;
  const maxMonth = new Date(maxDobDate.getFullYear(), maxDobDate.getMonth(), 1);
  const monthNames = useMemo(
    () => Array.from({ length: 12 }, (_, month) =>
      new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(2021, month, 1))
    ),
    [locale]
  );
  const [shown, setShown] = useState(() => currentSelection ?? getDefaultViewDate(todayStart));
  const [draft, setDraft] = useState<Date | null>(() => currentSelection);
  const [pickerMode, setPickerMode] = useState<PickerMode>('days');
  const [gridWidth, setGridWidth] = useState(0);

  const year = shown.getFullYear();
  const month = shown.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const dayCount = new Date(year, month + 1, 0).getDate();
  const daysAndPadding: (Date | null)[] = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: dayCount }, (_, index) => new Date(year, month, index + 1)),
  ];
  while (daysAndPadding.length < 42) daysAndPadding.push(null);

  const cellWidth = gridWidth > 0 ? Math.min(Math.floor(gridWidth / 7), 44) : 0;
  const rowWidth = cellWidth * 7;
  const monthName = new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(year, month, 1));
  const draftValid = !!draft && draft <= maxDobDate;
  const atMinMonth = year <= minYear && month === 0;
  const atMaxMonth = new Date(year, month, 1) >= maxMonth;

  const measureGrid = (event: LayoutChangeEvent) => {
    const nextWidth = Math.floor(event.nativeEvent.layout.width);
    if (nextWidth !== gridWidth) setGridWidth(nextWidth);
  };
  const moveMonth = (amount: number) => {
    const proposed = new Date(year, month + amount, 1);
    const firstAllowedMonth = new Date(minYear, 0, 1);
    setShown(proposed < firstAllowedMonth ? firstAllowedMonth : proposed > maxMonth ? maxMonth : proposed);
  };
  const moveYear = (amount: number) => {
    setShown(new Date(Math.max(minYear, Math.min(currentYear, year + amount)), month, 1));
  };
  const selectYear = (nextYear: number) => {
    setShown(new Date(nextYear, month, 1));
    setPickerMode('days');
  };
  const selectMonth = (nextMonth: number) => {
    setShown(new Date(year, nextMonth, 1));
    setPickerMode('days');
  };
  const confirm = () => {
    if (!draftValid || !draft) return;
    onSelect(new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(draft));
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduced ? "none" : "fade"}
      onRequestClose={onClose}
      onShow={() => {
        const selected = parseValue(value);
        setShown(selected ?? getDefaultViewDate(new Date()));
        setDraft(selected);
        setPickerMode('days');
      }}
    >
      <View style={styles().overlay}>
        <Pressable
          style={styles().backdrop}
          onPress={onClose}
          accessibilityLabel="Close date picker"
          accessibilityRole="button"
        />
        <View
          style={[
            styles().card,
            {
              width: Math.min(screenWidth - 32, 360),
              maxHeight: Math.max(320, screenHeight - insets.top - insets.bottom - 32),
              marginTop: insets.top + spacing.sm,
              marginBottom: insets.bottom + spacing.sm,
            },
          ]}
          accessibilityViewIsModal
        >
          <View style={styles().titleRow}>
            <View>
              <Text style={styles().title}>Date of birth</Text>
              <Text style={styles().subtitle}>Choose a date</Text>
            </View>
            <Pressable
              onPress={onClose}
              style={styles().close}
              accessibilityRole="button"
              accessibilityLabel="Close date picker"
            >
              <Ionicons name="close" size={24} color={colors.ink} />
            </Pressable>
          </View>

          <CalendarHeader
            monthName={monthName}
            year={year}
            minYear={minYear}
            maxYear={currentYear}
            previousMonthDisabled={atMinMonth}
            nextMonthDisabled={atMaxMonth}
            onPreviousMonth={() => moveMonth(-1)}
            onNextMonth={() => moveMonth(1)}
            onOpenMonths={() => setPickerMode('months')}
            onPreviousYear={() => moveYear(-1)}
            onNextYear={() => moveYear(1)}
            onOpenYears={() => setPickerMode('years')}
          />

          <View style={styles().gridViewport} onLayout={measureGrid}>
            {cellWidth > 0 ? (
              pickerMode === 'days' ? (
                <>
                  <WeekdayRow cellWidth={cellWidth} width={rowWidth} />
                  <View style={[styles().dayGrid, { width: rowWidth, height: cellWidth * 6 }]}>
                    {daysAndPadding.map((date, index) => (
                      <DayCell
                        key={date ? `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}` : `empty-${index}`}
                        date={date}
                        cellWidth={cellWidth}
                        maxDate={maxDobDate}
                        today={todayStart}
                        selectedDate={draft}
                        monthName={monthName}
                        onSelect={setDraft}
                      />
                    ))}
                  </View>
                </>
              ) : pickerMode === 'months' ? (
                <MonthPicker
                  month={month}
                  monthNames={monthNames}
                  width={rowWidth}
                  onSelect={selectMonth}
                />
              ) : (
                <YearPicker
                  year={year}
                  minYear={minYear}
                  maxYear={currentYear}
                  onSelect={selectYear}
                />
              )
            ) : null}
          </View>

          <View style={styles().actions}>
            <Pressable
              style={styles().cancel}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Cancel date selection"
            >
              <Text style={styles().cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles().confirm, !draftValid && styles().confirmDisabled]}
              onPress={confirm}
              disabled={!draftValid}
              accessibilityRole="button"
              accessibilityState={{ disabled: !draftValid }}
              accessibilityLabel="Confirm date of birth"
            >
              <Text style={styles().confirmText}>OK</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function getDefaultViewDate(today: Date): Date {
  const year = today.getFullYear() - MIN_AGE - 2;
  const day = Math.min(today.getDate(), new Date(year, today.getMonth() + 1, 0).getDate());
  return new Date(year, today.getMonth(), day);
}

const styles = themedStyles(() => StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(10,20,40,0.42)', justifyContent: 'center', alignItems: 'center' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  card: {
    maxWidth: 360,
    flexShrink: 1,
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 20,
  },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: colors.ink },
  subtitle: { color: colors.muted, marginTop: 2, fontSize: 13 },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  calendarHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md, marginBottom: spacing.md },
  controlGroup: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  controlArrow: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  controlLabel: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  controlText: { color: colors.ink, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  gridViewport: { width: '100%', minHeight: 264, alignItems: 'center', justifyContent: 'center' },
  weekdayRow: { flexDirection: 'row', alignSelf: 'center', marginBottom: 4 },
  weekday: { height: 30, textAlign: 'center', textAlignVertical: 'center', color: colors.muted, fontSize: 12, fontWeight: '700' },
  dayGrid: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'center' },
  dayCell: { alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  pressedDayCell: { backgroundColor: colors.powerLight },
  dayCircle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  todayCircle: { borderWidth: 1, borderColor: colors.power },
  selectedCircle: { backgroundColor: colors.primary, borderColor: colors.power },
  dayText: { color: colors.ink, fontSize: 14, textAlign: 'center' },
  disabledDayText: { color: '#C7CDD6' },
  selectedDayText: { color: colors.white, fontWeight: '800' },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'center' },
  monthOption: { height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  monthOptionText: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  selectedPickerOption: { backgroundColor: colors.powerLight },
  selectedPickerText: { color: colors.power, fontWeight: '800' },
  yearList: { width: '100%', maxHeight: 264 },
  yearOption: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  yearOptionText: { color: colors.ink, fontSize: 15 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 12, marginTop: spacing.sm },
  cancel: { minHeight: 48, minWidth: 76, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm },
  cancelText: { color: colors.muted, fontSize: 15, fontWeight: '700' },
  confirm: { minHeight: 48, minWidth: 80, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: 24, backgroundColor: colors.power },
  confirmDisabled: { opacity: 0.45 },
  confirmText: { color: colors.white, fontSize: 15, fontWeight: '700' },
}));