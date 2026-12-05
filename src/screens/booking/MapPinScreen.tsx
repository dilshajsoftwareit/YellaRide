import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable,
  localizedAlert,
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, ScrollView, Keyboard } from 'react-native';
import MapView, { type Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import type { Coord } from '../../utils/distance';
import type { Place } from '../../data/places';
import { searchPlaces } from '../../services/places';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'MapPin'>;

export default function MapPinScreen({ navigation, route }: Props) {
  useAppTheme();
  const { start, destination, target, field = 'pickup', parcelDraft } = route.params;
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const requestId = useRef(0);

  const [center, setCenter] = useState<Coord>(start);
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const pickerField = target === 'search' || target === 'parcel' || target === 'parcelStep' ? field : 'pickup';
  const title = pickerField === 'pickup'
    ? 'Choose pickup location'
    : pickerField === 'delivery'
      ? 'Choose delivery location'
      : 'Choose drop location';

  // Turn the pin position into an address. Later: reverse geocode on the Java API.
  const lookup = async (c: Coord) => {
    const id = ++requestId.current;
    let text = `${c.latitude.toFixed(5)}, ${c.longitude.toFixed(5)}`;
    try {
      const res = await Location.reverseGeocodeAsync(c);
      const a = res[0];
      if (a) {
        const parts = [a.name, a.street, a.district, a.city].filter(Boolean) as string[];
        const unique = Array.from(new Set(parts));
        if (unique.length > 0) text = unique.join(', ');
      }
      } catch {
      // keep the default text
    }
    if (id === requestId.current) {
      setAddress(text);
      setLoading(false);
    }
  };

  useEffect(() => {
    lookup(start);
  }, [start]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        setResults(await searchPlaces(q));
      } catch {
        setResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const onRegionChangeComplete = (r: Region) => {
    const c = { latitude: r.latitude, longitude: r.longitude };
    setCenter(c);
    setLoading(true);
    lookup(c);
  };

  const onLocateMe = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        mapRef.current?.animateToRegion(
          {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            latitudeDelta: 0.005,
            longitudeDelta: 0.005,
          },
          400
        );
        return;
      }
    } catch {
      // fall through to the message below
    }
    localizedAlert('Location is off', 'Drag the map to place the pin instead.');
  };

  const onConfirm = () => {
    if (target === 'search') {
      if (field === 'delivery') return;
      const place: Place = {
        id: `map-${Date.now()}`,
        name: address || `${center.latitude.toFixed(5)}, ${center.longitude.toFixed(5)}`,
        address: address || `${center.latitude.toFixed(5)}, ${center.longitude.toFixed(5)}`,
        latitude: center.latitude,
        longitude: center.longitude,
      };
      navigation.navigate({
        name: 'Search',
        params: { mapSelection: { field, place } },
        merge: true,
      });
      return;
    }
    if (target === 'parcel') {
      if (pickerField !== 'pickup' && pickerField !== 'delivery') return;
      const place: Place = {
        id: `map-${Date.now()}`,
        name: address || `${center.latitude.toFixed(5)}, ${center.longitude.toFixed(5)}`,
        address: address || `${center.latitude.toFixed(5)}, ${center.longitude.toFixed(5)}`,
        latitude: center.latitude,
        longitude: center.longitude,
      };
      navigation.navigate({
        name: 'ParcelBooking',
        params: { mapSelection: { field: pickerField, place } },
        merge: true,
      });
      return;
    }
    if (target === 'parcelStep') {
      if (pickerField !== 'pickup' && pickerField !== 'delivery') return;
      const place: Place = {
        id: `map-${Date.now()}`,
        name: address || `${center.latitude.toFixed(5)}, ${center.longitude.toFixed(5)}`,
        address: address || `${center.latitude.toFixed(5)}, ${center.longitude.toFixed(5)}`,
        latitude: center.latitude,
        longitude: center.longitude,
      };
      navigation.navigate({
        name: 'ParcelPartyDetails',
        params: { field: pickerField, draft: parcelDraft!, mapSelection: { field: pickerField, place } },
        merge: true,
      });
      return;
    }
    if (!destination) return;
    navigation.navigate({
      name: 'RideSelection',
      params: {
        destination,
        pickupPick: {
          latitude: center.latitude,
          longitude: center.longitude,
        name: address || `${center.latitude.toFixed(5)}, ${center.longitude.toFixed(5)}`,
        address,
        },
      },
      merge: true,
    });
  };

  return (
    <View style={styles().container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        userInterfaceStyle={colors.scheme}
        initialRegion={{
          latitude: start.latitude,
          longitude: start.longitude,
          latitudeDelta: 0.006,
          longitudeDelta: 0.006,
        }}
        onRegionChangeComplete={onRegionChangeComplete}
      />

      <View style={[styles().searchBox, { top: insets.top + 62 }]}>
        <Ionicons name="search" size={20} color={colors.muted} />
        <TextInput
          style={styles().searchInput}
          value={query}
          onChangeText={(value) => { setQuery(value); if (value.trim().length < 2) setResults([]); }}
          placeholder="Search for a place"
          returnKeyType="search"
          accessibilityLabel="Search for a place on the map"
        />
        {searchLoading ? <ActivityIndicator color={colors.power} /> : query.length > 0 ? <Pressable onPress={() => { setQuery(''); setResults([]); Keyboard.dismiss(); }} hitSlop={8} accessibilityLabel="Clear map search"><Ionicons name="close-circle" size={20} color={colors.muted} /></Pressable> : null}
      </View>
      {results.length > 0 && (
        <ScrollView style={[styles().results, { top: insets.top + 114 }]} keyboardShouldPersistTaps="handled">
          {results.map((place) => (
            <Pressable key={place.id} style={styles().result} onPress={() => {
              const next = { latitude: place.latitude, longitude: place.longitude };
              mapRef.current?.animateToRegion({ ...next, latitudeDelta: 0.006, longitudeDelta: 0.006 }, 350);
              setCenter(next);
              setAddress(place.address ? `${place.name}, ${place.address}` : place.name);
              setLoading(false);
              setQuery('');
              setResults([]);
              Keyboard.dismiss();
            }} accessibilityRole="button" accessibilityLabel={`Show ${place.name} on map`}>
              <Text style={styles().resultName} numberOfLines={1} translate={false}>{place.name}</Text>
              <Text style={styles().resultAddress} numberOfLines={1} translate={false}>{place.address}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* Pin fixed at the centre of the map */}
      <View style={styles().pinWrap} pointerEvents="none">
        <Ionicons name="location" size={44} color={colors.danger} />
      </View>

      <Pressable
        style={[styles().back, { top: insets.top + 10 }]}
        onPress={() => navigation.goBack()}
        accessibilityRole="button"
        accessibilityLabel="Cancel map selection"
      >
        <Ionicons name="arrow-back" size={22} color={colors.ink} />
      </Pressable>

      <Pressable style={styles().locate} onPress={onLocateMe} accessibilityRole="button" accessibilityLabel="Center map on my current location">
        <Ionicons name="locate" size={24} color={colors.power} />
      </Pressable>

      <View style={[styles().card, { paddingBottom: insets.bottom + 12 }]}>
        <Text style={styles().cardTitle}>{title}</Text>
        <View style={styles().addressRow}>
          <View style={styles().dot} />
          {loading ? (
            <ActivityIndicator color={colors.power} />
          ) : (
            <Text style={styles().address} numberOfLines={2} accessibilityLiveRegion="polite" accessibilityLabel={`${title}: ${address}`} translate={false}>{address}</Text>
          )}
        </View>
        <Text style={styles().hint}>Drag the map to move the pin</Text>
        <Pressable
          style={[styles().button, loading && styles().buttonDisabled]}
          onPress={onConfirm}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel={`${title}: ${address}`}
        >
          <Text style={styles().buttonText}>{target === 'search' || target === 'parcel' ? 'Confirm location' : 'Confirm pickup'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.powerLight },
  pinWrap: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -22,
    marginTop: -44,
  },
  back: {
    position: 'absolute',
    left: spacing.md,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  locate: {
    position: 'absolute',
    right: spacing.md,
    bottom: 250,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  searchBox: {
    position: 'absolute', left: spacing.md, right: spacing.md, minHeight: 50, zIndex: 2,
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, gap: spacing.sm,
    borderRadius: radius.card, backgroundColor: colors.surface, elevation: 8,
  },
  searchInput: { flex: 1, color: colors.ink, fontSize: 15, paddingVertical: 10 },
  results: { position: 'absolute', left: spacing.md, right: spacing.md, maxHeight: 230, zIndex: 3, backgroundColor: colors.surface, borderRadius: radius.card, elevation: 10 },
  result: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  resultName: { color: colors.ink, fontWeight: '700', fontSize: 15 },
  resultAddress: { color: colors.muted, fontSize: 12, marginTop: 3 },
  card: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.md,
    elevation: 14,
  },
  cardTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.card,
    backgroundColor: colors.powerLight,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.success,
    marginRight: spacing.sm,
  },
  address: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.ink },
  hint: { fontSize: 12, color: colors.muted, marginTop: spacing.sm },
  button: {
    marginTop: spacing.md,
    backgroundColor: colors.power,
    borderRadius: radius.button,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonDisabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));
