import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  LayoutAnimation,
  Platform,
  ScrollView,
  StyleSheet,
  UIManager,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { flushDueReminders } from '../../services/reminders';
import {
  clearNotifications,
  ensureSeeded,
  getNotifications,
  markAllRead,
  markRead as saveRead,
  removeNotification,
  subscribeNotifications,
  type AppNotification,
} from '../../services/notifications';
import { useAppTheme } from '../../theme/ThemeProvider';
import { colors, notificationGiftColor, radius, spacing, type NotificationPalette } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

// Soft tinted backgrounds. The light tints stay as they are in light theme; dark theme uses the dark surfaces.
const yellowSurface = () => (colors.scheme === 'dark' ? colors.warningSurface : colors.warmYellowSurface);
const mintSurface = () => (colors.scheme === 'dark' ? colors.successSurface : colors.mintSurface);

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;
type Filter = 'all' | 'rides' | 'offers' | 'account';
type Row =
  | { type: 'header'; id: string; label: string; date?: string }
  | { type: 'note'; id: string; note: AppNotification };

const FILTERS: { id: Filter; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'all', label: 'All', icon: 'notifications-outline' },
  { id: 'rides', label: 'Rides', icon: 'car-outline' },
  { id: 'offers', label: 'Offers', icon: 'gift-outline' },
  { id: 'account', label: 'Account', icon: 'person-outline' },
];

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function categoryFor(note: AppNotification): Exclude<Filter, 'all'> {
  const content = `${note.title} ${note.body}`.toLowerCase();
  if (/welcome|profile|safety|security|emergency|verification|verify|peace of mind|account/.test(content)) {
    return 'account';
  }
  if (/scratch|referral|refer|discount|offer|promotion|promo|reward|cashback|friend|coupon|coin bonus/.test(content)) {
    return 'offers';
  }
  if (/ride|driver|booking|booked|trip|pickup|drop-off|parcel|intercity|taxi|cab|where to today/.test(content)) {
    return 'rides';
  }

  switch (note.target.type) {
    case 'book':
    case 'upcoming':
    case 'ride':
      return 'rides';
    case 'refer':
    case 'rewards':
    case 'coins':
      return 'offers';
    case 'contacts':
    case 'profile':
    case 'wallet':
    case 'none':
      return 'account';
  }
}

