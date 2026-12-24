import { usePageStyle } from '../../theme/AppBackground';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput
} from '../../i18n/Localized';
import { useMemo, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { TOPICS, LAST_RIDE } from '../../data/helpTopics';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Help'>;

// Topic colours that are too dark to see on the dark theme are lightened.
function topicColor(hex: string): string {
  if (colors.scheme !== 'dark') return hex;
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (0.299 * r + 0.587 * g + 0.114 * b > 110) return hex; // already bright enough
  const mix = (c: number) => Math.round(c + (255 - c) * 0.65);
  return '#' + [mix(r), mix(g), mix(b)].map((c) => c.toString(16).padStart(2, '0')).join('');
}

export default function HelpScreen({ navigation }: Props) {
  const pageStyle = usePageStyle();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const matches = useMemo(() => {
    if (q.length < 2) return [];
    const out: { key: string; topic: string; q: string; a: string }[] = [];
    TOPICS.forEach((t) => {
      t.faqs.forEach((f, i) => {
        if ((f.q + ' ' + f.a).toLowerCase().includes(q)) {
          out.push({ key: t.id + i, topic: t.title, q: f.q, a: f.a });
        }
      });
    });
    return out;
  }, [q]);

  return (
    <View style={[styles().container, { paddingTop: insets.top, paddingBottom: insets.bottom }, pageStyle]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Help</Text>
        <Pressable style={styles().ticketsBtn} onPress={() => navigation.navigate('Tickets')}>
          <Ionicons name="ticket-outline" size={20} color={colors.ink} />
          <Text style={styles().ticketsText}>Tickets</Text>
        </Pressable>
      </View>

      <ScrollView automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles().content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles().section}>Your last ride</Text>
        <View style={styles().card}>
          <Pressable
            style={styles().rideRow}
            onPress={() => navigation.navigate('RaiseTicket', { withRide: true })}
          >
            <MaterialCommunityIcons name={LAST_RIDE.icon} size={36} color={colors.ink} style={styles().rideIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles().ridePlace} numberOfLines={1}>{LAST_RIDE.place}</Text>
              <Text style={styles().rideMeta}>{LAST_RIDE.when}</Text>
              <Text style={styles().rideMeta}>
                {'\u20B9'}{LAST_RIDE.fare} {'\u2022'} {LAST_RIDE.status}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.ink} />
          </Pressable>
          <View style={styles().divider} />
          <Pressable
            style={styles().historyRow}
            onPress={() => navigation.navigate('MyRides')}
          >
            <Ionicons name="time-outline" size={24} color={colors.ink} style={styles().rideIcon} />
            <Text style={styles().historyText}>Full Ride history</Text>
            <Ionicons name="chevron-forward" size={20} color={colors.ink} />
          </Pressable>
        </View>

        <Text style={styles().section}>Help topics</Text>
        <View style={styles().card}>
          <View style={styles().search}>
            <Ionicons name="search" size={22} color={colors.ink} />
            <TextInput keyboardAppearance={colors.scheme}
              style={styles().searchInput}
              placeholder="Search Help Topics"
              placeholderTextColor={colors.muted}
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
            />
            {query.length > 0 && (
              <Pressable hitSlop={10} onPress={() => setQuery('')}>
                <Ionicons name="close-circle" size={20} color={colors.muted} />
              </Pressable>
            )}
          </View>

          {q.length >= 2 ? (
            <View>
              {matches.map((m) => {
                const on = open === m.key;
                return (
                  <Pressable
                    key={m.key}
                    style={styles().faqRow}
                    onPress={() => setOpen(on ? null : m.key)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles().faqTopic}>{m.topic}</Text>
                      <Text style={styles().faqQ}>{m.q}</Text>
                      {on && <Text style={styles().faqA}>{m.a}</Text>}
                    </View>
                    <Ionicons name={on ? 'chevron-up' : 'chevron-down'} size={20} color={colors.ink} />
                  </Pressable>
                );
              })}
              {matches.length === 0 && (
                <View style={styles().noMatch}>
                  <Text style={styles().noMatchText}>No topics found.</Text>
                  <Pressable onPress={() => navigation.navigate('RaiseTicket', {})}>
                    <Text style={styles().link}>Raise a ticket</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ) : (
            TOPICS.map((t, i) => (
              <Pressable
                key={t.id}
                style={[styles().topicRow, i > 0 && styles().topicBorder]}
                onPress={() => navigation.navigate('HelpTopic', { topicId: t.id })}
              >
                <View style={[styles().badge, { backgroundColor: topicColor(t.color) + '22' }]}>
                  <MaterialCommunityIcons name={t.icon} size={26} color={topicColor(t.color)} />
                </View>
                <Text style={styles().topicText}>{t.title}</Text>
                <Ionicons name="chevron-forward" size={20} color={colors.ink} />
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 24, fontWeight: '800', color: colors.ink, marginLeft: 4 },
  ticketsBtn: {
    flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: spacing.md,
    borderRadius: 22, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface,
  },
  ticketsText: { marginLeft: 8, fontSize: 15, fontWeight: '700', color: colors.ink },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  section: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: spacing.sm, marginBottom: spacing.sm },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.card, marginBottom: spacing.md,
    elevation: 2, overflow: 'hidden',
  },
  rideRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.md },
  rideIcon: { width: 56 },
  ridePlace: { fontSize: 16, fontWeight: '800', color: colors.ink },
  rideMeta: { fontSize: 14, color: colors.muted, marginTop: 2 },
  divider: { height: 1, backgroundColor: colors.divider },
  historyRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.md },
  historyText: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.ink },
  search: {
    flexDirection: 'row', alignItems: 'center', margin: spacing.md, paddingHorizontal: spacing.md,
    minHeight: 52, borderRadius: 26, backgroundColor: colors.background,
  },
  searchInput: { flex: 1, marginLeft: spacing.sm, fontSize: 15, color: colors.ink, paddingVertical: 10 },
  topicRow: { flexDirection: 'row', alignItems: 'center', minHeight: 72, paddingHorizontal: spacing.md },
  topicBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
  badge: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  topicText: { flex: 1, marginHorizontal: spacing.md, fontSize: 16, fontWeight: '700', color: colors.ink },
  faqRow: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.md,
    borderTopWidth: 1, borderTopColor: colors.divider,
  },
  faqTopic: { fontSize: 12, fontWeight: '700', color: colors.power, marginBottom: 2 },
  faqQ: { fontSize: 15, fontWeight: '700', color: colors.ink },
  faqA: { fontSize: 14, color: colors.muted, marginTop: 6, lineHeight: 20 },
  noMatch: { padding: spacing.md, alignItems: 'center' },
  noMatchText: { fontSize: 14, color: colors.muted },
  link: { marginTop: 6, fontSize: 15, fontWeight: '800', color: colors.power },
}));