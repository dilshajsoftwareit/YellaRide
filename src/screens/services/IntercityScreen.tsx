import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet, ScrollView, Modal, Keyboard, ActivityIndicator, Image, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import MapView, { Marker, Polyline, type Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { accountStorage } from '../../services/storageService';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import type { RideRequest } from '../../types/ride';
import { distanceKm } from '../../utils/distance';
import { coordinateLocation, INTERCITY_MAP_REGION, searchIntercityLocations, type IntercityLocation } from '../../data/intercityLocations';
import { allPlaces, type Place } from '../../data/places';
import { getPaymentPrefs } from '../../services/paymentPrefs';
import { searchOnlinePlaces } from '../../services/places';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

const FOOTER = require('../../../assets/plan/footer-wave.png');
const FOOTER_DARK = require('../../../assets/plan/footer-wave-dark.png');
const DARK_PAGE = '#0E121B';
const edge = () => (colors.scheme === 'dark' ? colors.border : 'transparent');
import { useIntercityTrip } from '../../context/IntercityTripContext';
import { formatReservationDateTime, localDateTime } from '../../utils/intercitySchedule';
import { confirmSchedule } from '../../components/ScheduleBar';
import { isFarEnough } from '../../services/scheduled';
import {
  areIntercityLocationsInSameCity,
  getReservationCityLabel,
  isReservationAvailable,
} from '../../services/intercityReservationAvailability';

type Props = NativeStackScreenProps<RootStackParamList, 'Intercity'>;

const SHARED_SEATS_LEFT = 3;
const RECENT_INTERCITY_PLACES_KEY = 'recentIntercityPlaces';
// After a booking, the next Intercity screen starts empty. true keeps the pickup, false clears it too.
const KEEP_PICKUP_FOR_NEXT_BOOKING = true;

function formatTime(date: Date): string {
  let hours = date.getHours();
  const minutes = date.getMinutes();
  const suffix = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return hours + ':' + (minutes < 10 ? '0' : '') + minutes + ' ' + suffix;
}

function toIntercityLocation(place: Place): IntercityLocation {
  return {
    ...place,
    source: 'search',
    reservationAvailable: false,
  };
}

function localIntercitySuggestions(query: string): IntercityLocation[] {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return [];

  const priorityCities = searchIntercityLocations(query);
  const localPlaces = allPlaces
    .filter((place) => place.name.toLocaleLowerCase().includes(normalized) || place.address.toLocaleLowerCase().includes(normalized))
    .map(toIntercityLocation);
  const results: IntercityLocation[] = [];

  for (const candidate of [...priorityCities, ...localPlaces]) {
    if (!results.some((place) => place.name.toLocaleLowerCase() === candidate.name.toLocaleLowerCase() || distanceKm(place, candidate) < 0.05)) {
      results.push(candidate);
    }
  }
  return results;
}

function mergeIntercitySuggestions(local: IntercityLocation[], remote: Place[]): IntercityLocation[] {
  const results = [...local];
  for (const place of remote) {
    const candidate = toIntercityLocation(place);
    if (!results.some((existing) => existing.name.toLocaleLowerCase() === candidate.name.toLocaleLowerCase() || distanceKm(existing, candidate) < 0.05)) {
      results.push(candidate);
    }
  }
  return results.slice(0, 8);
}

export default function IntercityScreen({ navigation, route }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const footerSource = Image.resolveAssetSource(FOOTER);
  const footerH = footerSource?.width && footerSource?.height ? Math.round((width * footerSource.height) / footerSource.width) : Math.round(width * 0.4);
  const sheetGradient: [string, string, ...string[]] =
    colors.scheme === 'dark' ? [DARK_PAGE, DARK_PAGE] : ['#E4EEFF', '#F4F8FF', '#FFFFFF'];
  const { trip, updateTrip, resetTrip } = useIntercityTrip();
  const { pickup: from, destination: to, tripType, pickupMode, reservedDate, reservedTime, returnDate, returnTime, passengers: pax } = trip;
  const mapRef = useRef<MapView>(null);
  const resolutionTokenRef = useRef(0);
  const [mapRegion, setMapRegion] = useState<Region>(INTERCITY_MAP_REGION);
  const [activeField, setActiveField] = useState<'pickup' | 'destination'>('pickup');
  const [mapPick, setMapPick] = useState<'pickup' | 'destination' | null>(null); // set while choosing a place on the map
  const [locationQuery, setLocationQuery] = useState('');
  const [locationSearchOpen, setLocationSearchOpen] = useState(false);
  const [searchSuggestions, setSearchSuggestions] = useState<IntercityLocation[]>([]);
  const [searchStatus, setSearchStatus] = useState<'idle' | 'loading' | 'ready' | 'offline'>('idle');
  const [searchRetry, setSearchRetry] = useState(0);
  const [recentPlaces, setRecentPlaces] = useState<Place[]>([]);
  const [locating, setLocating] = useState(false);
  const [resolvingLocation, setResolvingLocation] = useState<'pickup' | 'destination' | null>(null);
  const [geocodeCheckFailed, setGeocodeCheckFailed] = useState(false);
  const [searched, setSearched] = useState(false);
  const [pay, setPay] = useState('Cash');
  const [scheduling, setScheduling] = useState(false);
  const [pickupTimeOpen, setPickupTimeOpen] = useState(false);
  const [pendingPickupMode, setPendingPickupMode] = useState<'now' | 'reserved'>('now');
  const [reservationNotice, setReservationNotice] = useState<string | null>(null);
  const reservationAvailability = isReservationAvailable(from, to);
  const availabilityCheckFailed = reservationAvailability.reason === "Couldn't check availability. Retry" ||
    (geocodeCheckFailed && reservationAvailability.reason === 'Not available for this pickup location');
  const availabilityState = resolvingLocation
    ? 'loading'
    : availabilityCheckFailed
      ? 'retry'
      : reservationAvailability.available
        ? 'enabled'
        : 'disabled';
  const availabilityReason = resolvingLocation
    ? 'Checking availability…'
    : availabilityCheckFailed
      ? "Couldn't check availability. Retry"
      : reservationAvailability.reason;
  const setFrom = (pickup: IntercityLocation | null, locationResolved = true) => {
    const updatedAvailability = isReservationAvailable(pickup, to);
    const unresolvedOutsideArea = !locationResolved &&
      updatedAvailability.reason === 'Not available for this pickup location';
    if (pickupMode === 'reserved' && !updatedAvailability.available && !unresolvedOutsideArea) {
      updateTrip({ pickup, pickupMode: 'now', reservedDate: null, reservedTime: null, returnDate: null, returnTime: null });
      setReservationNotice('Reservation not available for this pickup location');
      return;
    }
    updateTrip({ pickup });
  };
  const setTo = (destination: IntercityLocation | null) => updateTrip({ destination });
  const setPax = (passengers: number) => updateTrip({ passengers });

  // Reload the choice every time we come back from the payment screen.
  useFocusEffect(
    useCallback(() => {
      getPaymentPrefs().then((p) => setPay(p.method));
    }, [])
  );

  useEffect(() => {
    if (!route.params?.openPickupTimeSheet) return;
    const timeout = setTimeout(() => {
      setPendingPickupMode(trip.pickupMode);
      setPickupTimeOpen(true);
      navigation.setParams({ openPickupTimeSheet: false });
    }, 0);
    return () => clearTimeout(timeout);
  }, [navigation, route.params?.openPickupTimeSheet, trip.pickupMode]);

  useEffect(() => {
    if (!__DEV__) return;
    const locationInfo = (location: IntercityLocation | null) => location ? {
      name: location.name,
      city: getReservationCityLabel(location),
      lat: location.latitude,
      lng: location.longitude,
    } : null;
    console.debug('[Intercity reservation] availability changed', {
      pickup: locationInfo(from),
      destination: locationInfo(to),
      tripType,
      isReservationAvailable: reservationAvailability.available,
      reason: availabilityReason,
      geocodingFailed: geocodeCheckFailed,
    });
  }, [from, to, tripType, reservationAvailability.available, availabilityReason, geocodeCheckFailed]);

  // Leaving the Intercity screen (after a booking, or by going back) clears the trip, so the next visit starts fresh.
  useEffect(() => () => resetTrip({ keepPickup: KEEP_PICKUP_FOR_NEXT_BOOKING }), [resetTrip]);

  useEffect(() => {
    if (!reservationNotice) return;
    const timeout = setTimeout(() => setReservationNotice(null), 3500);
    return () => clearTimeout(timeout);
  }, [reservationNotice]);

  useEffect(() => {
    accountStorage.getItem(RECENT_INTERCITY_PLACES_KEY)
      .then((stored) => {
        if (stored) setRecentPlaces(JSON.parse(stored) as Place[]);
      })
      .catch(() => localizedAlert('Recent places unavailable', 'Could not load recently selected places.'));
  }, []);

  useEffect(() => {
    const query = locationQuery.trim();
    if (!locationSearchOpen || query.length < 2) return;

    const controller = new AbortController();
    const timeout = setTimeout(() => {
      setSearchStatus('loading');
      void (async () => {
        try {
          const remote = await searchOnlinePlaces(query, controller.signal);
          if (controller.signal.aborted) return;
          setSearchSuggestions(mergeIntercitySuggestions(localIntercitySuggestions(query), remote));
          setSearchStatus('ready');
        } catch {
          if (controller.signal.aborted) return;
          setSearchSuggestions(localIntercitySuggestions(query).slice(0, 8));
          setSearchStatus('offline');
        }
      })();
    }, 300);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [locationQuery, locationSearchOpen, searchRetry]);

  const onSearch = () => {
    if (!from || !to) return localizedAlert('Intercity', 'Choose both a pickup and destination.');
    if (distanceKm(from, to) < 0.05) return localizedAlert('Intercity', 'Pick two different locations.');
    if (pickupMode === 'reserved' && (!reservedDate || !reservedTime || (tripType === 'round-trip' && !returnDate))) {
      return localizedAlert('Intercity', 'Complete your reservation details first.');
    }
    if (pickupMode === 'reserved' && tripType === 'round-trip' && returnDate && reservedDate && returnDate < reservedDate) {
      return localizedAlert('Invalid return date', 'Return must be after departure');
    }
    if (pickupMode === 'reserved') {
      const departure = reservedDate && reservedTime ? localDateTime(reservedDate, reservedTime) : null;
      if (!departure || departure.getTime() <= Date.now()) {
        return localizedAlert('Intercity', 'Your reserved pick-up time has passed. Choose another time.');
      }
    }
    setSearched(true);
  };

  const noRoute = searched && from && to && distanceKm(from, to) < 0.05;
  const reservedDeparture = reservedDate && reservedTime ? localDateTime(reservedDate, reservedTime) : null;
  const hasConfirmedReservation = pickupMode === 'now' || (
    !!reservedDeparture &&
    (tripType !== 'round-trip' || (!!returnDate && !!reservedDate && returnDate >= reservedDate))
  );
  const canSearch = !!from && !!to && distanceKm(from, to) >= 0.05 &&
    !areIntercityLocationsInSameCity(from, to) && hasConfirmedReservation;

  let km = 0;
  let travelMin = 0;
  if (from && to) {
    km = Math.round(distanceKm(from, to) * 1.25);
    travelMin = Math.max(30, Math.round((km / 45) * 60));
  }
  const sharedFare = Math.round(60 + 3.2 * km) * pax;
  const cabFare = Math.round(400 + 13 * km);
  const sharedSoldOut = pax > SHARED_SEATS_LEFT;

  // Future pickup: saved under My Rides > Upcoming as an Intercity ride. No driver search now.
  const scheduleRide = (kind: 'shared' | 'cab') => {
    if (!from || !to || scheduling) return;
    const departure = reservedDate && reservedTime ? localDateTime(reservedDate, reservedTime) : null;
    if (!departure || departure.getTime() <= Date.now()) {
      localizedAlert('Intercity', 'Your reserved pick-up time has passed. Choose another time.');
      return;
    }
    if (!isFarEnough(departure.getTime())) {
      localizedAlert('Choose a later time', 'Pickup must be at least 30 minutes from now.');
      return;
    }
    const seats = kind === 'shared' ? ' \u00D7' + pax : '';
    const returnTimeKey = returnTime ?? reservedTime ?? '00:00';
    const returnAt = tripType === 'round-trip' && returnDate ? localDateTime(returnDate, returnTimeKey) : null;
    const back = returnAt && returnDate ? ' \u00B7 Return ' + formatReservationDateTime(returnDate, returnTimeKey) : '';
    confirmSchedule(
      {
        at: departure.getTime(),
        repeat: 'once',
        serviceType: 'passenger',
        bookingType: 'scheduled',
        pickup: { latitude: from.latitude, longitude: from.longitude },
        pickupName: from.name,
        pickupAddress: from.address,
        destination: {
          id: 'city-' + to.name,
          name: to.name,
          address: 'Intercity \u00B7 ' + from.name + ' to ' + to.name + back,
          latitude: to.latitude,
          longitude: to.longitude,
        },
        vehicleId: 'cab',
        vehicleName: (kind === 'shared' ? 'Intercity \u00B7 Shared seat' : 'Intercity \u00B7 Full cab') + seats,
        vehicleIcon: 'car',
        fare: kind === 'shared' ? sharedFare : cabFare,
        paymentMethod: pay,
        womenPriority: false,
        extraLuggage: false,
        rider: null,
        returnAt: returnAt ? returnAt.getTime() : undefined, // NEW: the return pickup gets its own reminders
      },
      () =>
        navigation.reset({
          index: 1,
          routes: [{ name: 'Main' }, { name: 'MyRides', params: { tab: 'upcoming' } }],
        }),
      setScheduling
    );
  };

  const book = (kind: 'shared' | 'cab') => {
    if (!from || !to) return;
    if (pickupMode === 'reserved') {
      scheduleRide(kind);
      return;
    }
    const depart = new Date();
    const arrive = new Date(depart.getTime() + travelMin * 60000);
    const returnDeparture = returnDate ? localDateTime(returnDate, returnTime ?? '00:00') : null;
    const fare = kind === 'shared' ? sharedFare : cabFare;
    const ride: RideRequest = {
      pickup: { latitude: from.latitude, longitude: from.longitude },
      pickupName: from.name,
      destination: {
        id: 'city-' + to.name,
        name: to.name,
        address: to.name + ', Andhra Pradesh',
        latitude: to.latitude,
        longitude: to.longitude,
      },
      vehicle: {
        id: 'cab',
        name: kind === 'shared' ? 'Shared seat' : 'Full cab',
        subtitle: kind === 'shared' ? 'Intercity shared seat' : 'Intercity full cab',
        icon: 'car',
        illustration: 'cab-economy',
        seats: kind === 'shared' ? pax : 4,
        base: 0,
        perKm: 0,
        etaMin: 10,
        fare,
        dropTime: formatTime(arrive),
      },
      paymentMethod: pay,
      womenPriority: false,
      extraLuggage: false,
      intercity: {
        tripType,
        departureDate: depart.getTime(),
        ...(tripType === 'round-trip' && returnDeparture ? { returnDate: returnDeparture.getTime() } : {}),
      },
    };
    navigation.navigate('BookingConfirm', { ride });
  };

  const rememberRecentPlace = (location: IntercityLocation) => {
    const place: Place = {
      id: location.id,
      name: location.name,
      address: location.address,
      latitude: location.latitude,
      longitude: location.longitude,
    };
    const next = [
      place,
      ...recentPlaces.filter((recent) =>
        recent.id !== place.id &&
        !(recent.name.trim().toLocaleLowerCase() === place.name.trim().toLocaleLowerCase() &&
          recent.address.trim().toLocaleLowerCase() === place.address.trim().toLocaleLowerCase())
      ),
    ].slice(0, 5);
    setRecentPlaces(next);
    accountStorage.setItem(RECENT_INTERCITY_PLACES_KEY, JSON.stringify(next))
      .catch(() => localizedAlert('Recent place not saved', 'Could not update your recent places.'));
  };

  const openLocationSearch = (field: 'pickup' | 'destination') => {
    setActiveField(field);
    setLocationQuery('');
    setSearchSuggestions([]);
    setSearchStatus('idle');
    setLocationSearchOpen(true);
  };

  const closeLocationSearch = () => {
    setLocationSearchOpen(false);
    setLocationQuery('');
    setSearchSuggestions([]);
    setSearchStatus('idle');
    Keyboard.dismiss();
  };

  // "Choose on map": close the search page and let the person move the map under a centre pin.
  const startMapPick = () => {
    closeLocationSearch();
    setMapPick(activeField);
    const target = activeField === 'pickup' ? from : to;
    if (target) {
      mapRef.current?.animateToRegion({
        latitude: target.latitude,
        longitude: target.longitude,
        latitudeDelta: 0.18,
        longitudeDelta: 0.18,
      }, 350);
    }
  };

  const confirmMapPick = () => {
    if (!mapPick) return;
    void chooseMapPoint(mapRegion.latitude, mapRegion.longitude, mapPick);
  };

  const changeLocationQuery = (query: string) => {
    setLocationQuery(query);
    setSearchSuggestions([]);
    setSearchStatus('idle');
    setLocationSearchOpen(true);
  };

  const swapLocations = () => {
    setFrom(to, !geocodeCheckFailed);
    setTo(from);
    setSearched(false);
    if (from && to) {
      mapRef.current?.fitToCoordinates([to, from], {
        edgePadding: { top: insets.top + 96, right: 48, bottom: 420, left: 48 },
        animated: true,
      });
    }
  };

  const selectLocation = (field: 'pickup' | 'destination', location: IntercityLocation, geocoded = true) => {
    const other = field === 'pickup' ? to : from;
    resolutionTokenRef.current += 1;
    setResolvingLocation(null);
    setGeocodeCheckFailed(!geocoded);
    if (field === 'pickup') setFrom(location, geocoded);
    else setTo(location);
    rememberRecentPlace(location);
    setLocationQuery('');
    setSearchSuggestions([]);
    setSearchStatus('idle');
    setLocationSearchOpen(false);
    setMapPick(null);
    setSearched(false);
    Keyboard.dismiss();
    if (other) {
      mapRef.current?.fitToCoordinates([other, location], {
        edgePadding: { top: insets.top + 96, right: 48, bottom: 420, left: 48 },
        animated: true,
      });
    } else {
      mapRef.current?.animateToRegion({
        latitude: location.latitude,
        longitude: location.longitude,
        latitudeDelta: 0.18,
        longitudeDelta: 0.18,
      }, 350);
    }
  };

  const resolveReadableLocation = async (
    latitude: number,
    longitude: number,
    fallbackName: string,
    fallbackAddress: string
  ) => {
    try {
      const [place] = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (place) {
        const name = place.city || place.district || place.name || fallbackName;
        const address = [place.name, place.street, place.district, place.city].filter(Boolean).join(', ') || name;
        return { name, address, geocoded: true };
      }
    } catch (error) {
      console.warn('[Intercity reservation] reverse geocoding failed', error);
    }
    return { name: fallbackName, address: fallbackAddress, geocoded: false };
  };

  const chooseMapPoint = async (latitude: number, longitude: number, field = activeField) => {
    setActiveField(field);
    const requestId = ++resolutionTokenRef.current;
    setResolvingLocation(field);
    setGeocodeCheckFailed(false);
    const coordinates = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
    try {
      const { name, address, geocoded } = await resolveReadableLocation(latitude, longitude, coordinates, coordinates);
      if (requestId !== resolutionTokenRef.current) return;
      const selection = coordinateLocation(latitude, longitude, name, address);
      selectLocation(field, selection, geocoded);
    } finally {
      if (requestId === resolutionTokenRef.current) setResolvingLocation(null);
    }
  };

  const chooseCurrentLocation = async () => {
    if (locating) return;
    const requestId = ++resolutionTokenRef.current;
    setLocating(true);
    setResolvingLocation('pickup');
    setGeocodeCheckFailed(false);
    try {
      const currentPermission = await Location.getForegroundPermissionsAsync();
      const permission = currentPermission.granted
        ? currentPermission
        : await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        localizedAlert('Location permission needed', 'Allow location while using YellaRide to use your current position as pickup.');
        return;
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        localizedAlert('Location services are off', 'Turn on your device location services, or choose pickup manually on the map.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { name, address, geocoded } = await resolveReadableLocation(
        position.coords.latitude,
        position.coords.longitude,
        'Current location',
        'Current device location'
      );
      const location = coordinateLocation(
        position.coords.latitude,
        position.coords.longitude,
        name,
        address,
        'device'
      );
      if (requestId !== resolutionTokenRef.current) return;
      selectLocation('pickup', location, geocoded);
      setActiveField('pickup');
    } catch {
      localizedAlert('Could not get your location', 'Check that location is on and allowed, or tap the map to choose pickup.');
    } finally {
      setLocating(false);
      if (requestId === resolutionTokenRef.current) setResolvingLocation(null);
    }
  };

  const changeTripType = (next: 'one-way' | 'round-trip') => {
    updateTrip({ tripType: next, ...(next === 'one-way' ? { returnDate: null, returnTime: null } : {}) });
    setSearched(false);
  };

  const savePickupMode = () => {
    if (pendingPickupMode === 'now') {
      updateTrip({ pickupMode: 'now', reservedDate: null, reservedTime: null, returnDate: null, returnTime: null });
      setSearched(false);
    }
    setPickupTimeOpen(false);
  };

  const retryAvailabilityCheck = async () => {
    if (!from || !to) {
      setReservationNotice(availabilityReason);
      return;
    }
    const requestId = ++resolutionTokenRef.current;
    setResolvingLocation('pickup');
    setGeocodeCheckFailed(false);
    try {
      const [pickupResult, destinationResult] = await Promise.all([
        resolveReadableLocation(from.latitude, from.longitude, from.name, from.address),
        resolveReadableLocation(to.latitude, to.longitude, to.name, to.address),
      ]);
      if (requestId !== resolutionTokenRef.current) return;
      const pickup = { ...from, name: pickupResult.name, address: pickupResult.address };
      const destination = { ...to, name: destinationResult.name, address: destinationResult.address };
      const checked = isReservationAvailable(pickup, destination);
      if (pickupMode === 'reserved' && pickupResult.geocoded && destinationResult.geocoded && !checked.available) {
        updateTrip({ pickup, destination, pickupMode: 'now', reservedDate: null, reservedTime: null, returnDate: null, returnTime: null });
        setReservationNotice('Reservation not available for this pickup location');
      } else {
        updateTrip({ pickup, destination });
      }
      setGeocodeCheckFailed(!pickupResult.geocoded || !destinationResult.geocoded);
    } catch (error) {
      console.error('[Intercity reservation] availability retry failed', error);
      setGeocodeCheckFailed(true);
    } finally {
      if (requestId === resolutionTokenRef.current) setResolvingLocation(null);
    }
  };

  const openPickupTimeSheet = () => {
    if (__DEV__) {
      console.debug('[Intercity reservation] sheet opened', {
        pickup: from ? { name: from.name, city: getReservationCityLabel(from), lat: from.latitude, lng: from.longitude } : null,
        destination: to ? { name: to.name, city: getReservationCityLabel(to), lat: to.latitude, lng: to.longitude } : null,
        isReservationAvailable: reservationAvailability.available,
        reason: availabilityReason,
      });
    }
    setPendingPickupMode(pickupMode);
    setPickupTimeOpen(true);
  };

  const openReserveScreen = () => {
    const rootNavigator = navigation;
    const tapEnabled = availabilityState === 'enabled';
    if (__DEV__) console.debug('[Intercity reservation] Reserve for later tap fired', { fired: true, tapEnabled, reason: availabilityReason });
    if (availabilityState === 'loading') {
      if (__DEV__) console.info('[Intercity reservation] navigation executed', { route: 'ReserveForLater', success: false, reason: 'Checking availability' });
      setReservationNotice('Checking availability…');
      return;
    }
    if (availabilityState === 'retry') {
      if (__DEV__) console.info('[Intercity reservation] navigation executed', { route: 'ReserveForLater', success: false, reason: 'Retrying availability check' });
      void retryAvailabilityCheck();
      return;
    }
    if (!tapEnabled || !from || !to) {
      if (__DEV__) console.info('[Intercity reservation] navigation executed', { route: 'ReserveForLater', success: false, reason: availabilityReason });
      setReservationNotice(availabilityReason);
      return;
    }
    setPickupTimeOpen(false);
    try {
      rootNavigator.navigate('ReserveForLater', {
        pickup: from,
        destination: to,
        tripType,
        savedReservation: { reservedDate, reservedTime, returnDate },
      });
      if (__DEV__) console.info('[Intercity reservation] navigation executed', { route: 'ReserveForLater', success: true });
    } catch (error) {
      console.error('[Intercity reservation] navigation failed', error);
      setPickupTimeOpen(true);
      setReservationNotice('Could not open reservation. Try again.');
    }
  };

  const departureLabel = pickupMode === 'reserved' && reservedDate && reservedTime
    ? formatReservationDateTime(reservedDate, reservedTime)
    : 'Leaving now';

  return (
    <View style={styles().container}>
      <MapView
        ref={mapRef}
        style={styles().map}
        initialRegion={INTERCITY_MAP_REGION}
        userInterfaceStyle={colors.scheme}
        onRegionChangeComplete={(region) => setMapRegion(region)}
        onPress={(event) => {
          // Only while choosing on the map: a tap moves the map there, and the button below confirms it.
          if (!mapPick) return;
          const point = event.nativeEvent.coordinate;
          mapRef.current?.animateToRegion({
            latitude: point.latitude,
            longitude: point.longitude,
            latitudeDelta: mapRegion.latitudeDelta,
            longitudeDelta: mapRegion.longitudeDelta,
          }, 250);
        }}
        accessibilityLabel="Interactive map for choosing intercity pickup and destination"
      >
        {from ? (
          <Marker coordinate={from} title={`Pickup: ${from.name}`} description={from.address}>
            <View style={[styles().mapMarker, styles().pickupMarker]}>
              <Ionicons name="navigate" size={18} color={colors.white} />
            </View>
          </Marker>
        ) : null}
        {to ? (
          <Marker coordinate={to} title={`Destination: ${to.name}`} description={to.address}>
            <View style={[styles().mapMarker, styles().destinationMarker]}>
              <Ionicons name="flag" size={18} color={colors.white} />
            </View>
          </Marker>
        ) : null}
        {from && to && distanceKm(from, to) >= 0.05 ? (
          <Polyline coordinates={[from, to]} strokeColor={colors.power} strokeWidth={4} lineDashPattern={[8, 5]} />
        ) : null}
      </MapView>

      <View style={[styles().header, { top: insets.top + spacing.sm }]}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Intercity cab</Text>
        <Pressable
          style={styles().settings}
          onPress={() => navigation.navigate('Settings')}
          accessibilityRole="button"
          accessibilityLabel="Open settings"
        >
          <Ionicons name="settings-outline" size={21} color={colors.ink} />
        </Pressable>
      </View>

      <View style={[styles().mapActions, { top: insets.top + 68 }]}>
        <Pressable
          style={styles().mapAction}
          onPress={() => void chooseCurrentLocation()}
          disabled={locating}
          accessibilityRole="button"
          accessibilityLabel="Use current location as pickup"
        >
          {locating ? <ActivityIndicator size="small" color={colors.power} /> : <Ionicons name="locate-outline" size={21} color={colors.power} />}
          <Text style={styles().mapActionText}>Current location</Text>
        </Pressable>
      </View>

      {mapPick ? (
        <View style={styles().pinWrap} pointerEvents="none">
          <Ionicons
            name="location"
            size={46}
            color={mapPick === 'pickup' ? colors.success : colors.danger}
            style={styles().pin}
          />
        </View>
      ) : null}

      {mapPick ? (
        <View style={[styles().mapPickBar, { paddingBottom: insets.bottom + spacing.md }]}>
          <Text style={styles().mapPickTitle}>
            {mapPick === 'pickup' ? 'Move the map to set your pickup' : 'Move the map to set your destination'}
          </Text>
          <Pressable
            style={[styles().mapPickConfirm, !!resolvingLocation && styles().searchDisabled]}
            onPress={confirmMapPick}
            disabled={!!resolvingLocation}
            accessibilityRole="button"
          >
            {resolvingLocation ? <ActivityIndicator color={colors.white} /> : <Text style={styles().mapPickConfirmText}>{mapPick === 'pickup' ? 'Set pickup here' : 'Set destination here'}</Text>}
          </Pressable>
          <Pressable style={styles().mapPickCancel} onPress={() => setMapPick(null)} accessibilityRole="button">
            <Text style={styles().mapPickCancelText}>Cancel</Text>
          </Pressable>
        </View>
      ) : (
      <LinearGradient colors={sheetGradient} style={styles().bookingSheet}>
        <View style={styles().handle} />
        <ScrollView contentContainerStyle={[styles().content, { paddingBottom: footerH + spacing.md }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={styles().tripTypes}>
            <Pressable
              style={[styles().tripType, tripType === 'one-way' && styles().tripTypeOn]}
              onPress={() => changeTripType('one-way')}
              accessibilityRole="radio"
              accessibilityState={{ selected: tripType === 'one-way' }}
            >
              <Text style={[styles().tripTypeText, tripType === 'one-way' && styles().tripTypeTextOn]}>One way</Text>
            </Pressable>
            <Pressable
              style={[styles().tripType, tripType === 'round-trip' && styles().tripTypeOn]}
              onPress={() => changeTripType('round-trip')}
              accessibilityRole="radio"
              accessibilityState={{ selected: tripType === 'round-trip' }}
            >
              <Text style={[styles().tripTypeText, tripType === 'round-trip' && styles().tripTypeTextOn]}>Round trip</Text>
            </Pressable>
          </View>

          <View style={styles().routeCard}>
            <View style={styles().routeLine} />
            <Pressable
              style={styles().routeRow}
              onPress={() => openLocationSearch('pickup')}
              accessibilityRole="button"
              accessibilityLabel={`Select pickup${from ? `, ${from.name}` : ''}`}
            >
              <View style={styles().routeDot} />
              <View style={styles().routeText}>
                <Text style={styles().routeLabel}>Pickup</Text>
                <Text style={[styles().routeValue, !from && styles().routePlaceholder]} numberOfLines={1} translate={false}>{from?.name ?? 'Where from?'}</Text>
                {from?.address && from.address !== from.name ? (
                  <Text style={styles().routeAddress} numberOfLines={1} translate={false}>{from.address}</Text>
                ) : null}
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </Pressable>
            <View style={styles().swapRow}>
              <Pressable style={styles().swapButton} onPress={swapLocations} accessibilityRole="button" accessibilityLabel="Swap pickup and destination">
                <Ionicons name="swap-vertical" size={22} color={colors.power} />
              </Pressable>
            </View>
            <Pressable
              style={styles().routeRow}
              onPress={() => openLocationSearch('destination')}
              accessibilityRole="button"
              accessibilityLabel={`Select destination${to ? `, ${to.name}` : ''}`}
            >
              <View style={styles().routeSquare} />
              <View style={styles().routeText}>
                <Text style={styles().routeLabel}>Destination</Text>
                <Text style={[styles().routeValue, !to && styles().routePlaceholder]} numberOfLines={1} translate={false}>{to?.name ?? 'Where to?'}</Text>
                {to?.address && to.address !== to.name ? (
                  <Text style={styles().routeAddress} numberOfLines={1} translate={false}>{to.address}</Text>
                ) : null}
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </Pressable>
          </View>

          {from && to && distanceKm(from, to) >= 0.05 ? (
            <View style={styles().routeEstimate}>
              <Ionicons name="information-circle-outline" size={19} color={colors.muted} />
              <Text style={styles().routeEstimateText}>
                Approx. {km} km {'\u00B7'} about {Math.floor(travelMin / 60)}h {travelMin % 60}m
                {'\n'}Mock estimate for testing; no road-routing service is connected.
                {'\n'}The map line is a direct visual preview, not a road route.
              </Text>
            </View>
          ) : null}

          <Text style={styles().fieldTitle}>Pickup time</Text>
          <Pressable
            style={styles().timeField}
            onPress={openPickupTimeSheet}
            accessibilityRole="button"
            accessibilityLabel="Choose pickup time"
          >
            {pickupMode === 'reserved' && reservedDate && reservedTime
              ? <MaterialCommunityIcons name="calendar-clock-outline" size={23} color={colors.ink} />
              : <Ionicons name="time-outline" size={22} color={colors.ink} />}
            <Text style={styles().timeFieldText} numberOfLines={1}>
              {pickupMode === 'reserved' && reservedDate && reservedTime
                ? formatReservationDateTime(reservedDate, reservedTime)
                : 'Leave now'}
            </Text>
            <Ionicons name="chevron-down" size={20} color={colors.muted} />
          </Pressable>

          <Text style={styles().fieldTitle}>Passengers</Text>
          <View style={styles().stepper}>
            <Pressable style={styles().stepBtn} onPress={() => { setPax(Math.max(1, pax - 1)); setSearched(false); }} accessibilityRole="button" accessibilityLabel="Decrease passengers">
              <Ionicons name="remove" size={22} color={colors.ink} />
            </Pressable>
            <Text style={styles().stepValue} accessibilityLabel={`${pax} passengers`}>{pax}</Text>
            <Pressable style={styles().stepBtn} onPress={() => { setPax(Math.min(4, pax + 1)); setSearched(false); }} accessibilityRole="button" accessibilityLabel="Increase passengers">
              <Ionicons name="add" size={22} color={colors.ink} />
            </Pressable>
          </View>

          <Pressable
            style={[styles().search, !canSearch && styles().searchDisabled]}
            onPress={onSearch}
            disabled={!canSearch}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSearch }}
          >
            <Text style={[styles().searchText, !canSearch && styles().searchTextDisabled]}>See ride options</Text>
          </Pressable>

          {noRoute ? (
            <View style={styles().empty}>
              <Text style={styles().emptyTitle}>No routes found</Text>
              <Text style={styles().emptyText}>Pick two different locations.</Text>
            </View>
          ) : null}

          {searched && from && to && !noRoute ? (
            <>
              <Text style={styles().results} translate={false}>{from.name} {'\u2192'} {to.name}</Text>
              <Text style={styles().resultsMeta} translate={false}>
                Approx. {km} km {'\u00B7'} about {Math.floor(travelMin / 60)}h {travelMin % 60}m {'\u00B7'} {departureLabel}
              </Text>
              <Text style={styles().routeEstimateNote}>Mock estimate for testing; not live route or traffic data.</Text>
              <Pressable
                style={styles().payRow}
                onPress={() => navigation.navigate('PaymentOptions', { fare: cabFare })}
              >
                <Ionicons name="wallet-outline" size={22} color={colors.ink} />
                <Text style={styles().payText} numberOfLines={1}>Pay by {pay}</Text>
                <Text style={styles().payChange}>Change</Text>
              </Pressable>
              <Pressable
                style={[styles().option, sharedSoldOut && styles().optionOff]}
                onPress={() => (sharedSoldOut ? localizedAlert('Sold out', 'Only ' + SHARED_SEATS_LEFT + ' shared seats are left. Reduce passengers or take a full cab.') : book('shared'))}
              >
                <Ionicons name="people" size={30} color={sharedSoldOut ? colors.muted : colors.power} />
                <View style={styles().optionText}>
                  <Text style={styles().optionTitle}>Shared seat</Text>
                  <Text style={styles().optionSub}>
                    {sharedSoldOut ? 'Sold out for ' + pax + ' passengers' : SHARED_SEATS_LEFT + ' seats left ' + '\u00B7' + ' ' + pax + ' passenger' + (pax > 1 ? 's' : '')}
                  </Text>
                </View>
                <Text style={styles().optionFare}>{'\u20B9'}{sharedFare}</Text>
              </Pressable>
              <Pressable style={styles().option} onPress={() => book('cab')}>
                <Ionicons name="car-sport" size={30} color={colors.power} />
                <View style={styles().optionText}>
                  <Text style={styles().optionTitle}>Full cab</Text>
                  <Text style={styles().optionSub}>Up to 4 passengers, door to door</Text>
                </View>
                <Text style={styles().optionFare}>{'\u20B9'}{cabFare}</Text>
              </Pressable>
            </>
          ) : null}
        </ScrollView>
        <Image source={colors.scheme === 'dark' ? FOOTER_DARK : FOOTER} style={{ position: 'absolute', left: 0, bottom: 0, width, height: footerH }} resizeMode="stretch" pointerEvents="none" />
      </LinearGradient>
      )}

      <Modal
        visible={locationSearchOpen}
        animationType="slide"
        onRequestClose={closeLocationSearch}
      >
        <View style={[styles().searchPage, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom }]}>
          <View style={styles().searchHeader}>
            <Pressable style={styles().searchBack} onPress={closeLocationSearch} accessibilityRole="button" accessibilityLabel="Close search">
              <Ionicons name="arrow-back" size={24} color={colors.ink} />
            </Pressable>
            <Text style={styles().searchTitle}>{activeField === 'pickup' ? 'Pickup location' : 'Destination'}</Text>
          </View>

          <View style={styles().searchBox}>
            <Ionicons name="search" size={20} color={colors.muted} />
            <TextInput
              style={styles().searchInput}
              value={locationQuery}
              onChangeText={changeLocationQuery}
              placeholder={activeField === 'pickup' ? 'Search pickup city or place' : 'Search destination city or place'}
              placeholderTextColor={colors.muted}
              returnKeyType="search"
              autoFocus
              accessibilityLabel={`Search ${activeField} location`}
            />
            {!!locationQuery && (
              <Pressable onPress={() => changeLocationQuery('')} accessibilityRole="button" accessibilityLabel="Clear location search">
                <Ionicons name="close-circle" size={20} color={colors.muted} />
              </Pressable>
            )}
            {searchStatus === 'loading' ? <ActivityIndicator size="small" color={colors.power} /> : null}
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles().searchList}>
            {!locationQuery.trim() ? (
              <>
                {activeField === 'pickup' ? (
                  <Pressable
                    style={styles().actionRow}
                    onPress={() => void chooseCurrentLocation()}
                    disabled={locating}
                    accessibilityRole="button"
                    accessibilityLabel="Use current location as pickup"
                  >
                    {locating ? <ActivityIndicator color={colors.power} /> : <Ionicons name="locate-outline" size={22} color={colors.power} />}
                    <View style={styles().suggestionText}>
                      <Text style={styles().suggestionName}>Use current location</Text>
                      <Text style={styles().suggestionAddress}>Pickup from where you are now</Text>
                    </View>
                  </Pressable>
                ) : null}
                <Pressable style={styles().actionRow} onPress={startMapPick} accessibilityRole="button" accessibilityLabel="Choose on map">
                  <Ionicons name="map-outline" size={22} color={colors.power} />
                  <View style={styles().suggestionText}>
                    <Text style={styles().suggestionName}>Choose on map</Text>
                    <Text style={styles().suggestionAddress}>Move the map and drop the pin</Text>
                  </View>
                </Pressable>

                <Text style={styles().recentHeading}>Recent places</Text>
                {recentPlaces.length ? recentPlaces.map((place) => (
                  <Pressable
                    key={place.id}
                    style={styles().suggestion}
                    onPress={() => selectLocation(activeField, toIntercityLocation(place))}
                    accessibilityRole="button"
                    accessibilityLabel={`Select recent place ${place.name}`}
                  >
                    <Ionicons name="time-outline" size={19} color={colors.muted} />
                    <View style={styles().suggestionText}>
                      <Text style={styles().suggestionName} numberOfLines={1} translate={false}>{place.name}</Text>
                      <Text style={styles().suggestionAddress} numberOfLines={1} translate={false}>{place.address}</Text>
                    </View>
                  </Pressable>
                )) : <Text style={styles().recentEmpty}>Your selected places will appear here.</Text>}
              </>
            ) : null}

            {locationQuery.trim().length === 1 ? (
              <Text style={styles().suggestionEmpty}>Keep typing to see cities and places.</Text>
            ) : null}

            {locationQuery.trim().length >= 2 ? (
              <>
                {searchStatus === 'offline' ? (
                  <Pressable style={styles().retryRow} onPress={() => setSearchRetry((count) => count + 1)} accessibilityRole="button">
                    <Text style={styles().retryText}>Network unavailable. Tap to retry.</Text>
                    <Ionicons name="refresh" size={18} color={colors.power} />
                  </Pressable>
                ) : null}
                {searchSuggestions.length > 0 ? searchSuggestions.map((location) => (
                  <Pressable
                    key={location.id}
                    style={styles().suggestion}
                    onPress={() => selectLocation(activeField, location)}
                    accessibilityRole="button"
                    accessibilityLabel={`Select ${location.name}`}
                  >
                    <Ionicons name="location-outline" size={19} color={colors.muted} />
                    <View style={styles().suggestionText}>
                      <Text style={styles().suggestionName} translate={false}>{location.name}</Text>
                      <Text style={styles().suggestionAddress} translate={false}>{location.address}</Text>
                    </View>
                  </Pressable>
                )) : (
                  searchStatus === 'ready' || searchStatus === 'offline'
                    ? <Text style={styles().suggestionEmpty}>No cities found</Text>
                    : null
                )}
              </>
            ) : null}
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={pickupTimeOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPickupTimeOpen(false)}
      >
        <View style={styles().modalFill}>
          <Pressable style={styles().modalBackdrop} onPress={() => setPickupTimeOpen(false)} />
          <LinearGradient colors={sheetGradient} style={[styles().timeSheet, { paddingBottom: insets.bottom + spacing.md }]}>
            <View style={styles().handle} />
            <Pressable style={styles().sheetBack} onPress={() => setPickupTimeOpen(false)} accessibilityRole="button" accessibilityLabel="Close pickup time selection">
              <Ionicons name="arrow-back" size={24} color={colors.ink} />
            </Pressable>
            <Text style={styles().timeTitle}>Choose a pick-up time</Text>
            <Pressable
              style={[styles().timeOption, pendingPickupMode === 'now' && styles().timeOptionOn]}
              onPress={() => setPendingPickupMode('now')}
              accessibilityRole="radio"
              accessibilityState={{ selected: pendingPickupMode === 'now' }}
            >
              <Text style={styles().timeOptionTitle}>Leave now</Text>
              <Text style={styles().timeOptionSub}>Request a ride, hop in, and go</Text>
            </Pressable>
            <Pressable
              style={[
                styles().timeOption,
                availabilityState === 'enabled' && pendingPickupMode === 'reserved' && styles().timeOptionOn,
                availabilityState === 'disabled' && styles().timeOptionDisabled,
                availabilityState === 'retry' && styles().timeOptionRetry,
              ]}
              onPress={openReserveScreen}
              accessibilityRole="button"
              accessibilityHint={availabilityReason}
              accessibilityLabel={`Reserve for later. ${availabilityReason}`}
            >
              <Text style={availabilityState === 'disabled' ? styles().timeOptionTitleDisabled : styles().timeOptionTitle}>
                Reserve for later
              </Text>
              <View style={styles().timeOptionSubtitleRow}>
                {availabilityState === 'loading' ? <ActivityIndicator size="small" color={colors.power} /> : null}
                {availabilityState === 'retry' ? <Ionicons name="refresh" size={17} color={colors.power} /> : null}
                <Text style={availabilityState === 'disabled' ? styles().timeOptionSubDisabled : styles().timeOptionSub}>
                  {availabilityState === 'enabled' ? 'Pick a date and time' : availabilityReason}
                </Text>
              </View>
            </Pressable>
            <Pressable
              style={styles().doneButton}
              onPress={savePickupMode}
              accessibilityRole="button"
            >
              <Text style={styles().doneButtonText}>Done</Text>
            </Pressable>
          </LinearGradient>
        </View>
      </Modal>
      {reservationNotice ? (
        <View style={styles().reservationSnackbar} accessibilityLiveRegion="polite">
          <Text style={styles().reservationSnackbarText}>{reservationNotice}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  map: { ...StyleSheet.absoluteFill },
  header: { borderWidth: 1, borderColor: edge(), position: 'absolute', left: spacing.md, right: spacing.md, zIndex: 3, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: 22, backgroundColor: colors.surface, elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '700', color: colors.ink, marginLeft: 4 },
  settings: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  mapActions: { position: 'absolute', right: spacing.md, zIndex: 2 },
  mapAction: { borderWidth: 1, borderColor: edge(), minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: 22, backgroundColor: colors.surface, elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  mapActionText: { marginLeft: spacing.xs, color: colors.ink, fontSize: 13, fontWeight: '700' },
  mapMarker: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, borderWidth: 2, borderColor: colors.white, elevation: 4 },
  pickupMarker: { backgroundColor: colors.success },
  destinationMarker: { backgroundColor: colors.danger },
  bookingSheet: { borderTopWidth: 1, borderColor: edge(), position: 'absolute', left: 0, right: 0, bottom: 0, height: '62%', paddingTop: spacing.sm, paddingHorizontal: spacing.md, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.surface, elevation: 14 },
  content: { flexGrow: 0 },
  tripTypes: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  tripType: { borderWidth: 1, borderColor: edge(), flex: 1, minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  tripTypeOn: { backgroundColor: colors.power },
  tripTypeText: { fontSize: 16, fontWeight: '700', color: colors.ink },
  tripTypeTextOn: { color: colors.white },
  pinWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  pin: { marginBottom: 46 },
  mapPickBar: { borderTopWidth: 1, borderColor: edge(), position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 3, paddingTop: spacing.md, paddingHorizontal: spacing.md, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.surface, elevation: 8 },
  mapPickTitle: { textAlign: 'center', fontSize: 16, fontWeight: '700', color: colors.ink, marginBottom: spacing.md },
  mapPickConfirm: { minHeight: 54, borderRadius: radius.button, backgroundColor: colors.power, alignItems: 'center', justifyContent: 'center' },
  mapPickConfirmText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  mapPickCancel: { minHeight: 48, marginTop: spacing.sm, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  mapPickCancelText: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  searchPage: { flex: 1, backgroundColor: colors.surface, paddingHorizontal: spacing.md },
  searchHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  searchBack: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -spacing.sm },
  searchTitle: { marginLeft: spacing.xs, fontSize: 22, fontWeight: '800', color: colors.ink },
  searchList: { paddingBottom: spacing.xl },
  actionRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.divider },
  searchBox: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.button, marginBottom: spacing.sm },
  searchInput: { flex: 1, minWidth: 0, minHeight: 46, marginLeft: spacing.sm, fontSize: 15, color: colors.ink },
  suggestion: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  suggestionText: { flex: 1, marginLeft: spacing.sm },
  suggestionName: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  suggestionAddress: { color: colors.muted, fontSize: 12, marginTop: 1 },
  suggestionEmpty: { padding: spacing.md, color: colors.muted, fontSize: 13 },
  recentHeading: { fontSize: 14, fontWeight: '700', color: colors.muted, marginVertical: spacing.xs },
  recentEmpty: { paddingVertical: spacing.md, color: colors.muted, fontSize: 13 },
  retryRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, backgroundColor: colors.warningSurface },
  retryText: { flex: 1, color: colors.ink, fontSize: 13, marginRight: spacing.sm },
  routeCard: { borderWidth: 1, borderColor: edge(), position: 'relative', borderRadius: 22, backgroundColor: colors.surface, marginBottom: spacing.md, overflow: 'hidden', elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  routeLine: { position: 'absolute', left: 30, top: 45, bottom: 45, width: 1.5, backgroundColor: colors.border },
  routeRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, backgroundColor: colors.surface },
  swapRow: { height: 34, alignItems: 'flex-end', justifyContent: 'center', paddingRight: spacing.md },
  swapButton: { width: 38, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: colors.powerLight },
  routeDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.success, borderWidth: 3, borderColor: colors.successSurface, marginRight: spacing.md },
  routeSquare: { width: 14, height: 14, borderRadius: 3, backgroundColor: colors.surface, borderWidth: 3, borderColor: colors.danger, marginRight: spacing.md },
  routeText: { flex: 1 },
  routeLabel: { fontSize: 12, color: colors.muted, marginBottom: 2 },
  routeValue: { fontSize: 17, fontWeight: '700', color: colors.ink },
  routeAddress: { fontSize: 12, color: colors.muted, marginTop: 2 },
  routePlaceholder: { color: colors.muted, fontWeight: '600' },
  routeEstimate: { borderWidth: 1, borderColor: edge(), flexDirection: 'row', alignItems: 'flex-start', padding: spacing.md, borderRadius: 22, backgroundColor: colors.surface, marginBottom: spacing.sm, elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  routeEstimateText: { flex: 1, marginLeft: spacing.xs, color: colors.muted, fontSize: 12, lineHeight: 17 },
  routeEstimateNote: { color: colors.muted, fontSize: 12, marginBottom: spacing.sm },
  fieldTitle: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: spacing.sm, marginBottom: spacing.sm },
  timeField: { borderWidth: 1, borderColor: edge(), minHeight: 56, borderRadius: 28, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  timeFieldText: { flex: 1, marginHorizontal: spacing.sm, fontSize: 16, fontWeight: '700', color: colors.ink },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  stepBtn: { borderWidth: 1, borderColor: edge(),
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  stepValue: { width: 48, textAlign: 'center', fontSize: 20, fontWeight: '800', color: colors.ink },
  search: { marginTop: spacing.lg, backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  searchDisabled: { backgroundColor: colors.disabledSurface },
  searchText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  searchTextDisabled: { color: colors.muted },
  empty: { alignItems: 'center', marginTop: spacing.lg },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.ink },
  emptyText: { fontSize: 14, color: colors.muted, marginTop: 4 },
  results: { fontSize: 17, fontWeight: '800', color: colors.ink, marginTop: spacing.lg },
  resultsMeta: { fontSize: 13, color: colors.muted, marginTop: 4, marginBottom: spacing.sm },
  payRow: { borderWidth: 1, borderColor: edge(),
    flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: spacing.md,
    marginBottom: spacing.sm, borderRadius: 22, backgroundColor: colors.surface, elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  payText: { flex: 1, marginHorizontal: spacing.sm, fontSize: 15, fontWeight: '700', color: colors.ink },
  payChange: { fontSize: 14, fontWeight: '800', color: colors.power },
  option: { borderWidth: 1, borderColor: edge(),
    flexDirection: 'row', alignItems: 'center', padding: spacing.md, marginBottom: spacing.sm,
    borderRadius: 22, backgroundColor: colors.surface, elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  optionOff: { backgroundColor: colors.background },
  optionText: { flex: 1, marginHorizontal: spacing.md },
  optionTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  optionSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  optionFare: { fontSize: 20, fontWeight: '800', color: colors.ink },
  modalFill: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.sm },
  timeSheet: { borderTopWidth: 1, borderColor: edge(), minHeight: '68%', borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.surface, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  sheetBack: { width: 44, height: 44, justifyContent: 'center', marginTop: spacing.sm },
  timeTitle: { fontSize: 28, fontWeight: '800', color: colors.ink, marginTop: spacing.sm, marginBottom: spacing.lg },
  timeOption: { minHeight: 96, justifyContent: 'center', borderRadius: 22, borderWidth: 2, borderColor: edge(), backgroundColor: colors.surface, paddingHorizontal: spacing.md, marginBottom: spacing.md, elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  timeOptionOn: { borderColor: colors.power },
  timeOptionTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  timeOptionSub: { marginTop: 4, fontSize: 14, color: colors.muted },
  timeOptionDisabled: { minHeight: 96, justifyContent: 'center', borderRadius: radius.card, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.background, paddingHorizontal: spacing.md, marginBottom: spacing.md },
  timeOptionRetry: { borderColor: colors.warningSurface, backgroundColor: colors.warningSurface },
  timeOptionSubtitleRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: spacing.xs },
  timeOptionTitleDisabled: { fontSize: 18, fontWeight: '700', color: colors.muted },
  timeOptionSubDisabled: { fontSize: 14, color: colors.muted },
  doneButton: { marginTop: 'auto', minHeight: 56, borderRadius: 28, backgroundColor: colors.power, alignItems: 'center', justifyContent: 'center' },
  doneButtonText: { color: colors.white, fontSize: 17, fontWeight: '800' },
  reservationSnackbar: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: '64%', zIndex: 5, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.button, backgroundColor: colors.ink, elevation: 5 },
  reservationSnackbarText: { color: colors.white, fontSize: 14, fontWeight: '600', textAlign: 'center' },
}));