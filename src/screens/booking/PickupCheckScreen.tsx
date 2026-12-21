import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import MapView, { Marker, type Region } from '../../components/maps/AppMap';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import type { Place } from '../../data/places';
import type { Coord } from '../../utils/distance';
import { usePickup } from '../../context/PickupContext';
import { useRidePlan } from '../../context/RidePlanContext';
import type { RideRequest } from '../../types/ride';
import { colors, radius, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'PickupCheck'>;
type NearbyPoint = Coord & { id: string };

// Same footer picture as the other screens.
const footerImage = require('../../../assets/plan/footer-wave.png');
const footerImageDark = require('../../../assets/plan/footer-wave-dark.png');

function nearbyPoints(center: Coord): NearbyPoint[] {
  return [
    { id: 'north', latitude: center.latitude + 0.00055, longitude: center.longitude },
    { id: 'east', latitude: center.latitude, longitude: center.longitude + 0.00055 },
    { id: 'south', latitude: center.latitude - 0.00055, longitude: center.longitude },
    { id: 'west', latitude: center.latitude, longitude: center.longitude - 0.00055 },
  ];
}

function coordinateAddress(point: Coord): string {
  return `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`;
}

export default function PickupCheckScreen({ navigation, route }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const footerH = Math.round(screenW * 0.30);     // visible footer height (above the system bar)
  const footerImgH = Math.round(screenW / 1.988); // footer-wave.png is 815x410
  const { ride } = route.params;
  const { resolveAddress, setPickup: setSharedPickup } = usePickup();
  const { setPlan } = useRidePlan();
  const mapRef = useRef<MapView>(null);
  const lookupId = useRef(0);
  const selectedPointRef = useRef<Coord>(ride.pickup);
  const [center, setCenter] = useState<Coord>(ride.pickup);
  const [address, setAddress] = useState(ride.pickupAddress || ride.pickupName || coordinateAddress(ride.pickup));
  const [loadingAddress, setLoadingAddress] = useState(false);
  const [cardHeight, setCardHeight] = useState(0);
  const initialRegion = useMemo<Region>(() => ({
    ...ride.pickup,
    latitudeDelta: 0.006,
    longitudeDelta: 0.006,
  }), [ride.pickup]);
  const suggestions = useMemo(() => nearbyPoints(ride.pickup), [ride.pickup]);
  const addressParts = address.split(',');
  const addressFirst = addressParts[0]?.trim() || coordinateAddress(center);
  const addressRest = addressParts.slice(1).join(',').trim();

  const lookupAddress = useCallback(async (point: Coord) => {
    const requestId = ++lookupId.current;
    setLoadingAddress(true);
    try {
      const result = await resolveAddress(point.latitude, point.longitude);
      if (lookupId.current !== requestId) return;
      setAddress(result.address || coordinateAddress(point));
    } catch (error) {
      if (lookupId.current !== requestId) return;
      console.warn('Resolving the selected pickup point failed:', error);
      setAddress(coordinateAddress(point));
    } finally {
      if (lookupId.current === requestId) setLoadingAddress(false);
    }
  }, [resolveAddress]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => void lookupAddress(ride.pickup));
    return () => {
      cancelAnimationFrame(frame);
      lookupId.current += 1;
    };
  }, [lookupAddress, ride.pickup]);

  const onRegionChangeComplete = (region: Region) => {
    const point = { latitude: region.latitude, longitude: region.longitude };
    setCenter(point);
    void lookupAddress(point);
  };

  const selectNearbyPoint = (point: Coord) => {
    selectedPointRef.current = point;
    setCenter(point);
    mapRef.current?.animateToRegion({ ...point, latitudeDelta: 0.006, longitudeDelta: 0.006 }, 300);
    void lookupAddress(point);
  };

  const recenter = () => {
    mapRef.current?.animateToRegion({
      ...selectedPointRef.current,
      latitudeDelta: 0.006,
      longitudeDelta: 0.006,
    }, 300);
  };

  const confirmPickup = () => {
    const firstLine = address.split(',')[0]?.trim() || 'Pickup point';
    const place: Place = {
      id: `pickup-${center.latitude.toFixed(5)}-${center.longitude.toFixed(5)}`,
      name: firstLine,
      address,
      latitude: center.latitude,
      longitude: center.longitude,
    };
    const finalRide: RideRequest = {
      ...ride,
      pickup: center,
      pickupName: firstLine,
      pickupAddress: address,
    };
    setSharedPickup({
      lat: center.latitude,
      lng: center.longitude,
      name: firstLine,
      address,
      area: address,
      source: 'map',
    });
    setPlan((current) => ({ ...current, pickup: place, stops: ride.stops ?? current.stops }));
    console.debug('[PickupCheck] Pickup confirmed; continuing to BookingConfirm', { finalRide });
    navigation.navigate('BookingConfirm', { ride: finalRide });
  };

  const onCardLayout = (event: LayoutChangeEvent) => setCardHeight(event.nativeEvent.layout.height);

  return (
    <View style={styles().container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        userInterfaceStyle={colors.scheme}
        onRegionChangeComplete={onRegionChangeComplete}
      >
        {suggestions.map((point) => (
          <Marker
            key={point.id}
            coordinate={point}
            onPress={() => selectNearbyPoint(point)}
            accessibilityLabel="Select nearby pickup point"
          >
            <View style={styles().nearbyMarker} />
          </Marker>
        ))}
      </MapView>

      <View style={styles().selectedPin} pointerEvents="none">
        <View style={styles().pickupLabel}>
          <Text style={styles().pickupLabelText}>Pickup Point</Text>
        </View>
        <View style={styles().selectedMarker} />
      </View>

      <Pressable
        style={[styles().mapButton, styles().backButton, { bottom: cardHeight + spacing.md }]}
        onPress={() => navigation.goBack()}
        accessibilityRole="button"
        accessibilityLabel="Back to ride selection"
      >
        <Ionicons name="arrow-back" size={22} color={colors.ink} />
      </Pressable>
      <Pressable
        style={[styles().mapButton, styles().recenterButton, { bottom: cardHeight + spacing.md }]}
        onPress={recenter}
        accessibilityRole="button"
        accessibilityLabel="Recenter on selected pickup point"
      >
        <Ionicons name="locate-outline" size={22} color={colors.power} />
      </Pressable>

      <View
        style={styles().card}
        onLayout={onCardLayout}
      >
        <View style={styles().cardHeading}>
          <View style={styles().headingIcon}>
            <Ionicons name="location" size={26} color={colors.success} />
          </View>
          <View style={styles().headingCopy}>
            <Text style={styles().title}>Check your pickup point</Text>
            <Text style={styles().subtitle}>Select a nearby point for easier pickup</Text>
          </View>
        </View>
        <View style={styles().addressBox}>
          {loadingAddress ? (
            <ActivityIndicator size="small" color={colors.success} style={styles().addressLoader} />
          ) : null}
          <View style={styles().addressCopy}>
            <Text style={styles().addressFirst} numberOfLines={1} ellipsizeMode="tail" translate={false}>
              {addressFirst}
            </Text>
            {addressRest ? (
              <Text style={styles().addressRest} numberOfLines={1} ellipsizeMode="tail" translate={false}>
                {addressRest}
              </Text>
            ) : null}
          </View>
        </View>
        <Pressable
          style={styles().confirmButton}
          onPress={confirmPickup}
          accessibilityRole="button"
          accessibilityLabel="Confirm pickup point"
        >
          <Text style={styles().confirmText}>Confirm pickup</Text>
        </Pressable>

        {/* Footer picture below the Confirm button */}
        <View style={[styles().footerWrap, { height: footerH + insets.bottom }]} pointerEvents="none">
          <Image
            source={colors.scheme === 'dark' ? footerImageDark : footerImage}
            style={[styles().footerImage, { width: screenW, height: footerImgH }]}
            resizeMode="cover"
          />
        </View>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.powerLight },
  selectedPin: { position: 'absolute', top: '50%', left: '50%', alignItems: 'center', marginLeft: -64, marginTop: -52 },
  pickupLabel: { minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.success },
  pickupLabelText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  selectedMarker: { width: 20, height: 20, borderRadius: 10, borderWidth: 6, borderColor: colors.success, backgroundColor: colors.white, marginTop: 4 },
  nearbyMarker: { width: 22, height: 22, borderRadius: 11, borderWidth: 5, borderColor: colors.success, backgroundColor: colors.white, elevation: 3 },
  mapButton: { position: 'absolute', width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, elevation: 6 },
  backButton: { left: spacing.md },
  recenterButton: { right: spacing.md },
  card: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.md, paddingTop: spacing.md, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.surface, elevation: 14, overflow: 'hidden' },
  footerWrap: { marginHorizontal: -spacing.md, marginTop: spacing.md, overflow: 'hidden' },
  footerImage: { position: 'absolute', left: 0, bottom: 0 },
  cardHeading: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  headingIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.powerLight, marginRight: spacing.sm },
  headingCopy: { flex: 1, minWidth: 0 },
  title: { color: colors.ink, fontSize: 18, fontWeight: '800' },
  subtitle: { color: colors.ink, fontSize: 14, marginTop: 2 },
  addressBox: { minHeight: 62, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderWidth: 1.5, borderColor: colors.success, borderRadius: 22, backgroundColor: colors.powerLight, marginBottom: spacing.md },
  addressLoader: { marginRight: spacing.xs },
  addressCopy: { flex: 1, minWidth: 0 },
  addressFirst: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  addressRest: { color: colors.ink, fontSize: 13, marginTop: 2 },
  confirmButton: { minHeight: 52, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.power },
  confirmText: { color: colors.white, fontSize: 16, fontWeight: '800' },
}));