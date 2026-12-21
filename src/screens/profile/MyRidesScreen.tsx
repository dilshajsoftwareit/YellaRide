import { localizedAlert, LocalizedText as Text, LocalizedPressable as Pressable } from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, FlatList, RefreshControl, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import type { MainTabParamList, RootStackParamList } from '../../navigation/types';
import { getHistory, formatWhen, HISTORY_DAYS, type HistoryItem } from '../../services/history';
import {
  getScheduledRides, cancelScheduledRide, updateScheduledRide, nextPickup, formatPickup, REPEAT_LABEL,
  type Schedule, type ScheduledRide,
} from '../../services/scheduled';
import ScheduleBar from '../../components/ScheduleBar';
import RequestHistorySheet from '../../components/RequestHistorySheet';
import VehicleIllustration from '../../components/VehicleIllustration';
import { formatParcelPickup } from '../../services/parcels';
import { useLanguage } from '../../i18n/LanguageProvider';
import { colors, radius, spacing } from '../../theme/colors';
import PlanFooter, { FOOTER_HEIGHT_RATIO } from '../../components/ui/PlanFooter';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'MyRides'> | {
  navigation: NativeStackNavigationProp<RootStackParamList>;
  route: RouteProp<MainTabParamList, 'My Rides'>;
  isTab: true;
};
type Icon = keyof typeof MaterialCommunityIcons.glyphMap;
type RideTab = 'upcoming' | 'history';

// Soft tinted fills. Light theme keeps the light tints; dark theme uses dark surfaces so the text stays readable.
const dark = () => colors.scheme === 'dark';
const blueSurface = () => (dark() ? colors.powerLight : colors.lightBlueSurface);
const yellowSurface = () => (dark() ? colors.warningSurface : colors.warmYellowSurface);

const isParcelRide = (ride: ScheduledRide) => ride.vehicleName.startsWith('Parcel');

function RideStatus({ status }: { status: HistoryItem['status'] }) {
  const label = status === 'completed' ? 'Completed'
    : status === 'delivered' ? 'Delivered'
      : status === 'cancelled' ? 'Cancelled'
        : status === 'scheduled' ? 'Scheduled'
          : status === 'finding' ? 'Finding a rider'
            : status === 'picked-up' ? 'Picked up'
              : 'On the way';
  const tone = status === 'completed' || status === 'delivered' ? styles().statusDone
    : status === 'cancelled' ? styles().statusCancelled
      : status === 'scheduled' ? styles().statusScheduled
        : styles().statusOngoing;

  return (
    <View style={[styles().status, tone]}>
      <Text style={styles().statusText}>{label}</Text>
    </View>
  );
}

