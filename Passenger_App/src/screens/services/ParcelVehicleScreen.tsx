import { ThemedBackground, usePageStyle } from '../../theme/AppBackground';
import { LocalizedText as Text, LocalizedPressable as Pressable } from '../../i18n/Localized';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import MapView, { type MapViewHandle, Marker, Polyline } from '../../components/maps/AppMap';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { defaultRegion } from '../../data/places';
import { canCarry, PARCEL_VEHICLES, parcelFare } from '../../services/parcels';
import { getPaymentPrefs } from '../../services/paymentPrefs';
import { useParcelDraft } from '../../context/ParcelDraftContext';
import { useLanguage } from '../../i18n/LanguageProvider';
import type { ParcelVehicleId } from '../../types/parcelDraft';
import { colors, radius, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelVehicle'>;

const YELLOW = '#FFC21A';
const ON_YELLOW = '#1A1A1A';
const edge = () => (colors.scheme === 'dark' ? colors.border : 'transparent');

// Icon for each vehicle. Pictures will replace these later.
const VEHICLE_ICON: Record<ParcelVehicleId, keyof typeof Ionicons.glyphMap> = {
  bike: 'bicycle',
  scooty: 'bicycle-outline',
  threeWheeler: 'car-outline',
};

export default function ParcelVehicleScreen({ navigation, route }: Props) {
  const pageStyle = usePageStyle();
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const { setDraft } = useParcelDraft();
  const base = route.params.draft;
  const mapRef = useRef<MapViewHandle>(null);
  const [vehicleId, setVehicleId] = useState<ParcelVehicleId>(base.vehicleId ?? 'bike');
  const [payAt, setPayAt] = useState<'pickup' | 'drop'>(base.payAt ?? 'pickup');
  const [pay, setPay] = useState('Cash');
  const [coupon, setCoupon] = useState<string | null>(null);

  // Reload the choice every time we come back from the payment or offers screen.
  useFocusEffect(useCallback(() => {
    getPaymentPrefs().then((prefs) => { setPay(prefs.method); setCoupon(prefs.coupon); }).catch(() => {});
  }, []));

  const pickup = base.pickup;
  const drop = base.delivery;
  const locale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US';
  const scheduledAt = base.pickupType === 'scheduled' ? base.scheduledPickup?.startAt ?? null : null;

  // Price and times for each vehicle.
  const [openedAt] = useState(Date.now);
  const options = useMemo(() => {
    if (!pickup || !drop) return [];
    return PARCEL_VEHICLES.map((vehicle) => {
      const estimate = parcelFare(pickup, drop, base.weightIndex, vehicle.id);
      const startAt = scheduledAt ?? openedAt + estimate.etaMin * 60 * 1000;
      const dropAt = startAt + estimate.travelMin * 60 * 1000;
      const dropTime = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(dropAt);
      return { ...vehicle, ...estimate, dropTime };
    });
  }, [pickup, drop, base.weightIndex, scheduledAt, locale, openedAt]);

  // Falls back to the first vehicle that can carry this weight.
  const allowed = options.filter((option) => canCarry(option.id, base.weightIndex));
  const selected = allowed.find((option) => option.id === vehicleId) ?? allowed[0];

  const points = useMemo(
    () => (pickup && drop
      ? [{ latitude: pickup.latitude, longitude: pickup.longitude }, { latitude: drop.latitude, longitude: drop.longitude }]
      : []),
    [pickup, drop],
  );
  // Demo rider near the pickup. Later: nearest rider from the API.
  const rider = pickup ? { latitude: pickup.latitude + 0.0025, longitude: pickup.longitude - 0.002 } : null;

  const fitMap = () => {
    if (points.length) {
      mapRef.current?.fitToCoordinates(rider ? [...points, rider] : points, {
        edgePadding: { top: 60, right: 60, bottom: 80, left: 60 },
        animated: true,
      });
    }
  };

  const onBook = () => {
    if (!selected || !pickup || !drop) return;
    const next = { ...base, vehicleId: selected.id, payAt };
    setDraft(next);
    navigation.navigate('ParcelReview', { draft: next });
  };

  return (
    <View style={[styles().screen, pageStyle]}>
      <View style={[styles().header, { paddingTop: insets.top + 6 }, pageStyle]}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().title} numberOfLines={1} translate={false}>{selected?.name ?? 'Send a parcel'}</Text>
        {/* Header picture goes here later. */}
        <View style={styles().headerArt}>
          <Ionicons name={VEHICLE_ICON[selected?.id ?? vehicleId]} size={30} color={colors.power} />
        </View>
      </View>

      <View style={styles().mapWrap}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={pickup ? { latitude: pickup.latitude, longitude: pickup.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 } : defaultRegion}
          userInterfaceStyle={colors.scheme}
          onMapReady={fitMap}
        >
          {points.length === 2 ? <Polyline coordinates={points} strokeColor={colors.ink} strokeWidth={4} /> : null}
          {pickup ? (
            <Marker coordinate={points[0]} title="Pickup" anchor={{ x: 0.5, y: 0.5 }}>
              <View style={styles().pickupPin}><View style={styles().pickupPinDot} /></View>
            </Marker>
          ) : null}
          {drop ? (
            <Marker coordinate={points[1]} title={drop.name} anchor={{ x: 0.5, y: 0.5 }}>
              <View style={styles().dropPin} />
            </Marker>
          ) : null}
          {rider ? (
            <Marker coordinate={rider} title="Nearest rider" anchor={{ x: 0.5, y: 0.5 }}>
              <View style={styles().riderPin}><Ionicons name="bicycle" size={18} color={ON_YELLOW} /></View>
            </Marker>
          ) : null}
        </MapView>
        <Pressable style={styles().recenter} onPress={fitMap} accessibilityRole="button" accessibilityLabel="Show the whole route">
          <Ionicons name="locate" size={22} color={colors.ink} />
        </Pressable>
      </View>

      <View style={[styles().sheet, { paddingBottom: insets.bottom + 12 }]}>
        <ThemedBackground topRadius={24} />
        <ScrollView style={styles().list} showsVerticalScrollIndicator={false}>
          {options.map((option) => {
            const on = option.id === selected?.id;
            const off = !canCarry(option.id, base.weightIndex);
            const timing = (scheduledAt ? 'Scheduled' : option.etaMin + ' mins away') + '  •  Drop: ' + option.dropTime;
            return (
              <Pressable
                key={option.id}
                style={[styles().card, on && styles().cardOn, off && styles().disabled]}
                disabled={off}
                onPress={() => setVehicleId(option.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on, disabled: off }}
                accessibilityLabel={`${option.name}, ₹${option.fare}`}
              >
                {/* Vehicle picture goes here later. */}
                <View style={[styles().iconBox, on && styles().iconBoxOn]}>
                  <Ionicons name={VEHICLE_ICON[option.id]} size={28} color={on ? colors.power : colors.ink} />
                </View>
                <View style={styles().cardCopy}>
                  <Text style={styles().name} translate={false}>{option.name}</Text>
                  {on ? <Text style={styles().sub}>{option.subtitle}</Text> : null}
                  {off
                    ? <Text style={styles().sub}>Too heavy for this vehicle</Text>
                    : <Text style={styles().sub} translate={false}>{timing}</Text>}
                </View>
                <Text style={styles().fare} translate={false}>{'₹'}{option.fare}</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.ink} style={{ marginLeft: 6 }} />
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles().row}>
          <Pressable style={styles().rowHalf} onPress={() => navigation.navigate('PaymentOptions', { fare: selected?.fare ?? 0 })} accessibilityRole="button" accessibilityLabel={`Payment method, ${pay}`}>
            <Ionicons name="wallet-outline" size={21} color={colors.ink} />
            <Text style={styles().rowText}>{pay}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.ink} />
          </Pressable>
          <View style={styles().rowDivider} />
          <Pressable style={styles().rowHalf} onPress={() => navigation.navigate('Offers', { fare: selected?.fare ?? 0 })} accessibilityRole="button" accessibilityLabel={coupon ? `Offer ${coupon} applied` : 'Offers'}>
            <Ionicons name="pricetag-outline" size={20} color={coupon ? colors.success : colors.ink} />
            <Text style={[styles().rowText, !!coupon && { color: colors.success }]} translate={!coupon}>{coupon ?? 'Offers'}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.ink} />
          </Pressable>
        </View>

        <View style={styles().row}>
          <Ionicons name="wallet-outline" size={21} color={colors.ink} />
          <Text style={styles().payAtLabel}>PAY AT</Text>
          {(['pickup', 'drop'] as const).map((value) => (
            <Pressable
              key={value}
              style={[styles().toggle, payAt === value && styles().toggleOn]}
              onPress={() => setPayAt(value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: payAt === value }}
            >
              <Text style={[styles().toggleText, payAt === value && styles().toggleTextOn]}>{value === 'pickup' ? 'Pickup' : 'Drop'}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          style={[styles().book, !selected && styles().disabled]}
          onPress={onBook}
          disabled={!selected}
          accessibilityRole="button"
          accessibilityHint="Continue to review your parcel"
        >
          <Text style={styles().bookText}>Continue</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingBottom: spacing.sm, backgroundColor: colors.powerLight },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: edge(), elevation: 2 },
  title: { flex: 1, marginLeft: spacing.md, color: colors.ink, fontSize: 22, fontWeight: '900' },
  headerArt: { width: 56, height: 44, alignItems: 'center', justifyContent: 'center' },
  mapWrap: { flex: 1, minHeight: 220 },
  recenter: { position: 'absolute', right: spacing.md, bottom: spacing.xl + 8, width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: edge(), elevation: 4 },
  pickupPin: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.success, borderWidth: 3, borderColor: colors.white },
  pickupPinDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.white },
  dropPin: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#2F7BFF', borderWidth: 3, borderColor: colors.white },
  riderPin: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: YELLOW, borderWidth: 2, borderColor: colors.white },
  sheet: {
    marginTop: -24, maxHeight: '64%', paddingHorizontal: spacing.md, paddingTop: spacing.md,
    borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderColor: edge(), backgroundColor: colors.background, elevation: 14,
  },
  list: { flexGrow: 0 },
  card: {
    minHeight: 72, flexDirection: 'row', alignItems: 'center', padding: spacing.sm, marginBottom: spacing.sm,
    borderRadius: radius.cardLarge, borderWidth: 1.5, borderColor: edge(), backgroundColor: colors.surface, elevation: 1,
  },
  cardOn: { borderColor: colors.power, backgroundColor: colors.powerLight },
  iconBox: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  iconBoxOn: { backgroundColor: colors.surface },
  cardCopy: { flex: 1, marginHorizontal: spacing.sm },
  name: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  sub: { color: colors.ink, fontSize: 13, marginTop: 2 },
  fare: { color: colors.ink, fontSize: 21, fontWeight: '900' },
  row: {
    minHeight: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, marginBottom: spacing.sm,
    borderRadius: radius.cardLarge, backgroundColor: colors.surface, borderWidth: 1, borderColor: edge(), elevation: 1,
  },
  rowHalf: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowDivider: { width: 1, height: 30, marginHorizontal: spacing.sm, backgroundColor: colors.border },
  rowText: { flex: 1, color: colors.ink, fontSize: 16, fontWeight: '700' },
  payAtLabel: { flex: 1, marginLeft: spacing.sm, color: colors.power, fontSize: 16, fontWeight: '800' },
  toggle: { minHeight: 42, justifyContent: 'center', paddingHorizontal: spacing.md + 4, marginLeft: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.subtleSurface, borderWidth: 1, borderColor: edge() },
  toggleOn: { backgroundColor: colors.power, borderColor: colors.power },
  toggleText: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  toggleTextOn: { color: colors.white },
  book: {
    minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    marginTop: spacing.xs, borderRadius: radius.pill, backgroundColor: YELLOW, elevation: 3,
  },
  disabled: { opacity: 0.5 },
  bookText: { color: ON_YELLOW, fontSize: 17, fontWeight: '800' },
}));