function notificationIcon(note: AppNotification, palette: NotificationPalette) {
  const category = categoryFor(note);
  const content = `${note.title} ${note.body}`.toLowerCase();
  if (category === 'rides') {
    return { name: 'car-sport-outline' as const, background: palette.iconCircle, color: palette.accent };
  }
  if (category === 'offers') {
    return { name: 'gift-outline' as const, background: yellowSurface(), color: notificationGiftColor };
  }
  if (/safety|security|emergency|peace of mind/.test(content)) {
    return { name: 'shield-checkmark-outline' as const, background: mintSurface(), color: colors.success };
  }
  return { name: 'person-outline' as const, background: palette.iconCircle, color: palette.accent };
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();
}

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatNotificationTime(at: number, now: Date): string {
  const date = new Date(at);
  const minutes = Math.max(0, Math.floor((now.getTime() - at) / 60000));
  if (sameDay(date, now)) {
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  return sameDay(date, yesterday) ? 'Yesterday' : formatDate(date);
}

// Today first, then earlier ones.
function buildRows(notes: AppNotification[], now: Date): Row[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const today = notes.filter((n) => n.at >= startOfToday);
  const earlier = notes.filter((n) => n.at < startOfToday);
  const rows: Row[] = [];
  if (today.length) {
    rows.push({ type: 'header', id: 'h-today', label: 'Today', date: formatDate(now) });
    today.forEach((note) => rows.push({ type: 'note', id: note.id, note }));
  }
  if (earlier.length) {
    rows.push({ type: 'header', id: 'h-earlier', label: 'Earlier' });
    earlier.forEach((note) => rows.push({ type: 'note', id: note.id, note }));
  }
  return rows;
}

export default function NotificationsScreen({ navigation }: Props) {
  const { profileTheme: { notifications: palette } } = useAppTheme();
  const styles = useMemo(() => themedStyles(() => createStyles(palette)), [palette]);
  const insets = useSafeAreaInsets();
  const [notes, setNotes] = useState<AppNotification[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const now = new Date();

  const load = useCallback(async () => {
    try {
      await ensureSeeded();
      await flushDueReminders(); // reminders that already fired
      setNotes(await getNotifications());
    } catch (e) {
      console.log('Loading notifications failed:', e);
    } finally {
      setLoaded(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  // New notifications show up here straight away, without leaving and reopening the screen.
  useEffect(
    () =>
      subscribeNotifications(() => {
        void getNotifications().then(setNotes);
      }),
    []
  );

  const hasUnread = notes.some((n) => !n.read);
  const unreadCounts = useMemo(
    () => notes.reduce<Record<Filter, number>>((counts, note) => {
      if (!note.read) {
        counts.all += 1;
        counts[categoryFor(note)] += 1;
      }
      return counts;
    }, { all: 0, rides: 0, offers: 0, account: 0 }),
    [notes],
  );
  const filteredNotes = useMemo(
    () => filter === 'all' ? notes : notes.filter((note) => categoryFor(note) === filter),
    [filter, notes],
  );

  const onMarkAll = () => {
    setNotes((list) => list.map((n) => ({ ...n, read: true })));
    void markAllRead();
  };

  const onSelectFilter = (nextFilter: Filter) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setFilter(nextFilter);
  };

  const onOpen = (note: AppNotification) => {
    if (!note.read) {
      setNotes((list) => list.map((n) => (n.id === note.id ? { ...n, read: true } : n)));
      void saveRead([note.id]);
    }
    const t = note.target;
    if (t.type === 'book') navigation.navigate('Search');
    else if (t.type === 'refer') navigation.navigate('ReferEarn');
    else if (t.type === 'rewards') navigation.navigate('MyRewards');
    else if (t.type === 'contacts') navigation.navigate('EmergencyContacts');
    else if (t.type === 'upcoming') navigation.navigate('MyRides', { tab: 'upcoming' });
    else if (t.type === 'profile') navigation.navigate('EditProfile');
    else if (t.type === 'wallet') navigation.navigate('Wallet');
    else if (t.type === 'coins') navigation.navigate('YellaCoins');
    else if (t.type === 'ride') navigation.navigate('RideDetails', { id: t.id });
  };

  const onDelete = (note: AppNotification) => {
    localizedAlert('Delete notification', 'Remove this notification?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          setNotes((list) => list.filter((n) => n.id !== note.id));
          void removeNotification(note.id);
        },
      },
    ]);
  };

  const onClearAll = () => {
    localizedAlert('Clear all notifications', 'Remove all your notifications?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear all',
        style: 'destructive',
        onPress: () => {
          setNotes([]);
          void clearNotifications();
        },
      },
    ]);
  };

  const rows = buildRows(filteredNotes, now);

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable
          style={styles().back}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle} numberOfLines={1}>Notifications</Text>
        {notes.length > 0 && (
          <Pressable
            style={styles().trash}
            hitSlop={8}
            onPress={onClearAll}
            accessibilityRole="button"
            accessibilityLabel="Clear all notifications"
          >
            <Ionicons name="trash-outline" size={19} color={colors.muted} />
          </Pressable>
        )}
        <Pressable
          style={[styles().markAllButton, !hasUnread && styles().markAllButtonDisabled]}
          onPress={onMarkAll}
          disabled={!hasUnread}
          accessibilityRole="button"
          accessibilityLabel="Mark all notifications as read"
          accessibilityState={{ disabled: !hasUnread }}
        >
          <Ionicons name="checkmark" size={17} color={palette.accent} />
          <Text style={styles().markAll}>Mark All Read</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles().filters}
        style={styles().filterScroller}
        accessibilityLabel="Notification categories"
      >
        {FILTERS.map((item) => {
          const selected = filter === item.id;
          const unread = unreadCounts[item.id];
          return (
            <Pressable
              key={item.id}
              style={[styles().filterPill, selected && styles().filterPillSelected]}
              onPress={() => onSelectFilter(item.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={unread ? `${item.label}, ${unread} unread` : item.label}
            >
              <Ionicons
                name={item.icon}
                size={18}
                color={selected ? colors.white : colors.ink}
              />
              <Text style={[styles().filterLabel, selected && styles().filterLabelSelected]}>
                {item.label}
              </Text>
              {unread > 0 && (
                <View style={[styles().countBadge, selected && styles().countBadgeSelected]}>
                  <Text style={[styles().countText, selected && styles().countTextSelected]} translate={false}>
                    {unread}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>

      <FlatList
        data={rows}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles().listContent}
        ListEmptyComponent={
          loaded && filter !== 'all' ? (
            <View style={styles().empty}>
              <View style={styles().emptyIcon}>
                <Ionicons name="notifications-outline" size={34} color={palette.accent} />
              </View>
              <Text style={styles().emptyTitle}>You&apos;re all caught up!</Text>
              <Text style={styles().emptyText}>No notifications in this category right now.</Text>
            </View>
          ) : undefined
        }
        ListFooterComponent={
          loaded && filter === 'all' && !hasUnread ? (
            <View style={styles().catchUp}>
              <View style={styles().catchUpIcon}>
                <Ionicons name="notifications-outline" size={26} color={palette.accent} />
              </View>
              <Text style={styles().catchUpTitle}>You&apos;re all caught up!</Text>
              <Text style={styles().catchUpText}>No more notifications at the moment.</Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          if (item.type === 'header') {
            return (
              <View style={styles().sectionHeading}>
                <Text style={styles().section}>{item.label}</Text>
                {item.date ? (
                  <View style={styles().sectionDate}>
                    <Ionicons name="calendar-outline" size={16} color={colors.muted} />
                    <Text style={styles().sectionDateText} translate={false}>{item.date}</Text>
                  </View>
                ) : null}
              </View>
            );
          }
          const n = item.note;
          const unread = !n.read;
          const icon = notificationIcon(n, palette);
          return (
            <Pressable
              style={[styles().card, unread && styles().cardUnread]}
              onPress={() => onOpen(n)}
              onLongPress={() => onDelete(n)}
              accessibilityRole="button"
              accessibilityLabel={`${n.title}. ${n.body}. ${formatNotificationTime(n.at, now)}${unread ? ', unread' : ''}`}
              accessibilityHint="Opens the related screen; long press to delete"
            >
              <View style={[styles().iconCircle, { backgroundColor: icon.background }]}>
                <Ionicons name={icon.name} size={25} color={icon.color} />
                {unread && <View style={styles().unreadDot} />}
              </View>
              <View style={styles().cardContent}>
                <View style={styles().cardHeading}>
                  <Text style={styles().title} numberOfLines={2} translate={false}>{n.title}</Text>
                  <Text style={styles().time} numberOfLines={1} translate={false}>
                    {formatNotificationTime(n.at, now)}
                  </Text>
                </View>
                <Text style={styles().body} translate={false}>{n.body}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.ink} style={styles().chevron} />
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const createStyles = (palette: NotificationPalette) => StyleSheet.create({
  container: { flex: 1 },
  header: { minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, gap: 4 },
  back: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, minWidth: 0, fontSize: 23, fontWeight: '800', color: colors.ink, marginLeft: 2 },
  markAllButton: {
    minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 3, borderWidth: 1, borderColor: palette.accent, borderRadius: radius.pill,
    paddingHorizontal: 9,
  },
  markAllButtonDisabled: { opacity: 0.55 },
  markAll: { fontSize: 12, fontWeight: '700', color: palette.accent },
  trash: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center' },
  filterScroller: { flexGrow: 0, marginTop: spacing.sm, marginBottom: spacing.xs },
  filters: { alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md },
  filterPill: {
    minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface, paddingHorizontal: 12,
  },
  filterPillSelected: { backgroundColor: palette.selected, borderColor: palette.selected },
  filterLabel: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  filterLabelSelected: { color: colors.white },
  countBadge: {
    minWidth: 18, height: 18, alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.pill, backgroundColor: palette.badge, paddingHorizontal: 4,
  },
  countBadgeSelected: { backgroundColor: colors.white },
  countText: { color: palette.accent, fontSize: 11, fontWeight: '800' },
  countTextSelected: { color: palette.selected },
  listContent: { flexGrow: 1, paddingBottom: spacing.md },
  sectionHeading: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginHorizontal: spacing.md, marginTop: spacing.md, marginBottom: spacing.sm,
  },
  section: { fontSize: 19, lineHeight: 24, fontWeight: '800', color: colors.ink },
  sectionDate: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionDateText: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  card: {
    minHeight: 88, flexDirection: 'row', alignItems: 'center',
    marginHorizontal: spacing.md, marginBottom: spacing.sm, padding: 12,
    borderWidth: 1, borderColor: palette.border, borderRadius: radius.cardLarge,
    backgroundColor: colors.surface, shadowColor: colors.ink, shadowOpacity: 0.04,
    shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1,
  },
  cardUnread: { backgroundColor: palette.unread },
  iconCircle: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  unreadDot: {
    position: 'absolute', top: 0, right: -1, width: 10, height: 10,
    borderRadius: 5, borderWidth: 1, borderColor: colors.surface, backgroundColor: palette.accent,
  },
  cardContent: { flex: 1, minWidth: 0, marginLeft: spacing.sm },
  cardHeading: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.xs },
  title: { flex: 1, minWidth: 0, color: colors.ink, fontSize: 16, lineHeight: 21, fontWeight: '800' },
  body: { color: colors.ink, fontSize: 14, lineHeight: 20, marginTop: 4 },
  time: { color: colors.muted, fontSize: 11, lineHeight: 17, textAlign: 'right', maxWidth: 74 },
  chevron: { marginLeft: 4 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  emptyIcon: {
    width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center',
    backgroundColor: palette.unread,
  },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: colors.ink, marginTop: spacing.md },
  emptyText: { fontSize: 14, lineHeight: 21, color: colors.muted, marginTop: 6, textAlign: 'center' },
  catchUp: {
    alignItems: 'center', justifyContent: 'center', marginHorizontal: spacing.md, marginTop: spacing.md,
    padding: spacing.md, borderRadius: radius.cardLarge, backgroundColor: palette.unread,
  },
  catchUpIcon: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.scheme === 'dark' ? colors.surface : colors.white,
  },
  catchUpTitle: { fontSize: 16, fontWeight: '800', color: colors.ink, marginTop: spacing.xs },
  catchUpText: { color: colors.ink, fontSize: 14, textAlign: 'center', marginTop: 2 },
});
