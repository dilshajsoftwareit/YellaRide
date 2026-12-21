import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, Image, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import type { RideRequest } from '../../types/ride';
import { createRide } from '../../services/rides';
import { notify } from '../../services/notifications';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import VehicleIllustration from '../../components/VehicleIllustration';

type Props = NativeStackScreenProps<RootStackParamList, 'BookingConfirm'>;

// Page colour in dark theme (same as the top edge of footer-wave-dark.png).
const DARK_BG: [string, string, string] = ['#0E121B', '#0E121B', '#0E121B'];

// Same pictures as the other screens.
const planImages = {
  skyline: require('../../../assets/plan/offers-skyline-soft.png'),
  footer: require('../../../assets/plan/footer-wave.png'),
  footerDark: require('../../../assets/plan/footer-wave-dark.png'),
};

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
  const { width: screenW } = useWindowDimensions();
  const skylineW = Math.round(screenW * 0.6);
  const skylineH = Math.round(skylineW / 2.667);  // offers-skyline-soft.png is 1024x384
  const footerH = Math.round(screenW * 0.30);     // visible footer height (above the system bar)
  const footerImgH = Math.round(screenW / 1.988); // footer-wave.png is 815x410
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
      console.debug('[BookingConfirm] Booking confirmed; continuing to Searching', { rideId, stops: finalRide.stops });
      navigation.navigate('Searching', { ride: finalRide, rideId });
    } catch {
      localizedAlert('Booking failed', 'Could not book your ride. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={colors.scheme === 'dark' ? DARK_BG : ['#DCEAFF', '#EEF4FF', '#FFFFFF']}
      locations={[0, 0.45, 1]}
      style={[styles().container, { paddingTop: insets.top }]}
    >
      {/* City skyline next to the title (edges are faded inside the picture) */}
      {colors.scheme !== 'dark' && (
        <Image
        source={planImages.skyline}
        style={[styles().skyline, { top: insets.top + 84 - skylineH, width: skylineW, height: skylineH }]}
        resizeMode="cover"
        pointerEvents="none"
      />
      )}

      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Confirm booking</Text>
      </View>

      <ScrollView style={styles().scroll} contentContainerStyle={styles().content}>
        <View style={styles().card}>
          <View style={styles().routeRow}>
            <View style={styles().dotGreen} />
            <Text style={styles().routeText} numberOfLines={1} translate={false}>
              {ride.pickupAddress || ride.pickupName || 'Current location'}
            </Text>
          </View>
          {ride.stops?.map((stop, index) => (
            <View key={stop.id + index} style={styles().routeRow}>
              <View style={styles().stopNumber}>
                <Text style={styles().stopNumberText}>{index + 1}</Text>
              </View>
              <Text style={styles().routeText} numberOfLines={1} translate={false}>
                {stop.address || stop.name}
              </Text>
            </View>
          ))}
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
              <VehicleIllustration name={v.illustration} size={36} accessibilityLabel={v.name} />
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

      <View style={styles().footer}>
        <Pressable style={[styles().button, loading && styles().buttonDisabled]} onPress={onConfirm} disabled={loading}>
          {loading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles().buttonText} translate={false}>Confirm {v.name} {'\u00B7'} {'\u20B9'}{v.fare}</Text>
          )}
        </Pressable>

        {/* Footer picture below the Confirm button */}
        <View style={[styles().footerWrap, { height: footerH + insets.bottom }]} pointerEvents="none">
          <Image
            source={colors.scheme === 'dark' ? planImages.footerDark : planImages.footer}
            style={[styles().footerImage, { width: screenW, height: footerImgH }]}
            resizeMode="cover"
          />
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1 },
  skyline: { position: 'absolute', right: 0 },
  scroll: { flex: 1 },
  missing: { flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  missingTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: spacing.md },
  missingText: { fontSize: 14, color: colors.muted, marginTop: 6 },
  missingBtn: {
    marginTop: spacing.lg, backgroundColor: colors.power, borderRadius: radius.button,
    paddingVertical: 14, paddingHorizontal: spacing.xl, alignItems: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: colors.ink, marginLeft: 6 },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  card: {
    borderRadius: 22, padding: spacing.md, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent',
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
  },
  routeRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  routeText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink, marginLeft: spacing.sm },
  dotGreen: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.success },
  dotRed: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
  stopNumber: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  stopNumberText: { color: colors.white, fontSize: 11, fontWeight: '800' },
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
  section: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: spacing.lg, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: {
    minHeight: 44, paddingHorizontal: spacing.md, borderRadius: 22, borderWidth: 1.5,
    borderColor: colors.scheme === 'dark' ? colors.border : 'transparent', backgroundColor: colors.surface, justifyContent: 'center',
    marginRight: spacing.sm, marginBottom: spacing.sm,
    elevation: 2, shadowColor: '#1F3A6B', shadowOpacity: 0.07, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  chipOn: { backgroundColor: colors.power, borderColor: colors.power },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  chipTextOn: { color: colors.white },
  footer: { paddingTop: spacing.sm },
  footerWrap: { marginTop: spacing.md, overflow: 'hidden' },
  footerImage: { position: 'absolute', left: 0, bottom: 0 },
  button: { marginHorizontal: spacing.md, backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  buttonDisabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));