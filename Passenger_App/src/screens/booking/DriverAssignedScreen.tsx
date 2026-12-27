import { ThemedBackground } from '../../theme/AppBackground';
import { startStopTrip } from '../../services/stopWaiting';
import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Modal, Share } from 'react-native';
import MapView, { Marker, Polyline } from '../../components/maps/AppMap';
import QRCode from 'react-native-qrcode-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import type { RideRequest, Driver } from '../../types/ride';
import { getPickupPin, makeRideQr } from '../../services/pickup';
import { notify } from '../../services/notifications';
import { callDriver } from '../../utils/callDriver';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'DriverAssigned'>;

const STEPS = 30; // demo: the driver reaches the pickup in 30 seconds
const FREE_WAIT_SEC = 3 * 60; // free waiting time after the driver arrives
const WAIT_RATE = 1; // rupees per minute after the free time. Later: from the API.
const NO_SHOW_AFTER_SEC = 5 * 60; // after this much paid waiting, the driver can cancel

function Action({
  icon, label, onPress, danger,
}: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable style={styles().action} onPress={onPress}>
      <View style={[styles().actionIcon, danger && styles().actionIconDanger]}>
        <Ionicons name={icon} size={22} color={danger ? colors.danger : colors.power} />
      </View>
      <Text style={[styles().actionLabel, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

// Outer screen: if the ride details did not arrive, show a safe screen instead of crashing.
export default function DriverAssignedScreen({ navigation, route }: Props) {
  useAppTheme();
  const p = route.params;
  if (!p || !p.ride || !p.driver) {
    return (
      <View style={styles().missing}>
        <Ionicons name="alert-circle-outline" size={56} color={colors.muted} />
        <Text style={styles().missingTitle}>This ride is not available</Text>
        <Text style={styles().missingText}>Please start a new booking.</Text>
        <Pressable
          style={styles().missingBtn}
          onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Main' }] })}
        >
          <Text style={styles().startText}>Go to Home</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <DriverAssignedView navigation={navigation} ride={p.ride} rideId={p.rideId} driver={p.driver} />
  );
}

type ViewProps = {
  navigation: Props['navigation'];
  ride: RideRequest;
  rideId: string;
  driver: Driver;
};

function DriverAssignedView({ navigation, ride, rideId, driver }: ViewProps) {
  const insets = useSafeAreaInsets();
  // Soft theme tint at the top of the sheet, fading to white. Dark mode keeps the plain surface color.
  const sheetGradient: [string, string, ...string[]] =
    colors.scheme === 'dark' ? [colors.surface, colors.surface] : [colors.primarySoft, colors.wash, '#FFFFFF'];
  const starting = useRef(false);
  const rider = ride.rider ?? null;
  const [progress, setProgress] = useState(0);
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [big, setBig] = useState(false);
  const [qr] = useState(() => makeRideQr(rideId));
  const [waitSec, setWaitSec] = useState(0);

  useEffect(() => {
    getPickupPin().then(setPin);
  }, []);

  // Mock driver movement. Later: WebSocket /track/{rideId}.
  useEffect(() => {
    const id = setInterval(() => setProgress((p) => Math.min(p + 1, STEPS)), 1000);
    return () => clearInterval(id);
  }, []);

  // Waiting timer starts when the driver arrives. Later: the backend saves the arrival time.
  const arrivedNow = progress >= STEPS;
  useEffect(() => {
    if (!arrivedNow) return;
    const id = setInterval(() => setWaitSec((w) => w + 1), 1000);
    return () => clearInterval(id);
  }, [arrivedNow]);

  const [region] = useState(() => {
    const latDelta = Math.max(0.02, Math.abs(driver.start.latitude - ride.pickup.latitude) * 2.6);
    const lonDelta = Math.max(0.02, Math.abs(driver.start.longitude - ride.pickup.longitude) * 2.6);
    return {
      latitude: (driver.start.latitude + ride.pickup.latitude) / 2 - latDelta * 0.2,
      longitude: (driver.start.longitude + ride.pickup.longitude) / 2,
      latitudeDelta: latDelta,
      longitudeDelta: lonDelta,
    };
  });

  const t = progress / STEPS;
  const arrived = progress >= STEPS;
  const driverPos = {
    latitude: driver.start.latitude + (ride.pickup.latitude - driver.start.latitude) * t,
    longitude: driver.start.longitude + (ride.pickup.longitude - driver.start.longitude) * t,
  };
  const minsLeft = Math.max(1, Math.ceil(driver.etaMin * (1 - t)));

  const freeLeft = Math.max(0, FREE_WAIT_SEC - waitSec);
  const extraSec = Math.max(0, waitSec - FREE_WAIT_SEC);
  const waitCharge = Math.ceil(extraSec / 60) * WAIT_RATE;
  const waitStage = extraSec === 0 ? 'free' : extraSec < NO_SHOW_AFTER_SEC ? 'charging' : 'noShow';
  const freeClock = Math.floor(freeLeft / 60) + ':' + String(freeLeft % 60).padStart(2, '0');
  // The ride carries the waiting time and charge to Cancel and Trip Summary.
  const rideWithWait: RideRequest = arrived ? { ...ride, waiting: { seconds: waitSec, charge: waitCharge } } : ride;

  // In-app notifications. Each one is saved once per ride.
  useEffect(() => {
    void notify({
      key: 'driver-assigned:' + rideId,
      title: '🚗 Driver assigned',
      body: driver.name + ' (' + driver.vehicleModel + ' ' + driver.plate + ') is on the way.',
      target: { type: 'none' },
    });
  }, [rideId, driver]);

  useEffect(() => {
    if (!arrived) return;
    void notify({
      key: 'driver-arrived:' + rideId,
      title: '📍 Your driver has arrived',
      body: 'Please reach the pickup point. You get 3 free minutes, then \u20B9' + WAIT_RATE + ' per minute.',
      target: { type: 'none' },
    });
  }, [arrived, rideId]);

  useEffect(() => {
    if (waitStage === 'free') return;
    void notify(
      waitStage === 'charging'
        ? {
            key: 'wait-charging:' + rideId,
            title: '⏱️ Waiting charge started',
            body: 'Free waiting time is over. \u20B9' + WAIT_RATE + ' per minute is being charged.',
            target: { type: 'none' },
          }
        : {
            key: 'wait-no-show:' + rideId,
            title: '⚠️ Driver can now cancel',
            body: 'You have been late for a while. A no-show fee may apply if the ride is cancelled.',
            target: { type: 'none' },
          }
    );
  }, [waitStage, rideId]);

  // Rides for yourself use your fixed PIN. Rides for someone else use a code made for this ride.
  // Later: both come from the backend with the ride.
  const code = rider ? driver.otp : pin;

  const onShareCode = () => {
    if (!rider) return;
    Share.share({
      message:
        'YellaRide: a ride is booked for you.\n' +
        'Driver: ' + driver.name + ', ' + driver.vehicleModel + ' ' + driver.plate + '\n' +
        'Pickup code: ' + driver.otp + '\n' +
        'Show this code to the driver when they arrive.',
    });
  };

  return (
    <View style={styles().container}>
      <MapView style={StyleSheet.absoluteFill} initialRegion={region} userInterfaceStyle={colors.scheme}>
        <Polyline coordinates={[driverPos, ride.pickup]} strokeColor={colors.mapBlue} strokeWidth={4} />
        <Marker coordinate={ride.pickup} title="Pickup" pinColor="green" />
        <Marker coordinate={driverPos} title={driver.name} pinColor="blue" />
      </MapView>

      <LinearGradient colors={sheetGradient} style={[styles().sheet, { paddingBottom: insets.bottom + 12 }]}>
        <ThemedBackground topRadius={28} />
        <View style={styles().handle} />

        <View style={styles().statusRow}>
          <Text style={styles().status}>
            {arrived ? 'Your driver has arrived' : 'Driver is on the way'}
          </Text>
          <View style={[styles().etaPill, arrived && styles().etaPillArrived]}>
            <Ionicons
              name={arrived ? 'checkmark-circle' : 'time-outline'}
              size={16}
              color={arrived ? colors.success : colors.power}
            />
            <Text style={[styles().etaText, arrived && { color: colors.success }]} translate={false}>
              {arrived ? 'Arrived' : minsLeft + ' min'}
            </Text>
          </View>
        </View>

        {arrived && (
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

        <View style={styles().driverRow}>
          <View style={styles().avatar}>
            <Text style={styles().avatarText} translate={false}>{driver.name.charAt(0)}</Text>
          </View>
          <View style={styles().driverText}>
            <Text style={styles().name} translate={false}>{driver.name}</Text>
            <View style={styles().ratingRow}>
              <Ionicons name="star" size={14} color="#F5B301" />
              <Text style={styles().muted}> {driver.rating.toFixed(1)} {'\u00B7'} {driver.trips} trips</Text>
            </View>
          </View>
          <View style={styles().plateBox}>
            <Text style={styles().plate} translate={false}>{driver.plate}</Text>
            <Text style={styles().muted} translate={false}>{driver.vehicleModel}</Text>
          </View>
        </View>

        <View style={styles().pickupBox}>
          <Pressable style={styles().qrWrap} onPress={() => setBig(true)}>
            <QRCode value={qr} size={104} />
          </Pressable>
          <View style={styles().pickupText}>
            <Text style={styles().pickupTitle} translate={false}>
              {rider ? 'Pickup code for ' + rider.name : 'Show this QR to your driver'}
            </Text>
            <Text style={styles().tapHint}>Tap the QR to enlarge it</Text>
            <View style={styles().pinRow}>
              <Text style={styles().pinLabel}>{rider ? 'Code' : 'Pickup PIN'}</Text>
              <Text style={styles().pinValue}>{showPin ? (code || '----') : '\u2022\u2022\u2022\u2022'}</Text>
              <Pressable hitSlop={10} onPress={() => setShowPin(!showPin)}>
                <Ionicons name={showPin ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.power} />
              </Pressable>
            </View>
            <Text style={styles().tapHint}>Use the code only if the QR does not scan</Text>
            {rider && (
              <Pressable style={styles().shareRider} onPress={onShareCode}>
                <Ionicons name="share-social-outline" size={18} color={colors.power} />
                <Text style={styles().shareRiderText} translate={false}>Share with {rider.name.split(' ')[0]}</Text>
              </Pressable>
            )}
          </View>
        </View>

        <View style={styles().actions}>
          <Action icon="call-outline" label="Call" onPress={() => callDriver(driver)} />
          <Action
            icon="chatbubble-outline"
            label="Chat"
            onPress={() => navigation.navigate('Chat', { rideId, driver })}
          />
          <Action
            icon="share-social-outline"
            label="Share"
            onPress={() => navigation.navigate('ShareTrip', { ride, rideId, driver })}
          />
          <Action
            icon="close-circle-outline"
            label="Cancel"
            danger
            onPress={() => navigation.navigate('CancelRide', { ride: rideWithWait, rideId, feeApplies: arrived })}
          />
        </View>

        {arrived && (
          <Pressable
            style={styles().startBtn}
            onPress={async () => {
              if (starting.current) return;
              starting.current = true;
              try {
                const trip = { ride: rideWithWait, rideId, driver };
                const params = ride.stops?.length ? await startStopTrip(trip) : trip;
                navigation.replace('LiveTracking', params);
              } catch {
                starting.current = false;
                localizedAlert('Could not start trip', 'Please try again.');
              }
            }}
          >
            <Text style={styles().startText}>Start trip (demo: driver scanned QR)</Text>
          </Pressable>
        )}
      </LinearGradient>

      <Modal visible={big} transparent animationType="fade" onRequestClose={() => setBig(false)}>
        <Pressable style={styles().modalBg} onPress={() => setBig(false)}>
          <View style={styles().modalCard}>
            <QRCode value={qr} size={260} />
            <Text style={styles().modalText}>Hold your screen towards the driver</Text>
            <Text style={styles().tapHint}>Tap anywhere to close</Text>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.powerLight },
  missing: { flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  missingTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: spacing.md },
  missingText: { fontSize: 14, color: colors.muted, marginTop: 6 },
  missingBtn: {
    marginTop: spacing.lg, backgroundColor: colors.primary, borderRadius: radius.button,
    paddingVertical: 14, paddingHorizontal: spacing.xl, alignItems: 'center',
  },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.surface,
    borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: spacing.md,
    paddingTop: spacing.sm, elevation: 14,
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.sm },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  status: { flex: 1, fontSize: 20, fontWeight: '800', color: colors.ink },
  etaPill: {
    flexDirection: 'row', alignItems: 'center', marginLeft: spacing.sm, paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent',
    elevation: 2, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  etaPillArrived: { backgroundColor: colors.successSurface },
  etaText: { marginLeft: 4, fontSize: 14, fontWeight: '800', color: colors.power },
  waitCard: {
    marginBottom: spacing.md, padding: spacing.md, borderRadius: 22, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent',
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
  driverRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent',
    alignItems: 'center', justifyContent: 'center',
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  avatarText: { fontSize: 22, fontWeight: '700', color: colors.power },
  driverText: { flex: 1, marginLeft: spacing.sm },
  name: { fontSize: 16, fontWeight: '700', color: colors.ink },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  muted: { fontSize: 12, color: colors.muted },
  plateBox: { alignItems: 'flex-end' },
  plate: { fontSize: 15, fontWeight: '800', color: colors.ink },
  pickupBox: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, padding: spacing.sm,
    borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent',
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  qrWrap: { padding: 8, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E1EAF7' },
  pickupText: { flex: 1, marginLeft: spacing.md },
  pickupTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  tapHint: { fontSize: 12, color: colors.muted, marginTop: 2 },
  pinRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  pinLabel: { fontSize: 13, fontWeight: '700', color: colors.ink },
  pinValue: { fontSize: 22, fontWeight: '800', color: colors.ink, letterSpacing: 4, marginHorizontal: spacing.sm },
  shareRider: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  shareRiderText: { marginLeft: 6, fontSize: 14, fontWeight: '700', color: colors.power },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md },
  action: { flex: 1, alignItems: 'center' },
  actionIcon: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent',
    alignItems: 'center', justifyContent: 'center',
    elevation: 2, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  actionIconDanger: { backgroundColor: colors.dangerSurface },
  actionLabel: { marginTop: 4, fontSize: 12, fontWeight: '600', color: colors.ink },
  startBtn: { marginTop: spacing.md, backgroundColor: colors.primary, borderRadius: radius.button, paddingVertical: 14, alignItems: 'center' },
  startText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center' },
  modalCard: { alignItems: 'center', padding: spacing.lg, borderRadius: 28, backgroundColor: colors.surface },
  modalText: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: spacing.md },
}));