import { ThemedBackground } from '../../theme/AppBackground';
import { FREE_STOP_MS, rideFare, routeKm, stopCharge } from '../../services/fares';
import { recordStopEvent, tripPosition, waitingNotice } from '../../services/stopWaiting';
import { useTripGames } from '../../games/TripGameLayout';
import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, View, StyleSheet } from 'react-native';
import MapView, { Marker, Polyline } from '../../components/maps/AppMap';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { callDriver } from '../../utils/callDriver';
import { notify } from '../../services/notifications';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'LiveTracking'>;

function clock(ms: number) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

export default function LiveTrackingScreen({ navigation, route }: Props) {
  useAppTheme();
  const { ride, rideId, driver } = route.params;
  const insets = useSafeAreaInsets();
  // Soft theme tint at the top of the sheet, fading to white. Dark mode keeps the plain surface color.
  const sheetGradient: [string, string, ...string[]] =
    colors.scheme === 'dark' ? [colors.surface, colors.surface] : [colors.primarySoft, colors.wash, '#FFFFFF'];
  const [now, setNow] = useState(Date.now);
  const [direct] = useState(() => ({ startedAt: now, visits: [] }));
  const writing = useRef(false);
  const [savingStop, setSavingStop] = useState(false);
  const stops = ride.stops ?? [];
  const { index, waiting, fraction, progress: t } = tripPosition(ride.stopTiming ?? direct, stops.length, now);
  const currentStop = stops[index];
  const finished = t >= 1;
  const fare = rideFare(ride, 0, now);
  const charged = !!waiting && stopCharge(waiting, now) > 0;
  const atStop = currentStop && fraction === 1;
  const points = [ride.pickup, ...stops, ride.destination];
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

  // This single clock refreshes the view only. Billing never counts timer ticks.
  useEffect(() => {
    if (finished) return;
    const tick = () => {
      if (ride.stopTiming) setNow(Date.now());
      else setNow(previous => previous + 1000);
    };
    const id = setInterval(tick, 1000);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active' && ride.stopTiming) tick();
    });
    return () => { clearInterval(id); listener.remove(); };
  }, [finished, ride.stopTiming]);

  useEffect(() => {
    if (!isFocused || !ride.stopTiming) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => back.remove();
  }, [isFocused, ride.stopTiming]);

  useEffect(() => {
    if (charged) void notify(waitingNotice(rideId, index));
  }, [charged, rideId, index]);

  async function simulateStop() {
    if (writing.current || !atStop) return;
    writing.current = true;
    setSavingStop(true);
    try {
      const next = await recordStopEvent({ rideId, index, kind: waiting ? 'resumed' : 'arrived', at: Date.now() });
      navigation.setParams({ ride: next.ride });
      setNow(Date.now());
    } catch {
      localizedAlert('Could not save stop time', 'Please try again.');
    } finally {
      writing.current = false;
      setSavingStop(false);
    }
  }

  // Wait if chat or another screen is open on top.
  useEffect(() => {
    if (finished && isFocused) navigation.replace('TripSummary', { ride, rideId, driver });
  }, [driver, isFocused, navigation, finished, ride, rideId]);

  const [region] = useState(() => {
    const lat = points.map(p => p.latitude);
    const lon = points.map(p => p.longitude);
    const latDelta = Math.max(0.02, (Math.max(...lat) - Math.min(...lat)) * 1.9);
    return {
      latitude: (Math.min(...lat) + Math.max(...lat)) / 2 - latDelta * 0.15,
      longitude: (Math.min(...lon) + Math.max(...lon)) / 2,
      latitudeDelta: latDelta,
      longitudeDelta: Math.max(0.02, (Math.max(...lon) - Math.min(...lon)) * 1.9),
    };
  });

  const start = points[index];
  const end = points[index + 1];
  const pos = {
    latitude: start.latitude + (end.latitude - start.latitude) * fraction,
    longitude: start.longitude + (end.longitude - start.longitude) * fraction,
  };
  const km = routeKm(from, to, stops);
  const travelMin = Math.max(5, Math.round((km / 25) * 60));
  const minsLeft = Math.max(1, Math.ceil(travelMin * (1 - t)));

  useTripGames(route.key, route.params, finished ? 0 : minsLeft);
  const openingGames = useRef(false);
  useEffect(() => {
    if (isFocused) openingGames.current = false;
  }, [isFocused]);

  function openGames() {
    if (openingGames.current || finished || !navigation.isFocused()) return;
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
        <Polyline coordinates={[pos, ...points.slice(index + 1)]} strokeColor={colors.mapBlue} strokeWidth={4} />
        {stops.map((stop, i) => <Marker key={i} coordinate={stop} title={stop.name} pinColor="orange" />)}
        <Marker coordinate={to} title={ride.destination.name} pinColor="red" />
        <Marker coordinate={pos} title={driver.name} pinColor="blue" />
      </MapView>

      <View style={[styles().topCard, { top: insets.top + 10 }]}>
        <View style={styles().topRow}>
          <View style={styles().topText}>
            <Text style={styles().topTitle}>
              {currentStop ? 'Stop ' + (index + 1) + ' of ' + stops.length : minsLeft + ' min \u00B7 Drop ' + ride.vehicle.dropTime}
            </Text>
            <Text style={styles().muted} numberOfLines={1} translate={false}>
              {currentStop ? currentStop.name : 'Heading to ' + ride.destination.name}
            </Text>
          </View>
          <View style={styles().tripPill}>
            <Ionicons name="navigate" size={14} color={colors.power} />
            <Text style={styles().tripPillText}>{waiting ? 'Waiting' : 'On trip'}</Text>
          </View>
        </View>
        {!!stops.length && (
          <>
            {waiting && (
              <Text accessibilityLiveRegion={charged ? 'polite' : 'none'} style={styles().waitText}>
                {charged ? 'Free time ended \u00B7 \u20B9' + fare.stopCharges[index] + ' at this stop (\u20B91/min)'
                  : 'Free waiting remaining: ' + clock(waiting.arrivedAt + FREE_STOP_MS - now)}
              </Text>
            )}
            <Text style={styles().muted}>Stop waiting {'\u20B9'}{fare.stopWait} {'\u00B7'} Estimated fare {'\u20B9'}{fare.total}</Text>
            {atStop && (
              <Pressable accessibilityRole="button" disabled={savingStop} onPress={simulateStop} style={styles().stopButton}>
                <Text style={styles().gamesText}>{waiting ? 'Resume trip (demo)' : 'Record arrival (demo)'}</Text>
              </Pressable>
            )}
          </>
        )}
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
          {!finished && (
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
  waitText: { color: colors.ink, fontSize: 15, fontWeight: '700', marginVertical: 5 },
  stopButton: { backgroundColor: colors.powerLight, marginTop: 8, borderRadius: 14, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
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