import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useState } from 'react';
import { View, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getHistory, formatWhen, HISTORY_DAYS, type HistoryItem } from '../../services/history';
import {
  getScheduledRides, cancelScheduledRide, updateScheduledRide, nextPickup, formatPickup, REPEAT_LABEL,
  type Schedule, type ScheduledRide,
} from '../../services/scheduled';
import ScheduleBar from '../../components/ScheduleBar';
import { formatParcelPickup } from '../../services/parcels';
import { useLanguage } from '../../i18n/LanguageProvider';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'MyRides'>;
type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

// A scheduled parcel is saved with a vehicle name that starts with "Parcel".
const isParcelRide = (r: ScheduledRide) => r.vehicleName.startsWith('Parcel');

export default function MyRidesScreen({ navigation, route }: Props) {
  useAppTheme();
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<HistoryItem[]>([]);
  // One Parcel filter for both tabs: off = rides, on = parcels.
  const [parcelOnly, setParcelOnly] = useState(route.params?.filter === 'parcel');
  const [tab, setTab] = useState<'upcoming' | 'history'>(route.params?.tab ?? 'history');
  const [upcoming, setUpcoming] = useState<ScheduledRide[]>([]);
  const [editing, setEditing] = useState<ScheduledRide | null>(null);
  const requestedTab = route.params?.tab;
  const requestedFilter = route.params?.filter;

  // Reload every time the screen opens, so new rides and parcels show straight away.
  useFocusEffect(
    useCallback(() => {
      if (requestedTab) setTab(requestedTab);
      if (requestedFilter === 'parcel') setParcelOnly(true);
      if (requestedTab || requestedFilter) navigation.setParams({ tab: undefined, filter: undefined });
      getScheduledRides().then(setUpcoming);
      getHistory().then((list) => {
        setItems(list);
        setLoading(false);
      });
    }, [navigation, requestedTab, requestedFilter])
  );

  const cutoff = Date.now() - HISTORY_DAYS * 24 * 60 * 60 * 1000;
  const shown = items.filter(
    (i) => i.date >= cutoff && (parcelOnly ? i.kind === 'parcel' : i.kind === 'ride')
  );
  const upcomingShown = upcoming.filter((r) => (parcelOnly ? isParcelRide(r) : !isParcelRide(r)));

  const onRequestOlder = () =>
    localizedAlert(
      'Request Ride History',
      'Rides older than ' + HISTORY_DAYS + ' days will be sent to your email. This is added with the backend.'
    );

  const onCancel = (r: ScheduledRide) => {
    const remove = async () => {
      try {
        await cancelScheduledRide(r.id);
        setUpcoming(await getScheduledRides());
      } catch (e) {
        localizedAlert('Could not cancel', 'Please try again.');
      }
    };
    localizedAlert(
      'Cancel scheduled ride?',
      r.repeat === 'once' ? 'This ride will be removed.' : 'All repeats of this ride will be removed.',
      [{ text: 'Keep', style: 'cancel' }, { text: 'Cancel ride', style: 'destructive', onPress: remove }]
    );
  };

  // Only the date, time and repeat can be changed.
  const onSaveEdit = async (schedule: Schedule) => {
    if (!editing) return;
    try {
      await updateScheduledRide(editing.id, schedule);
      setUpcoming(await getScheduledRides());
      localizedAlert('Ride updated', formatPickup(schedule.at) + ' (' + REPEAT_LABEL[schedule.repeat] + ')');
    } catch (e) {
      localizedAlert('Could not update', 'Please try again.');
    }
  };

  if (loading) {
    return (
      <View style={[styles().center, { paddingTop: insets.top }]}>
        <ActivityIndicator color={colors.power} size="large" />
      </View>
    );
  }

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>My Rides</Text>
      </View>

      <View style={styles().tabs}>
        {(['upcoming', 'history'] as const).map((t) => (
          <Pressable key={t} style={[styles().tab, tab === t && styles().tabOn]} onPress={() => setTab(t)} accessibilityRole="tab" accessibilityState={{ selected: tab === t }}>
            <Text style={[styles().tabText, tab === t && styles().tabTextOn]}>
              {t === 'upcoming' ? 'Upcoming' : 'History'}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Same Parcel filter for Upcoming and History. */}
      <View style={styles().chipRow}>
        <Pressable
          style={[styles().chip, parcelOnly && styles().chipOn]}
          onPress={() => setParcelOnly(!parcelOnly)}
          accessibilityRole="button"
          accessibilityState={{ selected: parcelOnly }}
        >
          <Text style={[styles().chipText, parcelOnly && styles().chipTextOn]}>Parcel</Text>
        </Pressable>
      </View>

      {tab === 'upcoming' ? (
        <>
          <FlatList
            data={upcomingShown}
            keyExtractor={(r) => r.id}
            contentContainerStyle={{ paddingBottom: spacing.lg }}
            ListHeaderComponent={
              upcomingShown.length > 0 ? (
                <Text style={styles().note}>Saved on this phone only. No driver is booked yet.</Text>
              ) : undefined
            }
            ListEmptyComponent={
              <View style={styles().empty}>
                <Ionicons name="calendar-outline" size={56} color={colors.muted} />
                <Text style={styles().emptyTitle}>{parcelOnly ? 'No upcoming parcels' : 'No upcoming rides'}</Text>
                <Text style={styles().emptyText}>
                  {parcelOnly ? 'Parcels you schedule will show here.' : 'Rides you schedule will show here.'}
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const when = nextPickup(item);
              const passed = when < Date.now();
              const isParcel = isParcelRide(item);
              // A scheduled parcel is a 30-minute pickup window starting at item.at.
              const pickupLabel = isParcel
                ? formatParcelPickup(
                    { startAt: item.at, endAt: item.at + 30 * 60 * 1000, timeZone: 'local', localDate: '' },
                    language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US'
                  )
                : formatPickup(when);
              return (
                <View style={styles().row}>
                  <View style={styles().rowIcon}>
                    <MaterialCommunityIcons name={item.vehicleIcon as Icon} size={34} color={colors.ink} />
                  </View>
                  <Pressable style={styles().rowText} onPress={() => navigation.navigate('RideDetails', { id: item.id })} accessibilityRole="button" accessibilityLabel={`${isParcel ? 'Scheduled parcel' : 'Scheduled ride'} from ${item.pickupName} to ${item.destination.name}, ${pickupLabel}`}>
                    <Text style={styles().rowName} numberOfLines={1} translate={false}>{item.destination.name}</Text>
                    <Text style={styles().rowSub} numberOfLines={1} translate={false}>From {item.pickupName}</Text>
                    <Text style={[styles().rowSub, passed && styles().cancelled]}>{isParcel ? 'Pickup ' : ''}{pickupLabel}{passed ? ' • Time passed' : ''}</Text>
                    <Text style={styles().rowSub}>{item.vehicleName} • ₹{item.fare}{item.vehicleName === 'Shared Auto' ? '' : ' est.'} • Scheduled</Text>
                  </Pressable>
                  <View style={styles().rowActions}>
                    {/* Shared Auto, Intercity and Parcel have their own time rules, so they are cancelled and booked again. */}
                    {item.vehicleName !== 'Shared Auto' && !item.vehicleName.startsWith('Intercity') && !isParcel && (
                      <Pressable style={styles().rowAction} onPress={() => setEditing(item)}>
                        <Text style={styles().editLink}>Edit</Text>
                      </Pressable>
                    )}
                    <Pressable style={styles().rowAction} onPress={() => onCancel(item)}>
                      <Text style={styles().cancelLink}>{passed ? 'Remove' : 'Cancel'}</Text>
                    </Pressable>
                  </View>
                </View>
              );
            }}
          />
          <View style={[styles().footer, { paddingBottom: insets.bottom + 12 }]}>
            <Pressable
              style={styles().scheduleBtn}
              onPress={() => (parcelOnly ? navigation.navigate('ParcelBooking') : navigation.navigate('Search', { later: true }))}
            >
              <Text style={styles().emptyBtnText}>{parcelOnly ? 'Schedule a parcel' : 'Schedule a ride'}</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <FlatList
            data={shown}
            keyExtractor={(i) => i.id}
            contentContainerStyle={{ paddingBottom: 220 }}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles().empty}>
                <Ionicons name="time-outline" size={56} color={colors.muted} />
                <Text style={styles().emptyTitle}>{parcelOnly ? 'No parcels yet' : 'No rides yet'}</Text>
                <Text style={styles().emptyText}>
                  {parcelOnly ? 'Your parcel deliveries will show here.' : 'Your completed and cancelled rides will show here.'}
                </Text>
                <Pressable
                  style={styles().emptyBtn}
                  onPress={() => navigation.navigate(parcelOnly ? 'ParcelBooking' : 'Search')}
                >
                  <Text style={styles().emptyBtnText}>{parcelOnly ? 'Send a parcel' : 'Book a ride'}</Text>
                </Pressable>
              </View>
            }
            renderItem={({ item }) => (
              <Pressable
                style={styles().row}
                onPress={() => navigation.navigate('RideDetails', { id: item.id })}
              >
                <View style={styles().rowIcon}>
                  <MaterialCommunityIcons name={item.icon as Icon} size={34} color={colors.ink} />
                </View>
                <View style={styles().rowText}>
                  <Text style={styles().rowName} numberOfLines={1}>{item.dropName}</Text>
                  <Text style={styles().rowSub}>{item.scheduledPickup
                    ? formatParcelPickup(item.scheduledPickup, language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US')
                    : formatWhen(item.date)}</Text>
                  <Text style={styles().rowSub}>
                    {'\u20B9'}{item.fare} {'\u2022 '}
                    <Text style={item.status === 'cancelled' ? styles().cancelled : undefined}>
                      {item.status === 'completed' ? 'Completed' : item.status === 'delivered' ? 'Delivered' : item.status === 'cancelled' ? 'Cancelled' : item.status === 'scheduled' ? 'Scheduled' : item.status === 'finding' ? 'Finding a rider' : item.status === 'picked-up' ? 'Picked up' : 'On the way'}
                    </Text>
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={22} color={colors.ink} />
              </Pressable>
            )}
          />

          <View style={[styles().older, { paddingBottom: insets.bottom + 12 }]}>
            <View style={styles().olderTop}>
              <Ionicons name="help-circle-outline" size={28} color={colors.ink} />
              <Text style={styles().olderText}>Looking for rides older than {HISTORY_DAYS} days?</Text>
            </View>
            <Pressable style={styles().olderBtn} onPress={onRequestOlder}>
              <Text style={styles().olderBtnText}>Request Ride History</Text>
            </Pressable>
          </View>
        </>
      )}

      {/* The same time picker as booking. Only its popup is shown here. */}
      <ScheduleBar
        later={false}
        value={editing ? { at: nextPickup(editing), repeat: editing.repeat } : null}
        open={editing !== null}
        onOpen={() => {}}
        onClose={() => setEditing(null)}
        onChange={onSaveEdit}
      />
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { fontSize: 26, fontWeight: '800', color: colors.ink, marginLeft: 6 },
  chipRow: { flexDirection: 'row', paddingHorizontal: spacing.md, marginVertical: spacing.sm },
  chip: {
    minHeight: 44, paddingHorizontal: spacing.lg, borderRadius: 22, borderWidth: 1.5,
    borderColor: colors.border, backgroundColor: colors.background, justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.power, borderColor: colors.power },
  chipText: { fontSize: 16, fontWeight: '600', color: colors.muted },
  chipTextOn: { color: colors.white },
  row: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, paddingHorizontal: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  rowIcon: { width: 56, alignItems: 'center' },
  rowText: { flex: 1, marginHorizontal: spacing.sm },
  rowName: { fontSize: 18, fontWeight: '800', color: colors.ink },
  rowSub: { fontSize: 16, color: colors.muted, marginTop: 2 },
  cancelled: { color: colors.danger },
  empty: { alignItems: 'center', paddingTop: spacing.xl * 2, paddingHorizontal: spacing.lg },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: spacing.md },
  emptyText: { fontSize: 14, color: colors.muted, marginTop: 6, textAlign: 'center' },
  emptyBtn: {
    marginTop: spacing.lg, backgroundColor: colors.power, borderRadius: 24,
    paddingVertical: 14, paddingHorizontal: spacing.xl,
  },
  emptyBtnText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  older: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.surface,
    borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: spacing.md,
    paddingTop: spacing.lg, elevation: 14,
  },
  olderTop: { flexDirection: 'row', alignItems: 'center' },
  olderText: { flex: 1, marginLeft: spacing.sm, fontSize: 19, fontWeight: '800', color: colors.ink },
  olderBtn: {
    alignSelf: 'flex-end', marginTop: spacing.lg, minHeight: 52, paddingHorizontal: spacing.lg,
    borderRadius: 26, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center',
  },
  olderBtnText: { fontSize: 16, fontWeight: '700', color: colors.ink },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 14, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.power },
  tabText: { fontSize: 16, fontWeight: '700', color: colors.muted },
  tabTextOn: { color: colors.power },
  note: { fontSize: 13, color: colors.muted, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  rowActions: { alignItems: 'flex-end' },
  rowAction: { minHeight: 40, minWidth: 56, alignItems: 'flex-end', justifyContent: 'center' },
  editLink: { fontSize: 14, fontWeight: '700', color: colors.power },
  cancelLink: { fontSize: 14, fontWeight: '700', color: colors.danger },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  scheduleBtn: { alignItems: 'center', backgroundColor: colors.power, borderRadius: 26, paddingVertical: 16 },
}));