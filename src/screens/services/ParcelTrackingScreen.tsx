import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { View, StyleSheet, Share } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { recordParcel } from '../../services/history';
import { formatParcelPickup, updateParcelStatus, type ParcelStatus } from '../../services/parcels';
import { openDialPad } from '../../utils/callDriver';
import { useLanguage } from '../../i18n/LanguageProvider';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelTracking'>;

const STEPS = ['Booked', 'Picked up', 'On the way', 'Delivered'];
const END = 30; // demo: the whole delivery takes 30 seconds
const PICKUP_TICK = 12; // demo: the rider reaches the pickup at this second
const FREE_WAIT_SEC = 3 * 60; // free waiting time after the rider arrives
const WAIT_RATE = 2; // rupees per minute after the free time. Later: from the API.
const NO_SHOW_AFTER_SEC = 5 * 60; // after this much paid waiting, the rider can cancel

export default function ParcelTrackingScreen({ navigation, route }: Props) {
  useAppTheme();
  const { parcel } = route.params;
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  const scheduled = parcel.pickupType === 'scheduled' && !!parcel.scheduledPickup;
  const [started, setStarted] = useState(() => !scheduled || parcel.scheduledPickup!.startAt <= Date.now());
  const [tick, setTick] = useState(0);
  const [handedOver, setHandedOver] = useState(false);
  const [waitSec, setWaitSec] = useState(0);

  // Hold a scheduled parcel at its booked state until the selected local pickup instant.
  useEffect(() => {
    if (!scheduled || started || !parcel.scheduledPickup) return;
    const remaining = parcel.scheduledPickup.startAt - Date.now();
    const timeout = setTimeout(() => setStarted(true), Math.max(0, remaining));
    return () => clearTimeout(timeout);
  }, [scheduled, started, parcel.scheduledPickup]);

  // Mock rider movement starts at pickup time (or immediately for Pickup now).
  // The rider stops at the pickup point until the sender hands over the parcel.
  useEffect(() => {
    if (!started) return;
    const id = setInterval(
      () => setTick((t) => (t >= PICKUP_TICK && !handedOver ? PICKUP_TICK : Math.min(t + 1, END))),
      1000
    );
    return () => clearInterval(id);
  }, [started, handedOver]);

  // Waiting timer runs while the rider is at the pickup point. Later: the backend saves the arrival time.
  const atPickup = started && tick >= PICKUP_TICK && !handedOver;
  useEffect(() => {
    if (!atPickup) return;
    const id = setInterval(() => setWaitSec((w) => w + 1), 1000);
    return () => clearInterval(id);
  }, [atPickup]);

  const freeLeft = Math.max(0, FREE_WAIT_SEC - waitSec);
  const extraSec = Math.max(0, waitSec - FREE_WAIT_SEC);
  const waitCharge = Math.ceil(extraSec / 60) * WAIT_RATE;
  const waitStage = extraSec === 0 ? 'free' : extraSec < NO_SHOW_AFTER_SEC ? 'charging' : 'noShow';
  const freeClock = Math.floor(freeLeft / 60) + ':' + String(freeLeft % 60).padStart(2, '0');
  const finalWait = handedOver ? waitCharge : 0; // charge added to the parcel fare

  const pickup = parcel.pickup;
  const drop = { latitude: parcel.drop.latitude, longitude: parcel.drop.longitude };
  const start = parcel.rider.start;

  const step = !started ? 0 : atPickup ? 0 : tick < 12 ? 0 : tick < 16 ? 1 : tick < END ? 2 : 3;
  const searching = !started || tick < 4;
  const delivered = started && step === 3;

  const parcelStatus: ParcelStatus = delivered ? 'delivered' : step === 2 ? 'in-transit' : step === 1 ? 'picked-up' : started ? 'finding' : 'scheduled';

  // Keep the parcel lifecycle record current without using the creation time as pickup time.
  useEffect(() => {
    const updated = { ...parcel, status: parcelStatus };
    updateParcelStatus(parcel.id, parcelStatus).catch(() => {});
    recordParcel(updated, finalWait).catch(() => {});
  }, [parcel, parcelStatus, finalWait]);

  let pos = start;
  if (tick <= 12) {
    const t = tick / 12;
    pos = {
      latitude: start.latitude + (pickup.latitude - start.latitude) * t,
      longitude: start.longitude + (pickup.longitude - start.longitude) * t,
    };
  } else if (tick <= 15) {
    pos = pickup;
  } else {
    const t = (tick - 15) / (END - 15);
    pos = {
      latitude: pickup.latitude + (drop.latitude - pickup.latitude) * t,
      longitude: pickup.longitude + (drop.longitude - pickup.longitude) * t,
    };
  }

  const [region] = useState(() => {
    const latDelta = Math.max(0.03, Math.abs(pickup.latitude - drop.latitude) * 2);
    const lonDelta = Math.max(0.03, Math.abs(pickup.longitude - drop.longitude) * 2);
    return {
      latitude: (pickup.latitude + drop.latitude) / 2 - latDelta * 0.2,
      longitude: (pickup.longitude + drop.longitude) / 2,
      latitudeDelta: latDelta,
      longitudeDelta: lonDelta,
    };
  });

  const locale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US';
  const statusText = scheduled && !started && parcel.scheduledPickup
    ? 'Scheduled pickup · ' + formatParcelPickup(parcel.scheduledPickup, locale)
    : searching
    ? 'Finding a rider...'
    : atPickup
    ? 'Rider has arrived at pickup'
    : step === 0
    ? 'Rider is on the way to pick up'
    : step === 1
    ? 'Parcel picked up'
    : step === 2
    ? 'Parcel is on the way'
    : 'Parcel delivered';

  const onShare = () =>
    Share.share({
      message: 'Track my YellaRide parcel: https://yellaride.app/parcel/' + parcel.id,
    });

  const goHome = () => navigation.reset({ index: 0, routes: [{ name: 'Main' }] });

  return (
    <View style={styles().container}>
      <MapView style={StyleSheet.absoluteFill} initialRegion={region} userInterfaceStyle={colors.scheme}>
        <Polyline coordinates={[pickup, drop]} strokeColor={colors.power} strokeWidth={3} />
        <Marker coordinate={pickup} title="Pickup" pinColor="green" />
        <Marker coordinate={drop} title={parcel.drop.name} pinColor="red" />
        {!searching && <Marker coordinate={pos} title={parcel.rider.name} pinColor="blue" />}
      </MapView>

      <View style={[styles().sheet, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles().handle} />
        <Text style={styles().status}>{statusText}</Text>

        <View style={styles().stepper}>
          {STEPS.map((s, i) => (
            <View key={s} style={styles().stepItem}>
              <View style={[styles().stepDot, i <= step && !searching && styles().stepDotOn]}>
                {i <= step && !searching && <Ionicons name="checkmark" size={12} color={colors.white} />}
              </View>
              <Text style={[styles().stepLabel, i <= step && !searching && styles().stepLabelOn]}>{s}</Text>
            </View>
          ))}
        </View>

        {atPickup && !searching && (
          <View style={[styles().waitCard, waitStage === 'charging' && styles().waitAmber, waitStage === 'noShow' && styles().waitRed]}>
            <View style={styles().waitTop}>
              <Ionicons
                name="timer-outline"
                size={22}
                color={waitStage === 'free' ? colors.power : waitStage === 'charging' ? '#B26A00' : colors.danger}
              />
              <Text style={styles().waitTitle}>
                {waitStage === 'free' ? 'Free waiting time' : 'Waiting charge'}
              </Text>
              <Text style={[styles().waitValue, waitStage === 'noShow' && { color: colors.danger }]}>
                {waitStage === 'free' ? freeClock : '\u20B9' + waitCharge}
              </Text>
            </View>
            {waitStage === 'free' && (
              <View style={styles().waitTrack}>
                <View style={[styles().waitFill, { width: ((freeLeft / FREE_WAIT_SEC) * 100) + '%' }]} />
              </View>
            )}
            <Text style={styles().waitNote}>
              {waitStage === 'free'
                ? 'Please reach the pickup point. After this, \u20B9' + WAIT_RATE + ' per minute is charged.'
                : waitStage === 'charging'
                ? '\u20B9' + WAIT_RATE + ' per minute. Please come to the pickup point.'
                : 'The driver can now cancel this ride. A no-show fee may apply.'}
            </Text>
          </View>
        )}

        {!searching && !delivered && (
          <View style={styles().otpRow}>
            {step === 0 && (
              <View style={styles().otpCard}>
                <Text style={styles().otpLabel}>Pickup OTP</Text>
                <Text style={styles().otpValue}>{parcel.pickupOtp}</Text>
              </View>
            )}
            <View style={styles().otpCard}>
              <Text style={styles().otpLabel}>Delivery OTP (give to receiver)</Text>
              <Text style={styles().otpValue}>{parcel.deliveryOtp}</Text>
            </View>
          </View>
        )}

        {atPickup && !searching && (
          <Pressable style={styles().button} onPress={() => setHandedOver(true)}>
            <Text style={styles().buttonText}>Hand over parcel (demo: pickup OTP verified)</Text>
          </Pressable>
        )}

        {delivered && (
          <View style={styles().proof}>
            <Ionicons name="checkmark-circle" size={28} color={colors.success} />
            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              <Text style={styles().proofTitle}>Delivered to {parcel.receiverName}</Text>
              <Text style={styles().muted}>Delivery OTP {parcel.deliveryOtp} verified</Text>
              {finalWait > 0 && <Text style={styles().muted}>Waiting charge {'\u20B9'}{finalWait} included</Text>}
            </View>
          </View>
        )}

        {!searching && (
          <View style={styles().riderRow}>
            <View style={styles().avatar}>
              <Text style={styles().avatarText} translate={false}>{parcel.rider.name.charAt(0)}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              <Text style={styles().name} translate={false}>{parcel.rider.name}</Text>
              <Text style={styles().muted}>{parcel.type} {'\u00B7'} {parcel.weightLabel} {'\u00B7'} {'\u20B9'}{parcel.fare + finalWait}</Text>
            </View>
            <Pressable
              style={styles().iconBtn}
              onPress={() => { void openDialPad(parcel.rider.name, parcel.rider.phone); }}
              accessibilityRole="button"
              accessibilityLabel={`Call rider ${parcel.rider.name}`}
              accessibilityHint="Opens the phone dial pad with the rider number pre-filled"
            >
              <Ionicons name="call-outline" size={22} color={colors.power} />
            </Pressable>
            <Pressable style={styles().iconBtn} onPress={onShare}>
              <Ionicons name="share-social-outline" size={22} color={colors.power} />
            </Pressable>
          </View>
        )}

        {delivered && (
          <Pressable style={styles().button} onPress={goHome}>
            <Text style={styles().buttonText}>Done</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.powerLight },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.surface,
    borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: spacing.md,
    paddingTop: spacing.sm, elevation: 14,
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.sm },
  status: { fontSize: 18, fontWeight: '700', color: colors.ink },
  stepper: { flexDirection: 'row', marginTop: spacing.md },
  stepItem: { flex: 1, alignItems: 'center' },
  stepDot: {
    width: 22, height: 22, borderRadius: 11, backgroundColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  stepDotOn: { backgroundColor: colors.power },
  stepLabel: { marginTop: 4, fontSize: 11, fontWeight: '600', color: colors.muted, textAlign: 'center' },
  stepLabelOn: { color: colors.ink },
  waitCard: { marginTop: spacing.md, padding: spacing.sm, borderRadius: radius.card, backgroundColor: colors.powerLight },
  waitAmber: { backgroundColor: colors.warningSurface },
  waitRed: { backgroundColor: colors.dangerSurface },
  waitTop: { flexDirection: 'row', alignItems: 'center' },
  waitTitle: { flex: 1, marginLeft: spacing.xs, fontSize: 14, fontWeight: '700', color: colors.ink },
  waitValue: { fontSize: 20, fontWeight: '800', color: colors.ink },
  waitTrack: { height: 6, borderRadius: 3, backgroundColor: colors.border, marginTop: spacing.xs, overflow: 'hidden' },
  waitFill: { height: 6, borderRadius: 3, backgroundColor: colors.power },
  waitNote: { marginTop: spacing.xs, fontSize: 12, color: colors.muted },
  otpRow: { flexDirection: 'row', marginTop: spacing.md },
  otpCard: {
    flex: 1, marginRight: spacing.sm, padding: spacing.sm, borderRadius: radius.card,
    backgroundColor: colors.powerLight,
  },
  otpLabel: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  otpValue: { fontSize: 24, fontWeight: '800', color: colors.ink, marginTop: 2, letterSpacing: 4 },
  proof: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, padding: spacing.md,
    borderRadius: radius.card, backgroundColor: colors.successSurface,
  },
  proofTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  riderRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.powerLight,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontSize: 18, fontWeight: '700', color: colors.power },
  name: { fontSize: 15, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 12, color: colors.muted, marginTop: 2 },
  iconBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.powerLight,
    alignItems: 'center', justifyContent: 'center', marginLeft: spacing.sm,
  },
  button: { marginTop: spacing.md, backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));