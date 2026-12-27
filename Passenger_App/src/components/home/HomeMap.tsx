import { useEffect, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import MapView, { type MapViewHandle, Marker, PROVIDER_GOOGLE, type Region } from '../maps/AppMap';
import { Ionicons } from '@expo/vector-icons';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import type { Coord } from '../../utils/distance';

type Props = {
  initialRegion: Region;
  showUserLocation: boolean;
  userLocation: Coord | null;
  pickupMarkerTop?: number;
  showPickupMarker: boolean;
  scrollEnabled: boolean;
  onRegionChangeComplete: (region: Region) => void;
  onRecenter: () => Region;
};

export default function HomeMap({
  initialRegion,
  showUserLocation,
  userLocation,
  pickupMarkerTop,
  showPickupMarker,
  scrollEnabled,
  onRegionChangeComplete,
  onRecenter,
}: Props) {
  const { waves } = useAppTheme();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapViewHandle | null>(null);
  const { latitude, longitude, latitudeDelta, longitudeDelta } = initialRegion;

  useEffect(() => {
    mapRef.current?.animateToRegion({ latitude, longitude, latitudeDelta, longitudeDelta }, 450);
  }, [latitude, longitude, latitudeDelta, longitudeDelta]);

  const recenter = () => {
    mapRef.current?.animateToRegion(onRecenter(), 450);
  };

  return (
    <View style={styles().container}>
      <LinearGradient
        colors={colors.scheme === 'dark'
          ? ['rgba(11,15,26,0.85)', 'rgba(11,15,26,0)']
          : ['rgba(255,255,255,0.92)', 'rgba(255,255,255,0)']}
        style={[styles().statusScrim, { height: insets.top + 18 }]}
        pointerEvents="none"
      />
      {/* TextureView respects the animated crop above the transparent sheet. */}
      <MapView
        androidView={waves ? 'texture' : undefined}
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        initialRegion={initialRegion}
        mapPadding={{ top: insets.top + 112, right: 0, bottom: 0, left: 0 }}
        onRegionChangeComplete={onRegionChangeComplete}
        showsUserLocation={showUserLocation}
        showsMyLocationButton={false}
        showsCompass={false}
        showsScale={false}
        showsTraffic={false}
        toolbarEnabled={false}
        scrollEnabled={scrollEnabled}
        loadingEnabled
      >
        {userLocation ? (
          <Marker
            coordinate={userLocation}
            anchor={{ x: 0.5, y: 1.15 }}
            tracksViewChanges={false}
            accessibilityLabel="Your current location"
          >
            <View style={styles().locationTag}>
              <Ionicons name="navigate" size={13} color={colors.mapBlue} />
              <Text style={styles().locationTagText}>Your Location</Text>
            </View>
          </Marker>
        ) : null}
      </MapView>

      {showPickupMarker ? (
        <View
          pointerEvents="none"
          style={[styles().pickupMarker, pickupMarkerTop === undefined ? null : { top: pickupMarkerTop }]}
        >
          <View style={styles().pickupLabel}>
            <Text style={styles().pickupLabelText}>Pickup Point</Text>
          </View>
          <View style={styles().markerDot} />
        </View>
      ) : null}

      <Pressable
        style={[styles().recenterButton, { top: insets.top + 128 }]}
        onPress={recenter}
        accessibilityRole="button"
        accessibilityLabel="Recenter map"
      >
        <Ionicons name="locate-outline" size={22} color={colors.power} />
      </Pressable>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { ...StyleSheet.absoluteFill, backgroundColor: colors.background },
  statusScrim: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 2 },
  pickupMarker: {
    position: 'absolute', left: 0, right: 0, alignItems: 'center',
    transform: [{ translateY: -24 }],
  },
  locationTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 3,
  },
  locationTagText: { color: colors.ink, fontSize: 11, fontWeight: '700' },
  pickupLabel: {
    backgroundColor: colors.success, borderRadius: 18, paddingHorizontal: spacing.md,
    paddingVertical: 7, marginBottom: 8, elevation: 3,
  },
  pickupLabelText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  markerDot: {
    width: 18, height: 18, borderRadius: 9, backgroundColor: colors.success,
    borderWidth: 4, borderColor: colors.white, elevation: 5,
  },
  recenterButton: {
    position: 'absolute', right: spacing.md, width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, elevation: 4,
  },
}));