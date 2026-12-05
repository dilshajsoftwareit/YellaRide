import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable,
  localizedAlert,
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useRef, useState, type ElementRef } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, Keyboard } from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { searchPlaces } from '../../services/places';
import { defaultRegion, recentPlaces, type Place } from '../../data/places';
import BookingForSheet, { type Rider } from '../../components/BookingForSheet';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import { distanceKm } from '../../utils/distance';

type Props = NativeStackScreenProps<RootStackParamList, 'Search'>;
type Field = 'pickup' | 'drop';

const RIDERS_KEY = 'savedRiders';
const SAME_POINT_THRESHOLD_KM = 0.05;

function isSamePoint(a: Place, b: Place) {
  if (a.id && b.id && a.id === b.id && a.id !== 'current-location') return true;
  return distanceKm(a, b) <= SAME_POINT_THRESHOLD_KM;
}

export default function SearchScreen({ navigation, route }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const pickupRef = useRef<ElementRef<typeof TextInput>>(null);
  const dropRef = useRef<ElementRef<typeof TextInput>>(null);

  // pickup === null means "Current location"
  const [pickup, setPickup] = useState<Place | null>(null);
  const [drop, setDrop] = useState<Place | null>(null);
  const [pickupText, setPickupText] = useState('');
  const [dropText, setDropText] = useState('');
  const [active, setActive] = useState<Field>('drop');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');

  const setFieldPlace = useCallback((field: Field, place: Place) => {
    const other = field === 'pickup' ? drop : pickup;
    const current = field === 'pickup' ? pickup : drop;
    if (other && isSamePoint(place, other)) {
      // Clear only an already-invalid duplicate. Otherwise keep the previous valid value.
      if (current && isSamePoint(current, other)) {
        if (field === 'pickup') {
          setPickup(null);
          setPickupText('');
        } else {
          setDrop(null);
          setDropText('');
        }
      }
      setLocationError('Pickup and drop-off must be different locations');
      return false;
    }
    if (field === 'pickup') {
      setPickup(place);
      setPickupText(place.name);
    } else {
      setDrop(place);
      setDropText(place.name);
    }
    setLocationError('');
    return true;
  }, [drop, pickup]);

  const selectionIssue = () => {
    if (pickupText.trim() && !pickup) return 'Choose a pickup location from the suggestions or map.';
    if (!drop) return 'Choose a drop-off location from the suggestions or map.';
    if (pickup && isSamePoint(pickup, drop)) return 'Pickup and drop-off must be different locations';
    return '';
  };

  // Booking for: null = Myself
  const [rider, setRider] = useState<Rider | null>(null);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    const selection = route.params?.mapSelection;
    if (!selection) return;
    const frame = requestAnimationFrame(() => {
      setResults([]);
      setSearching(false);
      const field: Field = selection.field === 'pickup' ? 'pickup' : 'drop';
      setFieldPlace(field, selection.place);
      setActive(field);
      navigation.setParams({ mapSelection: undefined });
    });
    return () => cancelAnimationFrame(frame);
  }, [route.params?.mapSelection, navigation, setFieldPlace]);

  const text = active === 'pickup' ? pickupText : dropText;
  const chosen = active === 'pickup' ? pickup : drop;
  const showResults = text.trim().length >= 2 && !(chosen && chosen.name === text);

  // Saved riders (kept on this phone for now)
  useEffect(() => {
    AsyncStorage.getItem(RIDERS_KEY)
      .then((v) => {
        if (v) setRiders(JSON.parse(v));
      })
      .catch(() => {});
  }, []);

  const onAddRider = (r: Rider) => {
    const list = [r, ...riders].slice(0, 10);
    setRiders(list);
    setRider(r);
    AsyncStorage.setItem(RIDERS_KEY, JSON.stringify(list)).catch(() => {});
  };

  const onRemoveRider = (r: Rider) => {
    const list = riders.filter((saved) => saved.id !== r.id);
    setRiders(list);
    if (rider?.id === r.id) setRider(null);
    AsyncStorage.setItem(RIDERS_KEY, JSON.stringify(list)).catch(() => {});
  };

  // Search as the person types. Later: GET /places/search (debounced 300 ms).
  useEffect(() => {
    const q = text.trim();
    if (!showResults) {
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      const r = await searchPlaces(q);
      setResults(r);
      setSearching(false);
    }, 300);
    return () => clearTimeout(t);
  }, [text, active, showResults]);

  const goToFares = (destination: Place, from: Place | null = pickup) => {
    navigation.navigate('RideSelection', {
      destination,
      pickupPick: from
        ? { latitude: from.latitude, longitude: from.longitude, name: from.name, address: from.address }
        : undefined,
      rider,
      later: route.params?.later,
    });
  };

  const onPickPlace = (p: Place) => {
    if (!setFieldPlace(active, p)) return;
    if (active === 'pickup') {
      if (!drop) {
        setActive('drop');
        dropRef.current?.focus();
      }
    } else {
      setActive('drop');
    }
  };

  const onClearPickup = () => {
    setPickup(null);
    setPickupText('');
    setLocationError('');
  };

  const onUseCurrent = async () => {
    if (locating) return;
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        localizedAlert('Location is off', 'Allow location access to use your current pickup, or select a pickup on the map.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const coords = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      let address = `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`;
      try {
        const results = await Location.reverseGeocodeAsync(coords);
        const place = results[0];
        if (place) {
          const parts = [place.name, place.street, place.district, place.city, place.region].filter(Boolean) as string[];
          if (parts.length) address = Array.from(new Set(parts)).join(', ');
        }
      } catch {
        // Coordinates remain available for routing when reverse geocoding is unavailable.
      }
      const current: Place = { id: 'current-location', name: address, address, ...coords };
      if (!setFieldPlace('pickup', current)) return;
      setResults([]);
      setSearching(false);
      setActive('drop');
      dropRef.current?.focus();
    } catch {
      localizedAlert('Location not available', 'Could not get your current location. Select a pickup on the map instead.');
    } finally {
      setLocating(false);
    }
  };

  const onChangePickup = (t: string) => {
    setPickupText(t);
    setPickup(null);
    setLocationError('');
    setResults([]);
    setSearching(t.trim().length >= 2);
  };

  const onChangeDrop = (t: string) => {
    setDropText(t);
    setDrop(null);
    setLocationError('');
    setResults([]);
    setSearching(t.trim().length >= 2);
  };

  const onSwap = () => {
    if (!pickup || !drop) {
      localizedAlert('Swap', 'Choose both a pickup place and a drop place first.');
      return;
    }
    if (isSamePoint(pickup, drop)) {
      setLocationError('Pickup and drop-off must be different locations');
      return;
    }
    setPickup(drop);
    setPickupText(drop.name);
    setDrop(pickup);
    setDropText(pickup.name);
    setLocationError('');
  };

  const onContinue = () => {
    const issue = selectionIssue();
    if (issue || locationError) {
      setLocationError(issue || locationError);
      return;
    }
    if (drop) goToFares(drop);
  };

  const onVoice = () =>
    localizedAlert('Voice search', 'Speak your destination. Added in a later step.');

  const onSelectOnMap = async (field: Field) => {
    Keyboard.dismiss();
    setActive(field);
    const selectedPlace = field === 'pickup' ? pickup : drop;
    let start = selectedPlace
      ? { latitude: selectedPlace.latitude, longitude: selectedPlace.longitude }
      : { latitude: defaultRegion.latitude, longitude: defaultRegion.longitude };

    if (!selectedPlace && field === 'pickup') {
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
        // The map remains usable at the app's default area without location permission.
      }
    } else if (!selectedPlace && field === 'drop' && dropText.trim().length >= 2) {
      try {
        const matches = await searchPlaces(dropText.trim());
        if (matches[0]) start = { latitude: matches[0].latitude, longitude: matches[0].longitude };
      } catch {
        // Keep the default area and let the user search or move the map manually.
      }
    }

    navigation.navigate('MapPin', {
      start,
      destination: drop ?? undefined,
      target: 'search',
      field: field === 'pickup' ? 'pickup' : 'destination',
    });
  };

  return (
    <View style={[styles().container, { paddingTop: insets.top + 8 }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()} hitSlop={8}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().title}>Plan your ride</Text>

        {/* Booking for: Myself or another rider */}
        <Pressable style={styles().forChip} onPress={() => setSheetOpen(true)}>
          <Text style={styles().forText} numberOfLines={1} translate={false}>
            {rider ? rider.name.split(' ')[0] : 'For me'}
          </Text>
          <Ionicons name="chevron-down" size={16} color={colors.ink} />
        </Pressable>
      </View>

      <View style={styles().fieldsCard}>
        <View style={styles().dots}>
          <View style={styles().dotGreen} />
          <View style={styles().line} />
          <View style={styles().dotRed} />
        </View>

        <View style={styles().fields}>
          <View style={[styles().inputRow, active === 'pickup' && styles().inputActive]}>
            <TextInput keyboardAppearance={colors.scheme}
              ref={pickupRef}
              style={styles().input}
              value={pickupText}
              onChangeText={onChangePickup}
              onFocus={() => setActive('pickup')}
              placeholder="Current location"
              placeholderTextColor={colors.ink}
              returnKeyType="next"
              onSubmitEditing={() => dropRef.current?.focus()}
            />
            {pickupText.length > 0 && (
              <Pressable hitSlop={10} onPress={onClearPickup} accessibilityRole="button" accessibilityLabel="Clear pickup location">
                <Ionicons name="close-circle" size={20} color={colors.muted} />
              </Pressable>
            )}
          </View>

          <View style={[styles().inputRow, active === 'drop' && styles().inputActive]}>
            <TextInput keyboardAppearance={colors.scheme}
              ref={dropRef}
              style={styles().input}
              value={dropText}
              onChangeText={onChangeDrop}
              onFocus={() => setActive('drop')}
              placeholder="Where are you going?"
              placeholderTextColor={colors.muted}
              autoFocus
            />
            {dropText.length > 0 ? (
              <Pressable hitSlop={10} onPress={() => onChangeDrop('')}>
                <Ionicons name="close-circle" size={20} color={colors.muted} />
              </Pressable>
            ) : (
              <Pressable hitSlop={10} onPress={onVoice}>
                <Ionicons name="mic" size={20} color={colors.power} />
              </Pressable>
            )}
          </View>
        </View>

        <Pressable style={styles().swap} onPress={onSwap} hitSlop={8}>
          <Ionicons name="swap-vertical" size={24} color={colors.power} />
        </Pressable>
      </View>

      <View style={styles().locationActions}>
        <Pressable
          style={styles().locationAction}
          onPress={() => { void onSelectOnMap(active); }}
          accessibilityRole="button"
          accessibilityLabel={active === 'pickup' ? 'Select pickup on map' : 'Select drop on map'}
        >
          <Ionicons name="map-outline" size={20} color={colors.ink} />
          <Text style={styles().locationActionText}>Map</Text>
        </Pressable>
        <Pressable style={styles().locationAction} onPress={onVoice} accessibilityRole="button" accessibilityLabel="Voice search for destination">
          <Ionicons name="mic-outline" size={20} color={colors.ink} />
          <Text style={styles().locationActionText}>Voice</Text>
        </Pressable>
        <Text style={styles().activeFieldHint}>{active === 'pickup' ? 'Choosing pickup' : 'Choosing drop'}</Text>
      </View>

      {(locationError || (dropText.trim() && selectionIssue())) ? (
        <Text style={styles().locationError} accessibilityLiveRegion="polite" accessibilityRole="alert">
          {locationError || selectionIssue()}
        </Text>
      ) : null}

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles().list}>
        {active === 'pickup' && (
            <Pressable style={styles().row} onPress={onUseCurrent} disabled={locating} accessibilityRole="button" accessibilityLabel="Use current location for pickup">
            <View style={styles().rowIcon}>
                {locating ? <ActivityIndicator color={colors.power} /> : <Ionicons name="locate" size={22} color={colors.power} />}
            </View>
            <View style={styles().rowText}>
              <Text style={styles().rowName}>Use current location</Text>
              <Text style={styles().rowAddr}>Pickup from where you are now</Text>
            </View>
          </Pressable>
        )}

        {searching && <ActivityIndicator color={colors.power} style={{ marginTop: spacing.md }} />}

        {showResults ? (
          <>
            {results.map((p) => (
              <Pressable key={p.id} style={styles().row} onPress={() => onPickPlace(p)}>
                <View style={styles().rowIcon}>
                  <Ionicons name="location-outline" size={22} color={colors.muted} />
                </View>
                <View style={styles().rowText}>
                  <Text style={styles().rowName} numberOfLines={1} translate={false}>{p.name}</Text>
                  <Text style={styles().rowAddr} numberOfLines={1} translate={false}>{p.address}</Text>
                </View>
              </Pressable>
            ))}
            {!searching && results.length === 0 && (
              <Text style={styles().empty}>No places found. Try another name or area.</Text>
            )}
          </>
        ) : (
          <>
            <Text style={styles().section}>Recent places</Text>
            {recentPlaces.map((p) => (
              <Pressable key={p.id} style={styles().row} onPress={() => onPickPlace(p)}>
                <View style={styles().rowIcon}>
                  <Ionicons name="time-outline" size={22} color={colors.muted} />
                </View>
                <View style={styles().rowText}>
                  <Text style={styles().rowName} numberOfLines={1} translate={false}>{p.name}</Text>
                  <Text style={styles().rowAddr} numberOfLines={1} translate={false}>{p.address}</Text>
                </View>
              </Pressable>
            ))}
          </>
        )}
      </ScrollView>

      {(drop || dropText.trim()) && (
        <View style={[styles().continueWrap, { paddingBottom: insets.bottom + spacing.sm }]}>
          <Pressable
            style={[styles().continueButton, (selectionIssue() || locationError) && styles().continueDisabled]}
            onPress={onContinue}
            disabled={!!selectionIssue() || !!locationError}
            accessibilityRole="button"
            accessibilityState={{ disabled: !!selectionIssue() || !!locationError }}
            accessibilityHint={locationError || selectionIssue() || 'Continue to ride options'}
          >
            <Text style={[styles().continueText, (selectionIssue() || locationError) && styles().continueTextDisabled]}>See ride options</Text>
          </Pressable>
        </View>
      )}

      <BookingForSheet
        visible={sheetOpen}
        riders={riders}
        selected={rider}
        onSelect={setRider}
        onAdd={onAddRider}
        onRemove={onRemoveRider}
        onClose={() => setSheetOpen(false)}
      />
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, marginBottom: spacing.md },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm },
  title: { flex: 1, fontSize: 20, fontWeight: '800', color: colors.ink },
  forChip: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: 130,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  forText: { fontSize: 15, fontWeight: '700', color: colors.ink, marginRight: 4, flexShrink: 1 },
  fieldsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    elevation: 3,
  },
  dots: { width: 24, alignItems: 'center' },
  dotGreen: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.success },
  line: { width: 2, height: 34, backgroundColor: colors.border, marginVertical: 4 },
  dotRed: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
  fields: { flex: 1, marginHorizontal: spacing.sm },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    paddingHorizontal: spacing.sm,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: colors.powerLight,
    marginVertical: 3,
  },
  inputActive: { borderColor: colors.power, backgroundColor: colors.surface },
  input: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink, paddingVertical: 10 },
  locationActions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, gap: spacing.sm },
  locationAction: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, gap: 6, borderRadius: 22, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  locationActionText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  activeFieldHint: { flex: 1, color: colors.muted, fontSize: 12, textAlign: 'right' },
  swap: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
  section: { fontSize: 14, fontWeight: '700', color: colors.muted, marginTop: spacing.md, marginBottom: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  rowIcon: { width: 40, alignItems: 'center' },
  rowText: { flex: 1, marginLeft: spacing.sm },
  rowName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  rowAddr: { fontSize: 12, color: colors.muted, marginTop: 2 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: spacing.lg },
  locationError: { color: colors.danger, fontSize: 13, lineHeight: 18, paddingHorizontal: spacing.md, paddingBottom: spacing.xs },
  continueWrap: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  continueButton: { minHeight: 50, backgroundColor: colors.power, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center' },
  continueDisabled: { backgroundColor: colors.subtleSurface },
  continueTextDisabled: { color: colors.muted },
  continueText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));
