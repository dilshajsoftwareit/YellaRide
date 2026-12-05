import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getProfile } from '../../services/userProfile';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;
type Target = 'book' | 'refer' | 'rewards' | 'contacts';
type Note = { id: string; title: string; body: string; hoursAgo: number; target: Target };

// Sample notifications. Later these will come from the backend.
function sampleNotes(name: string): Note[] {
  return [
    {
      id: 'n1', hoursAgo: 4, target: 'rewards',
      title: '🎁 Your scratch cards are here',
      body: 'Open My Rewards and scratch to see what is inside.',
    },
    {
      id: 'n2', hoursAgo: 22, target: 'book',
      title: (name ? name + ', ' : '') + 'where to today? 🛵',
      body: 'Tap to book your ride.',
    },
    {
      id: 'n3', hoursAgo: 26, target: 'refer',
      title: '👋 Bring a friend along',
      body: 'Share your referral code with your friends.',
    },
    {
      id: 'n4', hoursAgo: 30, target: 'book',
      title: '🏠 ఇంటికి వెళ్తున్నారా?',
      body: 'YellaRide బుక్ చేసుకోండి!',
    },
    {
      id: 'n5', hoursAgo: 50, target: 'contacts',
      title: '🛡️ Ride with peace of mind',
      body: 'Add emergency contacts and share your trip details with them.',
    },
  ];
}

function timeAgo(hours: number): string {
  if (hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago');
  const days = Math.floor(hours / 24);
  return days + (days === 1 ? ' day ago' : ' days ago');
}

// Read notifications are saved on this phone, per phone number.
async function storageKey() {
  const phone = (await AsyncStorage.getItem('userPhone')) ?? 'guest';
  return 'notificationsRead:' + phone;
}

export default function NotificationsScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [read, setRead] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const p = await getProfile();
        setName(p.name);
        const raw = await AsyncStorage.getItem(await storageKey());
        if (raw) setRead(JSON.parse(raw));
      } catch (e) {
        console.log('Loading notifications failed:', e);
      }
    })();
  }, []);

  const notes = sampleNotes(name);
  const hasUnread = notes.some((n) => !read.includes(n.id));

  const markRead = async (ids: string[]) => {
    const next = Array.from(new Set([...read, ...ids]));
    setRead(next);
    try {
      await AsyncStorage.setItem(await storageKey(), JSON.stringify(next));
    } catch (e) {
      console.log('Saving notifications failed:', e);
    }
  };

  const onOpen = (note: Note) => {
    markRead([note.id]);
    if (note.target === 'book') navigation.navigate('Search');
    else if (note.target === 'refer') navigation.navigate('ReferEarn');
    else if (note.target === 'rewards') navigation.navigate('MyRewards');
    else navigation.navigate('EmergencyContacts');
  };

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle} numberOfLines={1}>Notifications</Text>
        {hasUnread && (
          <Pressable hitSlop={10} onPress={() => markRead(notes.map((n) => n.id))}>
            <Text style={styles().markAll}>Mark all read</Text>
          </Pressable>
        )}
      </View>

      <FlatList
        data={notes}
        keyExtractor={(n) => n.id}
        extraData={read}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        renderItem={({ item }) => {
          const unread = !read.includes(item.id);
          return (
            <Pressable style={styles().row} onPress={() => onOpen(item)}>
              <View style={[styles().dot, !unread && styles().dotRead]} />
              <View style={styles().text}>
                <Text style={[styles().title, !unread && styles().titleRead]}>{item.title}</Text>
                <Text style={styles().body}>{item.body}</Text>
                <Text style={styles().time}>{timeAgo(item.hoursAgo)}</Text>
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
}));