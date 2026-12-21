import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable,
  localizedAlert,
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, Keyboard, Image, useWindowDimensions } from 'react-native';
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

const FOOTER = require('../../../assets/plan/footer-wave.png');
const PAGE_BG = '#EAF5FF';

function coordinates(latitude: number, longitude: number) {
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

export default function ParcelAddressScreen({ navigation, route }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { field, initialText = '', initialPlace } = route.params;
  const [query, setQuery] = useState(initialText);
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const title = field === 'pickup' ? 'Pickup details' : 'Delivery details';
  const cardTitle = field === 'pickup' ? 'Pickup location' : 'Delivery location';

  const footerSource = Image.resolveAssetSource(FOOTER);
  const footerW = footerSource?.width ?? 0;
  const footerHt = footerSource?.height ?? 0;
  const footerH = footerW > 0 && footerHt > 0 ? Math.round((width * footerHt) / footerW) : Math.round(width * 0.4);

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

  const placeRow = (place: Place, icon: 'time-outline' | 'location-outline', last: boolean) => (
    <Pressable key={place.id} style={[styles().row, last && styles().rowLast]} onPress={() => returnToBooking(place)} accessibilityRole="button" accessibilityLabel={`Select ${place.name}`}>
      <View style={styles().rowIcon}><Ionicons name={icon} size={22} color={colors.muted} /></View>
      <View style={styles().rowCopy}>
        <Text style={styles().rowName} numberOfLines={1} translate={false}>{place.name}</Text>
        <Text style={styles().rowAddress} numberOfLines={1} translate={false}>{place.address}</Text>
      </View>
    </Pressable>
  );

  const searchingNow = query.trim().length >= 2;

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <Image source={FOOTER} style={[styles().footer, { width, height: footerH }]} resizeMode="stretch" pointerEvents="none" />

      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={26} color={colors.ink} />
        </Pressable>
        <Ionicons name="location" size={30} color={field === 'pickup' ? colors.success : colors.danger} />
        <Text style={styles().title}>{title}</Text>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles().content, { paddingBottom: footerH + insets.bottom + spacing.xl }]}
      >
        <View style={styles().card}>
          <View style={styles().cardHeader}>
            <Text style={styles().cardTitle}>{cardTitle}</Text>
            <Pressable style={styles().locateBtn} onPress={() => { void onUseCurrentLocation(); }} disabled={locating} accessibilityRole="button" accessibilityLabel={`Use current location for ${field}`}>
              {locating ? <ActivityIndicator color={colors.power} /> : <Ionicons name="locate-outline" size={26} color={colors.power} />}
            </Pressable>
          </View>

          <View style={styles().searchBox}>
            <Ionicons name="search-outline" size={22} color={colors.ink} />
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

          <View style={styles().actions}>
            <Pressable style={styles().action} onPress={() => { void selectOnMap(); }} accessibilityRole="button" accessibilityLabel={`Select ${field} on map`}>
              <Ionicons name="map-outline" size={22} color={colors.ink} />
              <Text style={styles().actionText}>Select on map</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles().card}>
          {searchingNow ? (
            <>
              <Text style={styles().section}>Suggestions</Text>
              {results.map((place, i) => placeRow(place, 'location-outline', i === results.length - 1))}
              {!searching && results.length === 0 ? <Text style={styles().empty}>No places found. Try another name or area.</Text> : null}
            </>
          ) : (
            <>
              <Text style={styles().section}>Recent places</Text>
              {recentPlaces.map((place, i) => placeRow(place, 'time-outline', i === recentPlaces.length - 1))}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: PAGE_BG },
  footer: { position: 'absolute', left: 0, bottom: 0 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: spacing.xs },
  title: { flex: 1, color: colors.ink, fontSize: 22, fontWeight: '800', marginLeft: spacing.sm },
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#D5E8FA',
    padding: spacing.md,
    shadowColor: '#1B5FA8',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  cardTitle: { color: colors.ink, fontSize: 21, fontWeight: '800' },
  locateBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  searchBox: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1.5, borderColor: colors.power, borderRadius: 27, paddingHorizontal: spacing.md, backgroundColor: colors.surface },
  searchInput: { flex: 1, minHeight: 50, color: colors.ink, fontSize: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  action: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderWidth: 1.5, borderColor: '#D5E8FA', borderRadius: 24, backgroundColor: colors.surface },
  actionText: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  section: { color: colors.ink, fontSize: 21, fontWeight: '800', marginBottom: spacing.xs },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.divider, paddingVertical: spacing.sm },
  rowLast: { borderBottomWidth: 0 },
  rowIcon: { width: 44, alignItems: 'center' },
  rowCopy: { flex: 1, marginLeft: spacing.sm },
  rowName: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  rowAddress: { color: colors.muted, fontSize: 14, marginTop: 2 },
  empty: { color: colors.muted, fontSize: 14, textAlign: 'center', marginVertical: spacing.md },
}));