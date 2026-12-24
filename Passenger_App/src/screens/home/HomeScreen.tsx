import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import {
  Animated,
  Image,
  Share,
  StyleSheet,
  View,
  useWindowDimensions,
  type FlatListProps,
  type LayoutChangeEvent,
} from 'react-native';
import { accountStorage } from '../../services/storageService';
import { FlatList as GestureHandlerFlatList } from 'react-native-gesture-handler';
import Reanimated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import type { Region } from '../../components/maps/AppMap';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { LocalizedPressable as Pressable, LocalizedText as Text } from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import AppHeader from '../../components/ui/AppHeader';
import AllServicesSheet from '../../components/home/AllServicesSheet';
import HomeMap from '../../components/home/HomeMap';
import PickupPill from '../../components/home/PickupPill';
import DestinationSearchBar from '../../components/home/DestinationSearchBar';
import RecentPlaceRow from '../../components/home/RecentPlaceRow';
import ExploreTile from '../../components/home/ExploreTile';
import PlaceCarouselCard from '../../components/home/PlaceCarouselCard';
import PromoBanner from '../../components/home/PromoBanner';
import RewardCard from '../../components/home/RewardCard';
import { useDay31Reward } from '../../services/day31Reward';
import { defaultRegion, recentPlaces, type Place } from '../../data/places';
import { famousPlaces, type FamousPlace } from '../../data/famousPlaces';
import { getService } from '../../data/services';
import { savedPlaceImages } from '../../data/savedPlaceImages';
import { openService, SEARCH_ROUTE } from '../../utils/openService';
import { useUnreadCount } from '../../services/notifications';
import { distanceKm, type Coord } from '../../utils/distance';
import { usePickup, type PickupSource } from '../../context/PickupContext';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import { translateCurrent } from '../../i18n/LanguageProvider';

const CAROUSEL_GAP = 12;
const FALLBACK_COORDINATE = { latitude: defaultRegion.latitude, longitude: defaultRegion.longitude };
const AnimatedCarouselList = Animated.createAnimatedComponent(
  GestureHandlerFlatList as ComponentType<FlatListProps<FamousPlace>>,
);

function parseSavedPlace(raw: string | null): Place | null {
  if (!raw) return null;
  const place = JSON.parse(raw) as Partial<Place>;
  if (
    typeof place.id !== 'string'
    || typeof place.name !== 'string'
    || typeof place.latitude !== 'number'
    || !Number.isFinite(place.latitude)
    || typeof place.longitude !== 'number'
    || !Number.isFinite(place.longitude)
  ) {
    throw new Error('The saved place has an invalid format.');
  }
  return {
    id: place.id,
    name: place.name,
    address: typeof place.address === 'string' ? place.address : '',
    latitude: place.latitude,
    longitude: place.longitude,
  };
}

