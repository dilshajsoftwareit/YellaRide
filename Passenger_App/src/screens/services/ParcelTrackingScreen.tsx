import { ThemedBackground } from '../../theme/AppBackground';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Share } from 'react-native';
import MapView, { Marker, Polyline } from '../../components/maps/AppMap';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { recordParcel } from '../../services/history';
import { chatDriver, formatParcelPickup, riderDetails, updateParcelStatus, type ParcelStatus } from '../../services/parcels';
import { openDialPad } from '../../utils/callDriver';
import { useLanguage } from '../../i18n/LanguageProvider';
import ParcelCodeCard from '../../components/ParcelCodeCard';
import ParcelRiderCard from '../../components/ParcelRiderCard';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelTracking'>;

// This screen is the PICKUP part: finding a rider, rider on the way, rider arrived, pickup OTP and QR.
// After the hand over, the DELIVERY screen takes over (delivery OTP and QR).
const STEPS = ['Booked', 'Picked up', 'On the way', 'Delivered'];
const PICKUP_TICK = 12; // demo: the rider reaches the pickup at this second
const FREE_WAIT_SEC = 3 * 60; // free waiting time after the rider arrives
const WAIT_RATE = 2; // rupees per minute after the free time. Later: from the API.
const NO_SHOW_AFTER_SEC = 5 * 60; // after this much paid waiting, the rider can cancel

const edge = () => (colors.scheme === 'dark' ? colors.border : 'transparent');

