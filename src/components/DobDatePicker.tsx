import {
  LocalizedPressable as Pressable,
  LocalizedText as Text
} from '../i18n/Localized';
import { useLanguage } from '../i18n/LanguageProvider';
import { useAppTheme } from '../theme/ThemeProvider';
import { useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '../theme/colors';
import { themedStyles } from '../theme/runtime';

type Props = { visible: boolean; value: string; onSelect: (value: string) => void; onClose: () => void };

const MIN_YEAR = 1900;

function parseValue(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  return date.getFullYear() === Number(match[3]) && date.getMonth() === Number(match[2]) - 1 && date.getDate() === Number(match[1]) ? date : null;
}

export default function DobDatePicker({ visible, value, onSelect, onClose }: Props) {
  useAppTheme();
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  const locale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US';
  const today = useMemo(() => new Date(), []);
  const currentSelection = parseValue(value);
  const [shown, setShown] = useState(() => currentSelection ?? new Date());
  const [draft, setDraft] = useState<Date | null>(() => currentSelection);

  const year = shown.getFullYear();
  const month = shown.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(firstDay).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const monthName = new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(year, month, 1));
  const weekdayNames = Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(2021, 7, 1 + index)));
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const atMinMonth = year === MIN_YEAR && month === 0;
  const atMaxMonth = year === today.getFullYear() && month === today.getMonth();
  const moveMonth = (amount: number) => {
    const next = new Date(year, month + amount, 1);
    if (next.getFullYear() < MIN_YEAR || next > new Date(today.getFullYear(), today.getMonth(), 1)) return;
    setShown(next);
  };
  const moveYear = (amount: number) => {
    const nextYear = Math.max(MIN_YEAR, Math.min(today.getFullYear(), year + amount));
    const nextMonth = nextYear === today.getFullYear() ? Math.min(month, today.getMonth()) : month;
    setShown(new Date(nextYear, nextMonth, 1));
  };
  const confirm = () => {
    if (!draft || draft > todayStart) return;
    onSelect(`${String(draft.getDate()).padStart(2, '0')}/${String(draft.getMonth() + 1).padStart(2, '0')}/${draft.getFullYear()}`);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} onShow={() => { setShown(currentSelection ?? new Date()); setDraft(currentSelection); }}>
      <View style={styles().overlay}>
        <Pressable style={styles().backdrop} onPress={onClose} accessibilityLabel="Close date picker" accessibilityRole="button" />
        <View style={[styles().card, { marginTop: insets.top + 12, marginBottom: insets.bottom + 12 }]} accessibilityViewIsModal>
          <View style={styles().titleRow}>
            <View>
              <Text style={styles().title}>Date of birth</Text>
              <Text style={styles().subtitle}>Choose a date</Text>
            </View>
            <Pressable onPress={onClose} style={styles().close} accessibilityRole="button" accessibilityLabel="Close date picker">
              <Ionicons name="close" size={24} color={colors.ink} />
            </Pressable>
          </View>
          <ScrollView style={styles().calendarContent} contentContainerStyle={styles().calendarContentInner}>
            <View style={styles().nav}>
            <Pressable style={styles().arrow} onPress={() => moveMonth(-1)} disabled={atMinMonth} accessibilityRole="button" accessibilityLabel="Previous month">
              <Ionicons name="chevron-back" size={22} color={atMinMonth ? colors.muted : colors.ink} />
            </Pressable>
            <Text style={styles().month}>{monthName}</Text>
            <Pressable style={styles().arrow} onPress={() => moveMonth(1)} disabled={atMaxMonth} accessibilityRole="button" accessibilityLabel="Next month">
              <Ionicons name="chevron-forward" size={22} color={atMaxMonth ? colors.muted : colors.ink} />
            </Pressable>
            <View style={styles().yearNav}>
              <Pressable style={styles().yearArrow} onPress={() => moveYear(-1)} disabled={year <= MIN_YEAR} accessibilityRole="button" accessibilityLabel="Previous year">
                <Ionicons name="chevron-up" size={18} color={colors.ink} />
              </Pressable>
              <Text style={styles().year}>{year}</Text>
              <Pressable style={styles().yearArrow} onPress={() => moveYear(1)} disabled={year >= today.getFullYear()} accessibilityRole="button" accessibilityLabel="Next year">
                <Ionicons name="chevron-down" size={18} color={year >= today.getFullYear() ? colors.muted : colors.ink} />
              </Pressable>
            </View>
            </View>
            <View style={styles().grid}>
            {weekdayNames.map((day, index) => <Text key={`weekday-${index}`} style={styles().weekday} accessibilityRole="text">{day}</Text>)}
            {cells.map((day, index) => {
              if (day === null) return <View key={`empty-${index}`} style={styles().dayCell} />;
              const date = new Date(year, month, day);
              const future = date > todayStart;
              const selected = !!draft && date.toDateString() === draft.toDateString();
              return (
                <Pressable
                  key={day}
                  style={styles().dayCell}
                  disabled={future}
                  onPress={() => {
                    setDraft(date);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: future }}
                  accessibilityLabel={`${day} ${monthName} ${year}${future ? ', unavailable' : ''}`}
                >
                  <View style={[styles().day, selected && styles().selectedDay, future && styles().futureDay]}>
                    <Text style={[styles().dayText, selected && styles().selectedText, future && styles().futureText]}>{day}</Text>
                  </View>
                </Pressable>
              );
            })}
            </View>
          </ScrollView>
          <View style={styles().actions}>
            <Pressable style={styles().cancel} onPress={onClose} accessibilityRole="button"><Text style={styles().cancelText}>Cancel</Text></Pressable>
            <Pressable style={[styles().confirm, !draft && styles().confirmDisabled]} onPress={confirm} disabled={!draft} accessibilityRole="button" accessibilityState={{ disabled: !draft }}><Text style={styles().confirmText}>OK</Text></Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(10,20,40,0.42)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.md },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  card: { width: '100%', maxWidth: 420, backgroundColor: colors.surface, borderRadius: 24, padding: spacing.md, maxHeight: '94%' },
  calendarContent: { flexShrink: 1 }, calendarContentInner: { paddingBottom: spacing.xs },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: colors.ink }, subtitle: { color: colors.muted, marginTop: 2, fontSize: 13 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: spacing.md, marginBottom: spacing.md },
  arrow: { width: 40, height: 42, alignItems: 'center', justifyContent: 'center' },
  month: { fontSize: 16, fontWeight: '700', color: colors.ink, minWidth: 92, textAlign: 'center', textTransform: 'capitalize' },
  yearNav: { flexDirection: 'row', alignItems: 'center', marginLeft: spacing.sm, borderLeftWidth: 1, borderColor: colors.border, paddingLeft: spacing.sm },
  yearArrow: { height: 40, width: 30, alignItems: 'center', justifyContent: 'center' }, year: { minWidth: 42, textAlign: 'center', color: colors.ink, fontSize: 16, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', color: colors.muted, fontSize: 12, fontWeight: '700', paddingVertical: 8 },
  dayCell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dayText: { color: colors.ink, fontSize: 14 }, selectedDay: { backgroundColor: colors.power }, selectedText: { color: colors.white, fontWeight: '800' }, futureDay: { opacity: 0.35 }, futureText: { color: colors.muted },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  cancel: { minHeight: 44, minWidth: 76, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm }, cancelText: { color: colors.muted, fontSize: 15, fontWeight: '700' },
  confirm: { minHeight: 44, minWidth: 72, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: 22, backgroundColor: colors.power },
  confirmDisabled: { opacity: 0.5 }, confirmText: { color: colors.white, fontSize: 15, fontWeight: '700' },
}));