export default function HomeScreen() {
  const { waves } = useAppTheme();
  const { top } = useSafeAreaInsets();
  const sheetPosition = useSharedValue(0);
  // Clip the viewport without resizing the native map or changing its camera.
  const mapClip = useAnimatedStyle(() => ({
    top,
    height: Math.max(0, sheetPosition.value - top),
    // Fade the last strip of map and its controls as the sheet reaches the header.
    opacity: Math.min(1, Math.max(0, (sheetPosition.value - top - 48) / 24)),
  }));
  const navigation = useNavigation<any>();
  const { pickup, ready: pickupReady, addressStatus, setPickup, setAddressStatus, resolveAddress } = usePickup();
  const unread = useUnreadCount();
  const { width } = useWindowDimensions();
  const [favourites, setFavourites] = useState<string[]>([]);
  const [showAllServices, setShowAllServices] = useState(false);
  const [savedPlaces, setSavedPlaces] = useState<{ home: Place | null; work: Place | null }>({
    home: null,
    work: null,
  });
  const [showBanner, setShowBanner] = useState(true);
  const { reward, claiming, claimReward } = useDay31Reward();
  const [locationGranted, setLocationGranted] = useState(false);
  const [userLocation, setUserLocation] = useState<Coord | null>(null);
  const [mapRegion, setMapRegion] = useState<Region>({
    ...defaultRegion,
  });
  const [mapHeight, setMapHeight] = useState(0);
  const [sheetIndex, setSheetIndex] = useState(0);
  const currentPosition = useRef(FALLBACK_COORDINATE);
  const devicePosition = useRef(FALLBACK_COORDINATE);
  const pickupRef = useRef(pickup);
  const geocodeScheduledKey = useRef<string | null>(null);
  const [carouselScrollX] = useState(() => new Animated.Value(0));
  const geocodeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const geocodeRequest = useRef(0);
  // On compact displays the sheet can otherwise clip the 44dp recenter control
  // (128dp from the safe top) and crowd the header, address and marker.
  const compactMap = waves && mapHeight > 0 && mapHeight * 0.38 < top + 176;
  const snapPoints = useMemo(() => {
    const middle = compactMap ? Math.max(mapHeight * 0.3, mapHeight - top - 176) : '62%';
    return ['28%', middle, '92%'];
  }, [compactMap, mapHeight, top]);
  const exploreTileWidth = (width - spacing.md * 2 - spacing.sm * 3) / 4;
  const cardWidth = Math.round(width * 0.72);
  const carouselItemLength = cardWidth + CAROUSEL_GAP;
  const paginationWidth = Math.max(48, famousPlaces.length * 12);
  const carouselIndicatorX = carouselScrollX.interpolate({
    inputRange: [0, carouselItemLength * Math.max(famousPlaces.length - 1, 1)],
    outputRange: [0, paginationWidth - 20],
    extrapolate: 'clamp',
  });
  const onCarouselScroll = useMemo(() => Animated.event(
    [{ nativeEvent: { contentOffset: { x: carouselScrollX } } }],
    { useNativeDriver: true },
  ), [carouselScrollX]);

  useFocusEffect(useCallback(() => {
    let active = true;
    accountStorage.multiGet(['savedHome', 'savedWork'])
      .then(([home, work]) => {
        if (!active) return;
        setSavedPlaces({
          home: parseSavedPlace(home[1]),
          work: parseSavedPlace(work[1]),
        });
      })
      .catch((error: unknown) => console.warn('Loading saved home destinations failed:', error));
    return () => {
      active = false;
    };
  }, []));

  useEffect(() => {
    pickupRef.current = pickup;
  }, [pickup]);

  const scheduleReverseGeocode = useCallback((coordinate: Coord, source: PickupSource) => {
    const requestId = ++geocodeRequest.current;
    geocodeScheduledKey.current = `${coordinate.latitude.toFixed(5)},${coordinate.longitude.toFixed(5)}`;
    if (geocodeTimer.current) clearTimeout(geocodeTimer.current);
    currentPosition.current = coordinate;
    setPickup({
      lat: coordinate.latitude,
      lng: coordinate.longitude,
      address: '',
      name: source === 'gps' ? 'Current location' : undefined,
      source,
    });
    setAddressStatus('resolving');
    geocodeTimer.current = setTimeout(() => {
      void resolveAddress(coordinate.latitude, coordinate.longitude)
        .then((result) => {
          if (requestId !== geocodeRequest.current) return;
          if (result.address) {
            setPickup({
              lat: coordinate.latitude,
              lng: coordinate.longitude,
              ...result,
              source,
            });
          } else {
            setAddressStatus('failed');
          }
        })
        .catch((error: unknown) => {
          if (requestId !== geocodeRequest.current) return;
          console.warn('Reverse geocoding the pickup point failed:', error);
          setAddressStatus('failed');
        });
    }, 500);
  }, [resolveAddress, setAddressStatus, setPickup]);

  useEffect(() => {
    if (!pickupReady || !pickup) return;
    const coordinate = { latitude: pickup.lat, longitude: pickup.lng };
    currentPosition.current = coordinate;
    if (pickup.source === 'gps') devicePosition.current = coordinate;
    const frame = requestAnimationFrame(() => {
      setMapRegion((current) => (
        Math.abs(current.latitude - coordinate.latitude) < 0.00001
          && Math.abs(current.longitude - coordinate.longitude) < 0.00001
          ? current
          : { ...current, ...coordinate }
      ));
    });
    const key = `${pickup.lat.toFixed(5)},${pickup.lng.toFixed(5)}`;
    if (!pickup.address && addressStatus === 'resolving' && geocodeScheduledKey.current !== key) {
      scheduleReverseGeocode(coordinate, pickup.source);
    }
    return () => cancelAnimationFrame(frame);
  }, [addressStatus, pickup, pickupReady, scheduleReverseGeocode]);

  useEffect(() => () => {
    if (geocodeTimer.current) clearTimeout(geocodeTimer.current);
    geocodeRequest.current += 1;
  }, []);

  useFocusEffect(useCallback(() => {
    if (!pickupReady) return undefined;
    let active = true;
    const locate = async () => {
      try {
        const permission = await Location.getForegroundPermissionsAsync();
        if (!active) return;
        setLocationGranted(permission.granted);
        if (permission.granted) {
          const position = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          if (!active) return;
          const coordinate = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          devicePosition.current = coordinate;
          setUserLocation(coordinate);
          const existingPickup = pickupRef.current;
          if (!existingPickup || existingPickup.source === 'gps') {
            currentPosition.current = coordinate;
            setMapRegion((current) => ({
              ...coordinate,
              latitudeDelta: current.latitudeDelta,
              longitudeDelta: current.longitudeDelta,
            }));
            scheduleReverseGeocode(coordinate, 'gps');
          }
          return;
        }
      } catch (error) {
        if (!active) return;
        setLocationGranted(false);
        console.warn('Getting the current pickup location failed:', error);
      }

      if (!active) return;
      setUserLocation(null);
    };
    void locate();
    return () => {
      active = false;
    };
  }, [pickupReady, scheduleReverseGeocode]));

  const onRegionChangeComplete = useCallback((region: Region) => {
    const coordinate = { latitude: region.latitude, longitude: region.longitude };
    if (
      Math.abs(coordinate.latitude - currentPosition.current.latitude) < 0.00001
      && Math.abs(coordinate.longitude - currentPosition.current.longitude) < 0.00001
    ) return;
    scheduleReverseGeocode(coordinate, 'map');
  }, [scheduleReverseGeocode]);

  const onMapLayout = (event: LayoutChangeEvent) => {
    setMapHeight(event.nativeEvent.layout.height);
  };

  const onRecenter = () => {
    const coordinate = locationGranted ? devicePosition.current : currentPosition.current;
    currentPosition.current = coordinate;
    if (locationGranted) scheduleReverseGeocode(coordinate, 'gps');
    return {
      ...coordinate,
      latitudeDelta: mapRegion.latitudeDelta,
      longitudeDelta: mapRegion.longitudeDelta,
    };
  };
  const openSearch = () => navigation.navigate(SEARCH_ROUTE);
  const editPickup = () => navigation.navigate(SEARCH_ROUTE, { initialField: 'pickup' });
  const openSchedule = () => navigation.navigate(SEARCH_ROUTE, { later: true });
  const onLocatePickup = () => {
    const region = onRecenter();
    setMapRegion(region);
  };
  const openSavedPlace = (place: Place | null) => {
    if (place) goTo(place);
    else navigation.navigate('SavedPlaces');
  };
  const goTo = (place: Place) => {
    if (!pickup) {
      navigation.navigate(SEARCH_ROUTE, { destination: place, initialField: 'pickup' });
      return;
    }
    navigation.navigate('RideSelection', {
      destination: place,
      pickupPick: {
          latitude: pickup.lat,
          longitude: pickup.lng,
          name: pickup.name ?? pickup.address ?? 'Current location',
          address: pickup.address,
          source: pickup.source,
      },
    });
  };
  const goToFamousPlace = async (place: FamousPlace) => {
    let destination: Place = {
      id: place.id,
      name: place.name,
      address: place.subtitle,
      latitude: place.latitude,
      longitude: place.longitude,
    };
    try {
      const results = await Location.geocodeAsync(`${place.name}, Visakhapatnam, India`);
      if (results[0]) {
        destination = {
          ...destination,
          latitude: results[0].latitude,
          longitude: results[0].longitude,
        };
      }
    } catch (error) {
      console.warn(`Could not verify coordinates for ${place.name}; using its saved approximate coordinates.`, error);
    }
    goTo(destination);
  };

  const exploreTiles = [getService('bike'), getService('auto'), getService('cab'), getService('parcel')];
  const onExplore = (service: (typeof exploreTiles)[number]) => openService(navigation, service);
  const selectAllService = (service: (typeof exploreTiles)[number]) => {
    setShowAllServices(false);
    openService(navigation, service);
  };

  const toggleFavourite = (id: string) => {
    setFavourites((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : [...current, id]);
  };

  const onInvite = () => Share.share({ message: translateCurrent('Safe rides. Fair fares.') });
  const visibleMapRatio = sheetIndex === 0 ? 0.72 : sheetIndex === 1 ? 0.38 : 0.08;
  const compactMiddle = compactMap && sheetIndex === 1;
  const pickupPillBottom = compactMiddle
    ? mapHeight - top - 106
    : mapHeight > 0
      ? mapHeight * (1 - visibleMapRatio / 2) - 22
      : undefined;
  const pickupMarkerTop = compactMiddle
    ? top + 134
    : mapHeight > 0 ? mapHeight * (1 - visibleMapRatio) / 2 : undefined;
  const pickupAddress = pickup?.address
    || (pickup && addressStatus === 'failed'
      ? `${pickup.lat.toFixed(5)}, ${pickup.lng.toFixed(5)}`
      : pickup?.source === 'gps' ? 'Current location' : pickup ? 'Pickup point selected' : 'Choose a pickup location');
  const addressLoading = !pickupReady || addressStatus === 'resolving';
  const addressError = addressStatus === 'failed';

  return (
    <View style={[styles().container, waves && styles().clear]} onLayout={onMapLayout}>
      <Reanimated.View style={[styles().mapViewport, waves && mapClip]}>
        <View style={waves ? { height: mapHeight, top: -top } : styles().mapFill}>
          <HomeMap
            initialRegion={mapRegion}
            showUserLocation={locationGranted}
            userLocation={userLocation}
            pickupMarkerTop={pickupMarkerTop}
            showPickupMarker={sheetIndex !== 2}
            scrollEnabled
            onRegionChangeComplete={onRegionChangeComplete}
            onRecenter={onRecenter}
          />
          <AppHeader
            onNotifications={() => navigation.navigate('Notifications')}
            onSupport={() => navigation.navigate('Help')}
            unreadCount={unread}
          />
        </View>
      </Reanimated.View>

      {sheetIndex < 2 ? (
        <PickupPill
          style={{ bottom: pickupPillBottom }}
          address={pickupAddress}
          loading={addressLoading}
          error={addressError}
        />
      ) : null}

      <BottomSheet
        index={1}
        snapPoints={snapPoints}
        animatedPosition={sheetPosition}
        enableDynamicSizing={false}
        enableContentPanningGesture
        onChange={setSheetIndex}
        onAnimate={(_fromIndex, toIndex) => setSheetIndex(toIndex)}
        backgroundStyle={[styles().sheetBackground, waves && styles().clear]}
        handleIndicatorStyle={styles().handle}
        handleStyle={styles().handleContainer}
        keyboardBehavior="interactive"
        keyboardBlurBehavior="restore"
      >
        <DestinationSearchBar
          address={pickupAddress || 'Current location'}
          addressLoading={addressLoading}
          onEditPickup={editPickup}
          onLocate={onLocatePickup}
          onSearch={openSearch}
          onLater={openSchedule}
        />
        <BottomSheetScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles().sheetContent}
        >
          <View style={styles().sectionHeader}>
            <Text style={styles().sectionTitle}>Your places</Text>
            <Pressable
              style={styles().viewAll}
              onPress={() => navigation.navigate('SavedPlaces')}
              accessibilityRole="button"
              accessibilityLabel="Manage saved places"
            >
              <Text style={styles().viewAllText}>Manage</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.muted} />
            </Pressable>
          </View>
          <View style={styles().savedPlaces}>
            {([
              { key: 'home' as const, label: 'Home', icon: 'home-outline' as const },
              { key: 'work' as const, label: 'Work', icon: 'briefcase-outline' as const },
            ]).map(({ key, label, icon }) => {
              const place = savedPlaces[key];
              return (
                <Pressable
                  key={key}
                  style={styles().savedPlaceCard}
                  onPress={() => openSavedPlace(place)}
                  accessibilityRole="button"
                  accessibilityLabel={place ? `${label}, ${place.name}` : `Set your ${label.toLowerCase()} location`}
                >
                  <View style={styles().savedPlaceIcon}>
                    <Image source={savedPlaceImages[key]} style={styles().savedPlaceImage} resizeMode="cover" />
                  </View>
                  <Text style={styles().savedPlaceTitle}>{label}</Text>
                  <Text style={styles().savedPlaceAddress} numberOfLines={1} translate={false}>
                    {place?.name ?? 'Add a place'}
                  </Text>
                </Pressable>
              );
            })}
            <Pressable
              style={[styles().savedPlaceCard, styles().addPlaceCard]}
              onPress={() => navigation.navigate('SavedPlaces')}
              accessibilityRole="button"
              accessibilityLabel="Add a saved place"
            >
              <View style={[styles().savedPlaceIcon, styles().addPlaceIcon]}>
                <Ionicons name="add" size={23} color={colors.power} />
              </View>
              <Text style={styles().savedPlaceTitle}>Add place</Text>
              <Text style={styles().savedPlaceAddress}>Save a destination</Text>
            </Pressable>
          </View>

          {recentPlaces.length > 0 ? (
            <View style={styles().sectionHeader}>
              <Text style={styles().sectionTitle}>Recent destinations</Text>
            </View>
          ) : null}
          {recentPlaces.length > 0 ? (
            <View style={styles().recentCard}>
              {recentPlaces.slice(0, 3).map((place, index) => (
                <RecentPlaceRow
                  key={place.id}
                  place={place}
                  favourite={favourites.includes(place.id)}
                  onPress={() => goTo(place)}
                  onToggleFavourite={() => toggleFavourite(place.id)}
                  showDivider={index > 0}
                />
              ))}
            </View>
          ) : (
            <View style={styles().emptyRecent}>
              <Ionicons name="time-outline" size={20} color={colors.muted} />
              <Text style={styles().emptyText}>Your recent destinations will appear here.</Text>
            </View>
          )}

          <View style={[styles().sectionHeader, styles().exploreHeader]}>
            <Text style={styles().sectionTitle}>Explore</Text>
            <Pressable
              style={styles().viewAll}
              onPress={() => setShowAllServices(true)}
              accessibilityRole="button"
              accessibilityLabel="View all services"
            >
              <Text style={styles().viewAllText}>View All</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.muted} />
            </Pressable>
          </View>
          <View style={styles().exploreTiles}>
            {exploreTiles.map((service) => (
              <ExploreTile
                key={service.id}
                service={service}
                width={exploreTileWidth}
                onPress={() => onExplore(service)}
              />
            ))}
          </View>

          <View style={styles().sectionHeader}>
            <Text style={styles().sectionTitle}>Popular destinations</Text>
          </View>
          <AnimatedCarouselList
            data={famousPlaces}
            renderItem={({ item }) => (
              <PlaceCarouselCard
                place={item}
                width={cardWidth}
                distanceKm={distanceKm(userLocation ?? FALLBACK_COORDINATE, {
                  latitude: item.latitude,
                  longitude: item.longitude,
                })}
                favourite={favourites.includes(item.id)}
                onPress={() => goToFamousPlace(item)}
                onToggleFavourite={() => toggleFavourite(item.id)}
              />
            )}
            keyExtractor={(place) => place.id}
            getItemLayout={(_data, index) => ({
              length: carouselItemLength,
              offset: carouselItemLength * index,
              index,
            })}
            horizontal
            nestedScrollEnabled
            scrollEnabled
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={carouselItemLength}
            snapToAlignment="start"
            disableIntervalMomentum
            scrollEventThrottle={16}
            onScroll={onCarouselScroll}
            initialNumToRender={3}
            maxToRenderPerBatch={3}
            windowSize={3}
            contentContainerStyle={[
              styles().carouselContent,
              { paddingRight: Math.max(spacing.md, width - carouselItemLength - spacing.md) },
            ]}
            style={[styles().carousel, { width, marginHorizontal: -spacing.md }]}
          />
          <View style={[styles().pagination, { width: paginationWidth }]}>
            <Animated.View
              style={[
                styles().paginationDash,
                { transform: [{ translateX: carouselIndicatorX }] },
              ]}
            />
          </View>

          {showBanner ? (
            <PromoBanner onInvite={onInvite} onDismiss={() => setShowBanner(false)} />
          ) : null}
          {reward && (
            <View style={{ marginTop: showBanner ? 0 : spacing.sm, marginBottom: spacing.md }}>
              <RewardCard onOpen={() => navigation.navigate("RideStreak")} {...reward} requiredDays={30} rewardAmount={100} claiming={claiming} onClaim={claimReward} />
            </View>
          )}
        </BottomSheetScrollView>
      </BottomSheet>
      {showAllServices ? (
        <AllServicesSheet
          onClose={() => setShowAllServices(false)}
          onSelect={selectAllService}
        />
      ) : null}
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  clear: { backgroundColor: 'transparent' },
  mapViewport: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  mapFill: { flex: 1 },
  sheetBackground: {
    backgroundColor: colors.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26,
  },
  handleContainer: { paddingTop: spacing.sm, paddingBottom: 0 },
  handle: { width: 42, height: 5, borderRadius: 3, backgroundColor: colors.border },
  sheetContent: { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.xl },
  recentCard: {
    borderRadius: radius.card, borderWidth: 1.5, borderColor: colors.border,
    backgroundColor: colors.surface, paddingHorizontal: spacing.sm,
  },
  emptyRecent: {
    minHeight: 74, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: spacing.md,
  },
  emptyText: { marginLeft: spacing.sm, color: colors.muted, fontSize: 13 },
  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, marginBottom: spacing.sm,
  },
  exploreHeader: { marginTop: spacing.lg, paddingTop: spacing.xs },
  sectionTitle: { flex: 1, fontSize: 17, fontWeight: '800', color: colors.ink },
  viewAll: { flexDirection: 'row', alignItems: 'center' },
  viewAllText: { fontSize: 13, fontWeight: '700', color: colors.muted, marginRight: 2 },
  savedPlaces: { flexDirection: 'row', gap: spacing.xs },
  savedPlaceCard: {
    flex: 1, minWidth: 0, minHeight: 96, height: 96, padding: spacing.sm, borderRadius: radius.card,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  savedPlaceIcon: {
    width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.powerLight, marginBottom: spacing.xs, overflow: 'hidden',
  },
  savedPlaceImage: { width: 34, height: 34 },
  addPlaceCard: { borderStyle: 'dashed', backgroundColor: colors.subtleSurface },
  addPlaceIcon: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  savedPlaceTitle: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  savedPlaceAddress: { marginTop: 3, color: colors.muted, fontSize: 10, lineHeight: 13 },
  exploreTiles: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.xs },
  carousel: { width: '100%', overflow: 'visible' },
  carouselContent: {
    flexDirection: 'row', paddingHorizontal: spacing.md, paddingBottom: spacing.xs,
  },
  pagination: {
    alignSelf: 'center', height: 5, borderRadius: 3, marginTop: spacing.sm,
    marginBottom: spacing.sm, backgroundColor: colors.divider, overflow: 'hidden',
  },
  paginationDash: {
    position: 'absolute', top: 0, width: 20, height: 5,
    borderRadius: 3, backgroundColor: colors.ink,
  },
}));
