import { PageGradient } from '../../theme/AppBackground';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import {
  PARCEL_MAX_DAYS, PARCEL_WINDOW_MS, earliestParcelPickup, parcelPickupProblem,
} from '../../services/parcels';
import { formatPickup } from '../../services/scheduled';
import { useParcelDraft } from '../../context/ParcelDraftContext';
import TimeWheel from '../../components/TimeWheel';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelSchedule'>;

const DARK_BG: [string, string, string] = ['#0E121B', '#0E121B', '#0E121B'];

function dayStart(ms: number) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function localDateKey(ms: number) {
  const d = new Date(ms);
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
}

// Screen for choosing the parcel pickup time (day and time wheels).
export default function ParcelScheduleScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { draft, setDraft } = useParcelDraft();

  const earliest = useMemo(() => earliestParcelPickup(), []);
  // Days that can be booked: from the first available day up to PARCEL_MAX_DAYS ahead.
  const days = useMemo(() => {
    const first = dayStart(earliest);
    const out: number[] = [];
    for (let i = 0; i <= PARCEL_MAX_DAYS; i++) {
      const d = new Date(first);
      d.setDate(d.getDate() + i);
      out.push(d.getTime());
    }
    return out;
  }, [earliest]);

  const saved = draft.scheduledPickup?.startAt;
  const startValue = saved && parcelPickupProblem(saved) === '' ? saved : earliest;
  const [selected, setSelected] = useState<number>(startValue);
  const problem = parcelPickupProblem(selected);

  // If the person leaves without confirming a time, go back to "Pickup now".
  useEffect(() => {
    return () => {
      setDraft((current) => (
        current.pickupType === 'scheduled' && !current.scheduledPickup
          ? { ...current, pickupType: 'now' }
          : current
      ));
    };
  }, [setDraft]);

  const onConfirm = () => {
    if (problem) return;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'local';
    setDraft((current) => ({
      ...current,
      pickupType: 'scheduled',
      scheduledPickup: {
        startAt: selected,
        endAt: selected + PARCEL_WINDOW_MS,
        timeZone,
        localDate: localDateKey(selected),
      },
    }));
    navigation.goBack();
  };

  return (
    <PageGradient
      colors={colors.scheme === 'dark' ? DARK_BG : [colors.primarySoft, colors.wash, '#FFFFFF']}
      locations={[0, 0.45, 1]}
      style={[styles().container, { paddingTop: insets.top }]}
    >
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Reserve for later</Text>
      </View>

      <ScrollView style={styles().scroll} contentContainerStyle={styles().content} showsVerticalScrollIndicator={false}>
        <Text style={styles().route} translate={false}>{draft.pickup?.name ?? 'Pickup'} {'\u2192'} {draft.delivery?.name ?? 'Drop'} {'\u00B7'} Parcel</Text>
        <Text style={styles().prompt}>Choose a pickup time</Text>
        <View style={styles().wheelWrap}>
          <TimeWheel days={days} initial={startValue} onChange={setSelected} />
        </View>
        {problem ? (
          <Text style={styles().errorText} accessibilityRole="alert">{problem}</Text>
        ) : (
          <Text style={styles().chosenText} translate={false}>{formatPickup(selected)}</Text>
        )}
        <Text style={styles().note}>Rider is assigned closer to pickup time.</Text>
      </ScrollView>

      <View style={[styles().footer, { paddingBottom: insets.bottom + spacing.sm }]}>
        <Pressable
          style={[styles().button, !!problem && styles().buttonDisabled]}
          onPress={onConfirm}
          disabled={!!problem}
          accessibilityRole="button"
          accessibilityState={{ disabled: !!problem }}
        >
          <Text style={styles().buttonText}>Confirm pickup time</Text>
        </Pressable>
        <Pressable style={styles().cancel} onPress={() => navigation.goBack()} accessibilityRole="button">
          <Text style={styles().cancelText}>Cancel</Text>
        </Pressable>
      </View>
    </PageGradient>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: colors.ink, marginLeft: 6 },
  scroll: { flex: 1 },
  content: { padding: spacing.md },
  route: { fontSize: 15, color: colors.muted },
  prompt: { fontSize: 17, fontWeight: '700', color: colors.muted, marginTop: spacing.lg },
  wheelWrap: { marginTop: spacing.md },
  errorText: { marginTop: spacing.lg, textAlign: 'center', fontSize: 14, fontWeight: '600', color: colors.danger },
  chosenText: { marginTop: spacing.lg, textAlign: 'center', fontSize: 20, fontWeight: '800', color: colors.ink },
  note: { marginTop: spacing.sm, textAlign: 'center', fontSize: 14, color: colors.muted },
  footer: { paddingTop: spacing.sm, paddingHorizontal: spacing.md },
  button: { backgroundColor: colors.primary, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  buttonDisabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  cancel: {
    marginTop: spacing.sm, borderRadius: radius.button, paddingVertical: 14, alignItems: 'center',
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent',
    elevation: 2, shadowColor: '#1F3A6B', shadowOpacity: 0.07, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  cancelText: { color: colors.ink, fontSize: 16, fontWeight: '700' },
}));