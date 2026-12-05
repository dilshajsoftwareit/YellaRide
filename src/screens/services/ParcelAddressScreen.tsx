import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable,
  localizedAlert,
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, Keyboard } from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { defaultRegion, recentPlaces, type Place } from '../../data/places';
import { searchPlaces } from '../../services/places';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelAddress'>;
function coordinates(latitude: number, longitude: number) {
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

export default function ParcelAddressScreen({ navigation, route }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { field, initialText = '', initialPlace } = route.params;
  const [query, setQuery] = useState(initialText);
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const title = field === 'pickup' ? 'Pickup address' : 'Delivery address';

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        setResults((await searchPlaces(q)).slice(0, 8));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const returnToBooking = (place: Place) => {
    Keyboard.dismiss();
    navigation.navigate({
      name: 'ParcelBooking',
      params: { mapSelection: { field, place } },
      merge: true,
    });
  };

  const selectOnMap = async () => {
    Keyboard.dismiss();
    let start = initialPlace
      ? { latitude: initialPlace.latitude, longitude: initialPlace.longitude }
      : { latitude: defaultRegion.latitude, longitude: defaultRegion.longitude };

    if (field === 'pickup' && !initialPlace) {
      try {
        const permission = await Location.getForegroundPermissionsAsync();
        if (permission.granted) {
          const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          start = { latitude: current.coords.latitude, longitude: current.coords.longitude };
        } else {
          const last = await Location.getLastKnownPositionAsync();
          if (last) start = { latitude: last.coords.latitude, longitude: last.coords.longitude };
        }
      } catch {
        // Manual map selection remains available at the default map area.
      }
    } else if (field === 'delivery' && !initialPlace && query.trim().length >= 2) {
      try {
        const matches = await searchPlaces(query.trim());
        if (matches[0]) start = { latitude: matches[0].latitude, longitude: matches[0].longitude };
      } catch {
        // Keep the default area and let the user search or pan manually.
      }
    }
    navigation.navigate('MapPin', { start, target: 'parcel', field });
  };

  const onUseCurrentLocation = async () => {
    if (locating) return;
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        localizedAlert('Location is off', `Allow location access to use your current location as the ${field}, or select it on the map.`);
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const point = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      let address = coordinates(point.latitude, point.longitude);
      try {
        const results = await Location.reverseGeocodeAsync(point);
        const item = results[0];
        if (item) {
          const parts = [item.name, item.street, item.district, item.city, item.region, item.postalCode].filter(Boolean) as string[];
          if (parts.length) address = Array.from(new Set(parts)).join(', ');
        }
      } catch {
        // Coordinates still allow the pickup to be routed.
      }
      returnToBooking({ id: 'parcel-current-location', name: address, address, ...point });
    } catch {
      localizedAlert('Location not available', 'Could not get your current location. Select the address on the map instead.');
    } finally {
      setLocating(false);
    }
  };

  const placeRow = (place: Place, icon: 'time-outline' | 'location-outline') => (
    <Pressable key={place.id} style={styles().row} onPress={() => returnToBooking(place)} accessibilityRole="button" accessibilityLabel={`Select ${place.name}`}>
      <View style={styles().rowIcon}><Ionicons name={icon} size={22} color={colors.muted} /></View>
      <View style={styles().rowCopy}>
        <Text style={styles().rowName} numberOfLines={1} translate={false}>{place.name}</Text>
        <Text style={styles().rowAddress} numberOfLines={1} translate={false}>{place.address}</Text>
      </View>
    </Pressable>
  );

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().title}>{title}</Text>
      </View>

      <View style={styles().searchRow}>
        <View style={[styles().fieldDot, field === 'pickup' && styles().pickupDot]} />
        <View style={styles().searchBox}>
          <TextInput
            style={styles().searchInput}
            value={query}
            onChangeText={(value) => { setQuery(value); if (value.trim().length < 2) setResults([]); }}
            placeholder={field === 'pickup' ? 'Search pickup address' : 'Search delivery address'}
            placeholderTextColor={colors.muted}
            autoFocus
            returnKeyType="search"
            accessibilityLabel={title}
          />
          {searching ? <ActivityIndicator color={colors.power} /> : null}
        </View>
      </View>

      <View style={styles().actions}>
        <Pressable style={styles().action} onPress={() => { void selectOnMap(); }} accessibilityRole="button" accessibilityLabel={`Select ${field} on map`}>
          <Ionicons name="location-outline" size={20} color={colors.ink} />
          <Text style={styles().actionText}>Select on map</Text>
        </Pressable>
        <Pressable style={styles().action} onPress={() => { void onUseCurrentLocation(); }} disabled={locating} accessibilityRole="button" accessibilityLabel={`Use current location for ${field}`}>
          {locating ? <ActivityIndicator color={colors.power} /> : <Ionicons name="locate-outline" size={20} color={colors.ink} />}
          <Text style={styles().actionText}>Use current location</Text>
        </Pressable>
      </View>

      <View style={styles().divider} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles().list, { paddingBottom: insets.bottom + spacing.xl }]}>
        {query.trim().length >= 2 ? (
          <>
            <Text style={styles().section}>Suggestions</Text>
            {results.map((place) => placeRow(place, 'location-outline'))}
            {!searching && results.length === 0 ? <Text style={styles().empty}>No places found. Try another name or area.</Text> : null}
          </>
        ) : (
          <>
            <Text style={styles().section}>Recent places</Text>
            {recentPlaces.map((place) => placeRow(place, 'time-outline'))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm },
  title: { flex: 1, color: colors.ink, fontSize: 20, fontWeight: '800' },
  searchRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, marginTop: spacing.sm },
  fieldDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.danger, marginHorizontal: spacing.sm },
  pickupDot: { backgroundColor: colors.success },
  searchBox: { flex: 1, minHeight: 54, flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: colors.power, borderRadius: 18, paddingHorizontal: spacing.md, backgroundColor: colors.surface },
  searchInput: { flex: 1, minHeight: 50, color: colors.ink, fontSize: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  action: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, borderWidth: 1.5, borderColor: colors.border, borderRadius: 24, backgroundColor: colors.surface },
  actionText: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  divider: { height: 1, backgroundColor: colors.divider },
  list: { paddingHorizontal: spacing.md },
  section: { color: colors.muted, fontSize: 15, fontWeight: '700', marginTop: spacing.md, marginBottom: spacing.xs },
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.divider, paddingVertical: spacing.sm },
  rowIcon: { width: 44, alignItems: 'center' },
  rowCopy: { flex: 1, marginLeft: spacing.sm },
  rowName: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  rowAddress: { color: colors.muted, fontSize: 13, marginTop: 2 },
  empty: { color: colors.muted, fontSize: 14, textAlign: 'center', marginTop: spacing.lg },
}));
