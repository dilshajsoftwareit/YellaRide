import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable,
  localizedAlert,
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useRef, useState, type ElementRef } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, Keyboard, Image, useWindowDimensions } from 'react-native';
import * as Location from 'expo-location';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { accountStorage } from '../../services/storageService';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { searchPlaces } from '../../services/places';
import { defaultRegion, recentPlaces, type Place } from '../../data/places';
import BookingForSheet, { type Rider } from '../../components/BookingForSheet';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import { distanceKm } from '../../utils/distance';
import { usePickup, type PickupSource } from '../../context/PickupContext';

type Props = NativeStackScreenProps<RootStackParamList, 'Search'>;
type Field = 'pickup' | 'drop';

const RIDERS_KEY = 'savedRiders';

// Pictures for the Plan your ride screen (cropped from the reference design).
const planImages = {
  logo: require('../../../assets/plan/logo-pin.png'),
  header: require('../../../assets/plan/header-city.png'),
  headerDark: require('../../../assets/plan/header-city-dark.png'),
  footer: require('../../../assets/plan/footer-wave.png'),
  footerDark: require('../../../assets/plan/footer-wave-dark.png'),
};
const DARK_PAGE = '#0E121B'; // same colour as the top edge of footer-wave-dark.png
// Recent place pictures, keyed by place id from data/places.ts.
const placeImages: Record<string, any> = {
  '1': require('../../../assets/plan/place-beach.png'),
  '2': require('../../../assets/plan/place-station.png'),
  '3': require('../../../assets/plan/place-hospital.png'),
};
const SAME_POINT_THRESHOLD_KM = 0.05;

function isSamePoint(a: Place, b: Place) {
  if (a.id && b.id && a.id === b.id && a.id !== 'current-location') return true;
  return distanceKm(a, b) <= SAME_POINT_THRESHOLD_KM;
}

function isSamePlaceValue(a: Place | null, b: Place | null): boolean {
  return a === b || (
    a !== null
    && b !== null
    && a.id === b.id
    && a.name === b.name
    && a.address === b.address
    && a.latitude === b.latitude
    && a.longitude === b.longitude
  );
}

function toPlace(pickup: NonNullable<ReturnType<typeof usePickup>['pickup']>): Place {
  return {
    id: `pickup-${pickup.updatedAt}`,
    name: pickup.name ?? (pickup.source === 'gps' ? 'Current location' : pickup.address || 'Pickup location'),
    address: pickup.address,
    latitude: pickup.lat,
    longitude: pickup.lng,
  };
}

function pickupDisplayText(
  pickup: NonNullable<ReturnType<typeof usePickup>['pickup']>,
  addressStatus: ReturnType<typeof usePickup>['addressStatus'],
): string {
  if (pickup.address) return pickup.address;
  if (addressStatus === 'resolving') return 'Fetching address...';
  if (addressStatus === 'failed') return `${pickup.lat.toFixed(5)}, ${pickup.lng.toFixed(5)}`;
  if (pickup.source === 'gps') return `${pickup.lat.toFixed(5)}, ${pickup.lng.toFixed(5)}`;
  return pickup.name || `${pickup.lat.toFixed(5)}, ${pickup.lng.toFixed(5)}`;
}

