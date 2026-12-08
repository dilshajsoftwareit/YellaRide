import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useState } from 'react';
import { View, StyleSheet, ScrollView, Share } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import ServiceTile from '../../components/ServiceTile';
import { allPlaces, recentPlaces, type Place } from '../../data/places';
import { getService, type Service } from '../../data/services';
import { openService, SEARCH_ROUTE } from '../../utils/openService';
import { useUnreadCount } from '../../services/notifications';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import { useAppTheme } from '../../theme/ThemeProvider';
import { translateCurrent } from '../../i18n/LanguageProvider';

// Popular places in Visakhapatnam (ids come from data/places.ts)
const POPULAR = [
  { label: 'Vizag RTC', icon: 'bus' as const, placeId: '17' }, // Dwaraka Bus Station
  { label: 'Vizag Railway Station', icon: 'train' as const, placeId: '2' },
];

const PARCEL = getService('parcel');
const AUTO = getService('auto');
const BIKE = getService('bike');
const SCHEDULE_ID = 'schedule-ride';

export default function HomeScreen() {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const unread = useUnreadCount();
  const [favourites, setFavourites] = useState<string[]>([]);
  const [showBanner, setShowBanner] = useState(true);

  // The Schedule a ride card lives only on Home, so it is not added to the shared services list.
  const scheduleService: Service = {
    id: SCHEDULE_ID,
    name: 'Schedule a ride',
    icon: 'calendar-clock',
    tint: colors.power,
    kind: 'ride',
    available: true,
  };
  const exploreTiles: Service[] = [PARCEL, scheduleService, AUTO, BIKE];

  const openSearch = () => navigation.navigate(SEARCH_ROUTE);
  const openSchedule = () => navigation.navigate(SEARCH_ROUTE, { later: true });
  const goTo = (place: Place) => navigation.navigate('RideSelection', { destination: place });

  const onExplore = (s: Service) => {
    if (s.id === SCHEDULE_ID) openSchedule();
    else openService(navigation, s);
  };

  const toggleFav = (id: string) =>
    setFavourites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));

  const onPopular = (placeId: string) => {
    const place = allPlaces.find((p) => p.id === placeId);
    if (place) goTo(place);
  };

  const onInvite = () =>
    Share.share({ message: translateCurrent('Safe rides. Fair fares.') });

  return (
    <View style={[styles().container, { paddingTop: insets.top + 8 }]}>
      {/* Search pill and notifications bell */}
      <View style={styles().topRow}>
        <View style={styles().searchPill}>
          <Pressable style={styles().searchMain} onPress={openSearch}>
            <Ionicons name="search" size={22} color={colors.ink} />
            <Text style={styles().searchText}>Where are you going?</Text>
          </Pressable>
          <Pressable style={styles().later} onPress={openSchedule}>
            <Ionicons name="calendar-outline" size={18} color={colors.power} />
            <Text style={styles().laterText}>Later</Text>
          </Pressable>
        </View>
        <Pressable
          style={styles().bell}
          onPress={() => navigation.navigate('Notifications')}
          accessibilityRole="button"
          accessibilityLabel={unread > 0 ? 'Notifications, ' + unread + ' unread' : 'Notifications'}
        >
          <Ionicons name="notifications-outline" size={24} color={colors.ink} />
          {unread > 0 && (
            <View style={styles().badge}>
              <Text style={styles().badgeText} translate={false}>{unread > 9 ? '9+' : String(unread)}</Text>
            </View>
          )}
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles().content}>
        {/* Recent places */}
        <View style={styles().recentCard}>
          {recentPlaces.slice(0, 2).map((p, index) => {
            const fav = favourites.includes(p.id);
            return (
              <Pressable
                key={p.id}
                style={[styles().recentRow, index > 0 && styles().recentDivider]}
                onPress={() => goTo(p)}
              >
                <View style={styles().recentIcon}>
                  <Ionicons name="time-outline" size={22} color={colors.muted} />
                </View>
                <View style={styles().recentText}>
                  <Text style={styles().recentName} numberOfLines={1} translate={false}>{p.name}</Text>
                  <Text style={styles().recentAddr} numberOfLines={1} translate={false}>{p.address}</Text>
                </View>
                <Pressable hitSlop={12} onPress={() => toggleFav(p.id)}>
                  <Ionicons
                    name={fav ? 'heart' : 'heart-outline'}
                    size={24}
                    color={fav ? colors.danger : colors.muted}
                  />
                </Pressable>
              </Pressable>
            );
          })}
        </View>

        {/* Popular places */}
        <Text style={styles().section}>Popular Places</Text>
        <View style={styles().popularRow}>
          {POPULAR.map((p) => (
            <Pressable key={p.placeId} style={styles().popularCard} onPress={() => onPopular(p.placeId)}>
              <View style={styles().popularHead}>
                <Text style={styles().popularTitle}>{p.label}</Text>
                <Ionicons name="chevron-forward" size={24} color={colors.power} />
              </View>
              <View style={styles().popularArt}>
                <Ionicons name={p.icon} size={64} color={colors.power} />
              </View>
            </Pressable>
          ))}
        </View>

        {/* Explore: two cards per row */}
        <Text style={styles().section}>Explore</Text>
        <View style={styles().exploreRow}>
          {exploreTiles.map((s) => (
            <ServiceTile key={s.id} service={s} width="50%" onPress={() => onExplore(s)} />
          ))}
        </View>

        {/* Referral banner */}
        {showBanner && (
          <View style={styles().banner}>
            <View style={{ flex: 1 }}>
              <Text style={styles().bannerTitle}>Invite friends, earn {'\u20B9'}50</Text>
              <Text style={styles().bannerSub}>Share YellaRide with people you know</Text>
              <Pressable style={styles().bannerBtn} onPress={onInvite}>
                <Text style={styles().bannerBtnText}>Invite now</Text>
              </Pressable>
            </View>
            <Ionicons name="gift" size={64} color={colors.power} />
            <Pressable style={styles().bannerClose} hitSlop={10} onPress={() => setShowBanner(false)}>
              <Ionicons name="close" size={16} color="#FFFFFF" />
            </Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.md,
  },
  searchPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
    borderRadius: 32,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    elevation: 4,
  },
  searchMain: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 14, minHeight: 48 },
  searchText: { marginLeft: 10, fontSize: 16, fontWeight: '700', color: colors.ink },
  later: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.powerLight,
    borderRadius: 24,
    paddingHorizontal: 16,
    minHeight: 44,
  },
  laterText: { marginLeft: 6, fontSize: 14, fontWeight: '800', color: colors.ink },
  bell: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginLeft: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    elevation: 4,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.danger,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  badgeText: { color: colors.white, fontSize: 11, fontWeight: '800' },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  recentCard: {
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
  },
  recentRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  recentDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  recentIcon: { width: 40, alignItems: 'center' },
  recentText: { flex: 1, marginHorizontal: spacing.sm },
  recentName: { fontSize: 16, fontWeight: '700', color: colors.ink },
  recentAddr: { fontSize: 13, color: colors.muted, marginTop: 2 },
  section: { fontSize: 18, fontWeight: '700', color: colors.muted, marginTop: spacing.lg, marginBottom: spacing.sm },
  popularRow: { flexDirection: 'row', justifyContent: 'space-between' },
  popularCard: {
    width: '48.5%',
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.sm,
    backgroundColor: colors.surface,
  },
  popularHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm, minHeight: 44 },
  popularTitle: { fontSize: 15, fontWeight: '800', color: colors.ink, flex: 1 },
  popularArt: {
    height: 110,
    borderRadius: 12,
    backgroundColor: colors.powerLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exploreRow: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  banner: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.powerLight,
  },
  bannerTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  bannerSub: { fontSize: 12, color: colors.muted, marginTop: 4 },
  bannerBtn: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    backgroundColor: colors.power,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  bannerBtnText: { fontSize: 13, fontWeight: '800', color: colors.white },
  bannerClose: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
}));