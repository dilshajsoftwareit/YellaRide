import { LocalizedText as Text, LocalizedPressable as Pressable } from '../../i18n/Localized';
import { useLanguage } from '../../i18n/LanguageProvider';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { earliestParcelPickup, parcelPickupProblem, PARCEL_MAX_DAYS, PARCEL_WINDOW_MS } from '../../services/parcels';
import { useParcelDraft } from '../../context/ParcelDraftContext';
import TimeWheel from '../../components/TimeWheel';
import { colors, radius, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelSchedule'>;
function startOfDay(date: Date) { return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime(); }
function addDays(timestamp: number, amount: number) { const date = new Date(timestamp); date.setDate(date.getDate() + amount); return startOfDay(date); }
function localDateKey(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }

export default function ParcelScheduleScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const { draft, setDraft } = useParcelDraft();
  const locale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US';

  // Today and every day up to the booking limit.
  const days = useMemo(() => {
    const today = startOfDay(new Date());
    return Array.from({ length: PARCEL_MAX_DAYS + 1 }, (_, index) => addDays(today, index));
  }, []);

  // Start on the time already chosen, or on the earliest time that can be booked.
  const start = useMemo(() => {
    const saved = draft.scheduledPickup?.startAt;
    return saved && !parcelPickupProblem(saved) ? saved : earliestParcelPickup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [time, setTime] = useState<number>(start);

  const problem = parcelPickupProblem(time);
  const summary = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(time);

  const selectTime = () => {
    if (parcelPickupProblem(time)) return;
    setDraft((current) => ({
      ...current,
      pickupType: 'scheduled',
      scheduledPickup: {
        startAt: time,
        endAt: time + PARCEL_WINDOW_MS,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'local',
        localDate: localDateKey(new Date(time)),
      },
    }));
    navigation.goBack();
  };

  return (
    <View style={[styles().screen, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().close} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Close schedule pickup">
          <Ionicons name="close" size={28} color={colors.ink} />
        </Pressable>
        <Text style={styles().title}>Schedule pickup</Text>
      </View>

      <View style={styles().body}>
        <Text style={styles().intro}>Choose a pickup time</Text>
        <View style={styles().wheelBox}>
          <TimeWheel days={days} initial={start} onChange={setTime} />
        </View>
        <Text style={styles().summary} translate={false}>{summary}</Text>
        {!!problem ? <Text style={styles().errorText} accessibilityRole="alert">{problem}</Text> : null}
      </View>

      <View style={[styles().footer, { paddingBottom: insets.bottom + 10 }]}>
        <Pressable style={[styles().selectButton, !!problem && styles().disabled]} onPress={selectTime} disabled={!!problem} accessibilityRole="button" accessibilityState={{ disabled: !!problem }}>
          <Text style={styles().selectText}>Select time</Text>
        </Pressable>
        <Pressable style={styles().cancelButton} onPress={() => navigation.goBack()} accessibilityRole="button">
          <Text style={styles().cancelText}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: { minHeight: 62, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.ink, fontSize: 21, fontWeight: '700', marginLeft: spacing.md },
  body: { flex: 1, paddingHorizontal: spacing.md, paddingTop: spacing.lg },
  intro: { color: colors.muted, fontSize: 15, fontWeight: '600' },
  wheelBox: { marginTop: spacing.lg },
  summary: { marginTop: spacing.lg, textAlign: 'center', color: colors.ink, fontSize: 17, fontWeight: '700' },
  errorText: { marginTop: spacing.sm, textAlign: 'center', color: colors.danger, fontSize: 13 },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.surface, gap: spacing.sm },
  selectButton: { minHeight: 54, borderRadius: radius.button, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  selectText: { color: colors.surface, fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.42 },
  cancelButton: { minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: radius.button, backgroundColor: colors.subtleSurface },
  cancelText: { color: colors.ink, fontSize: 16, fontWeight: '600' },
}));