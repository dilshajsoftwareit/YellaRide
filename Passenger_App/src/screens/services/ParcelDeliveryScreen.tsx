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
import { chatDriver, riderDetails, updateParcelStatus, type ParcelStatus } from '../../services/parcels';
import { notify } from '../../services/notifications';
import { openDialPad } from '../../utils/callDriver';
import ParcelCodeCard from '../../components/ParcelCodeCard';
import ParcelRiderCard from '../../components/ParcelRiderCard';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelDelivery'>;

// This screen is the DELIVERY part: parcel picked up, on the way, delivery OTP and QR, delivered.
const STEPS = ['Booked', 'Picked up', 'On the way', 'Delivered'];
const PICKED_TICK = 3; // demo: seconds shown as "Parcel picked up"
const END = 20; // demo: the delivery takes 20 seconds

const edge = () => (colors.scheme === 'dark' ? colors.border : 'transparent');

function Action({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable style={styles().action} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <View style={styles().actionIcon}>
        <Ionicons name={icon} size={22} color={colors.power} />
      </View>
      <Text style={styles().actionLabel}>{label}</Text>
    </Pressable>
  );
}

export default function ParcelDeliveryScreen({ navigation, route }: Props) {
  useAppTheme();
  const { parcel, waitCharge } = route.params;
  const insets = useSafeAreaInsets();
  // Soft theme tint at the top of the sheet, fading to white. Dark mode keeps the plain surface color.
  const sheetGradient: [string, string, ...string[]] =
    colors.scheme === 'dark' ? [colors.surface, colors.surface] : [colors.primarySoft, colors.wash, '#FFFFFF'];
  const [tick, setTick] = useState(0);
  const [confirmed, setConfirmed] = useState(false); // true once the delivery OTP is verified

  // Mock parcel movement. Later: WebSocket location.
  useEffect(() => {
    const id = setInterval(() => setTick((t) => Math.min(t + 1, END)), 1000);
    return () => clearInterval(id);
  }, []);

  const pickup = parcel.pickup;
  const drop = { latitude: parcel.drop.latitude, longitude: parcel.drop.longitude };
  // Reaching the drop point is not the same as delivered. The parcel is delivered
  // only after the receiver gives the OTP (or the QR is scanned).
  const arrived = tick >= END;
  const delivered = confirmed;
  const step = delivered ? 3 : tick < PICKED_TICK ? 1 : 2;
  const parcelStatus: ParcelStatus = delivered ? 'delivered' : step === 2 ? 'in-transit' : 'picked-up';

  // Keep the parcel record current. The waiting charge is added to the fare.
  useEffect(() => {
    const updated = { ...parcel, status: parcelStatus };
    updateParcelStatus(parcel.id, parcelStatus).catch(() => {});
    recordParcel(updated, waitCharge).catch(() => {});
  }, [parcel, parcelStatus, waitCharge]);

  useEffect(() => {
    if (!delivered) return;
    void notify({
      key: 'parcel-delivered:' + parcel.id,
      title: '📦 Parcel delivered',
      body: 'Your parcel was delivered to ' + parcel.receiverName + '.',
      target: { type: 'none' },
    });
  }, [delivered, parcel.id, parcel.receiverName]);

  const t = tick / END;
  const pos = {
    latitude: pickup.latitude + (drop.latitude - pickup.latitude) * t,
    longitude: pickup.longitude + (drop.longitude - pickup.longitude) * t,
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

  const statusText = delivered
    ? 'Parcel delivered'
    : arrived
    ? 'Rider has reached the drop location'
    : step === 1
    ? 'Parcel picked up'
    : 'Parcel is on the way';

  // Live tracking: the rider, the vehicle and the tracking link.
  const onShareTrip = () => {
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
  const onShareCode = () =>
    Share.share({
      message:
        'YellaRide: a parcel is on its way to you.\n' +
        'Delivery code: ' + parcel.deliveryOtp + '\n' +
        'Give this code to the rider when the parcel arrives.',
    });
  // Demo: the receiver gives the OTP and the rider enters it. Later: the backend verifies it.
  const onConfirmDelivery = () => setConfirmed(true);
  const goToPayment = () => navigation.replace('ParcelPayment', { parcel, waitCharge });

  return (
    <View style={styles().container}>
      <MapView style={StyleSheet.absoluteFill} initialRegion={region} userInterfaceStyle={colors.scheme}>
        <Polyline coordinates={[pickup, drop]} strokeColor={colors.mapBlue} strokeWidth={3} />
        <Marker coordinate={pickup} title="Pickup" pinColor="green" />
        <Marker coordinate={drop} title={parcel.drop.name} pinColor="red" />
        <Marker coordinate={pos} title={parcel.rider.name} pinColor="blue" />
      </MapView>

      {/* Top card with the progress bar, like the ride tracking screen. */}
      <View style={[styles().topCard, { top: insets.top + 10 }]}>
        <View style={styles().topRow}>
          <View style={styles().topText}>
            <Text style={styles().topTitle} numberOfLines={1} translate={false}>Delivering to {parcel.receiverName}</Text>
            <Text style={styles().muted} numberOfLines={1} translate={false}>Drop: {parcel.drop.name}</Text>
          </View>
          <View style={[styles().tripPill, delivered && styles().tripPillDone]}>
            <Ionicons name={delivered ? 'checkmark-circle' : 'navigate'} size={14} color={delivered ? colors.success : colors.power} />
            <Text style={[styles().tripPillText, delivered && { color: colors.success }]}>{delivered ? 'Delivered' : 'On trip'}</Text>
          </View>
        </View>
        <View style={styles().track}>
          <View style={[styles().trackFill, { width: Math.round((delivered ? 1 : t) * 100) + '%' }]} />
        </View>
      </View>

      <LinearGradient colors={sheetGradient} style={[styles().sheet, { paddingBottom: insets.bottom + 12 }]}>
        <ThemedBackground topRadius={28} />
        <View style={styles().handle} />
        <ScrollView style={styles().scroll} showsVerticalScrollIndicator={false}>
          <Text style={styles().status}>{statusText}</Text>

          <View style={styles().stepper}>
            {STEPS.map((s, i) => (
              <View key={s} style={styles().stepItem}>
                <View style={[styles().stepDot, i <= step && styles().stepDotOn]}>
                  {i <= step && <Ionicons name="checkmark" size={12} color={colors.white} />}
                </View>
                <Text style={[styles().stepLabel, i <= step && styles().stepLabelOn]}>{s}</Text>
              </View>
            ))}
          </View>

          {!delivered && (
            <ParcelCodeCard
              qrValue={'yellaride:parcel:delivery:' + parcel.id + ':' + parcel.deliveryOtp}
              code={parcel.deliveryOtp}
              title={'Receiver shows this QR to the rider'}
              hint={'Give the OTP to ' + parcel.receiverName + '. Use it only if the QR does not scan'}
              codeLabel="Delivery OTP"
              onSend={onShareCode}
              sendLabel="Send code to receiver"
            />
          )}

          {delivered && (
            <View style={styles().proof}>
              <Ionicons name="checkmark-circle" size={28} color={colors.success} />
              <View style={{ flex: 1, marginLeft: spacing.sm }}>
                <Text style={styles().proofTitle} translate={false}>Delivered to {parcel.receiverName}</Text>
                <Text style={styles().muted} translate={false}>Delivery OTP {parcel.deliveryOtp} verified</Text>
                {waitCharge > 0 && <Text style={styles().muted} translate={false}>Waiting charge {'₹'}{waitCharge} included</Text>}
              </View>
            </View>
          )}

          <ParcelRiderCard parcel={parcel} fare={parcel.fare + waitCharge} />

          <View style={styles().actions}>
            <Action icon="call-outline" label="Call" onPress={() => { void openDialPad(parcel.rider.name, parcel.rider.phone); }} />
            <Action icon="chatbubble-outline" label="Chat" onPress={onChat} />
            <Action icon="share-social-outline" label="Share" onPress={onShareTrip} />
          </View>

          {arrived && !delivered && (
            <Pressable style={styles().button} onPress={onConfirmDelivery} accessibilityRole="button">
              <Text style={styles().buttonText}>Complete delivery (demo: receiver gave OTP)</Text>
            </Pressable>
          )}

          {delivered && (
            <Pressable style={styles().button} onPress={goToPayment} accessibilityRole="button">
              <Text style={styles().buttonText}>Continue to payment</Text>
            </Pressable>
          )}
        </ScrollView>
      </LinearGradient>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.powerLight },
  topCard: {
    position: 'absolute', left: spacing.md, right: spacing.md, backgroundColor: colors.surface,
    borderRadius: 22, padding: spacing.md, elevation: 6, borderWidth: 1, borderColor: edge(),
    shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
  },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  topText: { flex: 1, minWidth: 0 },
  topTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  tripPill: {
    flexDirection: 'row', alignItems: 'center', marginLeft: spacing.sm, paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 18, backgroundColor: colors.powerLight, borderWidth: 1, borderColor: edge(),
  },
  tripPillDone: { backgroundColor: colors.successSurface },
  tripPillText: { marginLeft: 4, fontSize: 13, fontWeight: '800', color: colors.power },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.powerLight, marginTop: spacing.sm, overflow: 'hidden' },
  trackFill: { height: 6, borderRadius: 3, backgroundColor: colors.power },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '60%', backgroundColor: colors.surface,
    borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 1, borderColor: edge(), paddingHorizontal: spacing.md,
    paddingTop: spacing.sm, elevation: 14,
  },
  scroll: { flexGrow: 0 },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.sm },
  status: { fontSize: 20, fontWeight: '800', color: colors.ink },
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
  proof: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, padding: spacing.md, borderRadius: 22, borderWidth: 1, borderColor: edge(),
    backgroundColor: colors.surface,
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  proofTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 13, color: colors.muted, marginTop: 2 },
  actions: { flexDirection: 'row', justifyContent: 'space-around', marginTop: spacing.md },
  action: { alignItems: 'center', minWidth: 72 },
  actionIcon: {
    borderWidth: 1, borderColor: edge(),
    width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
    elevation: 4, shadowColor: '#1F3A6B', shadowOpacity: 0.16, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
  },
  actionLabel: { marginTop: 4, fontSize: 12, fontWeight: '600', color: colors.ink },
  button: { marginTop: spacing.md, backgroundColor: colors.primary, borderRadius: radius.button, paddingVertical: 14, alignItems: 'center' },
  buttonText: { color: colors.white, fontSize: 15, fontWeight: '700' },
}));