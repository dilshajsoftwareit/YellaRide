import { ThemedBackground } from '../theme/AppBackground';
import { localizedAlert, LocalizedText as Text, LocalizedPressable as Pressable } from '../i18n/Localized';
import { useAppTheme } from '../theme/ThemeProvider';
import { useEffect, useRef, useState, type ElementRef } from 'react';
import { View, StyleSheet, ScrollView, Modal, type NativeSyntheticEvent, type NativeScrollEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  addScheduledRide, formatDay, formatPickup, isFarEnough, REPEAT_LABEL,
  MIN_AHEAD_MINUTES, type Repeat, type Schedule, type ScheduledRide,
} from '../services/scheduled';
import { colors, spacing, radius } from '../theme/colors';
import { themedStyles } from '../theme/runtime';

const REPEATS: Repeat[] = ['once', 'daily', 'weekly'];

const ITEM_H = 44;
const ROWS = 5; // visible rows in a wheel (the middle one is selected)
const DAYS_AHEAD = 7;
const MINUTE_STEP = 1; // every minute, 00 to 59
const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTES = Array.from({ length: 60 / MINUTE_STEP }, (_, i) => String(i * MINUTE_STEP).padStart(2, '0'));
const AMPM = ['am', 'pm'];

// Asks the user to confirm, saves the ride, then calls onDone.
export function confirmSchedule(
  ride: Omit<ScheduledRide, 'id' | 'status'> & { serviceType: 'passenger'; bookingType: 'scheduled' },
  onDone: () => void,
  onSubmitting: (value: boolean) => void
) {
  let submitting = false;
  const save = async () => {
    if (submitting) return;
    submitting = true;
    onSubmitting(true);
    try {
      const saved = await addScheduledRide(ride);
      localizedAlert('Ride scheduled', ride.vehicleName + ' to ' + ride.destination.name + ' · ' + formatPickup(saved.at), [
        { text: 'View Upcoming rides', onPress: onDone },
      ]);
    } catch {
      localizedAlert('Could not schedule', 'Please try again.');
    } finally {
      submitting = false;
      onSubmitting(false);
    }
  };
  localizedAlert(
    'Schedule this ride?',
    ride.vehicleName + ' to ' + ride.destination.name + '\n' + formatPickup(ride.at) + ' (' +
      REPEAT_LABEL[ride.repeat] + ')\nEstimated fare: ₹' + ride.fare +
      '\n\nYour ride will appear under Upcoming rides.',
    [{ text: 'Not now', style: 'cancel' }, { text: 'Schedule', onPress: save }]
  );
}

// Midnight of today and each of the next days.
function buildDayStarts(): number[] {
  return Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  });
}

function roundUpToStep(ms: number): number {
  const step = MINUTE_STEP * 60 * 1000;
  return Math.ceil(ms / step) * step;
}

function formatDuration(totalMin: number): string {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return m + ' min';
  return m === 0 ? h + ' hr' : h + ' hr ' + m + ' min';
}

