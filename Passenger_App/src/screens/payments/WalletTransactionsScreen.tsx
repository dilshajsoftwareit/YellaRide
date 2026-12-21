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
import { getTransactions, type WalletTx } from '../../services/wallet';
import { formatWhen } from '../../services/history';
import PlanFooter from '../../components/ui/PlanFooter';
import HomeButton from '../../components/HomeButton';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

const DARK_PAGE = '#0E121B';
const pageBg = () => (colors.scheme === 'dark' ? DARK_PAGE : colors.surface);

type Props = NativeStackScreenProps<RootStackParamList, 'WalletTransactions'>;

export default function WalletTransactionsScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const [txs, setTxs] = useState<WalletTx[]>([]);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      getTransactions().then((t) => {
        setTxs(t);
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
        <Text style={styles().headerTitle} numberOfLines={1}>Wallet Transactions</Text>
        <HomeButton />
      </View>

      {loaded && txs.length === 0 ? (
        <View style={styles().empty}>
          <Ionicons name="wallet" size={110} color="#F5C84C" />
          <Text style={styles().emptyText}>You don’t have any transactions yet!</Text>
        </View>
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles().list}>
          {txs.map((t) => {
            const debit = t.amount < 0;
            return (
              <View key={t.id} style={styles().tx}>
                <View style={{ flex: 1 }}>
                  <Text style={styles().name} translate={false}>{t.text}</Text>
                  <Text style={styles().sub}>{formatWhen(t.date)}{t.refund ? ' \u2022 Refund' : ''}</Text>
                </View>
                <Text style={[styles().amount, debit && styles().amountDebit]} translate={false}>
                  {debit ? '\u2212' : '+'}{'\u20B9'}{Math.abs(t.amount)}
                </Text>
              </View>
            );
          })}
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
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 80 },
  emptyText: { marginTop: spacing.lg, fontSize: 20, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  list: { paddingHorizontal: spacing.md },
  tx: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.divider },
  name: { fontSize: 17, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 14, color: colors.muted, marginTop: 2 },
  amount: { fontSize: 17, fontWeight: '800', color: colors.success },
  amountDebit: { color: colors.danger },
}));