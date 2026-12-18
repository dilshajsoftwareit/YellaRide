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
import { getHistory, formatWhen, type HistoryItem } from '../../services/history';
import { normalizeMethod } from '../../services/paymentPrefs';
import PlanFooter from '../../components/ui/PlanFooter';
import HomeButton from '../../components/HomeButton';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

const DARK_PAGE = '#0E121B';
const pageBg = () => (colors.scheme === 'dark' ? DARK_PAGE : colors.surface);

type Props = NativeStackScreenProps<RootStackParamList, 'Passbook'>;

export default function PassbookScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  // Money paid for rides: completed trips, and cancelled ones that had a fee.
  useFocusEffect(
    useCallback(() => {
      getHistory().then((list) => {
        setItems(list.filter((h) => h.fare > 0));
        setLoaded(true);
      });
    }, [])
  );

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Passbook</Text>
        <HomeButton />
        <Pressable style={styles().helpBtn} onPress={() => navigation.navigate('Help')}>
          <Ionicons name="help-circle-outline" size={22} color={colors.ink} />
          <Text style={styles().helpText}>Help</Text>
        </Pressable>
      </View>

      {loaded && items.length === 0 ? (
        <View style={styles().empty}>
          <Ionicons name="receipt-outline" size={80} color={colors.muted} />
          <Text style={styles().emptyText}>No payments yet</Text>
        </View>
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles().list}>
          {items.map((h) => (
            <View key={h.id} style={styles().row}>
              <Ionicons name="remove-circle-outline" size={30} color={colors.danger} style={styles().icon} />
              <View style={{ flex: 1 }}>
                <Text style={styles().type}>Debit</Text>
                {/* Old rides that were paid by a removed method show as UPI. */}
                <Text style={styles().method} translate={false}>{normalizeMethod(h.paymentMethod || 'Cash').toLowerCase()}</Text>
                <Text style={styles().date}>{formatWhen(h.date)}</Text>
              </View>
              <Text style={styles().amount}>- {'\u20B9'}{h.fare.toFixed(2)}</Text>
            </View>
          ))}
        </ScrollView>
      )}
      <PlanFooter />
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: pageBg() },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 24, fontWeight: '800', color: colors.ink, marginLeft: 4 },
  helpBtn: {
    flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: spacing.md,
    borderRadius: 22, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface,
  },
  helpText: { marginLeft: 6, fontSize: 15, fontWeight: '700', color: colors.ink },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 80 },
  emptyText: { marginTop: spacing.md, fontSize: 18, fontWeight: '700', color: colors.muted },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.divider },
  icon: { width: 52 },
  type: { fontSize: 20, fontWeight: '700', color: colors.ink },
  method: { fontSize: 17, color: colors.muted, marginTop: 2 },
  date: { fontSize: 16, color: colors.muted, marginTop: 2 },
  amount: { fontSize: 20, fontWeight: '700', color: colors.ink, alignSelf: 'flex-start' },
}));