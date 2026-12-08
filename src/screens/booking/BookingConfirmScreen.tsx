import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import type { RideRequest } from '../../types/ride';
import { createRide } from '../../services/rides';
import { notify } from '../../services/notifications';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'BookingConfirm'>;

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles().chip, on && styles().chipOn]}>
      <Text style={[styles().chipText, on && styles().chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

// Outer screen: if the ride details did not arrive, show a safe screen instead of crashing.
export default function BookingConfirmScreen({ navigation, route }: Props) {
  useAppTheme();
  const p = route.params;
  if (!p || !p.ride) {
    return (
      <View style={styles().missing}>
        <Ionicons name="alert-circle-outline" size={56} color={colors.muted} />
        <Text style={styles().missingTitle}>Booking details are missing</Text>
        <Text style={styles().missingText}>Please choose your ride again.</Text>
        <Pressable
          style={styles().missingBtn}
          onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Main' }] })}
        >
          <Text style={styles().buttonText}>Go to Home</Text>
        </Pressable>
      </View>
    );
  }
  return <ConfirmView navigation={navigation} ride={p.ride} />;
}

function ConfirmView({ navigation, ride }: { navigation: Props['navigation']; ride: RideRequest }) {
  const insets = useSafeAreaInsets();
  const v = ride.vehicle;

  const [womenPriority, setWomenPriority] = useState(ride.womenPriority);
  const [extraLuggage, setExtraLuggage] = useState(ride.extraLuggage);
  const [loading, setLoading] = useState(false);

  const onConfirm = async () => {
    setLoading(true);
    try {
      const finalRide = { ...ride, womenPriority, extraLuggage };
      const { rideId } = await createRide(finalRide);
      // In-app notification. Saved once per ride.
      void notify({
        key: 'ride-booked:' + rideId,
        title: '🚕 Ride booked',
        body: v.name + ' to ' + ride.destination.name + ' \u00B7 \u20B9' + v.fare + '. Finding a driver near you.',
        target: { type: 'none' },
      });
      navigation.navigate('Searching', { ride: finalRide, rideId });
    } catch {
      localizedAlert('Booking failed', 'Could not book your ride. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Confirm booking</Text>
      </View>

      <ScrollView contentContainerStyle={styles().content}>
        <View style={styles().card}>
          <View style={styles().routeRow}>
            <View style={styles().dotGreen} />
            <Text style={styles().routeText} numberOfLines={1} translate={false}>{ride.pickupName ?? 'Current location'}</Text>
          </View>
          <View style={styles().routeRow}>
            <View style={styles().dotRed} />
            <Text style={styles().routeText} numberOfLines={1} translate={false}>{ride.destination.name}</Text>
          </View>
          {ride.intercity?.tripType === 'round-trip' && ride.intercity.returnDate ? (
            <View style={styles().routeRow}>
              <Ionicons name="return-down-back-outline" size={18} color={colors.power} />
              <Text style={styles().routeText}>
                Return {new Date(ride.intercity.returnDate).toLocaleDateString()}
              </Text>
            </View>
          ) : null}

          <View style={styles().divider} />

          <View style={styles().vehicleRow}>
            <View style={styles().iconBox}>
              <MaterialCommunityIcons name={v.icon} size={28} color={colors.power} />
            </View>
            <View style={styles().vehicleText}>
              <Text style={styles().vehicleName} translate={false}>{v.name}</Text>
              <Text style={styles().muted}>
                {v.etaMin} mins away {'\u00B7'} Drop {v.dropTime}
              </Text>
            </View>
            <Text style={styles().fare}>{'\u20B9'}{v.fare}</Text>
          </View>

          <View style={styles().divider} />

          <View style={styles().payRow}>
            <Ionicons name="wallet-outline" size={20} color={colors.ink} />
            <Text style={styles().payText}>Pay by {ride.paymentMethod}</Text>
          </View>

          {ride.rider ? (
            <View style={[styles().payRow, { marginTop: spacing.sm }]}>
              <Ionicons name="person-outline" size={20} color={colors.ink} />
              <Text style={styles().payText} translate={false}>
                Riding: {ride.rider.name} {'\u00B7'} +91 {ride.rider.phone}
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={styles().section}>Ride preferences</Text>
        <View style={styles().chips}>
          <Chip label="Women priority" on={womenPriority} onPress={() => setWomenPriority(!womenPriority)} />
          <Chip label="Extra luggage" on={extraLuggage} onPress={() => setExtraLuggage(!extraLuggage)} />
        </View>
      </ScrollView>

      <View style={[styles().footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable style={[styles().button, loading && styles().buttonDisabled]} onPress={onConfirm} disabled={loading}>
          {loading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles().buttonText} translate={false}>Confirm {v.name} {'\u00B7'} {'\u20B9'}{v.fare}</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  missing: { flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  missingTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: spacing.md },
  missingText: { fontSize: 14, color: colors.muted, marginTop: 6 },
  missingBtn: {
    marginTop: spacing.lg, backgroundColor: colors.power, borderRadius: radius.button,
    paddingVertical: 14, paddingHorizontal: spacing.xl, alignItems: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: colors.ink, marginLeft: 4 },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  card: { borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.card, padding: spacing.md },
  routeRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  routeText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink, marginLeft: spacing.sm },
  dotGreen: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.success },
  dotRed: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
  divider: { height: 1, backgroundColor: colors.divider, marginVertical: spacing.sm },
  vehicleRow: { flexDirection: 'row', alignItems: 'center' },
  iconBox: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: colors.powerLight,
    alignItems: 'center', justifyContent: 'center',
  },
  vehicleText: { flex: 1, marginHorizontal: spacing.sm },
  vehicleName: { fontSize: 16, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 13, color: colors.muted, marginTop: 2 },
  fare: { fontSize: 18, fontWeight: '800', color: colors.ink },
  payRow: { flexDirection: 'row', alignItems: 'center' },
  payText: { marginLeft: 8, fontSize: 15, fontWeight: '600', color: colors.ink, flex: 1 },
  section: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: spacing.lg, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: {
    minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.button, borderWidth: 1.5,
    borderColor: colors.border, justifyContent: 'center', marginRight: spacing.sm, marginBottom: spacing.sm,
  },
  chipOn: { backgroundColor: colors.power, borderColor: colors.power },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  chipTextOn: { color: colors.white },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  button: { backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  buttonDisabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));