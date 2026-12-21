import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getTickets, type Ticket } from '../../services/tickets';
import HomeButton from '../../components/HomeButton';
import { colors, spacing, radius } from '../../theme/colors';
import PlanFooter from '../../components/ui/PlanFooter';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Tickets'>;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmt(ts: number) {
  const d = new Date(ts);
  return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
}

const STATUS_BG: Record<string, string> = {
  Open: colors.warningSurface,
  'In progress': colors.border,
  Resolved: colors.successSurface,
};

export default function TicketsScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      getTickets().then((t) => {
        setTickets(t);
        setLoading(false);
      });
    }, [])
  );

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Tickets</Text>
        <HomeButton />
      </View>

      <ScrollView contentContainerStyle={styles().content} showsVerticalScrollIndicator={false}>
        {!loading && tickets.length === 0 && (
          <View style={styles().empty}>
            <Ionicons name="ticket-outline" size={56} color={colors.muted} />
            <Text style={styles().emptyTitle}>No tickets yet</Text>
            <Text style={styles().emptyText}>Tickets you raise will show up here.</Text>
            <Pressable style={styles().button} onPress={() => navigation.navigate('RaiseTicket', {})}>
              <Text style={styles().buttonText}>Raise a ticket</Text>
            </Pressable>
          </View>
        )}

        {tickets.map((t) => {
          const on = open === t.id;
          return (
            <Pressable key={t.id} style={styles().card} onPress={() => setOpen(on ? null : t.id)}>
              <View style={styles().cardTop}>
                <Text style={styles().cat} numberOfLines={1}>{t.category}</Text>
                <View style={[styles().tag, { backgroundColor: STATUS_BG[t.status] ?? colors.border }]}>
                  <Text style={styles().tagText}>{t.status}</Text>
                </View>
              </View>
              <Text style={styles().msg} numberOfLines={on ? undefined : 2} translate={false}>{t.message}</Text>
              {on && t.rideNote ? <Text style={styles().ride}>Ride: {t.rideNote}</Text> : null}
              <Text style={styles().meta}>#{t.id.slice(-5)} {'\u2022'} {fmt(t.createdAt)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <PlanFooter />
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '700', color: colors.ink, marginLeft: 4 },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  empty: { alignItems: 'center', paddingTop: spacing.xl },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: colors.ink, marginTop: spacing.md },
  emptyText: { fontSize: 14, color: colors.muted, marginTop: 4 },
  button: {
    marginTop: spacing.lg, backgroundColor: colors.power, borderRadius: radius.button,
    paddingVertical: 14, paddingHorizontal: spacing.xl,
  },
  buttonText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.md, marginBottom: spacing.sm, elevation: 2 },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  cat: { flex: 1, fontSize: 15, fontWeight: '800', color: colors.ink },
  tag: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, marginLeft: spacing.sm },
  tagText: { fontSize: 12, fontWeight: '700', color: colors.ink },
  msg: { fontSize: 14, color: colors.ink, marginTop: 8, lineHeight: 20 },
  ride: { fontSize: 13, color: colors.muted, marginTop: 6 },
  meta: { fontSize: 12, color: colors.muted, marginTop: 8 },
}));