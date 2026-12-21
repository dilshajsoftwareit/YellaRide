import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, Modal, Image, useWindowDimensions } from 'react-native';
import MapView, { Marker, Polyline } from '../../components/maps/AppMap';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getFares, type FareOption } from '../../services/fares';
import { searchPlaces } from '../../services/places';
import { defaultRegion, type Place } from '../../data/places';
import type { Coord } from '../../utils/distance';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import { useFocusEffect } from '@react-navigation/native';
import { getPaymentPrefs, couponDiscount } from '../../services/paymentPrefs';
import { useApplicableOffers } from '../../services/offers';
import ScheduleBar, { confirmSchedule } from '../../components/ScheduleBar';
import { isFarEnough, type Schedule } from '../../services/scheduled';
import { usePickup, type PickupSource } from '../../context/PickupContext';
import { useRidePlan } from '../../context/RidePlanContext';
import VehicleIllustration from '../../components/VehicleIllustration';

type Props = NativeStackScreenProps<RootStackParamList, 'RideSelection'>;

// Same footer picture as the Plan your ride screen.
const footerImage = require('../../../assets/plan/footer-wave.png');
const footerImageDark = require('../../../assets/plan/footer-wave-dark.png');

const fallbackPickup: Coord = {
  latitude: defaultRegion.latitude,
  longitude: defaultRegion.longitude,
};

