import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useRef, useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Modal, ActivityIndicator, Image, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { SHARED_STOPS, SHARED_FARE, FIRST_HOUR, LAST_HOUR, stopPoint } from '../../data/sharedAuto';
import type { RideRequest } from '../../types/ride';
import { distanceKm } from '../../utils/distance';
import { defaultRegion } from '../../data/places';
import {
  addScheduledRide, formatTime, formatPickup, isFarEnough, MIN_AHEAD_MINUTES,
} from '../../services/scheduled';
import { getPaymentPrefs } from '../../services/paymentPrefs';
import BookingForSheet, { type Rider } from '../../components/BookingForSheet';
import TimeWheel from '../../components/TimeWheel';
import { getSavedRiders, saveRiders } from '../../services/rider';
import { getProfile } from '../../services/userProfile';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

const HEADER = require('../../../assets/plan/shared-auto-header.jpg');
const FOOTER = require('../../../assets/plan/footer-wave.png');
const FOOTER_DARK = require('../../../assets/plan/footer-wave-dark.png');
const DARK_PAGE = '#0E121B';
const edge = () => (colors.scheme === 'dark' ? colors.border : 'transparent');
const HEADER_RATIO = 608 / 1621; // image height / width

type Props = NativeStackScreenProps<RootStackParamList, 'SharedAuto'>;
type Picker = 'pickup' | 'drop' | 'time';
type Mode = 'now' | 'later';

const GREEN = '#0A8A3F';
const SLOT_MINUTES = 1; // the time wheel moves one minute at a time

// Pickup slots for today and tomorrow that are far enough ahead.
function buildSlots() {
  const days: { key: number; times: number[] }[] = [];
  for (let i = 0; i < 2; i++) {
    const start = new Date();
    start.setDate(start.getDate() + i);
    start.setHours(0, 0, 0, 0);
    const times: number[] = [];
    for (let m = FIRST_HOUR * 60; m <= LAST_HOUR * 60; m += SLOT_MINUTES) {
      const t = new Date(start).setHours(0, m, 0, 0);
      if (isFarEnough(t)) times.push(t);
    }
    if (times.length) days.push({ key: start.getTime(), times });
  }
  return days;
}

// Why Shared Auto cannot be booked right now, or an empty string when it can.
function nowProblem(): string {
  const d = new Date();
  const minutes = d.getHours() * 60 + d.getMinutes();
  if (minutes < FIRST_HOUR * 60 || minutes > LAST_HOUR * 60) {
    const first = new Date().setHours(0, FIRST_HOUR * 60, 0, 0);
    const last = new Date().setHours(0, LAST_HOUR * 60, 0, 0);
    return 'Shared Auto runs from ' + formatTime(first) + ' to ' + formatTime(last) + '.';
  }
  return '';
}

// Why a time cannot be booked, or an empty string when it can.
function slotProblem(t: number): string {
  if (!isFarEnough(t)) return 'Pickup must be at least ' + MIN_AHEAD_MINUTES + ' minutes from now.';
  const d = new Date(t);
  const minutes = d.getHours() * 60 + d.getMinutes();
  if (minutes < FIRST_HOUR * 60 || minutes > LAST_HOUR * 60) {
    const first = new Date().setHours(0, FIRST_HOUR * 60, 0, 0);
    const last = new Date().setHours(0, LAST_HOUR * 60, 0, 0);
    return 'Shared Auto runs from ' + formatTime(first) + ' to ' + formatTime(last) + '.';
  }
  return '';
}

