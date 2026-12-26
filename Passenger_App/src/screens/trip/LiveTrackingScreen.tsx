import { ThemedBackground } from '../../theme/AppBackground';
import { useTripGames } from '../../games/TripGameLayout';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import MapView, { Marker, Polyline } from '../../components/maps/AppMap';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { distanceKm } from '../../utils/distance';
import { callDriver } from '../../utils/callDriver';
import { notify } from '../../services/notifications';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'LiveTracking'>;

const STEPS = 40; // demo: the trip lasts 40 seconds

export default function LiveTrackingScreen({ navigation, route }: Props) {
  useAppTheme();
  const { ride, rideId, driver } = route.params;
  const insets = useSafeAreaInsets();
  // Soft blue at the top of the sheet, fading to white. Dark mode keeps the plain surface color.
  const sheetGradient: [string, string, ...string[]] =
    colors.scheme === 'dark' ? [colors.surface, colors.surface] : ['#E4EEFF', '#F4F8FF', '#FFFFFF'];
  const [progress, setProgress] = useState(0);
  const isFocused = useIsFocused();

  const from = ride.pickup;
  const to = { latitude: ride.destination.latitude, longitude: ride.destination.longitude };

  // In-app notification. Saved once per ride.
  useEffect(() => {
    void notify({
      key: 'trip-started:' + rideId,
      title: '🚗 Trip started',
      body: 'Heading to ' + ride.destination.name + ' with ' + driver.name + '.',
      target: { type: 'none' },
    });
  }, [rideId, ride.destination.name, driver.name]);

  // Mock trip movement. Later: WebSocket location every 3 s.
  useEffect(() => {
    const id = setInterval(() => setProgress((p) => Math.min(p + 1, STEPS)), 1000);
    return () => clearInterval(id);
  }, []);

  // Waits if chat or another screen is open on top.
  useEffect(() => {
    if (progress >= STEPS && isFocused) navigation.replace('TripSummary', { ride, rideId, driver });
  }, [driver, isFocused, navigation, progress, ride, rideId]);

  const [region] = useState(() => {
    const latDelta = Math.max(0.02, Math.abs(from.latitude - to.latitude) * 1.9);
    const lonDelta = Math.max(0.02, Math.abs(from.longitude - to.longitude) * 1.9);
    return {
      latitude: (from.latitude + to.latitude) / 2 - latDelta * 0.15,
      longitude: (from.longitude + to.longitude) / 2,
      latitudeDelta: latDelta,
      longitudeDelta: lonDelta,
    };
  });

  const t = progress / STEPS;
  const pos = {
    latitude: from.latitude + (to.latitude - from.latitude) * t,
    longitude: from.longitude + (to.longitude - from.longitude) * t,
  };
  const km = Math.max(1, distanceKm(from, to) * 1.3);
  const travelMin = Math.max(5, Math.round((km / 25) * 60));
  const minsLeft = Math.max(1, Math.ceil(travelMin * (1 - t)));

  useTripGames(route.key, route.params, progress >= STEPS ? 0 : minsLeft);
  const openingGames = useRef(false);
  useEffect(() => {
    if (isFocused) openingGames.current = false;
  }, [isFocused]);

  function openGames() {
    if (openingGames.current || progress >= STEPS || !navigation.isFocused()) return;
    openingGames.current = true;
    navigation.navigate('YellaGames');
  }

  // Opens the SOS screen and starts its 5-second countdown straight away.
  const onSos = () => navigation.navigate('SosActive', { ride, rideId, driver, auto: true });

  const action = (icon: keyof typeof Ionicons.glyphMap, label: string, onPress: () => void) => (
    <Pressable style={styles().actionBtn} onPress={onPress}>
      <Ionicons name={icon} size={20} color={colors.power} />
      <Text style={styles().actionText}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles().container}>
      <MapView style={StyleSheet.absoluteFill} initialRegion={region} userInterfaceStyle={colors.scheme}>
        <Polyline coordinates={[pos, to]} strokeColor={colors.power} strokeWidth={4} />
        <Marker coordinate={to} title={ride.destination.name} pinColor="red" />
        <Marker coordinate={pos} title={driver.name} pinColor="blue" />
      </MapView>

      <View style={[styles().topCard, { top: insets.top + 10 }]}>
        <View style={styles().topRow}>
          <View style={styles().topText}>
            <Text style={styles().topTitle}>{minsLeft} min {'\u00B7'} Drop {ride.vehicle.dropTime}</Text>
            <Text style={styles().muted} numberOfLines={1} translate={false}>Heading to {ride.destination.name}</Text>
          </View>
          <View style={styles().tripPill}>
            <Ionicons name="navigate" size={14} color={colors.power} />
            <Text style={styles().tripPillText}>On trip</Text>
          </View>
        </View>
        <View style={styles().track}>
          <View style={[styles().trackFill, { width: Math.round(t * 100) + '%' }]} />
        </View>
      </View>

      <View style={styles().bottom}>
        <View style={styles().sosRow}>
          <Pressable style={styles().sos} onPress={onSos} accessibilityLabel="SOS emergency">
            <Text style={styles().sosText}>SOS</Text>
          </Pressable>
        </View>

        <LinearGradient colors={sheetGradient} style={[styles().sheet, { paddingBottom: insets.bottom + 12 }]}>
          <ThemedBackground topRadius={28} />
          <View style={styles().handle} />
          <View style={styles().row}>
            <View style={styles().avatar}>
              <Text style={styles().avatarText} translate={false}>{driver.name.charAt(0)}</Text>
            </View>
            <View style={styles().driverText}>
              <Text style={styles().name} translate={false}>{driver.name}</Text>
              <View style={styles().ratingRow}>
                <Ionicons name="star" size={14} color="#F5B301" />
                <Text style={styles().muted} translate={false}> {driver.rating.toFixed(1)} {'\u00B7'} {driver.vehicleModel}</Text>
              </View>
            </View>
            <Text style={styles().plate} translate={false}>{driver.plate}</Text>
          </View>

          <View style={styles().actions}>
            {action('call-outline', 'Call', () => callDriver(driver))}
            {action('chatbubble-outline', 'Chat', () => navigation.navigate('Chat', { rideId, driver }))}
            {action('share-social-outline', 'Share trip', () =>
              navigation.navigate('ShareTrip', { ride, rideId, driver })
            )}
          </View>
          {progress < STEPS && (
            <Pressable accessibilityRole="button" style={[styles().actionBtn, styles().games]} onPress={openGames}>
              <Ionicons name="game-controller-outline" size={22} color={colors.power} />
              <Text style={styles().gamesText}>Explore Games</Text>
            </Pressable>
          )}
        </LinearGradient>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.powerLight },
  topCard: {
    position: 'absolute', left: spacing.md, right: spacing.md, backgroundColor: colors.surface,
    borderRadius: 22, padding: spacing.md, elevation: 6,
    shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
  },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  topText: { flex: 1, minWidth: 0 },
  tripPill: {
    flexDirection: 'row', alignItems: 'center', marginLeft: spacing.sm, paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 18, backgroundColor: colors.powerLight,
  },
  tripPillText: { marginLeft: 4, fontSize: 13, fontWeight: '800', color: colors.power },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.powerLight, marginTop: spacing.sm, overflow: 'hidden' },
  trackFill: { height: 6, borderRadius: 3, backgroundColor: colors.power },
  topTitle: { fontSize: 20, fontWeight: '800', color: colors.ink },
  muted: { fontSize: 13, color: colors.muted, marginTop: 2 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sosRow: { alignItems: 'flex-end', paddingHorizontal: spacing.md, marginBottom: spacing.sm },
  sos: {
    width: 60, height: 60, borderRadius: 30, backgroundColor: colors.danger,
    alignItems: 'center', justifyContent: 'center', elevation: 8,
    shadowColor: colors.danger, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
  },
  sosText: { color: colors.white, fontSize: 16, fontWeight: '800' },
  sheet: {
    backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: spacing.md, paddingTop: spacing.sm, elevation: 14,
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center',
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  avatarText: { fontSize: 20, fontWeight: '700', color: colors.power },
  driverText: { flex: 1, marginLeft: spacing.sm },
  name: { fontSize: 16, fontWeight: '700', color: colors.ink },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  plate: { fontSize: 15, fontWeight: '800', color: colors.ink },
  actions: { flexDirection: 'row', marginTop: spacing.md, marginHorizontal: -4 },
  actionBtn: {
    flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 56, marginHorizontal: 4,
    borderRadius: 22, backgroundColor: colors.surface,
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  games: {
    flex: 0, height: 52, minHeight: 52, marginTop: 12, marginHorizontal: 0,
    flexDirection: 'row', gap: 8, backgroundColor: '#FFFFFF',
  },
  gamesText: { color: colors.power, fontWeight: '600', fontSize: 16 },
  actionText: { marginTop: 2, color: colors.power, fontSize: 13, fontWeight: '700' },
}));