export default function RideSelectionScreen({ navigation, route }: Props) {
  useAppTheme();
  const { destination } = route.params;
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const [sheetHeight, setSheetHeight] = useState(0); // keeps the Add stop card just above the sheet
  const footerH = Math.round(screenW * 0.30);        // visible footer height (above the system bar)
  const footerImgH = Math.round(screenW / 1.988);    // footer-wave.png (815x410) at full width
  const mapRef = useRef<MapView>(null);
  const {
    pickup: sharedPickup,
    ready: sharedPickupReady,
    setPickup: setSharedPickup,
    setAddressStatus,
    resolveAddress,
  } = usePickup();
  const { plan, setPlan } = useRidePlan();
  const pickupResolutionId = useRef(0);
  const fareRequestId = useRef(0);
  const initializedPlanKey = useRef<string | null>(null);

  const [pickup, setPickup] = useState<Coord>(fallbackPickup);
  const [pickupName, setPickupName] = useState('Current location');
  const [pickupAddress, setPickupAddress] = useState('Current location');
  const [pickupReady, setPickupReady] = useState(false);
  const [options, setOptions] = useState<FareOption[]>([]);
  const [info, setInfo] = useState({ km: 0, travelMin: 0 });
  const [selectedId, setSelectedId] = useState(route.params.vehicleId ?? 'auto');
  const [loading, setLoading] = useState(true);
  const [pay, setPay] = useState('Cash');
  const [coupon, setCoupon] = useState<string | null>(null);

  // Pickup box (typed pickup)
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);

  const applyPickup = useCallback((
    latitude: number,
    longitude: number,
    name: string,
    address: string,
    source: PickupSource,
  ) => {
    const requestId = ++pickupResolutionId.current;
    setLoading(true);
    setPickup({ latitude, longitude });
    setPickupName(name);
    setPickupAddress(address || (source === 'gps' ? 'Current location' : name));
    setSharedPickup({ lat: latitude, lng: longitude, name, address, source });
    setPlan((current) => ({
      ...current,
      pickup: {
        id: `pickup-${latitude.toFixed(5)}-${longitude.toFixed(5)}`,
        name,
        address,
        latitude,
        longitude,
      },
    }));
    if (!address) {
      void resolveAddress(latitude, longitude)
        .then((result) => {
          if (pickupResolutionId.current !== requestId) return;
          if (result.address) {
            setPickupAddress(result.address);
            setPickupName(result.name ?? name);
            setSharedPickup({ lat: latitude, lng: longitude, ...result, source });
            setPlan((current) => ({
              ...current,
              pickup: {
                id: `pickup-${latitude.toFixed(5)}-${longitude.toFixed(5)}`,
                name: result.name ?? name,
                address: result.address,
                latitude,
                longitude,
              },
            }));
          } else {
            setAddressStatus('failed');
          }
        })
        .catch((error: unknown) => {
          if (pickupResolutionId.current !== requestId) return;
          console.warn('Resolving the fare-screen pickup address failed:', error);
          setAddressStatus('failed');
        });
    }
  }, [resolveAddress, setAddressStatus, setPlan, setSharedPickup]);

  const picked = route.params.pickupPick;
  useEffect(() => {
    if (!sharedPickupReady) return;
    if (picked) {
      const sharedMatches = sharedPickup
        && Math.abs(sharedPickup.lat - picked.latitude) < 0.00001
        && Math.abs(sharedPickup.lng - picked.longitude) < 0.00001;
      const address = picked.address || (sharedMatches ? sharedPickup.address : '');
      const name = picked.name || (sharedMatches ? sharedPickup.name : undefined) || 'Pickup location';
      const source = picked.source ?? 'search';
      const frame = requestAnimationFrame(() => {
        if (
          pickup.latitude !== picked.latitude
          || pickup.longitude !== picked.longitude
          || pickupAddress !== (address || (source === 'gps' ? 'Current location' : name))
          || !sharedMatches
          || sharedPickup.source !== source
        ) {
          applyPickup(picked.latitude, picked.longitude, name, address, source);
        }
        setPickupReady(true);
      });
      return () => cancelAnimationFrame(frame);
    }
    if (sharedPickup) {
      const frame = requestAnimationFrame(() => {
        if (
          pickup.latitude !== sharedPickup.lat
          || pickup.longitude !== sharedPickup.lng
          || pickupAddress !== (sharedPickup.address || (sharedPickup.source === 'gps' ? 'Current location' : sharedPickup.name ?? 'Pickup location'))
        ) {
          applyPickup(
            sharedPickup.lat,
            sharedPickup.lng,
            sharedPickup.name ?? (sharedPickup.source === 'gps' ? 'Current location' : 'Pickup location'),
            sharedPickup.address,
            sharedPickup.source,
          );
        }
        setPickupReady(true);
      });
      return () => cancelAnimationFrame(frame);
    }
    let active = true;
    void (async () => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status === 'granted') {
          const pos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          if (active) {
            applyPickup(pos.coords.latitude, pos.coords.longitude, 'Current location', '', 'gps');
          }
        }
      } catch (error) {
        console.warn('Getting the fare-screen pickup location failed:', error);
      } finally {
        if (active) setPickupReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [
    applyPickup,
    picked,
    pickup.latitude,
    pickup.longitude,
    pickupAddress,
    sharedPickup,
    sharedPickupReady,
  ]);

  // Reload the choice every time we come back from the payment or offers screen.
  useFocusEffect(
    useCallback(() => {
      getPaymentPrefs().then((p) => {
        setPay(p.method);
        setCoupon(p.coupon);
      });
    }, [])
  );

  const drop = useMemo<Coord>(
    () => ({ latitude: destination.latitude, longitude: destination.longitude }),
    [destination.latitude, destination.longitude],
  );
  const planKey = `${destination.id}:${destination.latitude}:${destination.longitude}`;
  useEffect(() => {
    if (!pickupReady || initializedPlanKey.current === planKey) return;
    initializedPlanKey.current = planKey;
    const pickupPlace: Place = {
      id: `pickup-${pickup.latitude.toFixed(5)}-${pickup.longitude.toFixed(5)}`,
      name: pickupName,
      address: pickupAddress === 'Current location' ? '' : pickupAddress,
      latitude: pickup.latitude,
      longitude: pickup.longitude,
    };
    const preservingExistingStops = plan.drop?.id === destination.id
      && plan.drop.latitude === destination.latitude
      && plan.drop.longitude === destination.longitude;
    console.debug('[RideSelection] initializing ride plan', {
      planKey,
      preservingExistingStops,
      stopCount: preservingExistingStops ? plan.stops.length : 0,
    });
    setPlan((current) => {
      const sameDestination = current.drop?.id === destination.id
        && current.drop.latitude === destination.latitude
        && current.drop.longitude === destination.longitude;
      return {
        ...current,
        pickup: pickupPlace,
        stops: sameDestination ? current.stops : [],
        drop: destination,
        selectedRideId: current.selectedRideId ?? selectedId,
        pendingStopSelection: null,
      };
    });
  }, [destination, pickup, pickupAddress, pickupName, pickupReady, plan, planKey, selectedId, setPlan]);
  const stopCoordinates = useMemo(
    () => plan.stops.map(({ latitude, longitude }) => ({ latitude, longitude })),
    [plan.stops],
  );
  const routeCoordinates = useMemo(
    () => [pickup, ...stopCoordinates, drop],
    [drop, pickup, stopCoordinates],
  );

  // 2. Load fares and fit the map when the pickup is known or changes
  useEffect(() => {
    if (!pickupReady) return;
    let active = true;
    const requestId = ++fareRequestId.current;
    const loadingFrame = requestAnimationFrame(() => {
      if (active) setLoading(true);
    });
    getFares(pickup, drop, stopCoordinates)
      .then((res) => {
        if (!active || requestId !== fareRequestId.current) return;
        setOptions(res.options);
        setInfo({ km: res.km, travelMin: res.travelMin });
        setLoading(false);
      })
      .catch((e) => {
        if (!active || requestId !== fareRequestId.current) return;
        setOptions([]);
        setLoading(false);
        localizedAlert('Could not load fares', String(e));
      });
    mapRef.current?.fitToCoordinates(routeCoordinates, {
      edgePadding: { top: 120, right: 60, bottom: 360, left: 60 },
      animated: true,
    });
    return () => {
      active = false;
      cancelAnimationFrame(loadingFrame);
    };
  }, [pickupReady, pickup, drop, routeCoordinates, stopCoordinates]);

  // 3. Search while the pickup box is open
  useEffect(() => {
    if (!pickerOpen) return;
    const q = query.trim();
    if (q.length < 2) {
      return;
    }
    let active = true;
    const t = setTimeout(async () => {
      try {
        const r = await searchPlaces(q);
        if (active) setResults(r);
      } catch (error) {
        if (active) localizedAlert('Could not search places', String(error));
      } finally {
        if (active) setSearching(false);
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [query, pickerOpen]);

  const closePicker = () => {
    setPickerOpen(false);
    setQuery('');
    setResults([]);
  };

  const choosePickup = (p: Place) => {
    applyPickup(p.latitude, p.longitude, p.name, p.address, 'search');
    closePicker();
  };

  const pickCurrent = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        applyPickup(pos.coords.latitude, pos.coords.longitude, 'Current location', '', 'gps');
        closePicker();
        return;
      }
    } catch (error) {
      console.warn('Getting the current pickup location failed:', error);
    }
    localizedAlert('Location is off', 'Type your pickup place instead.');
  };

  const selected = options.find((o) => o.id === selectedId);
  const fareForSheets = selected ? selected.fare : 0;
  const offers = useApplicableOffers(fareForSheets);

  // Scheduled ride (when the user came in through a Later or Schedule button)
  const [later, setLater] = useState(false);
  const [when, setWhen] = useState<Schedule | null>(null);
  const [timeOpen, setTimeOpen] = useState(false);
  const [scheduling, setScheduling] = useState(false);

  // Opens the time picker when the user came in through a Schedule button.
  useEffect(() => {
    if (route.params.later) {
      const frame = requestAnimationFrame(() => {
        setLater(true);
        setTimeOpen(true);
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [route.params.later]);

  const onSchedule = () => {
    if (!selected || loading) return;
    if (!when || !isFarEnough(when.at)) {
      setTimeOpen(true);
      return;
    }
    confirmSchedule(
      {
        ...when,
        serviceType: 'passenger',
        bookingType: 'scheduled',
        pickup,
        pickupName,
        pickupAddress,
        destination,
        vehicleId: selected.id,
        vehicleName: selected.name,
        vehicleIcon: selected.icon,
        fare: selected.fare - couponDiscount(coupon, selected.fare),
        paymentMethod: pay,
        womenPriority: false,
        extraLuggage: false,
        rider: route.params.rider ?? null,
        stops: plan.stops,
      },
      () =>
        navigation.reset({
          index: 1,
          routes: [
            { name: 'Main' },
            { name: 'MyRides', params: { tab: 'upcoming' } },
          ],
        }),
      setScheduling
    );
  };

  const onBook = () => {
    if (!selected || loading) return;
    const discount = couponDiscount(coupon, selected.fare);
    console.debug('[RideSelection] RideSelection -> PickupCheck', { stops: plan.stops });
    navigation.navigate('PickupCheck', {
      ride: {
        pickup,
        pickupName,
        pickupAddress,
        stops: plan.stops,
        destination,
        vehicle: { ...selected, fare: selected.fare - discount },
        paymentMethod: pay,
        womenPriority: false,
        extraLuggage: false,
        rider: route.params.rider ?? null,
      },
    });
  };

  const onSelectRide = (id: string) => {
    setSelectedId(id);
    setPlan((current) => ({ ...current, selectedRideId: id }));
  };
  const openAddStops = () => {
    console.debug('[RideSelection] RideSelection -> AddStops');
    navigation.push('AddStops');
  };
  const pickupLabel = pickupAddress && pickupAddress !== 'Current location' ? pickupAddress : pickupName;

  return (
    <View style={styles().container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={defaultRegion}
        userInterfaceStyle={colors.scheme}
      >
        <Marker coordinate={pickup} title="Pickup" anchor={{ x: 0.5, y: 1 }} onPress={openAddStops}>
          <View style={styles().mapPinWrap}>
            <View style={styles().mapAddressLabel}>
              <Text style={styles().mapAddressText} numberOfLines={1} translate={false}>{pickupLabel}</Text>
              <Ionicons name="pencil" size={13} color={colors.power} />
            </View>
            <View style={styles().mapPickupPin} />
          </View>
        </Marker>
        {plan.stops.map((stop, index) => (
          <Marker key={stop.id + index} coordinate={stop} title={`Stop ${index + 1}`} onPress={openAddStops}>
            <View style={styles().mapStopPin}>
              <Text style={styles().mapStopNumber}>{index + 1}</Text>
            </View>
          </Marker>
        ))}
        <Marker coordinate={drop} title={destination.name} anchor={{ x: 0.5, y: 1 }} onPress={openAddStops}>
          <View style={styles().mapPinWrap}>
            <View style={styles().mapAddressLabel}>
              <Text style={styles().mapAddressText} numberOfLines={1} translate={false}>{destination.name}</Text>
              <Ionicons name="pencil" size={13} color={colors.power} />
            </View>
            <View style={styles().mapDropPin} />
          </View>
        </Marker>
        <Polyline coordinates={routeCoordinates} strokeColor={colors.power} strokeWidth={4} />
      </MapView>

      <Pressable
        style={[styles().addStopPill, { bottom: sheetHeight > 0 ? sheetHeight + spacing.sm : '70%' }]}
        onPress={openAddStops}
        accessibilityRole="button"
        accessibilityLabel="Add a stop"
      >
        <Ionicons name="add" size={20} color={colors.ink} />
        <Text style={styles().addStopText}>Add stop</Text>
      </Pressable>

      <View style={[styles().topCard, { top: insets.top + 10 }]}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={colors.ink} />
        </Pressable>
        <View style={styles().route}>
          <Pressable style={styles().routeRow} onPress={() => setPickerOpen(true)}>
            <View style={styles().dotGreen} />
            <Text style={styles().routeText} numberOfLines={1}>{pickupName}</Text>
            <Ionicons name="pencil" size={16} color={colors.power} />
          </Pressable>
          {plan.stops.map((stop, index) => (
            <Pressable key={stop.id + index} style={styles().routeRow} onPress={openAddStops}>
              <View style={styles().routeStopNumber}>
                <Text style={styles().routeStopNumberText}>{index + 1}</Text>
              </View>
              <Text style={styles().routeText} numberOfLines={1} translate={false}>
                {stop.address || stop.name}
              </Text>
              <Ionicons name="pencil" size={16} color={colors.power} />
            </Pressable>
          ))}
          <View style={styles().routeRow}>
            <View style={styles().dotRed} />
            <Text style={styles().routeText} numberOfLines={1} translate={false}>{destination.name}</Text>
          </View>
        </View>
      </View>

      <View style={styles().sheet} onLayout={(e) => setSheetHeight(e.nativeEvent.layout.height)}>
        <View style={styles().handle} />
        {!loading && (
          <Text style={styles().summary}>
            {info.km} km {'\u00B7'} about {info.travelMin} min
          </Text>
        )}

        {loading ? (
          <View style={styles().loading}>
            <ActivityIndicator color={colors.power} />
            <Text style={styles().loadingText}>Finding rides near you...</Text>
          </View>
        ) : (
          <ScrollView style={styles().list} showsVerticalScrollIndicator={false}>
            {options.map((o) => {
              const active = o.id === selectedId;
              return (
                <Pressable
                  key={o.id}
                  style={[styles().card, active && styles().cardActive]}
                  onPress={() => onSelectRide(o.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${o.name}`}
                >
                  <View style={styles().iconBox}>
                    <VehicleIllustration
                      name={o.illustration}
                      size={46}
                      accessibilityLabel={o.name}
                    />
                  </View>
                  <View style={styles().cardText}>
                    <Text style={styles().name} translate={false}>{o.name}</Text>
                    <Text style={styles().sub}>
                      {later ? 'Estimated fare' : o.etaMin + ' mins away \u00B7 Drop ' + o.dropTime}
                    </Text>
                    <Text style={styles().sub2}>
                      {o.subtitle} {'\u00B7'} {o.seats} seat{o.seats > 1 ? 's' : ''}
                    </Text>
                  </View>
                  <Text style={styles().fare}>{'\u20B9'}{o.fare}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        <ScheduleBar
          later={later}
          value={when}
          open={timeOpen}
          onOpen={() => setTimeOpen(true)}
          onClose={() => setTimeOpen(false)}
          onChange={setWhen}
          tripMinutes={info.travelMin}
        />

        <View style={styles().payRow}>
          <Pressable
            style={styles().payItem}
            onPress={() => navigation.navigate('PaymentOptions', { fare: fareForSheets })}
          >
            <Ionicons name="wallet-outline" size={20} color={colors.ink} />
            <Text style={styles().payText}>{pay}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.muted} style={{ marginLeft: 4 }} />
          </Pressable>
          <Pressable
            style={styles().payItem}
            onPress={() => navigation.navigate('Offers', { fare: fareForSheets })}
          >
            <View>
              <Ionicons name="pricetag-outline" size={20} color={coupon ? colors.success : colors.ink} />
              {!coupon && offers.length > 0 ? (
                <View style={styles().offerBadge} accessibilityLabel={offers.length + ' offers available'}>
                  <Text style={styles().offerBadgeText} translate={false}>{offers.length > 9 ? '9+' : offers.length}</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles().payText}>{coupon ? coupon : 'Offers'}</Text>
          </Pressable>
        </View>

        <Pressable
          style={[styles().button, (!selected || loading || scheduling) && styles().buttonDisabled]}
          onPress={later ? onSchedule : onBook}
          disabled={!selected || loading || scheduling}
        >
          {scheduling ? <><ActivityIndicator color={colors.white} /><Text style={styles().buttonText}> Scheduling…</Text></> : <Text style={styles().buttonText} translate={false}>
            {!selected ? 'Book' : !later ? 'Book ' + selected.name : when ? 'Schedule ' + selected.name : 'Choose pickup time'}
          </Text>}
        </Pressable>

        {/* Footer picture below the Book button */}
        <View style={[styles().footerWrap, { height: footerH + insets.bottom }]} pointerEvents="none">
          <Image source={colors.scheme === 'dark' ? footerImageDark : footerImage} style={[styles().footerImage, { width: screenW, height: footerImgH }]} resizeMode="cover" />
        </View>
      </View>

      <Modal visible={pickerOpen} animationType="slide" onRequestClose={closePicker}>
        <View style={[styles().modal, { paddingTop: insets.top + 8 }]}>
          <View style={styles().modalHead}>
            <Pressable onPress={closePicker} hitSlop={12}>
              <Ionicons name="close" size={26} color={colors.ink} />
            </Pressable>
            <Text style={styles().modalTitle}>Pickup location</Text>
          </View>
          <TextInput keyboardAppearance={colors.scheme}
            style={styles().modalInput}
            value={query}
            onChangeText={(value) => {
              setQuery(value);
              const searchingForPlace = value.trim().length >= 2;
              setSearching(searchingForPlace);
              if (!searchingForPlace) setResults([]);
            }}
            placeholder="Type pickup place or area"
            placeholderTextColor={colors.muted}
            autoFocus
          />
          <Pressable style={styles().modalRow} onPress={pickCurrent}>
            <Ionicons name="locate" size={22} color={colors.power} />
            <Text style={styles().modalName}>Use current location</Text>
          </Pressable>
          <Pressable
            style={styles().modalRow}
            onPress={() => {
              closePicker();
              navigation.navigate('MapPin', { start: pickup, destination });
            }}
          >
            <Ionicons name="map-outline" size={22} color={colors.power} />
            <Text style={styles().modalName}>Choose on map</Text>
          </Pressable>
          {searching && <ActivityIndicator color={colors.power} style={{ marginTop: spacing.sm }} />}
          <ScrollView keyboardShouldPersistTaps="handled">
            {results.map((p) => (
              <Pressable key={p.id} style={styles().modalRow} onPress={() => choosePickup(p)}>
                <Ionicons name="location-outline" size={22} color={colors.muted} />
                <View style={{ flex: 1, marginLeft: spacing.sm }}>
                  <Text style={styles().modalName} numberOfLines={1} translate={false}>{p.name}</Text>
                  <Text style={styles().modalAddr} numberOfLines={1} translate={false}>{p.address}</Text>
                </View>
              </Pressable>
            ))}
            {!searching && query.trim().length >= 2 && results.length === 0 && (
              <Text style={styles().modalEmpty}>No places found</Text>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.powerLight },
  topCard: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.sm,
    elevation: 6,
  },
  back: { padding: 8, marginRight: 4 },
  route: { flex: 1 },
  routeRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  routeText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.ink, marginLeft: spacing.sm },
  dotGreen: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.success },
  dotRed: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
  routeStopNumber: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  routeStopNumberText: { color: colors.white, fontSize: 10, fontWeight: '800' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '70%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    elevation: 14,
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    marginBottom: spacing.sm,
  },
  summary: { fontSize: 13, color: colors.muted, fontWeight: '600', marginBottom: spacing.sm },
  loading: { alignItems: 'center', paddingVertical: spacing.xl },
  loadingText: { marginTop: spacing.sm, color: colors.muted, fontSize: 14 },
  list: { flexGrow: 0 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  cardActive: { borderColor: colors.power, backgroundColor: colors.powerLight },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: { flex: 1, marginHorizontal: spacing.sm },
  name: { fontSize: 16, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 12, color: colors.ink, marginTop: 2 },
  sub2: { fontSize: 11, color: colors.muted, marginTop: 1 },
  fare: { fontSize: 17, fontWeight: '800', color: colors.ink },
  footerWrap: { marginHorizontal: -spacing.md, marginTop: spacing.sm, overflow: 'hidden' },
  footerImage: { position: 'absolute', left: 0, bottom: 0 },
  payRow: {
    flexDirection: 'row',
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
  },
  payItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  payText: { marginLeft: 6, fontSize: 15, fontWeight: '600', color: colors.ink },
  offerBadge: {
    position: 'absolute', top: -7, right: -10, minWidth: 16, height: 16, paddingHorizontal: 4,
    borderRadius: 8, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center',
  },
  offerBadgeText: { fontSize: 10, lineHeight: 12, fontWeight: '800', color: colors.white },
  button: {
    marginTop: spacing.sm,
    backgroundColor: colors.power,
    borderRadius: radius.button,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonDisabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  addStopPill: {
    position: 'absolute',
    right: spacing.md,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    elevation: 5,
  },
  addStopText: { color: colors.ink, fontSize: 14, fontWeight: '700', marginLeft: 4 },
  mapPinWrap: { alignItems: 'center', maxWidth: 190 },
  mapAddressLabel: {
    maxWidth: 180,
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    elevation: 4,
    marginBottom: 3,
  },
  mapAddressText: { flexShrink: 1, color: colors.ink, fontSize: 11, fontWeight: '700' },
  mapPickupPin: { width: 18, height: 18, borderRadius: 9, borderWidth: 5, borderColor: colors.success, backgroundColor: colors.surface },
  mapDropPin: { width: 18, height: 18, borderRadius: 9, borderWidth: 5, borderColor: colors.danger, backgroundColor: colors.surface },
  mapStopPin: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  mapStopNumber: { color: colors.white, fontSize: 12, fontWeight: '800' },

  modal: { flex: 1, backgroundColor: colors.surface, paddingHorizontal: spacing.md },
  modalHead: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  modalTitle: { fontSize: 18, fontWeight: '800', color: colors.ink, marginLeft: spacing.md },
  modalInput: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.ink,
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  modalName: { fontSize: 15, fontWeight: '700', color: colors.ink, marginLeft: spacing.sm },
  modalAddr: { fontSize: 12, color: colors.muted, marginTop: 2 },
  modalEmpty: { textAlign: 'center', color: colors.muted, marginTop: spacing.lg },
}));