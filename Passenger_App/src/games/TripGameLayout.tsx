import { useAppTheme } from '../theme/ThemeProvider';
import { Activity, createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StackActions, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootStackParamList } from '../navigation/types';

type Trip = {
  key: string;
  params: RootStackParamList['LiveTracking'];
  minutes: number;
};
const CurrentTrip = createContext<Trip | null>(null);
const PublishTrip = createContext<React.Dispatch<React.SetStateAction<Trip | null>> | null>(null);

export function useHasActiveTrip() {
  return useContext(CurrentTrip) !== null;
}

export function TripGamesProvider({ children }: { children: ReactNode }) {
  const [trip, setTrip] = useState<Trip | null>(null);
  return (
    <PublishTrip.Provider value={setTrip}>
      <CurrentTrip.Provider value={trip}>{children}</CurrentTrip.Provider>
    </PublishTrip.Provider>
  );
}

export function useTripGames(key: string, params: Trip['params'], minutes: number) {
  const publish = useContext(PublishTrip);
  useEffect(() => {
    publish?.({ key, params, minutes });
  }, [key, params, minutes, publish]);
  useEffect(() => () => {
    publish?.(trip => trip?.key === key ? null : trip);
  }, [key, publish]);
}

export function TripGameLayout({ children }: { children: ReactNode }) {
  const { profileTheme: theme } = useAppTheme();
  const trip = useContext(CurrentTrip);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  if (!trip) return <>{children}</>;

  const arrived = trip.minutes === 0;
  function backToTrip() {
    if (!navigation.isFocused()) return;
    const { routes, index } = navigation.getState();
    const target = routes.findIndex(r => r.key === trip?.key);
    if (target >= 0 && index > target) navigation.dispatch(StackActions.pop(index - target));
  }

  return (
    <View style={styles.page}>
      <View style={[styles.bar, { backgroundColor: theme.soft, paddingTop: insets.top + 6, paddingLeft: insets.left + 12, paddingRight: insets.right + 12 }]}>
        <Pressable accessibilityRole="button" onPress={backToTrip} style={styles.link}>
          <Ionicons name="arrow-back" size={20} color={theme.accent} />
          <Text style={[styles.linkText, { color: theme.accent }]}>Back to trip{arrived ? '' : ` · ${trip.minutes} min`}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="SOS emergency" style={styles.sos}
          onPress={() => navigation.navigate('SosActive', { ...trip.params, auto: true })}>
          <Text style={styles.buttonText}>SOS</Text>
        </Pressable>
      </View>
      {/* Hide the game and disconnect its timers while preserving its state. */}
      <Activity mode={arrived ? 'hidden' : 'visible'}>
        <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0 }}>
          {children}
        </SafeAreaInsetsContext.Provider>
      </Activity>
      {arrived && (
        <View style={[styles.arrival, { paddingBottom: insets.bottom }]}>
          <Text accessibilityRole="header" accessibilityLiveRegion="assertive" style={styles.title}>You&apos;ve arrived</Text>
          <Pressable accessibilityRole="button" style={[styles.returnButton, { backgroundColor: theme.fill }]} onPress={backToTrip}>
            <Text style={[styles.buttonText, { color: theme.navy }]}>Back to trip</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 6 },
  link: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  linkText: { flexShrink: 1, fontSize: 15, fontWeight: '600' },
  sos: { backgroundColor: '#BE2026', borderRadius: 24, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  arrival: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 },
  title: { fontSize: 26, fontWeight: '700', color: '#0B1F3A' },
  returnButton: { paddingHorizontal: 24, paddingVertical: 15, borderRadius: 24 },
});