export default function SharedAutoScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const bannerH = Math.round(width * HEADER_RATIO);
  const footerSource = Image.resolveAssetSource(FOOTER);
  const footerH = footerSource?.width && footerSource?.height ? Math.round((width * footerSource.height) / footerSource.width) : Math.round(width * 0.4);
  const bgGradient: [string, string, ...string[]] =
    colors.scheme === 'dark' ? [DARK_PAGE, DARK_PAGE] : ['#E4EEFF', '#F4F8FF', '#FFFFFF'];
  const [mode, setMode] = useState<Mode>('now');
  const [reversed, setReversed] = useState(false);
  const [pickup, setPickup] = useState<string | null>(null);
  const [drop, setDrop] = useState<string | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [draft, setDraft] = useState<number | null>(null); // time on the wheels, before Done
  const [session, setSession] = useState(0); // changes each time the time sheet opens
  const [picker, setPicker] = useState<Picker | null>(null);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [passenger, setPassenger] = useState<Rider | null>(null);
  const [passengerOpen, setPassengerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reserved, setReserved] = useState(false);
  const submitLock = useRef(false);

  useEffect(() => {
    getSavedRiders().then(setRiders).catch(() => {});
  }, []);

  const stops = reversed ? [...SHARED_STOPS].reverse() : SHARED_STOPS;
  const from = stops[0];
  const to = stops[stops.length - 1];

  // Pickup can be any stop except the last. Drop must come after the pickup.
  const pickupChoices = stops.slice(0, -1);
  const dropChoices = stops.slice(pickup ? stops.indexOf(pickup) + 1 : 1);

  const days = buildSlots();
  const [openedAt] = useState(Date.now);
  const firstSlot = days[0]?.times[0] ?? openedAt;
  const selectedSlotAvailable = slot !== null && slotProblem(slot) === '';
  const draftProblem = draft === null ? '' : slotProblem(draft);

  // Opens the time wheels on the chosen slot, or on the earliest slot that can be booked.
  const openTime = () => {
    setDraft(slot !== null && slotProblem(slot) === '' ? slot : firstSlot);
    setSession((s) => s + 1);
    setPicker('time');
  };

  const onTimeDone = () => {
    if (draft === null || draftProblem) return;
    setSlot(draft);
    setPicker(null);
  };

  const onSwap = () => {
    setReversed(!reversed);
    setPickup(null);
    setDrop(null);
    setSlot(null);
  };

  const choosePickup = (name: string) => {
    setPickup(name);
    // Clear the drop if it is no longer after the pickup.
    if (drop && stops.indexOf(drop) <= stops.indexOf(name)) setDrop(null);
    setPicker(null);
  };

  const onAddPassenger = (rider: Rider) => {
    const next = [rider, ...riders.filter((saved) => saved.phone !== rider.phone)].slice(0, 10);
    setRiders(next);
    setPassenger(rider);
    saveRiders(next).catch(() => localizedAlert('Contact not saved', 'This passenger will be included in the current booking, but could not be added to saved contacts.'));
  };

  const onRemovePassenger = (rider: Rider) => {
    const next = riders.filter((saved) => saved.id !== rider.id);
    setRiders(next);
    if (passenger?.id === rider.id) setPassenger(null);
    saveRiders(next).catch(() => localizedAlert('Contact not removed', 'The saved contact could not be updated. Please try again.'));
  };

  // Leave now: goes to the same booking flow as other rides (confirm, find driver, arrive, trip).
  const onBookNow = async () => {
    if (!pickup || !drop || saving || submitLock.current) return;
    const problem = nowProblem();
    if (problem) {
      localizedAlert('Shared Auto is closed', problem);
      return;
    }
    submitLock.current = true;
    setSaving(true);
    try {
      const { method } = await getPaymentPrefs();
      // Stop positions are approximate prototype data until the route service is connected.
      const from = stopPoint(pickup);
      const to = stopPoint(drop);
      const km = Math.max(1, distanceKm(from, to) * 1.3);
      const travelMin = Math.max(5, Math.round((km / 20) * 60));
      const ride: RideRequest = {
        pickup: from,
        pickupName: pickup,
        destination: { id: 'shared-' + drop, name: drop, address: 'Shared Auto stop', ...to },
        vehicle: {
          id: 'auto',
          name: 'Shared Auto',
          subtitle: 'Shared ride on a fixed route',
          icon: 'rickshaw',
          illustration: 'shared-auto',
          seats: 1,
          base: SHARED_FARE,
          perKm: 0,
          etaMin: 5,
          fare: SHARED_FARE,
          dropTime: formatTime(Date.now() + (5 + travelMin) * 60 * 1000),
        },
        paymentMethod: method,
        womenPriority: false,
        extraLuggage: false,
        rider: passenger,
      };
      navigation.navigate('BookingConfirm', { ride });
    } catch {
      localizedAlert('Could not start booking', 'Please try again.');
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  };

  const onSchedule = () => {
    if (!pickup || !drop || !selectedSlotAvailable || slot === null) return;
    if (!isFarEnough(slot)) {
      setSlot(null);
      localizedAlert('Choose a later time', 'Pickup must be at least ' + MIN_AHEAD_MINUTES + ' minutes from now.');
      return;
    }

    const save = async () => {
      if (submitLock.current) return;
      submitLock.current = true;
      setSaving(true);
      try {
        const [{ method }, profile] = await Promise.all([getPaymentPrefs(), getProfile().catch(() => null)]);
        // Shared stop coordinates and availability are prototype data until the route service is connected.
        const point = { latitude: defaultRegion.latitude, longitude: defaultRegion.longitude };
        const saved = await addScheduledRide({
          at: slot,
          repeat: 'once',
          serviceType: 'shared-auto',
          bookingType: 'scheduled',
          pickup: point,
          pickupName: pickup,
          pickupAddress: 'Shared Auto stop',
          destination: { id: 'shared-' + drop, name: drop, address: 'Shared Auto stop', ...point },
          vehicleName: 'Shared Auto',
          vehicleIcon: 'rickshaw',
          fare: SHARED_FARE,
          paymentMethod: method,
          rider: passenger ?? (profile && (profile.name || profile.phone) ? { id: 'me', name: profile.name || 'Me', phone: profile.phone } : null),
        });
        setReserved(true);
        localizedAlert(
          'Shared Auto scheduled',
          `${saved.pickupName} to ${saved.destination.name}\n${formatPickup(saved.at)}\nPassenger: ${saved.rider?.name || 'For me'}\nFare: ₹${saved.fare}`,
          [{ text: 'View Upcoming rides', onPress: () => navigation.reset({
            index: 1,
            routes: [{ name: 'Main' }, { name: 'MyRides', params: { tab: 'upcoming' } }],
          }) }]
        );
      } catch {
        localizedAlert('Could not schedule Shared Auto', 'Your stop, passenger and time selections are saved on this screen. Check your connection or storage, then retry.', [
          { text: 'Not now', style: 'cancel' },
          { text: 'Retry', onPress: () => { void save(); } },
        ]);
        setSaving(false);
        submitLock.current = false;
      } finally {
        if (!reserved) setSaving(false);
      }
    };

    localizedAlert(
      'Schedule Shared Auto?',
      pickup + ' to ' + drop + '\n' + formatPickup(slot) + '\nPassenger: ' + (passenger?.name || 'For me') + '\nFare: ₹' + SHARED_FARE +
        '\n\nPrototype route and availability. This reservation will be saved on this phone.',
      [{ text: 'Not now', style: 'cancel' }, { text: 'Schedule', onPress: () => { void save(); } }]
    );
  };

  const field = (value: string | null, placeholder: string, target: Picker) => (
    <Pressable style={[styles().field, !!value && styles().fieldOn]} onPress={() => (target === 'time' ? openTime() : setPicker(target))} accessibilityRole="button" accessibilityLabel={`${target === 'pickup' ? 'Pickup point' : target === 'drop' ? 'Drop point' : 'Pickup time slot'}: ${value ?? placeholder}`} accessibilityState={{ selected: !!value }}>
      <Text style={[styles().fieldText, !value && styles().placeholder]} numberOfLines={1}>
        {value ?? placeholder}
      </Text>
      <Ionicons name="chevron-down" size={20} color={colors.muted} />
    </Pressable>
  );

  const stopChoices = picker === 'pickup' ? pickupChoices : dropChoices;

  return (
    <LinearGradient colors={bgGradient} style={styles().container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 0 }} showsVerticalScrollIndicator={false}>
        <View style={[styles().banner, { height: insets.top + bannerH }]}>
          <Image source={HEADER} style={{ position: 'absolute', left: 0, bottom: 0, width, height: bannerH }} resizeMode="cover" accessibilityLabel="Join the ride, enjoy the savings" />
          <Pressable style={[styles().back, { top: insets.top + 8 }]} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
            <Ionicons name="arrow-back" size={24} color={colors.ink} />
          </Pressable>
        </View>

        <View style={styles().card}>
          <View style={styles().modeRow}>
            {(['now', 'later'] as const).map((value) => (
              <Pressable
                key={value}
                style={[styles().modeChip, mode === value && styles().modeChipOn]}
                onPress={() => setMode(value)}
                accessibilityRole="radio"
                accessibilityState={{ selected: mode === value }}
              >
                <Text style={[styles().modeText, mode === value && styles().modeTextOn]}>
                  {value === 'now' ? 'Leave now' : 'Schedule'}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles().routeRow}>
            <Text style={styles().routeText}>{from} {'\u2192'} {to}</Text>
            <Pressable style={styles().swap} onPress={onSwap} accessibilityLabel="Change direction">
              <Ionicons name="swap-horizontal" size={22} color={colors.power} />
            </Pressable>
          </View>

          {field(pickup, 'Tap to select pickup point', 'pickup')}
          {field(drop, 'Tap to select drop point', 'drop')}

          <Pressable style={styles().passengerChip} onPress={() => setPassengerOpen(true)} accessibilityRole="button" accessibilityLabel={passenger ? `Passenger: ${passenger.name}. Change passenger` : 'Passenger: For me. Change passenger'}>
            <Ionicons name="person-outline" size={19} color={colors.ink} />
            <Text style={styles().passengerText} numberOfLines={1}>{passenger ? 'For ' + passenger.name : 'For me'}</Text>
            <Ionicons name="chevron-down" size={18} color={colors.ink} />
          </Pressable>

          {mode === 'later' ? (
            <>
              <Text style={styles().heading}>Select pickup time slot</Text>
              {field(slot !== null && selectedSlotAvailable ? formatPickup(slot) : null, 'Tap to select pickup slot', 'time')}
              <Text style={styles().prototypeNote}>Prototype route, fare and availability · choose any minute</Text>

              <Pressable style={[styles().button, (!pickup || !drop || !selectedSlotAvailable || saving || reserved) && styles().buttonDisabled]} onPress={onSchedule} disabled={!pickup || !drop || !selectedSlotAvailable || saving || reserved} accessibilityRole="button" accessibilityState={{ disabled: !pickup || !drop || !selectedSlotAvailable || saving || reserved }}>
                {saving ? <ActivityIndicator color={colors.white} /> : <Text style={styles().buttonText}>Schedule Shared Auto for {'\u20B9'}{SHARED_FARE}</Text>}
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles().prototypeNote}>Prototype route, fare and availability</Text>
              <Pressable style={[styles().button, (!pickup || !drop || saving) && styles().buttonDisabled]} onPress={() => { void onBookNow(); }} disabled={!pickup || !drop || saving} accessibilityRole="button" accessibilityState={{ disabled: !pickup || !drop || saving }}>
                {saving ? <ActivityIndicator color={colors.white} /> : <Text style={styles().buttonText}>Book Shared Auto for {'\u20B9'}{SHARED_FARE}</Text>}
              </Pressable>
            </>
          )}
        </View>

        <View style={styles().card}>
          <Text style={styles().heading}>Shared Auto stops</Text>
          <Text style={styles().sub}>Travel to or from any stop</Text>
          <View style={{ marginTop: spacing.md }}>
            {stops.map((name, i) => (
              <View key={name}>
                <View style={styles().stopRow}>
                  <View style={styles().dot} />
                  <Text style={styles().stopName}>{name}</Text>
                  {name === pickup && <Text style={styles().tag}>Pickup</Text>}
                  {name === drop && <Text style={styles().tag}>Drop</Text>}
                </View>
                {i < stops.length - 1 && <View style={styles().line} />}
              </View>
            ))}
          </View>
        </View>
        <Image source={colors.scheme === 'dark' ? FOOTER_DARK : FOOTER} style={{ width, height: footerH, marginTop: spacing.md }} resizeMode="stretch" />
      </ScrollView>

      <Modal visible={picker !== null} transparent animationType="slide" onRequestClose={() => setPicker(null)}>
        <View style={styles().backdrop}>
          <View style={[styles().sheet, { paddingBottom: insets.bottom + 12 }]}>
            <View style={styles().sheetHead}>
              <Text style={styles().sheetTitle}>
                {picker === 'pickup' ? 'Pickup point' : picker === 'drop' ? 'Drop point' : 'Pickup time slot'}
              </Text>
              <Pressable hitSlop={12} onPress={() => setPicker(null)}>
                <Ionicons name="close" size={26} color={colors.ink} />
              </Pressable>
            </View>

            {picker === 'time' ? (
              <>
                <TimeWheel key={'t' + session} days={days.map((d) => d.key)} initial={draft ?? firstSlot} onChange={setDraft} />
                {!!draftProblem && <Text style={styles().errorText}>{draftProblem}</Text>}
                <Pressable
                  style={[styles().button, !!draftProblem && styles().buttonDisabled]}
                  onPress={onTimeDone}
                  disabled={!!draftProblem}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !!draftProblem }}
                >
                  <Text style={styles().buttonText}>Done</Text>
                </Pressable>
              </>
            ) : (
              <ScrollView style={styles().list}>
                {stopChoices.map((name) => (
                  <Pressable
                    key={name}
                    style={styles().option}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: name === (picker === 'pickup' ? pickup : drop) }}
                    onPress={() => {
                      if (picker === 'pickup') choosePickup(name);
                      else {
                        setDrop(name);
                        setPicker(null);
                      }
                    }}
                  >
                    <View style={styles().dot} />
                    <Text style={styles().stopName}>{name}</Text>
                    {name === (picker === 'pickup' ? pickup : drop) && (
                      <Ionicons name="checkmark" size={22} color={colors.power} />
                    )}
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
      <BookingForSheet
        visible={passengerOpen}
        riders={riders}
        selected={passenger}
        onSelect={setPassenger}
        onAdd={onAddPassenger}
        onRemove={onRemovePassenger}
        onClose={() => setPassengerOpen(false)}
        title={mode === 'now' ? 'Book Shared Auto for' : 'Reserve Shared Auto for'}
        selfLabel="For me"
        addLabel="Add new contact"
        addTitle="Add new contact"
        saveLabel="Save contact"
        enableContactPicker
      />
    </LinearGradient>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.scheme === 'dark' ? DARK_PAGE : colors.surface },
  banner: { backgroundColor: '#41CBFC' },
  back: {
    position: 'absolute', left: spacing.md, zIndex: 2,
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', elevation: 4, borderWidth: 1, borderColor: edge(),
  },
  card: {
    marginHorizontal: spacing.md, marginTop: spacing.md, padding: spacing.md,
    borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: edge(),
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  modeRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  modeChip: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 23, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  modeChipOn: { borderColor: colors.power, backgroundColor: colors.power },
  modeText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  modeTextOn: { color: colors.white },
  routeRow: { flexDirection: 'row', alignItems: 'center' },
  routeText: { flex: 1, fontSize: 17, fontWeight: '800', color: colors.ink },
  swap: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.powerLight,
    alignItems: 'center', justifyContent: 'center', marginLeft: spacing.sm,
  },
  field: {
    flexDirection: 'row', alignItems: 'center', minHeight: 52, marginTop: spacing.sm,
    paddingHorizontal: spacing.md, borderRadius: 26, borderWidth: 1.5, borderColor: colors.border,
  },
  fieldOn: { borderColor: colors.power },
  fieldText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink },
  placeholder: { color: colors.muted, fontWeight: '400' },
  heading: { fontSize: 17, fontWeight: '800', color: colors.ink, marginTop: spacing.sm },
  passengerChip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44, marginTop: spacing.sm, paddingHorizontal: spacing.md, borderRadius: 24, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  passengerText: { maxWidth: 190, marginHorizontal: spacing.sm, color: colors.ink, fontSize: 15, fontWeight: '600' },
  prototypeNote: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: spacing.xs },
  sub: { fontSize: 14, color: colors.muted, marginTop: 4 },
  button: {
    marginTop: spacing.md, minHeight: 54, alignItems: 'center', justifyContent: 'center',
    borderRadius: 27, backgroundColor: colors.power,
  },
  buttonDisabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  stopRow: { flexDirection: 'row', alignItems: 'center', minHeight: 28 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 5, borderColor: GREEN },
  line: { width: 2, height: 22, marginLeft: 7, backgroundColor: colors.border },
  stopName: { flex: 1, marginLeft: spacing.md, fontSize: 15, color: colors.ink },
  tag: {
    fontSize: 12, fontWeight: '700', color: colors.power, backgroundColor: colors.powerLight,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, overflow: 'hidden',
  },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    backgroundColor: colors.surface, paddingHorizontal: spacing.md, paddingTop: spacing.md,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
  },
  sheetHead: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md,
  },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: colors.ink },
  list: { maxHeight: 360 },
  option: {
    flexDirection: 'row', alignItems: 'center', minHeight: 52,
    borderBottomWidth: 1, borderBottomColor: colors.divider,
  },
  errorText: { textAlign: 'center', fontSize: 13, color: colors.danger, marginTop: spacing.sm },
}));