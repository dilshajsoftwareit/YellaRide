import { usePageStyle } from '../../theme/AppBackground';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LocalizedPressable as Pressable, LocalizedText as Text } from '../../i18n/Localized';
import type { RootStackParamList } from '../../navigation/types';
import { useIntercityTrip } from '../../context/IntercityTripContext';
import {
  departureTimeProblem,
  earliestDeparture,
  formatReservationDateTime,
  localDateKey,
  localDateTime,
  MIN_RETURN_GAP_MINUTES,
  RESERVATION_WINDOW_DAYS,
  returnTimeProblem,
} from '../../utils/intercitySchedule';
import TimeWheel from '../../components/TimeWheel';
import { colors, radius, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ReserveForLater'>;
type Tab = 'departure' | 'return';

const pad2 = (value: number) => String(value).padStart(2, '0');
// A time on the wheel (milliseconds) as the "HH:mm" text used everywhere else.
function timeKeyOf(ms: number): string {
  const d = new Date(ms);
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}
function msOf(dateKey: string | null, timeKey: string | null): number | null {
  if (!dateKey || !timeKey) return null;
  return localDateTime(dateKey, timeKey)?.getTime() ?? null;
}

export default function IntercityReserveScreen({ navigation, route }: Props) {
  const pageStyle = usePageStyle();
  const insets = useSafeAreaInsets();
  const { trip, updateTrip } = useIntercityTrip();
  const pickup = trip.pickup ?? route.params.pickup;
  const destination = trip.destination ?? route.params.destination;
  const isRoundTrip = trip.tripType === 'round-trip';

  // Start on the saved reservation when it is still allowed, otherwise on the earliest allowed time.
  const [departureAt, setDepartureAt] = useState<number>(() => {
    const saved = msOf(
      trip.reservedDate ?? route.params.savedReservation?.reservedDate ?? null,
      trip.reservedTime ?? route.params.savedReservation?.reservedTime ?? null
    );
    return saved !== null && !departureTimeProblem(saved) ? saved : earliestDeparture();
  });
  const [returnAt, setReturnAt] = useState<number | null>(() => {
    if (trip.tripType !== 'round-trip') return null;
    const saved = msOf(
      trip.returnDate ?? route.params.savedReservation?.returnDate ?? null,
      trip.returnTime ?? null
    );
    return saved !== null ? saved : null;
  });
  const [tab, setTab] = useState<Tab>('departure');

  // Today and every day up to the reservation limit.
  const days = useMemo(
    () => Array.from({ length: RESERVATION_WINDOW_DAYS + 1 }, (_, index) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() + index);
      return d.getTime();
    }),
    []
  );

  const departureProblem = departureTimeProblem(departureAt);
  const returnProblem = isRoundTrip && returnAt !== null ? returnTimeProblem(returnAt, departureAt) : '';
  const activeProblem = tab === 'departure' ? departureProblem : returnProblem;
  const onReturnTab = isRoundTrip && tab === 'return';
  const canContinue = onReturnTab
    ? !departureProblem && returnAt !== null && !returnProblem
    : !departureProblem;

  const onDepartureWheel = useCallback((ms: number) => {
    setDepartureAt(ms);
    // A return that is now too close to the new departure has to be chosen again.
    setReturnAt((current) => (current !== null && current < ms + MIN_RETURN_GAP_MINUTES * 60 * 1000 ? null : current));
  }, []);
  const onReturnWheel = useCallback((ms: number) => setReturnAt(ms), []);

  const backToTimeSheet = () => navigation.popTo('Intercity', { openPickupTimeSheet: true });

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tab === 'return') {
        setTab('departure');
        return true;
      }
      navigation.popTo('Intercity', { openPickupTimeSheet: true });
      return true;
    });
    return () => subscription.remove();
  }, [tab, navigation]);

  const onPrimary = () => {
    if (!canContinue) return;
    if (isRoundTrip && tab === 'departure') {
      setTab('return');
      return;
    }
    updateTrip({
      pickupMode: 'reserved',
      reservedDate: localDateKey(new Date(departureAt)),
      reservedTime: timeKeyOf(departureAt),
      returnDate: isRoundTrip && returnAt !== null ? localDateKey(new Date(returnAt)) : null,
      returnTime: isRoundTrip && returnAt !== null ? timeKeyOf(returnAt) : null,
    });
    navigation.popTo('Intercity', { openPickupTimeSheet: false });
  };

  const departureLabel = formatReservationDateTime(localDateKey(new Date(departureAt)), timeKeyOf(departureAt));
  const returnLabel = returnAt !== null ? formatReservationDateTime(localDateKey(new Date(returnAt)), timeKeyOf(returnAt)) : '';
  const returnInitial = returnAt ?? departureAt + MIN_RETURN_GAP_MINUTES * 60 * 1000;
  const primaryLabel = isRoundTrip && tab === 'departure' ? 'Next: return time' : 'Confirm reservation';

  return (
    <View style={[styles().container, { paddingTop: insets.top }, pageStyle]}>
      <View style={styles().header}>
        <Pressable style={styles().backButton} onPress={backToTimeSheet} accessibilityRole="button" accessibilityLabel="Back to pickup time options">
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Reserve for later</Text>
      </View>

      <View style={styles().body}>
        <Text style={styles().route} numberOfLines={1} translate={false}>
          {pickup.name} {'\u2192'} {destination.name} {'\u00B7'} {isRoundTrip ? 'Round trip' : 'One way'}
        </Text>

        {isRoundTrip ? (
          <View style={styles().tabs}>
            {(['departure', 'return'] as const).map((value) => {
              const disabled = value === 'return' && !!departureProblem;
              return (
                <Pressable
                  key={value}
                  style={[styles().tab, tab === value && styles().tabOn, disabled && styles().tabOff]}
                  onPress={() => setTab(value)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityState={{ selected: tab === value, disabled }}
                >
                  <Text style={[styles().tabText, tab === value && styles().tabTextOn]}>
                    {value === 'departure' ? 'Departure' : 'Return'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <Text style={styles().intro}>{tab === 'return' && isRoundTrip ? 'Choose a return pickup time' : 'Choose a pickup time'}</Text>

        <View style={styles().wheelBox}>
          {tab === 'departure' || !isRoundTrip ? (
            <TimeWheel key="departure" days={days} initial={departureAt} onChange={onDepartureWheel} />
          ) : (
            <TimeWheel key="return" days={days} initial={returnInitial} onChange={onReturnWheel} />
          )}
        </View>

        <Text style={styles().summary} translate={false}>
          {isRoundTrip ? 'Departure: ' : ''}{departureLabel}
        </Text>
        {isRoundTrip && returnLabel ? (
          <Text style={styles().summary} translate={false}>{'Return: ' + returnLabel}</Text>
        ) : null}
        {!!activeProblem ? <Text style={styles().errorText} accessibilityRole="alert">{activeProblem}</Text> : null}
        <Text style={styles().note}>Driver is assigned closer to pickup time.</Text>
      </View>

      <View style={[styles().footer, pageStyle, { paddingBottom: insets.bottom + 10 }]}>
        <Pressable
          style={[styles().primaryButton, !canContinue && styles().disabled]}
          onPress={onPrimary}
          disabled={!canContinue}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canContinue }}
        >
          <Text style={styles().primaryText}>{primaryLabel}</Text>
        </Pressable>
        <Pressable style={styles().cancelButton} onPress={backToTimeSheet} accessibilityRole="button">
          <Text style={styles().cancelText}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { minHeight: 62, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm },
  backButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: colors.ink, fontSize: 21, fontWeight: '700', marginLeft: spacing.md },
  body: { flex: 1, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  route: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  tabs: { flexDirection: 'row', padding: 4, marginTop: spacing.md, borderRadius: radius.button, backgroundColor: colors.powerLight },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: radius.button - 2, borderWidth: 2, borderColor: 'transparent' },
  tabOn: { backgroundColor: colors.surface, borderColor: colors.ink },
  tabOff: { opacity: 0.45 },
  tabText: { fontSize: 15, fontWeight: '600', color: colors.muted },
  tabTextOn: { color: colors.ink },
  intro: { color: colors.muted, fontSize: 15, fontWeight: '600', marginTop: spacing.lg },
  wheelBox: { marginTop: spacing.md },
  summary: { marginTop: spacing.lg, textAlign: 'center', color: colors.ink, fontSize: 17, fontWeight: '700' },
  errorText: { marginTop: spacing.sm, textAlign: 'center', color: colors.danger, fontSize: 13 },
  note: { marginTop: spacing.md, textAlign: 'center', color: colors.muted, fontSize: 13 },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.surface, gap: spacing.sm },
  primaryButton: { minHeight: 54, borderRadius: radius.button, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: colors.surface, fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.42 },
  cancelButton: { minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: radius.button, backgroundColor: colors.subtleSurface },
  cancelText: { color: colors.ink, fontSize: 16, fontWeight: '600' },
}));