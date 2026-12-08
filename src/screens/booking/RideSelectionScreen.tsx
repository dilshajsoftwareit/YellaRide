import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, Modal } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import * as Location from 'expo-location';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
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
import ScheduleBar, { confirmSchedule } from '../../components/ScheduleBar';
import { isFarEnough, type Schedule } from '../../services/scheduled';

type Props = NativeStackScreenProps<RootStackParamList, 'RideSelection'>;

const fallbackPickup: Coord = {
  latitude: defaultRegion.latitude,
  longitude: defaultRegion.longitude,
};

export default function RideSelectionScreen({ navigation, route }: Props) {
  useAppTheme();
  const { destination } = route.params;
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);

  const [pickup, setPickup] = useState<Coord>(fallbackPickup);
  const [pickupName, setPickupName] = useState('Current location');
  const [pickupAddress, setPickupAddress] = useState('Current location');
  const [pickupReady, setPickupReady] = useState(false);
  const [options, setOptions] = useState<FareOption[]>([]);
  const [info, setInfo] = useState({ km: 0, travelMin: 0 });
  const [selectedId, setSelectedId] = useState('auto');
  const [loading, setLoading] = useState(true);
  const [pay, setPay] = useState('Cash');
  const [coupon, setCoupon] = useState<string | null>(null);

  // Pickup box (typed pickup)
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);

  // A pickup chosen on the search screen or the map screen comes in through the route
  const picked = route.params.pickupPick;
  useEffect(() => {
    if (!picked) return;
    setPickup({ latitude: picked.latitude, longitude: picked.longitude });
    setPickupName(picked.name);
    setPickupAddress(picked.address ?? picked.name);
  }, [picked?.latitude, picked?.longitude, picked?.name, picked?.address]);

  // Reload the choice every time we come back from the payment or offers screen.
  useFocusEffect(
    useCallback(() => {
      getPaymentPrefs().then((p) => {
        setPay(p.method);
        setCoupon(p.coupon);
      });
    }, [])
  );

  const drop: Coord = { latitude: destination.latitude, longitude: destination.longitude };

  // 1. Find the pickup (current location), unless one was already chosen
  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status === 'granted' && !route.params.pickupPick) {
          const pos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          setPickup({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        }
      } catch (e) {
        // keep the fallback pickup
      }
      setPickupReady(true);
    })();
  }, []);

  // 2. Load fares and fit the map when the pickup is known or changes
  useEffect(() => {
    if (!pickupReady) return;
    setLoading(true);
    getFares(pickup, drop)
      .then((res) => {
        setOptions(res.options);
        setInfo({ km: res.km, travelMin: res.travelMin });
        setLoading(false);
      })
      .catch((e) => {
        setLoading(false);
        localizedAlert('Could not load fares', String(e));
      });
    mapRef.current?.fitToCoordinates([pickup, drop], {
      edgePadding: { top: 120, right: 60, bottom: 360, left: 60 },
      animated: true,
    });
  }, [pickupReady, pickup.latitude, pickup.longitude]);

  // 3. Search while the pickup box is open
  useEffect(() => {
    if (!pickerOpen) return;
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      const r = await searchPlaces(q);
      setResults(r);
      setSearching(false);
    }, 300);
    return () => clearTimeout(t);
  }, [query, pickerOpen]);

  const closePicker = () => {
    setPickerOpen(false);
    setQuery('');
    setResults([]);
  };

  const choosePickup = (p: Place) => {
    setPickup({ latitude: p.latitude, longitude: p.longitude });
    setPickupName(p.name);
    setPickupAddress(p.address);
    closePicker();
  };

  const pickCurrent = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        setPickup({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setPickupName('Current location');
        setPickupAddress('Current location');
        closePicker();
        return;
      }
    } catch (e) {
      // fall through to the message below
    }
    localizedAlert('Location is off', 'Type your pickup place instead.');
  };

  const selected = options.find((o) => o.id === selectedId);
  const fareForSheets = selected ? selected.fare : 0;

  // Scheduled ride (when the user came in through a Later or Schedule button)
  const [later, setLater] = useState(false);
  const [when, setWhen] = useState<Schedule | null>(null);
  const [timeOpen, setTimeOpen] = useState(false);
  const [scheduling, setScheduling] = useState(false);

  // Opens the time picker when the user came in through a Schedule button.
  useEffect(() => {
    if (route.params.later) {
      setLater(true);
      setTimeOpen(true);
    }
  }, [route.params]);

  const onSchedule = () => {
    if (!selected) return;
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
    if (!selected) return;
    const discount = couponDiscount(coupon, selected.fare);
    navigation.navigate('BookingConfirm', {
      ride: {
        pickup,
        pickupName,
        destination,
        vehicle: { ...selected, fare: selected.fare - discount },
        paymentMethod: pay,
        womenPriority: false,
        extraLuggage: false,
        rider: route.params.rider ?? null,
      },
    });
  };

  return (
    <View style={styles().container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={defaultRegion}
        userInterfaceStyle={colors.scheme}
      >
        <Marker coordinate={pickup} title="Pickup" pinColor="green" />
        <Marker coordinate={drop} title={destination.name} pinColor="red" />
        <Polyline coordinates={[pickup, drop]} strokeColor={colors.power} strokeWidth={4} />
      </MapView>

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
          <View style={styles().routeRow}>
            <View style={styles().dotRed} />
            <Text style={styles().routeText} numberOfLines={1} translate={false}>{destination.name}</Text>
          </View>
        </View>
      </View>

      <View style={[styles().sheet, { paddingBottom: insets.bottom + 12 }]}>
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
                  onPress={() => setSelectedId(o.id)}
                >
                  <View style={styles().iconBox}>
                    <MaterialCommunityIcons name={o.icon} size={30} color={colors.power} />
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
            <Ionicons name="pricetag-outline" size={20} color={coupon ? colors.success : colors.ink} />
            <Text style={styles().payText}>{coupon ? coupon : 'Offers'}</Text>
          </Pressable>
        </View>

        <Pressable
          style={[styles().button, (!selected || scheduling) && styles().buttonDisabled]}
          onPress={later ? onSchedule : onBook}
          disabled={!selected || scheduling}
        >
          {scheduling ? <><ActivityIndicator color={colors.white} /><Text style={styles().buttonText}> Scheduling…</Text></> : <Text style={styles().buttonText} translate={false}>
            {!selected ? 'Book' : !later ? 'Book ' + selected.name : when ? 'Schedule ' + selected.name : 'Choose pickup time'}
          </Text>}
        </Pressable>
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
            onChangeText={setQuery}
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
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '62%',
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
  payRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
  },
  payItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  payText: { marginLeft: 6, fontSize: 15, fontWeight: '600', color: colors.ink },
  button: {
    marginTop: spacing.sm,
    backgroundColor: colors.power,
    borderRadius: radius.button,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonDisabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },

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