function EmptyState({
  title,
  subtitle,
  action,
  onPress,
  hasPinnedAction = false,
}: {
  title: string;
  subtitle: string;
  action?: string;
  onPress?: () => void;
  hasPinnedAction?: boolean;
}) {
  return (
    <View style={[styles().empty, hasPinnedAction && styles().emptyWithPinnedAction]}>
      <View style={styles().emptyIllustration}>
        <Ionicons name="time-outline" size={64} color={colors.power} />
        <View style={styles().emptyPin}>
          <Ionicons name="location" size={20} color={colors.accent} />
        </View>
      </View>
      <Text style={styles().emptyTitle}>{title}</Text>
      <Text style={styles().emptyText}>{subtitle}</Text>
      {action && onPress ? (
        <Pressable
          style={styles().emptyBtn}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={action}
        >
          <Ionicons name="car-outline" size={20} color={colors.white} />
          <Text style={styles().emptyBtnText}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function SkeletonCards() {
  return (
    <View style={styles().skeletonList} accessibilityLabel="Loading rides">
      {[0, 1, 2].map((item) => (
        <View key={item} style={styles().skeletonCard}>
          <View style={styles().skeletonLineShort} />
          <View style={styles().skeletonLine} />
          <View style={styles().skeletonLine} />
          <View style={styles().skeletonLineShort} />
        </View>
      ))}
    </View>
  );
}

export default function MyRidesScreen(props: Props) {
  const { navigation, route } = props;
  const isTab = 'isTab' in props && props.isTab;
  useAppTheme();
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [now, setNow] = useState(0);
  const [contentOpacity] = useState(() => new Animated.Value(1));
  const upcomingListRef = useRef<FlatList<ScheduledRide>>(null);
  const historyListRef = useRef<FlatList<HistoryItem>>(null);
  const scrollOffsets = useRef<Record<string, number>>({});
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [parcelOnly, setParcelOnly] = useState(route.params?.filter === 'parcel');
  const [tab, setTab] = useState<RideTab>(route.params?.tab ?? 'history');
  const [upcoming, setUpcoming] = useState<ScheduledRide[]>([]);
  const [editing, setEditing] = useState<ScheduledRide | null>(null);
  const [historySheet, setHistorySheet] = useState(false);
  const requestedTab = route.params?.tab;
  const requestedFilter = route.params?.filter;

  const loadRides = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [scheduledRides, history] = await Promise.all([getScheduledRides(), getHistory()]);
      setUpcoming(scheduledRides);
      setItems(history);
      setNow(Date.now());
      setLoadError(false);
    } catch (error) {
      console.warn('Loading My Rides failed:', error);
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    if (requestedTab) setTab(requestedTab);
    if (requestedFilter) setParcelOnly(requestedFilter === 'parcel');
    if (requestedTab || requestedFilter) navigation.setParams({ tab: undefined, filter: undefined });
    void loadRides();
  }, [loadRides, navigation, requestedFilter, requestedTab]));

  const shown = items.filter(
    (item) => item.date >= now - HISTORY_DAYS * 24 * 60 * 60 * 1000
      && (parcelOnly ? item.kind === 'parcel' : item.kind === 'ride')
  );
  const upcomingShown = upcoming.filter((ride) => (parcelOnly ? isParcelRide(ride) : !isParcelRide(ride)));
  const positionKey = `${tab}-${parcelOnly ? 'parcel' : 'rides'}`;

  useEffect(() => {
    contentOpacity.setValue(0);
    const animation = Animated.timing(contentOpacity, {
      toValue: 1,
      duration: 150,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [contentOpacity, parcelOnly, tab]);

  const onRequestOlder = () => setHistorySheet(true);

  const onCancel = (ride: ScheduledRide) => {
    const remove = async () => {
      try {
        await cancelScheduledRide(ride.id);
        await loadRides(true);
      } catch (error) {
        console.warn('Removing the scheduled ride failed:', error);
        localizedAlert('Could not cancel', 'Please try again.');
      }
    };
    localizedAlert(
      'Cancel scheduled ride?',
      ride.repeat === 'once' ? 'This ride will be removed.' : 'All repeats of this ride will be removed.',
      [{ text: 'Keep', style: 'cancel' }, { text: 'Cancel ride', style: 'destructive', onPress: remove }]
    );
  };

  const onSaveEdit = async (schedule: Schedule) => {
    if (!editing) return;
    try {
      await updateScheduledRide(editing.id, schedule);
      await loadRides(true);
      localizedAlert('Ride updated', formatPickup(schedule.at) + ' (' + REPEAT_LABEL[schedule.repeat] + ')');
    } catch (error) {
      console.warn('Updating the scheduled ride failed:', error);
      localizedAlert('Could not update', 'Please try again.');
    }
  };

  const openRideDetails = (id: string) => navigation.navigate('RideDetails', { id });
  const historyFooter = tab === 'history' ? (
    <View style={styles().olderCard}>
      <View style={styles().olderHeading}>
        <View style={styles().olderIcon}>
          <Ionicons name="help-circle-outline" size={25} color={colors.power} />
        </View>
        <Text style={styles().olderText}>Looking for rides older than {HISTORY_DAYS} days?</Text>
      </View>
      <Pressable
        style={styles().olderBtn}
        onPress={onRequestOlder}
        accessibilityRole="button"
        accessibilityLabel="Request Ride History"
      >
        <Text style={styles().olderBtnText}>Request Ride History</Text>
      </Pressable>
    </View>
  ) : undefined;

  const Empty = tab === 'history'
    ? {
        title: parcelOnly ? 'No parcels yet' : 'No rides yet',
        subtitle: parcelOnly ? 'Your parcel deliveries will show here.' : 'Your completed and cancelled rides will show here.',
      }
    : {
        title: parcelOnly ? 'No upcoming parcels' : 'No upcoming rides',
        subtitle: parcelOnly ? 'Parcels you schedule will show here.' : 'Your scheduled rides will show here.',
      };

  const renderUpcoming = ({ item }: { item: ScheduledRide }) => {
    const when = nextPickup(item);
    const passed = when < now;
    const parcel = isParcelRide(item);
    const pickupLabel = parcel
      ? formatParcelPickup(
          { startAt: item.at, endAt: item.at + 30 * 60 * 1000, timeZone: 'local', localDate: '' },
          language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US'
        )
      : formatPickup(when);

    return (
      <View style={styles().rideCard}>
        <View style={styles().cardTop}>
          <Text style={styles().dateText}>{pickupLabel}{passed ? ' · Time passed' : ''}</Text>
          <View style={[styles().status, styles().statusScheduled]}>
            <Text style={styles().statusText}>Scheduled</Text>
          </View>
        </View>
        <Pressable
          style={styles().route}
          onPress={() => openRideDetails(item.id)}
          accessibilityRole="button"
          accessibilityLabel={`Scheduled ${parcel ? 'parcel' : 'ride'} from ${item.pickupName} to ${item.destination.name}, ${pickupLabel}`}
        >
          <View style={styles().routeMarks}>
            <View style={styles().pickupRing} />
            <View style={styles().routeLine} />
            <View style={styles().dropPin} />
          </View>
          <View style={styles().routeCopy}>
            <Text style={styles().routeName} numberOfLines={1} translate={false}>{item.pickupName}</Text>
            <Text style={styles().routeName} numberOfLines={1} translate={false}>{item.destination.name}</Text>
          </View>
        </Pressable>
        <View style={styles().cardDivider} />
        <View style={styles().cardBottom}>
          <View style={styles().vehicle}>
            <View style={styles().vehicleIcon}>
              {item.vehicleIcon === 'rickshaw' ? (
                <VehicleIllustration
                  name={item.vehicleName === 'Shared Auto' ? 'shared-auto' : 'auto'}
                  size={28}
                  accessibilityLabel={item.vehicleName}
                />
              ) : (
                <MaterialCommunityIcons name={item.vehicleIcon as Icon} size={22} color={colors.power} />
              )}
            </View>
            <Text style={styles().vehicleName} numberOfLines={1} translate={false}>{item.vehicleName}</Text>
            <Text style={styles().fare}>₹{item.fare}{item.vehicleName === 'Shared Auto' ? '' : ' est.'}</Text>
          </View>
        </View>
        <View style={styles().actions}>
          {item.vehicleName !== 'Shared Auto' && !item.vehicleName.startsWith('Intercity') && !parcel ? (
            <Pressable
              style={[styles().actionButton, styles().editAction]}
              onPress={() => setEditing(item)}
              accessibilityRole="button"
              accessibilityLabel="Edit scheduled ride"
            >
              <Text style={styles().editLink}>Edit</Text>
            </Pressable>
          ) : null}
          <Pressable
            style={[styles().actionButton, styles().cancelAction]}
            onPress={() => onCancel(item)}
            accessibilityRole="button"
            accessibilityLabel={passed ? 'Remove scheduled ride' : 'Cancel scheduled ride'}
          >
            <Text style={styles().cancelLink}>{passed ? 'Remove' : 'Cancel'}</Text>
          </Pressable>
          <Pressable
            style={[styles().actionButton, styles().detailsAction]}
            onPress={() => openRideDetails(item.id)}
            accessibilityRole="button"
            accessibilityLabel="View ride details"
          >
            <Text style={styles().detailsText}>Details</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  const renderHistory = ({ item }: { item: HistoryItem }) => {
    const status = item.status;
    const title = `${item.kind === 'parcel' ? 'Parcel' : 'Ride'}: ${status === 'completed'
      ? 'Completed'
      : status === 'delivered'
        ? 'Delivered'
        : status === 'cancelled'
          ? 'Cancelled'
          : status === 'scheduled'
            ? 'Scheduled'
            : status === 'finding'
              ? 'Finding a rider'
              : status === 'picked-up'
                ? 'Picked up'
                : 'On the way'}`;
    return (
      <Pressable
        style={styles().rideCard}
        onPress={() => openRideDetails(item.id)}
        accessibilityRole="button"
        accessibilityLabel={`${title}, from ${item.pickupName} to ${item.dropName}, fare ₹${item.fare}`}
      >
        <View style={styles().cardTop}>
          <Text style={styles().dateText} numberOfLines={1}>{item.scheduledPickup
            ? formatParcelPickup(item.scheduledPickup, language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US')
            : formatWhen(item.date)}</Text>
          <RideStatus status={status} />
        </View>
        <View style={styles().route}>
          <View style={styles().routeMarks}>
            <View style={styles().pickupRing} />
            <View style={styles().routeLine} />
            <View style={styles().dropPin} />
          </View>
          <View style={styles().routeCopy}>
            <Text style={styles().routeName} numberOfLines={1} translate={false}>{item.pickupName}</Text>
            <Text style={styles().routeName} numberOfLines={1} translate={false}>{item.dropName}</Text>
          </View>
        </View>
        <View style={styles().cardDivider} />
        <View style={styles().cardBottom}>
          <View style={styles().vehicle}>
            <View style={styles().vehicleIcon}>
              {item.icon === 'rickshaw' ? (
                <VehicleIllustration
                  name={item.title.includes('Shared Auto') ? 'shared-auto' : 'auto'}
                  size={28}
                  accessibilityLabel={item.title}
                />
              ) : (
                <MaterialCommunityIcons name={item.icon as Icon} size={22} color={colors.power} />
              )}
            </View>
            <Text style={styles().vehicleName} numberOfLines={1}>{item.kind === 'parcel' ? 'Parcel' : item.title}</Text>
          </View>
          <Text style={styles().fare}>₹{item.fare}</Text>
        </View>
      </Pressable>
    );
  };

  const emptyComponent = (
    <EmptyState
      title={Empty.title}
      subtitle={Empty.subtitle}
      hasPinnedAction={tab === 'upcoming'}
    />
  );

  const { width: screenWidth } = useWindowDimensions();
  const footerH = Math.round(screenWidth * FOOTER_HEIGHT_RATIO);

  return (
    <View style={styles().container}>
      <LinearGradient
        pointerEvents="none"
        colors={colors.scheme === 'dark' ? ['rgba(14,18,27,0.96)', 'rgba(14,18,27,0)'] : ['rgba(255,255,255,0.96)', 'rgba(255,255,255,0)']}
        style={[styles().statusScrim, { height: insets.top + 16 }]}
      />
      <View style={[styles().header, { paddingTop: insets.top + spacing.md }]}>
        {!isTab ? (
          <Pressable
            style={styles().back}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={23} color={colors.ink} />
          </Pressable>
        ) : null}
        <View style={styles().headerCopy}>
          <Text style={styles().headerTitle}>My Rides</Text>
          <Text style={styles().headerSubtitle}>Your trips and parcel deliveries</Text>
        </View>
        <Pressable
          style={styles().support}
          onPress={() => navigation.navigate('Help')}
          accessibilityRole="button"
          accessibilityLabel="Contact support"
        >
          <Ionicons name="help-circle-outline" size={23} color={colors.ink} />
        </Pressable>
      </View>

      <View style={styles().tabs}>
        {(['upcoming', 'history'] as const).map((value) => (
          <Pressable
            key={value}
            style={[styles().tab, tab === value && styles().tabOn]}
            onPress={() => setTab(value)}
            accessibilityRole="tab"
            accessibilityLabel={value === 'upcoming' ? 'Upcoming rides' : 'Ride history'}
            accessibilityState={{ selected: tab === value }}
          >
            <Text style={[styles().tabText, tab === value && styles().tabTextOn]}>
              {value === 'upcoming' ? 'Upcoming' : 'History'}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles().chipRow}>
        {(['rides', 'parcel'] as const).map((filter) => {
          const selected = filter === 'parcel' ? parcelOnly : !parcelOnly;
          const label = filter === 'parcel' ? 'Parcel' : 'Rides';
          return (
            <Pressable
              key={filter}
              style={[styles().chip, selected && styles().chipOn]}
              onPress={() => setParcelOnly(filter === 'parcel')}
              accessibilityRole="button"
              accessibilityLabel={`${label} filter`}
              accessibilityState={{ selected }}
            >
              <Text style={[styles().chipText, selected && styles().chipTextOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Animated.View style={[styles().listStage, { opacity: contentOpacity }]}>
      {loading ? (
        <FlatList
          data={[]}
          renderItem={() => null}
          ListEmptyComponent={<SkeletonCards />}
          contentContainerStyle={styles().listContent}
          showsVerticalScrollIndicator={false}
        />
      ) : loadError ? (
        <EmptyState
          title="Could not load rides"
          subtitle="Check your connection and try again."
          action="Try again"
          onPress={() => void loadRides()}
        />
      ) : tab === 'upcoming' ? (
        <FlatList
          ref={upcomingListRef}
          key={positionKey}
          data={upcomingShown}
          keyExtractor={(ride) => ride.id}
          renderItem={renderUpcoming}
          onScroll={(event) => {
            scrollOffsets.current[positionKey] = event.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={16}
          onContentSizeChange={() => upcomingListRef.current?.scrollToOffset({
            offset: scrollOffsets.current[positionKey] ?? 0,
            animated: false,
          })}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadRides(true)} tintColor={colors.power} />}
          contentContainerStyle={[
            styles().listContent,
            styles().upcomingListContent,
            !upcomingShown.length && styles().emptyList,
          ]}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={upcomingShown.length > 0 ? (
            <Text style={styles().note}>Saved on this phone only. No driver is booked yet.</Text>
          ) : undefined}
          ListEmptyComponent={emptyComponent}
          ListFooterComponent={historyFooter}
        />
      ) : (
        <FlatList
          ref={historyListRef}
          key={positionKey}
          data={shown}
          keyExtractor={(item) => item.id}
          renderItem={renderHistory}
          onScroll={(event) => {
            scrollOffsets.current[positionKey] = event.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={16}
          onContentSizeChange={() => historyListRef.current?.scrollToOffset({
            offset: scrollOffsets.current[positionKey] ?? 0,
            animated: false,
          })}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadRides(true)} tintColor={colors.power} />}
          contentContainerStyle={[styles().listContent, !shown.length && styles().emptyList]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={emptyComponent}
          ListFooterComponent={historyFooter}
        />
      )}
      </Animated.View>

      <PlanFooter />

      {tab === 'upcoming' && !loading && !loadError ? (
        <Pressable
          style={[
            styles().scheduleBtn,
            { bottom: footerH + (isTab ? spacing.md : insets.bottom + spacing.md) },
          ]}
          onPress={() => (parcelOnly ? navigation.navigate('ParcelBooking') : navigation.navigate('Search', { later: true }))}
          accessibilityRole="button"
          accessibilityLabel={parcelOnly ? 'Schedule a parcel' : 'Schedule a ride'}
        >
          <Text style={styles().scheduleBtnText}>{parcelOnly ? 'Schedule a parcel' : 'Schedule a ride'}</Text>
        </Pressable>
      ) : null}

      <RequestHistorySheet
        visible={historySheet}
        onClose={() => setHistorySheet(false)}
      />

      {editing ? (
        <ScheduleBar
          later={false}
          value={{ at: nextPickup(editing), repeat: editing.repeat }}
          open
          onOpen={() => {}}
          onClose={() => setEditing(null)}
          onChange={onSaveEdit}
        />
      ) : null}
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  listStage: { flex: 1 },
  statusScrim: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md,
    paddingBottom: spacing.md, minHeight: 112,
  },
  headerCopy: { flex: 1 },
  headerTitle: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: colors.ink },
  headerSubtitle: { marginTop: 2, fontSize: 13, lineHeight: 18, color: colors.muted },
  back: { width: 44, height: 48, justifyContent: 'center', marginRight: spacing.xs },
  support: {
    width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    elevation: 3, shadowColor: '#0F1A3A', shadowOpacity: 0.08, shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  tabs: {
    flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border,
    marginHorizontal: spacing.md,
  },
  tab: {
    flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center',
    borderBottomWidth: 3, borderBottomColor: 'transparent',
  },
  tabOn: { borderBottomColor: colors.power },
  tabText: { fontSize: 15, fontWeight: '700', color: colors.muted },
  tabTextOn: { color: colors.power },
  chipRow: {
    flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md,
    paddingTop: spacing.md, paddingBottom: spacing.sm,
  },
  chip: {
    minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  chipOn: { borderColor: colors.power, backgroundColor: blueSurface() },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.muted },
  chipTextOn: { color: colors.power, fontWeight: '800' },
  listContent: { flexGrow: 1, paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.lg },
  upcomingListContent: { paddingBottom: 52 + spacing.xl + spacing.md },
  emptyList: { flexGrow: 1 },
  note: { color: colors.muted, fontSize: 13, marginBottom: spacing.sm },
  rideCard: {
    padding: spacing.md, marginBottom: spacing.sm, borderRadius: radius.card,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  dateText: { flex: 1, color: colors.muted, fontSize: 12, lineHeight: 16 },
  status: { minHeight: 26, paddingHorizontal: 10, borderRadius: radius.pill, justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  statusDone: { backgroundColor: colors.successSurface },
  statusCancelled: { backgroundColor: colors.dangerSurface },
  statusScheduled: { backgroundColor: blueSurface() },
  statusOngoing: { backgroundColor: yellowSurface() },
  statusText: { color: colors.ink, fontSize: 11, fontWeight: '700' },
  route: { flexDirection: 'row', alignItems: 'stretch', marginTop: spacing.md, minHeight: 62 },
  routeMarks: { width: 22, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 5 },
  pickupRing: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colors.power, backgroundColor: colors.surface, zIndex: 1 },
  routeLine: { position: 'absolute', top: 14, bottom: 14, width: 1, borderLeftWidth: 1, borderStyle: 'dashed', borderColor: colors.border },
  dropPin: { width: 11, height: 11, borderRadius: 6, backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.white, zIndex: 1 },
  routeCopy: { flex: 1, justifyContent: 'space-between', marginLeft: spacing.xs },
  routeName: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: '700' },
  cardDivider: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.border, marginVertical: spacing.sm },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  vehicle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  vehicleIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: blueSurface() },
  vehicleName: { flex: 1, color: colors.ink, fontSize: 13, fontWeight: '700' },
  fare: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.xs, marginTop: spacing.sm },
  actionButton: { minHeight: 38, minWidth: 74, paddingHorizontal: spacing.sm, borderWidth: 1, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  editAction: { borderColor: colors.power },
  cancelAction: { borderColor: colors.danger },
  detailsAction: { borderColor: colors.power },
  editLink: { color: colors.power, fontSize: 12, fontWeight: '700' },
  cancelLink: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  detailsText: { color: colors.power, fontSize: 12, fontWeight: '700' },
  empty: { flexGrow: 1, minHeight: 330, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  emptyWithPinnedAction: { paddingBottom: spacing.lg },
  emptyIllustration: {
    width: 148, height: 148, borderRadius: 74, alignItems: 'center', justifyContent: 'center',
    backgroundColor: blueSurface(), marginBottom: spacing.md,
  },
  emptyPin: {
    position: 'absolute', right: 22, top: 23, width: 38, height: 38, borderRadius: 19,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
  },
  emptyTitle: { marginTop: spacing.xs, color: colors.ink, fontSize: 20, lineHeight: 26, fontWeight: '800', textAlign: 'center' },
  emptyText: { marginTop: spacing.xs, maxWidth: 300, color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  emptyBtn: {
    width: '100%', maxWidth: 420, minHeight: 52, flexDirection: 'row', gap: spacing.sm,
    alignItems: 'center', justifyContent: 'center', marginTop: spacing.lg,
    backgroundColor: colors.power, borderRadius: radius.pill,
  },
  emptyBtnText: { color: colors.white, fontSize: 15, fontWeight: '800' },
  olderCard: {
    marginTop: spacing.lg, padding: spacing.md, borderRadius: radius.card,
    backgroundColor: colors.subtleSurface, borderWidth: 1, borderColor: colors.border,
  },
  olderHeading: { flexDirection: 'row', alignItems: 'center' },
  olderIcon: {
    width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    backgroundColor: blueSurface(), marginRight: spacing.sm,
  },
  olderText: { flex: 1, color: colors.ink, fontSize: 15, lineHeight: 20, fontWeight: '800' },
  olderBtn: {
    minHeight: 52, marginTop: spacing.md, borderRadius: radius.pill, borderWidth: 1.5,
    borderColor: colors.power, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface,
  },
  olderBtnText: { color: colors.power, fontSize: 14, fontWeight: '800' },
  scheduleBtn: {
    position: 'absolute', left: spacing.md, right: spacing.md, minHeight: 52, borderRadius: radius.pill,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.power, zIndex: 4, elevation: 4,
  },
  scheduleBtnText: { color: colors.white, fontSize: 15, fontWeight: '800' },
  skeletonList: { gap: spacing.sm },
  skeletonCard: {
    minHeight: 164, padding: spacing.md, borderRadius: radius.card,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.subtleSurface,
  },
  skeletonLine: { height: 12, borderRadius: 6, backgroundColor: colors.border, marginTop: spacing.md },
  skeletonLineShort: { width: '46%', height: 12, borderRadius: 6, backgroundColor: colors.border, marginTop: spacing.xs },
}));