export default function SearchScreen({ navigation, route }: Props) {
  useAppTheme();
  const isDark = colors.scheme === 'dark';
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  // Picture sizes as a share of screen width, measured from the reference design.
  const headerW = Math.round(screenW * 0.58);   // city + car picture width
  const heroH = Math.round(headerW / 1.827);    // keeps header-city.png (815x446) undistorted
  const footerH = Math.round(screenW * 0.38);   // visible footer height
  const footerImgH = Math.round(screenW / 1.988); // footer-wave.png (815x410) at full width
  const placePic = Math.round(screenW * 0.137); // recent place circle
  const pickupRef = useRef<ElementRef<typeof TextInput>>(null);
  const dropRef = useRef<ElementRef<typeof TextInput>>(null);
  const {
    pickup: storedPickup,
    ready: pickupReady,
    addressStatus,
    setPickup: setSharedPickup,
    clearPickup,
    setAddressStatus,
    resolveAddress,
  } = usePickup();

  // Pickup text is editable; the selected pickup remains in the shared store.
  const [pickup, setPickupLocal] = useState<Place | null>(null);
  const [drop, setDrop] = useState<Place | null>(route.params?.destination ?? null);
  const [pickupText, setPickupText] = useState('');
  const [dropText, setDropText] = useState(
    route.params?.destination?.address || route.params?.destination?.name || '',
  );
  const [isEditingPickup, setIsEditingPickup] = useState(false);
  const [pickupFocused, setPickupFocused] = useState(false);
  const [activeField, setActiveField] = useState<Field>('drop');
  const active = route.params?.initialField ?? activeField;
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const pickupLookupId = useRef(0);
  const editingPickup = useRef(false);
  const pickupSource = useRef<PickupSource>(storedPickup?.source ?? 'search');
  const dropSource = useRef<PickupSource>('search');
  const storedPickupRef = useRef(storedPickup);
  const initialLocationAttempted = useRef(false);
  const lastSyncedPickup = useRef<string | null>(null);
  const initialFieldFocused = useRef(false);
  const initialDestinationKey = useRef<string | null>(null);

  const savePickup = useCallback((place: Place, source: PickupSource, resolveMissingAddress = true) => {
    const lookupId = ++pickupLookupId.current;
    setSharedPickup({
      lat: place.latitude,
      lng: place.longitude,
      address: place.address,
      name: place.name,
      area: place.address || undefined,
      source,
    });
    if (!place.address && resolveMissingAddress) {
      void resolveAddress(place.latitude, place.longitude)
        .then((result) => {
          if (pickupLookupId.current !== lookupId) return;
          if (result.address) {
            setSharedPickup({
              lat: place.latitude,
              lng: place.longitude,
              ...result,
              source,
            });
          } else {
            setAddressStatus('failed');
          }
        })
        .catch((error: unknown) => {
          if (pickupLookupId.current !== lookupId) return;
          console.warn('Resolving the selected pickup address failed:', error);
          setAddressStatus('failed');
        });
    }
  }, [resolveAddress, setAddressStatus, setSharedPickup]);

  const setFieldPlace = useCallback((
    field: Field,
    place: Place,
    source: PickupSource = 'search',
    resolveMissingAddress = true,
  ) => {
    const other = field === 'pickup' ? drop : pickup;
    const current = field === 'pickup' ? pickup : drop;
    if (other && isSamePoint(place, other)) {
      // Clear only an already-invalid duplicate. Otherwise keep the previous valid value.
      if (current && isSamePoint(current, other)) {
        if (field === 'pickup') {
          setPickupLocal(null);
          setPickupText('');
          editingPickup.current = false;
          setIsEditingPickup(false);
          clearPickup();
        } else {
          setDrop(null);
          setDropText('');
        }
      }
      setLocationError('Pickup and drop-off must be different locations');
      return false;
    }
    if (field === 'pickup') {
      setPickupLocal(place);
      setPickupText(place.address || place.name);
      editingPickup.current = false;
      setIsEditingPickup(false);
      pickupSource.current = source;
      savePickup(place, source, resolveMissingAddress);
    } else {
      setDrop(place);
      setDropText(place.address || place.name);
      dropSource.current = source;
    }
    setLocationError('');
    return true;
  }, [clearPickup, drop, pickup, savePickup]);

  const selectionIssue = () => {
    if (pickupText.trim() && !pickup) return 'Choose a pickup location from the suggestions or map.';
    if (!pickup) return 'Choose a pickup location from the suggestions or map.';
    if (!drop) return 'Choose a drop-off location from the suggestions or map.';
    if (pickup && isSamePoint(pickup, drop)) return 'Pickup and drop-off must be different locations';
    return '';
  };

  // Booking for: null = Myself
  const [rider, setRider] = useState<Rider | null>(null);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);

  const setActive = useCallback((field: Field) => {
    setActiveField(field);
    if (route.params?.initialField) navigation.setParams({ initialField: undefined });
  }, [navigation, route.params?.initialField]);

  useEffect(() => {
    storedPickupRef.current = storedPickup;
  }, [storedPickup]);

  useEffect(() => {
    if (!pickupReady) return;
    const key = storedPickup
      ? `${storedPickup.lat}:${storedPickup.lng}:${storedPickup.updatedAt}`
      : 'none';
    if (editingPickup.current && !pickup) return;
    const alreadySynced = lastSyncedPickup.current === key;
    if (alreadySynced && (!storedPickup || editingPickup.current)) return;
    if (!alreadySynced) {
      lastSyncedPickup.current = key;
    }

    if (storedPickup) pickupSource.current = storedPickup.source;
    const nextPickup = storedPickup ? toPlace(storedPickup) : null;
    const nextText = storedPickup ? pickupDisplayText(storedPickup, addressStatus) : '';
    setPickupLocal((current) => isSamePlaceValue(current, nextPickup) ? current : nextPickup);
    setPickupText((current) => current === nextText ? current : nextText);
  }, [addressStatus, pickup, pickupReady, storedPickup]);

  useEffect(() => {
    if (!pickupReady || Boolean(storedPickupRef.current) || initialLocationAttempted.current) return;
    initialLocationAttempted.current = true;
    let active = true;
    const initializePickup = async () => {
      try {
        const permission = await Location.getForegroundPermissionsAsync();
        if (!active || !permission.granted) return;
        const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (!active || Boolean(storedPickupRef.current)) return;
        const { latitude, longitude } = position.coords;
        const requestId = ++pickupLookupId.current;
        const source: PickupSource = 'gps';
        pickupSource.current = source;
        setAddressStatus('resolving');
        setSharedPickup({ lat: latitude, lng: longitude, name: 'Current location', address: '', source });
        try {
          const result = await resolveAddress(latitude, longitude);
          if (!active || pickupLookupId.current !== requestId) return;
          const current = storedPickupRef.current;
          if (current && (
            current.lat !== latitude
            || current.lng !== longitude
            || !!current.address
          )) return;
          if (result.address) {
            setSharedPickup({ lat: latitude, lng: longitude, ...result, source });
          } else {
            setAddressStatus('failed');
          }
        } catch (error) {
          if (!active || pickupLookupId.current !== requestId) return;
          console.warn('Resolving the initial pickup address failed:', error);
          setAddressStatus('failed');
        }
      } catch (error) {
        if (active) console.warn('Getting the initial pickup location failed:', error);
      }
    };
    void initializePickup();
    return () => {
      active = false;
    };
  }, [pickupReady, resolveAddress, setAddressStatus, setSharedPickup]);

  useEffect(() => {
    const destination = route.params?.destination;
    if (!destination) return;
    const key = `${destination.id}:${destination.latitude}:${destination.longitude}:${destination.address}`;
    if (initialDestinationKey.current === key) return;
    initialDestinationKey.current = key;
    const frame = requestAnimationFrame(() => {
      setDrop(destination);
      setDropText(destination.address || destination.name);
      setActiveField('pickup');
      pickupRef.current?.focus();
      navigation.setParams({ destination: undefined, initialField: undefined });
    });
    return () => cancelAnimationFrame(frame);
  }, [navigation, route.params?.destination, setActiveField]);

  useEffect(() => {
    if (!pickupReady || initialFieldFocused.current) return;
    const field = route.params?.initialField ?? (storedPickup ? 'drop' : 'pickup');
    initialFieldFocused.current = true;
    setActiveField(field);
    const frame = requestAnimationFrame(() => {
      if (field === 'pickup' && storedPickup?.source === 'gps') {
        editingPickup.current = true;
        setIsEditingPickup(true);
        requestAnimationFrame(() => pickupRef.current?.focus());
      } else {
        (field === 'pickup' ? pickupRef : dropRef).current?.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [pickupReady, route.params?.initialField, setActiveField, storedPickup]);

  useEffect(() => {
    const selection = route.params?.mapSelection;
    if (!selection) return;
    const frame = requestAnimationFrame(() => {
      setResults([]);
      setSearching(false);
      const field: Field = selection.field === 'pickup' ? 'pickup' : 'drop';
      setFieldPlace(field, selection.place, 'map');
      setActive(field);
      navigation.setParams({ mapSelection: undefined });
    });
    return () => cancelAnimationFrame(frame);
  }, [route.params?.mapSelection, navigation, setActive, setFieldPlace]);

  const text = active === 'pickup' ? pickupText : dropText;
  const chosen = active === 'pickup' ? pickup : drop;
  const showResults = text.trim().length >= 2
    && !(chosen && (chosen.name === text || chosen.address === text));

  // Saved riders (kept on this phone for now)
  useEffect(() => {
    accountStorage.getItem(RIDERS_KEY)
      .then((v) => {
        if (v) setRiders(JSON.parse(v));
      })
      .catch(() => {});
  }, []);

  const onAddRider = (r: Rider) => {
    const list = [r, ...riders].slice(0, 10);
    setRiders(list);
    setRider(r);
    accountStorage.setItem(RIDERS_KEY, JSON.stringify(list)).catch(() => {});
  };

  const onRemoveRider = (r: Rider) => {
    const list = riders.filter((saved) => saved.id !== r.id);
    setRiders(list);
    if (rider?.id === r.id) setRider(null);
    accountStorage.setItem(RIDERS_KEY, JSON.stringify(list)).catch(() => {});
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
    const vehicleId = route.params?.vehicleId;
    if (vehicleId || route.params?.initialField) {
      navigation.setParams({ vehicleId: undefined, initialField: undefined });
    }
    const storedPlace = storedPickup ? toPlace(storedPickup) : null;
    const isSharedPickup = !!from && !!storedPlace && isSamePoint(from, storedPlace);
    const pickupForFares = isSharedPickup ? storedPlace : from;
    navigation.navigate('RideSelection', {
      destination,
      pickupPick: pickupForFares
        ? {
            latitude: pickupForFares.latitude,
            longitude: pickupForFares.longitude,
            name: pickupForFares.name,
            address: pickupForFares.address,
            source: isSharedPickup && storedPickup ? storedPickup.source : 'search',
          }
        : undefined,
      vehicleId,
      rider,
      later: route.params?.later,
    });
  };

  const onPickPlace = (p: Place, source: PickupSource = 'search') => {
    if (!setFieldPlace(active, p, source)) return;
    if (active === 'pickup') {
      if (!drop) {
        setActive('drop');
        dropRef.current?.focus();
      }
    } else {
      setActive('drop');
    }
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
      let address = '';
      let name = 'Current location';
      try {
        const result = await resolveAddress(coords.latitude, coords.longitude);
        address = result.address;
        name = result.name || name;
      } catch (error) {
        console.warn('Resolving the current pickup address failed:', error);
      }
      const current: Place = { id: 'current-location', name, address, ...coords };
      if (!setFieldPlace('pickup', current, 'gps', false)) return;
      if (!address) setAddressStatus('failed');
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

  const onClearPickup = () => {
    pickupLookupId.current += 1;
    editingPickup.current = false;
    setIsEditingPickup(false);
    setPickupLocal(null);
    setPickupText('');
    clearPickup();
    setLocationError('');
    setActive('pickup');
    requestAnimationFrame(() => pickupRef.current?.focus());
  };

  const onChangePickup = (t: string) => {
    editingPickup.current = true;
    setIsEditingPickup(true);
    pickupLookupId.current += 1;
    setPickupText(t);
    setPickupLocal(null);
    setLocationError('');
    setResults([]);
    setSearching(t.trim().length >= 2);
  };

  const editCurrentPickup = () => {
    editingPickup.current = true;
    setIsEditingPickup(true);
    setActive('pickup');
    requestAnimationFrame(() => pickupRef.current?.focus());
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
    editingPickup.current = false;
    setIsEditingPickup(false);
    setPickupLocal(drop);
    setPickupText(drop.address || drop.name);
    const previousPickupSource = pickupSource.current;
    pickupSource.current = dropSource.current;
    dropSource.current = previousPickupSource;
    savePickup(drop, pickupSource.current);
    setDrop(pickup);
    setDropText(pickup.address || pickup.name);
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

  const pickupResolving = !pickupReady || addressStatus === 'resolving' || locating;
  const pickupPlaceholder = pickupResolving
    ? 'Fetching address...'
    : storedPickup?.source === 'gps' ? 'Current location' : 'Choose a pickup location';
  const showCurrentLocation = storedPickup?.source === 'gps' && !isEditingPickup;
  const pickupAddressText = pickupResolving ? 'Fetching address...' : pickupText || 'Choose a pickup location';

  return (
    <LinearGradient
      colors={isDark ? [DARK_PAGE, DARK_PAGE, DARK_PAGE] : ['#DCEAFF', '#EEF4FF', '#FFFFFF']}
      locations={[0, 0.45, 1]}
      style={[styles().container, { paddingTop: insets.top + 8 }]}
    >
      <View style={[styles().footerWrap, { bottom: insets.bottom, width: screenW, height: footerH }]} pointerEvents="none">
        <Image source={isDark ? planImages.footerDark : planImages.footer} style={[styles().footerImage, { width: screenW, height: footerImgH }]} resizeMode="cover" />
        <LinearGradient
          colors={isDark ? [DARK_PAGE, 'rgba(14,18,27,0)'] : ['#FBFDFF', 'rgba(251,253,255,0)']}
          locations={[0, 1]}
          style={styles().footerFade}
        />
      </View>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()} hitSlop={8}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Image source={planImages.logo} style={styles().logo} resizeMode="contain" />
        <Text style={styles().title}>YellaRide</Text>

        {/* Booking for: Myself or another rider */}
        <Pressable style={styles().forChip} onPress={() => setSheetOpen(true)}>
          <Text style={styles().forText} numberOfLines={1} translate={false}>
            {rider ? rider.name.split(' ')[0] : 'For me'}
          </Text>
          <Ionicons name="chevron-down" size={16} color={colors.ink} />
        </Pressable>
      </View>

      <View style={[styles().heroRow, { height: heroH }]}>
        <View style={styles().heroText}>
          <Text style={styles().heroTitle} numberOfLines={1} adjustsFontSizeToFit>Plan your ride</Text>
          <Text style={styles().heroSub}>Where do you want to go?</Text>
          <View style={styles().heroUnderline} />
        </View>
        <View style={[styles().headerWrap, { width: headerW, height: heroH }]} pointerEvents="none">
          <Image
            source={isDark ? planImages.headerDark : planImages.header}
            style={[styles().headerImage, { width: headerW, height: heroH }]}
            resizeMode="cover"
          />
          {/* Soft fades into the page: light blue in light theme, the dark page colour in dark theme. */}
          <LinearGradient
            colors={isDark ? [DARK_PAGE, 'rgba(14,18,27,0)'] : ['#E4EEFF', 'rgba(228,238,255,0)']}
            start={{ x: 0, y: 0.5 }} end={{ x: 0.45, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={isDark ? [DARK_PAGE, 'rgba(14,18,27,0)'] : ['#E4EEFF', 'rgba(228,238,255,0)']}
            start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 0.3 }}
            style={StyleSheet.absoluteFill}
          />
        </View>
      </View>

      <View style={styles().fieldsCard}>
        <View style={styles().dots}>
          <View style={styles().dotGreen} />
          <View style={styles().line} />
          <View style={styles().dotRed} />
        </View>

        <View style={styles().fields}>
          <View style={[
            styles().inputRow,
            showCurrentLocation && styles().gpsInputRow,
            active === 'pickup' && styles().inputActive,
          ]}>
            <Ionicons name="location-sharp" size={18} color={colors.power} style={styles().pinIcon} />
            {showCurrentLocation ? (
              <View style={styles().currentLocationAddressRow}>
                {pickupResolving ? (
                  <ActivityIndicator size="small" color={colors.power} style={styles().addressLoader} />
                ) : null}
                <Pressable
                  style={styles().currentLocationAddressPressable}
                  onPress={editCurrentPickup}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit pickup address, ${pickupAddressText}`}
                >
                  <Text style={styles().currentLocationAddress} numberOfLines={1} ellipsizeMode="tail" translate={false}>
                    {pickupAddressText}
                  </Text>
                </Pressable>
                {pickupText.length > 0 ? (
                  <Pressable hitSlop={10} onPress={onClearPickup} accessibilityRole="button" accessibilityLabel="Clear pickup location">
                    <Ionicons name="close-circle" size={20} color={colors.muted} />
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <View style={styles().inputValueRow}>
                <TextInput keyboardAppearance={colors.scheme}
                  ref={pickupRef}
                  style={styles().input}
                  value={pickupText}
                  onChangeText={onChangePickup}
                  onFocus={() => {
                    setPickupFocused(true);
                    setActive('pickup');
                  }}
                  onBlur={() => setPickupFocused(false)}
                  // When not focused, keep the cursor at the start so long addresses show from the beginning.
                  selection={pickupFocused ? undefined : { start: 0, end: 0 }}
                  numberOfLines={1}
                  placeholder={pickupPlaceholder}
                  placeholderTextColor={colors.muted}
                  returnKeyType="next"
                  onSubmitEditing={() => dropRef.current?.focus()}
                />
                {pickupResolving ? (
                  <ActivityIndicator size="small" color={colors.power} style={styles().addressLoader} />
                ) : null}
                {pickupText.length > 0 && (
                  <Pressable hitSlop={10} onPress={onClearPickup} accessibilityRole="button" accessibilityLabel="Clear pickup location">
                    <Ionicons name="close-circle" size={20} color={colors.muted} />
                  </Pressable>
                )}
              </View>
            )}
          </View>

          <View style={[styles().inputRow, active === 'drop' && styles().inputActive]}>
            <Ionicons name="location-sharp" size={18} color={colors.power} style={styles().pinIcon} />
            <View style={styles().inputValueRow}>
              <TextInput keyboardAppearance={colors.scheme}
                ref={dropRef}
                style={styles().input}
                value={dropText}
                onChangeText={onChangeDrop}
                onFocus={() => setActive('drop')}
                placeholder="Where are you going?"
                placeholderTextColor={colors.muted}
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
        </View>

        <Pressable style={styles().swap} onPress={onSwap} hitSlop={8}>
          <Ionicons name="swap-vertical" size={22} color={colors.power} />
        </Pressable>
      </View>

      <View style={styles().locationActions}>
        <Pressable
          style={styles().locationAction}
          onPress={() => { void onSelectOnMap(active); }}
          accessibilityRole="button"
          accessibilityLabel={active === 'pickup' ? 'Select pickup on map' : 'Select drop on map'}
        >
          <Ionicons name="map-outline" size={18} color={colors.ink} />
          <Text style={styles().locationActionText}>Map</Text>
        </Pressable>
        <Pressable style={styles().locationAction} onPress={onVoice} accessibilityRole="button" accessibilityLabel="Voice search for destination">
          <Ionicons name="mic-outline" size={18} color={colors.ink} />
          <Text style={styles().locationActionText}>Voice</Text>
        </Pressable>
        <View style={styles().hintRow}>
          <Text style={styles().activeFieldHint}>{active === 'pickup' ? 'Choosing pickup' : 'Choosing drop'}</Text>
          <Ionicons name="chevron-down" size={16} color={colors.power} />
        </View>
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
            <View style={styles().sectionRow}>
              <Ionicons name="time-outline" size={22} color={colors.ink} />
              <Text style={styles().sectionTitle}>Recent places</Text>
              <View style={styles().sectionLine} />
            </View>
            {recentPlaces.map((p) => (
              <Pressable key={p.id} style={styles().recentCard} onPress={() => onPickPlace(p, 'saved')}>
                <View style={[styles().recentPic, { width: placePic, height: placePic, borderRadius: placePic / 2 }]}>
                  {placeImages[p.id] ? (
                    <Image source={placeImages[p.id]} style={styles().recentImage} />
                  ) : (
                    <Ionicons name="time-outline" size={22} color={colors.muted} />
                  )}
                </View>
                <View style={[styles().rowText, styles().recentText]}>
                  <Text style={styles().rowName} numberOfLines={1} translate={false}>{p.name}</Text>
                  <Text style={styles().rowAddr} numberOfLines={1} translate={false}>{p.address}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.ink} />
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
    </LinearGradient>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1 },
  footerWrap: { position: 'absolute', left: 0, height: 140, overflow: 'hidden' },
  footerImage: { position: 'absolute', left: 0, bottom: 0, width: 393, height: 198 },
  footerFade: { position: 'absolute', left: 0, right: 0, top: 0, height: 40 },

  // Hero
  headerWrap: { position: 'absolute', right: 0, top: 0, width: 228, height: 114, overflow: 'hidden' },
  headerImage: { width: 228, height: 114 },
  heroRow: { height: 114, justifyContent: 'center', paddingHorizontal: spacing.md, marginBottom: 0 },
  heroText: { width: '72%', zIndex: 2 },
  heroTitle: { fontSize: 27, fontWeight: '800', color: colors.ink },
  heroSub: { fontSize: 14.5, color: colors.ink, marginTop: 2 },
  heroUnderline: { width: 70, height: 6, marginTop: 2, borderBottomWidth: 3, borderBottomColor: '#F5B800', borderBottomLeftRadius: 60, borderBottomRightRadius: 60 },

  // Top bar
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, marginBottom: spacing.sm },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm },
  logo: { width: 34, height: 42, marginRight: 8 },
  title: { flex: 1, fontSize: 23, fontWeight: '800', color: colors.ink },
  forChip: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: 120,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: colors.surface,
    elevation: 3,
    shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  forText: { fontSize: 14, fontWeight: '700', color: colors.ink, marginRight: 4, flexShrink: 1 },

  // Pickup / drop card
  fieldsCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginHorizontal: spacing.md,
    padding: 10,
    borderRadius: 26,
    backgroundColor: colors.surface,
    elevation: 4,
    shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
  },
  dots: { width: 20, alignItems: 'center', justifyContent: 'space-around', paddingVertical: 6 },
  dotGreen: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.success },
  line: { width: 2, flex: 1, backgroundColor: colors.border, marginVertical: 4 },
  dotRed: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
  fields: { flex: 1, marginHorizontal: spacing.sm },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 22,
    borderWidth: 1.2,
    borderColor: colors.border,
    backgroundColor: colors.subtleSurface,
    marginVertical: 3,
  },
  gpsInputRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
  inputValueRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  inputActive: { borderColor: colors.power, backgroundColor: colors.surface },
  input: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.ink, paddingVertical: 6 },
  currentLocationAddressRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  currentLocationAddressPressable: { flex: 1, minWidth: 0, justifyContent: 'center' },
  currentLocationAddress: { color: colors.ink, fontSize: 13.5, fontWeight: '600' },
  addressLoader: { marginRight: spacing.xs },
  pinIcon: { marginRight: 6 },
  swap: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },

  // Map / Voice row
  locationActions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: 6, gap: spacing.sm },
  locationAction: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    gap: 5,
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    elevation: 2,
    shadowColor: '#1F3A6B', shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 1 },
  },
  locationActionText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  activeFieldHint: { color: colors.power, fontSize: 13, fontWeight: '600', marginRight: 2 },
  hintRow: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },

  // Recent places
  sectionRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm, marginBottom: 2 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: colors.ink, marginLeft: 8 },
  sectionLine: { flex: 1, height: 1, backgroundColor: colors.border, marginLeft: 14 },
  recentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingLeft: 14,
    paddingRight: 16,
    marginTop: 10,
    borderRadius: 18,
    backgroundColor: colors.surface,
    elevation: 1,
    shadowColor: '#1F3A6B', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 1 },
  },
  recentPic: { width: 54, height: 54, borderRadius: 27, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  recentText: { marginLeft: 18 },
  recentImage: { width: '100%', height: '100%' },

  // List / search results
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
  rowName: { fontSize: 14, fontWeight: '700', color: colors.ink },
  rowAddr: { fontSize: 11.5, color: colors.muted, marginTop: 1 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: spacing.lg },
  locationError: { color: colors.danger, fontSize: 13, lineHeight: 18, paddingHorizontal: spacing.md, paddingBottom: spacing.xs },

  // Continue button
  continueWrap: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  continueButton: { minHeight: 50, backgroundColor: colors.power, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center' },
  continueDisabled: { backgroundColor: colors.subtleSurface },
  continueTextDisabled: { color: colors.muted },
  continueText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));