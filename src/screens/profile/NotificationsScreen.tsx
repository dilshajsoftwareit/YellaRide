import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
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
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;
type Row =
  | { type: 'header'; id: string; label: string }
  | { type: 'note'; id: string; note: AppNotification };

function timeAgo(at: number): string {
  const mins = Math.floor((Date.now() - at) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return mins + (mins === 1 ? ' minute ago' : ' minutes ago');
  const hours = Math.floor(mins / 60);
  if (hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago');
  const days = Math.floor(hours / 24);
  return days + (days === 1 ? ' day ago' : ' days ago');
}

// Today first, then earlier ones.
function buildRows(notes: AppNotification[]): Row[] {
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  const today = notes.filter((n) => n.at >= startOfToday);
  const earlier = notes.filter((n) => n.at < startOfToday);
  const rows: Row[] = [];
  if (today.length) {
    rows.push({ type: 'header', id: 'h-today', label: 'Today' });
    today.forEach((note) => rows.push({ type: 'note', id: note.id, note }));
  }
  if (earlier.length) {
    rows.push({ type: 'header', id: 'h-earlier', label: 'Earlier' });
    earlier.forEach((note) => rows.push({ type: 'note', id: note.id, note }));
  }
  return rows;
}

export default function NotificationsScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const [notes, setNotes] = useState<AppNotification[]>([]);
  const [loaded, setLoaded] = useState(false);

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

  const onMarkAll = () => {
    setNotes((list) => list.map((n) => ({ ...n, read: true })));
    void markAllRead();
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

  const rows = buildRows(notes);

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle} numberOfLines={1}>Notifications</Text>
        {hasUnread && (
          <Pressable hitSlop={10} onPress={onMarkAll}>
            <Text style={styles().markAll}>Mark all read</Text>
          </Pressable>
        )}
        {notes.length > 0 && (
          <Pressable style={styles().trash} hitSlop={10} onPress={onClearAll} accessibilityLabel="Clear all notifications">
            <Ionicons name="trash-outline" size={22} color={colors.muted} />
          </Pressable>
        )}
      </View>

      <FlatList
        data={rows}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24, flexGrow: 1 }}
        ListEmptyComponent={
          loaded ? (
            <View style={styles().empty}>
              <Ionicons name="notifications-off-outline" size={56} color={colors.muted} />
              <Text style={styles().emptyTitle}>No notifications yet</Text>
              <Text style={styles().emptyText}>Updates about your rides and parcels will show up here.</Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          if (item.type === 'header') {
            return <Text style={styles().section}>{item.label}</Text>;
          }
          const n = item.note;
          const unread = !n.read;
          return (
            <Pressable style={styles().row} onPress={() => onOpen(n)} onLongPress={() => onDelete(n)}>
              <View style={[styles().dot, !unread && styles().dotRead]} />
              <View style={styles().text}>
                <Text style={[styles().title, !unread && styles().titleRead]}>{n.title}</Text>
                <Text style={styles().body}>{n.body}</Text>
                <Text style={styles().time}>{timeAgo(n.at)}</Text>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 24, fontWeight: '800', color: colors.ink, marginLeft: 6 },
  markAll: { fontSize: 14, fontWeight: '700', color: colors.power, marginRight: spacing.sm },
  trash: { padding: 8 },
  section: {
    fontSize: 14, fontWeight: '700', color: colors.muted,
    marginHorizontal: spacing.md, marginTop: spacing.md, marginBottom: spacing.xs,
  },
  row: {
    flexDirection: 'row', marginHorizontal: spacing.md, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 8, backgroundColor: colors.power },
  dotRead: { backgroundColor: 'transparent' },
  text: { flex: 1, marginLeft: spacing.md },
  title: { fontSize: 17, fontWeight: '700', color: colors.ink, lineHeight: 26 },
  titleRead: { fontWeight: '500', color: colors.muted },
  body: { fontSize: 15, color: colors.ink, marginTop: 4, lineHeight: 23 },
  time: { fontSize: 13, color: colors.muted, marginTop: spacing.sm },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: colors.ink, marginTop: spacing.md },
  emptyText: { fontSize: 14, color: colors.muted, marginTop: 6, textAlign: 'center' },
}));