// One scrolling column. It snaps to a row; the row in the middle is the chosen one.
function Wheel({ items, index, onChange, width }: {
  items: string[];
  index: number;
  onChange: (i: number) => void;
  width: number;
}) {
  const ref = useRef<ElementRef<typeof ScrollView>>(null);

  // Start on the chosen row. The parent remounts the wheel each time the picker opens.
  useEffect(() => {
    const t = setTimeout(() => ref.current?.scrollTo({ y: index * ITEM_H, animated: false }), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.max(0, Math.min(items.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
    if (i !== index) onChange(i);
  };

  return (
    <View style={{ width, height: ITEM_H * ROWS }}>
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_H}
        snapToAlignment="start"
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentContainerStyle={{ paddingVertical: ITEM_H * 2 }}
      >
        {items.map((label, i) => {
          const gap = Math.abs(i - index);
          return (
            <Pressable
              key={i}
              style={styles().wheelItem}
              onPress={() => ref.current?.scrollTo({ y: i * ITEM_H, animated: true })}
              accessibilityRole="button"
              accessibilityState={{ selected: i === index }}
            >
              <Text
                style={[styles().wheelText, i === index && styles().wheelTextOn, { opacity: gap === 0 ? 1 : gap === 1 ? 0.55 : 0.25 }]}
                translate={false}
                numberOfLines={1}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

type Props = {
  later: boolean;
  value: Schedule | null;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onChange: (s: Schedule) => void;
  // Trip length in minutes. When given, "About X min trip" is shown under the picker.
  tripMinutes?: number;
};

// Shows the pickup time line for scheduled rides, and the time picker.
export default function ScheduleBar({ later, value, open, onOpen, onClose, onChange, tripMinutes }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const hasTrip = !!tripMinutes && tripMinutes > 0;

  const [dayStarts, setDayStarts] = useState(buildDayStarts);
  const [dayIdx, setDayIdx] = useState(0);
  const [hourIdx, setHourIdx] = useState(0);
  const [minIdx, setMinIdx] = useState(0);
  const [pm, setPm] = useState(0);
  const [repeat, setRepeat] = useState<Repeat>('once');
  const [session, setSession] = useState(0); // changes on every open, so the wheels start in the right place

  // Seed the wheels from the confirmed value (or the earliest allowed time) each time the picker opens.
  useEffect(() => {
    if (!open) return;
    const list = buildDayStarts();
    const seed = value && isFarEnough(value.at)
      ? value.at
      : roundUpToStep(Date.now() + (MIN_AHEAD_MINUTES + MINUTE_STEP) * 60 * 1000);
    const d = new Date(seed);
    const dayStart = new Date(seed).setHours(0, 0, 0, 0);
    // This is intentional: picker drafts reset from the confirmed value whenever it opens.
    /* eslint-disable react-hooks/set-state-in-effect */
    setDayStarts(list);
    setDayIdx(Math.max(0, list.indexOf(dayStart)));
    setHourIdx((d.getHours() % 12 || 12) - 1);
    setMinIdx(Math.min(MINUTES.length - 1, Math.floor(d.getMinutes() / MINUTE_STEP)));
    setPm(d.getHours() >= 12 ? 1 : 0);
    setRepeat(value ? value.repeat : 'once');
    setSession((s) => s + 1);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, value]);

  // The time on the wheels is the pickup time.
  const pickupAt = (() => {
    const d = new Date(dayStarts[dayIdx] ?? dayStarts[0]);
    d.setHours(((hourIdx + 1) % 12) + 12 * pm, minIdx * MINUTE_STEP, 0, 0);
    return d.getTime();
  })();
  const valid = isFarEnough(pickupAt);

  const onContinue = () => {
    if (!isFarEnough(pickupAt)) {
      localizedAlert('Choose a later time', 'Pickup must be at least ' + MIN_AHEAD_MINUTES + ' minutes from now.');
      return;
    }
    onChange({ at: pickupAt, repeat });
    onClose();
  };

  return (
    <View>
      {later && (
        <Pressable style={styles().bar} onPress={onOpen}>
          <Ionicons name="calendar-outline" size={18} color={colors.power} />
          <Text style={styles().barText} numberOfLines={1}>
            {value ? 'Pickup: ' + formatPickup(value.at) + ' · ' + REPEAT_LABEL[value.repeat] : 'Choose pickup time'}
          </Text>
          <Ionicons name="pencil" size={16} color={colors.power} />
        </Pressable>
      )}

      <Modal visible={open} animationType="slide" onRequestClose={onClose}>
        <View style={[styles().page, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
          <ThemedBackground />
          <Pressable style={styles().back} onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
            <Ionicons name="arrow-back" size={26} color={colors.ink} />
          </Pressable>
          <Text style={styles().pageTitle}>Choose a pickup time</Text>

          <View style={styles().wheels}>
            <View style={styles().band} pointerEvents="none" />
            <Wheel key={'d' + session} items={dayStarts.map((d) => formatDay(d))} index={dayIdx} onChange={setDayIdx} width={150} />
            <Wheel key={'h' + session} items={HOURS} index={hourIdx} onChange={setHourIdx} width={56} />
            <Wheel key={'m' + session} items={MINUTES} index={minIdx} onChange={setMinIdx} width={56} />
            <Wheel key={'p' + session} items={AMPM} index={pm} onChange={setPm} width={56} />
          </View>

          {hasTrip && <Text style={styles().tripText}>About {formatDuration(tripMinutes as number)} trip</Text>}
          {!valid && (
            <Text style={styles().errorText}>Pickup must be at least {MIN_AHEAD_MINUTES} minutes from now.</Text>
          )}

          <Text style={styles().label}>Repeat</Text>
          <View style={styles().wrap}>
            {REPEATS.map((r) => (
              <Pressable key={r} style={[styles().chip, r === repeat && styles().chipOn]} onPress={() => setRepeat(r)}>
                <Text style={[styles().chipText, r === repeat && styles().chipTextOn]}>{REPEAT_LABEL[r]}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles().spacer} />

          <Pressable style={[styles().done, !valid && styles().doneOff]} onPress={onContinue} disabled={!valid}>
            <Text style={styles().doneText}>Continue</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', minHeight: 44, marginBottom: spacing.xs,
    paddingHorizontal: spacing.md, borderRadius: radius.button, backgroundColor: colors.powerLight,
  },
  barText: { flex: 1, marginHorizontal: spacing.sm, fontSize: 14, fontWeight: '700', color: colors.ink },

  page: { flex: 1, backgroundColor: colors.surface, paddingHorizontal: spacing.lg },
  back: { width: 44, height: 44, justifyContent: 'center' },
  pageTitle: { fontSize: 30, fontWeight: '800', color: colors.ink, marginTop: spacing.sm, marginBottom: spacing.lg },

  wheels: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: spacing.sm },
  band: {
    position: 'absolute', left: 0, right: 0, top: ITEM_H * 2, height: ITEM_H,
    borderRadius: 10, backgroundColor: colors.powerLight,
  },
  wheelItem: { height: ITEM_H, alignItems: 'center', justifyContent: 'center' },
  wheelText: { fontSize: 19, color: colors.ink },
  wheelTextOn: { fontWeight: '700' },

  tripText: { textAlign: 'center', fontSize: 15, color: colors.muted, marginTop: spacing.lg },
  errorText: { textAlign: 'center', fontSize: 13, color: colors.danger, marginTop: spacing.sm },

  label: { fontSize: 14, fontWeight: '700', color: colors.muted, marginTop: spacing.lg, marginBottom: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: {
    minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, marginRight: 8, marginBottom: 8,
    borderRadius: 20, borderWidth: 1.5, borderColor: colors.border,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.power },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  chipTextOn: { color: colors.white },

  spacer: { flex: 1 },
  done: { alignItems: 'center', paddingVertical: 16, borderRadius: radius.button, backgroundColor: colors.power },
  doneOff: { backgroundColor: colors.disabledSurface },
  doneText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));