function Action({
  icon, label, onPress, danger,
}: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable style={styles().action} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <View style={[styles().actionIcon, danger && styles().actionIconDanger]}>
        <Ionicons name={icon} size={22} color={danger ? colors.danger : colors.power} />
      </View>
      <Text style={[styles().actionLabel, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

export default function ParcelTrackingScreen({ navigation, route }: Props) {
  useAppTheme();
  const { parcel } = route.params;
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  // Soft theme tint at the top of the sheet, fading to white. Dark mode keeps the plain surface color.
  const sheetGradient: [string, string, ...string[]] =
    colors.scheme === 'dark' ? [colors.surface, colors.surface] : [colors.primarySoft, colors.wash, '#FFFFFF'];
  const scheduled = parcel.pickupType === 'scheduled' && !!parcel.scheduledPickup;
  const [started, setStarted] = useState(() => !scheduled || parcel.scheduledPickup!.startAt <= Date.now());
  const [tick, setTick] = useState(0);
  const [waitSec, setWaitSec] = useState(0);

  // Hold a scheduled parcel at its booked state until the selected local pickup instant.
  useEffect(() => {
    if (!scheduled || started || !parcel.scheduledPickup) return;
    const remaining = parcel.scheduledPickup.startAt - Date.now();
    const timeout = setTimeout(() => setStarted(true), Math.max(0, remaining));
    return () => clearTimeout(timeout);
  }, [scheduled, started, parcel.scheduledPickup]);

  // Mock rider movement to the pickup point. Later: WebSocket location.
  useEffect(() => {
    if (!started) return;
    const id = setInterval(() => setTick((t) => Math.min(t + 1, PICKUP_TICK)), 1000);
    return () => clearInterval(id);
  }, [started]);

  // Waiting timer runs while the rider is at the pickup point. Later: the backend saves the arrival time.
  const atPickup = started && tick >= PICKUP_TICK;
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

  const pickup = parcel.pickup;
  const drop = { latitude: parcel.drop.latitude, longitude: parcel.drop.longitude };
  const start = parcel.rider.start;
  const searching = !started || tick < 4;

  const parcelStatus: ParcelStatus = started ? 'finding' : 'scheduled';
  useEffect(() => {
    const updated = { ...parcel, status: parcelStatus };
    updateParcelStatus(parcel.id, parcelStatus).catch(() => {});
    recordParcel(updated, 0).catch(() => {});
  }, [parcel, parcelStatus]);

  const t = Math.min(tick / PICKUP_TICK, 1);
  const pos = {
    latitude: start.latitude + (pickup.latitude - start.latitude) * t,
    longitude: start.longitude + (pickup.longitude - start.longitude) * t,
  };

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
    : 'Rider is on the way to pick up';

  // Small pill next to the status text, like the ride screens.
  const pill = scheduled && !started
    ? { icon: 'calendar-outline' as const, label: 'Scheduled', arrived: false }
    : searching
    ? { icon: 'search-outline' as const, label: 'Finding', arrived: false }
    : atPickup
    ? { icon: 'checkmark-circle' as const, label: 'Arrived', arrived: true }
    : { icon: 'navigate' as const, label: 'On the way', arrived: false };

  // Live tracking: the rider, the vehicle and the tracking link.
  const onShare = () => {
    const r = riderDetails(parcel);
    Share.share({
      message:
        'YellaRide demo parcel update.\n' +
        'Rider: ' + r.name + ' (' + r.vehicleType + ' ' + r.plate + ')\n' +
        'Status: ' + statusText + '\n' +
        'Parcel ID: ' + parcel.id,
    });
  };
  const onChat = () => navigation.navigate('Chat', { rideId: parcel.id, driver: chatDriver(parcel) } as never);

  const onCancel = () =>
    navigation.navigate('ParcelCancel', {
      parcel,
      stage: atPickup ? 'arrived' : searching ? 'finding' : 'assigned',
      waitCharge,
    });

  // Demo: the rider scans the pickup QR. Then the delivery screen opens.
  const onHandOver = () => navigation.replace('ParcelDelivery', { parcel, waitCharge });

  return (
    <View style={styles().container}>
      <MapView style={StyleSheet.absoluteFill} initialRegion={region} userInterfaceStyle={colors.scheme}>
        <Polyline coordinates={[pos, pickup]} strokeColor={colors.mapBlue} strokeWidth={4} />
        <Marker coordinate={pickup} title="Pickup" pinColor="green" />
        {!searching && <Marker coordinate={pos} title={parcel.rider.name} pinColor="blue" />}
      </MapView>

      <LinearGradient colors={sheetGradient} style={[styles().sheet, { paddingBottom: insets.bottom + 12 }]}>
        <ThemedBackground topRadius={28} />
        <View style={styles().handle} />
        <ScrollView style={styles().scroll} showsVerticalScrollIndicator={false}>
          <View style={styles().statusRow}>
            <Text style={styles().status}>{statusText}</Text>
            <View style={[styles().pill, pill.arrived && styles().pillArrived]}>
              <Ionicons name={pill.icon} size={16} color={pill.arrived ? colors.success : colors.power} />
              <Text style={[styles().pillText, pill.arrived && { color: colors.success }]}>{pill.label}</Text>
            </View>
          </View>

          <View style={styles().stepper}>
            {STEPS.map((s, i) => (
              <View key={s} style={styles().stepItem}>
                <View style={[styles().stepDot, i === 0 && !searching && styles().stepDotOn]}>
                  {i === 0 && !searching && <Ionicons name="checkmark" size={12} color={colors.white} />}
                </View>
                <Text style={[styles().stepLabel, i === 0 && !searching && styles().stepLabelOn]}>{s}</Text>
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
                <Text style={styles().waitTitle}>{waitStage === 'free' ? 'Free waiting time' : 'Waiting charge'}</Text>
                <Text style={[styles().waitValue, waitStage === 'noShow' && { color: colors.danger }]}>
                  {waitStage === 'free' ? freeClock : '₹' + waitCharge}
                </Text>
              </View>
              {waitStage === 'free' && (
                <View style={styles().waitTrack}>
                  <View style={[styles().waitFill, { width: ((freeLeft / FREE_WAIT_SEC) * 100) + '%' }]} />
                </View>
              )}
              <Text style={styles().waitNote}>
                {waitStage === 'free'
                  ? 'Please reach the pickup point. After this, ₹' + WAIT_RATE + ' per minute is charged.'
                  : waitStage === 'charging'
                  ? '₹' + WAIT_RATE + ' per minute. Please come to the pickup point.'
                  : 'The rider can now cancel this order. A no-show fee may apply.'}
              </Text>
            </View>
          )}

          {!searching && (
            <ParcelCodeCard
              qrValue={'yellaride:parcel:pickup:' + parcel.id + ':' + parcel.pickupOtp}
              code={parcel.pickupOtp}
              title="Show this QR to the rider"
              hint="Use the OTP only if the QR does not scan"
              codeLabel="Pickup OTP"
            />
          )}

          {!searching && <ParcelRiderCard parcel={parcel} fare={parcel.fare} />}

          <View style={styles().actions}>
            {!searching && (
              <>
                <Action icon="call-outline" label="Call" onPress={() => { void openDialPad(parcel.rider.name, parcel.rider.phone); }} />
                <Action icon="chatbubble-outline" label="Chat" onPress={onChat} />
              </>
            )}
            <Action icon="share-social-outline" label="Share" onPress={onShare} />
            <Action icon="close-circle-outline" label="Cancel" danger onPress={onCancel} />
          </View>

          {atPickup && !searching && (
            <Pressable style={styles().button} onPress={onHandOver} accessibilityRole="button">
              <Text style={styles().buttonText}>Hand over parcel (demo: rider scanned QR)</Text>
            </Pressable>
          )}
        </ScrollView>
      </LinearGradient>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.powerLight },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '68%', backgroundColor: colors.surface,
    borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 1, borderColor: edge(), paddingHorizontal: spacing.md,
    paddingTop: spacing.sm, elevation: 14,
  },
  scroll: { flexGrow: 0 },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.sm },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  status: { flex: 1, fontSize: 20, fontWeight: '800', color: colors.ink },
  pill: {
    flexDirection: 'row', alignItems: 'center', marginLeft: spacing.sm, paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: edge(),
    elevation: 2, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  pillArrived: { backgroundColor: colors.successSurface },
  pillText: { marginLeft: 4, fontSize: 14, fontWeight: '800', color: colors.power },
  stepper: { flexDirection: 'row', marginTop: spacing.md },
  stepItem: { flex: 1, alignItems: 'center' },
  stepDot: {
    width: 22, height: 22, borderRadius: 11, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border,
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
  },
  stepDotOn: { backgroundColor: colors.primary, borderColor: colors.power },
  stepLabel: { marginTop: 4, fontSize: 11, fontWeight: '600', color: colors.muted, textAlign: 'center' },
  stepLabelOn: { color: colors.ink },
  waitCard: {
    marginTop: spacing.md, padding: spacing.md, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: edge(),
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  waitAmber: { backgroundColor: colors.warningSurface },
  waitRed: { backgroundColor: colors.dangerSurface },
  waitTop: { flexDirection: 'row', alignItems: 'center' },
  waitTitle: { flex: 1, marginLeft: spacing.xs, fontSize: 14, fontWeight: '700', color: colors.ink },
  waitValue: { fontSize: 20, fontWeight: '800', color: colors.ink },
  waitTrack: { height: 6, borderRadius: 3, backgroundColor: colors.border, marginTop: spacing.xs, overflow: 'hidden' },
  waitFill: { height: 6, borderRadius: 3, backgroundColor: colors.power },
  waitNote: { marginTop: spacing.xs, fontSize: 12, color: colors.muted },
  actions: { flexDirection: 'row', justifyContent: 'space-around', marginTop: spacing.md },
  action: { alignItems: 'center', minWidth: 64 },
  actionIcon: {
    borderWidth: 1, borderColor: edge(),
    width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
    elevation: 4, shadowColor: '#1F3A6B', shadowOpacity: 0.16, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
  },
  actionIconDanger: { backgroundColor: colors.dangerSurface, borderColor: colors.scheme === 'dark' ? colors.danger : 'transparent' },
  actionLabel: { marginTop: 4, fontSize: 12, fontWeight: '600', color: colors.ink },
  button: { marginTop: spacing.md, backgroundColor: colors.primary, borderRadius: radius.button, paddingVertical: 14, alignItems: 'center' },
  buttonText: { color: colors.white, fontSize: 15, fontWeight: '700' },
}));