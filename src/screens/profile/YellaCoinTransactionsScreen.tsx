import { LocalizedPressable as Pressable, LocalizedText as Text } from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getCoinBalance, getCoinTransactions, type CoinTx } from '../../services/coins';
import HomeButton from '../../components/HomeButton';
import { colors, radius, spacing } from '../../theme/colors';
import PlanFooter from '../../components/ui/PlanFooter';
import { themedStyles } from '../../theme/runtime';
import { useLanguage } from '../../i18n/LanguageProvider';

type Props = NativeStackScreenProps<RootStackParamList, 'YellaCoinTransactions'>;
type Filter = 'all' | 'earned' | 'used';
const GOLD = '#F5A623';

function dateGroup(tx: CoinTx, locale: string) {
  if (!tx.createdAt || !Number.isFinite(Date.parse(tx.createdAt))) return 'Date not recorded';
  return new Date(tx.createdAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
}

function timeLabel(tx: CoinTx, locale: string) {
  if (!tx.createdAt || !Number.isFinite(Date.parse(tx.createdAt))) return 'Date not recorded';
  return new Date(tx.createdAt).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
}

export default function YellaCoinTransactionsScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const locale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<CoinTx[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [nextBalance, nextTransactions] = await Promise.all([getCoinBalance(), getCoinTransactions()]);
      setBalance(nextBalance);
      setTransactions(nextTransactions);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const filtered = useMemo(() => transactions.filter((tx) => {
    if (filter === 'earned') return tx.coins > 0;
    if (filter === 'used') return tx.coins < 0;
    return true;
  }), [transactions, filter]);
  const groups = useMemo(() => {
    const grouped = new Map<string, CoinTx[]>();
    filtered.forEach((tx) => {
      const date = dateGroup(tx, locale);
      grouped.set(date, [...(grouped.get(date) ?? []), tx]);
    });
    return Array.from(grouped.entries());
  }, [filtered, locale]);

  const filterChip = (value: Filter, label: string) => (
    <Pressable key={value} style={[styles().filterChip, filter === value && styles().filterChipOn]} onPress={() => setFilter(value)} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ selected: filter === value }}>
      <Text style={[styles().filterText, filter === value && styles().filterTextOn]}>{label}</Text>
    </Pressable>
  );

  const transactionRow = (tx: CoinTx) => {
    const earned = tx.coins >= 0;
    const amountLabel = `${earned ? 'Earned' : 'Used'} ${Math.abs(tx.coins)} coins`;
    return (
      <View key={tx.id} style={styles().transactionCard} accessible accessibilityLabel={`${tx.text}. ${amountLabel}. ${timeLabel(tx, locale)}${tx.reference ? `. ${tx.reference}` : ''}`}>
        <View style={[styles().txIcon, earned ? styles().creditIcon : styles().debitIcon]}><Ionicons name={earned ? 'arrow-down' : 'arrow-up'} size={19} color={earned ? colors.success : colors.danger} /></View>
        <View style={styles().txCopy}>
          <Text style={styles().txTitle}>{tx.text}</Text>
          <Text style={styles().txMeta}>{timeLabel(tx, locale)}</Text>
          {tx.reference ? <Text style={styles().txMeta} numberOfLines={2}>{'Reference: '}{tx.reference}</Text> : null}
          {tx.balanceAfter !== undefined ? <Text style={styles().txMeta}>{'Balance after: '}{tx.balanceAfter}{' coins'}</Text> : null}
        </View>
        <Text style={[styles().amount, earned ? styles().credit : styles().debit]} accessibilityLabel={amountLabel}>{earned ? '+' : '−'}{Math.abs(tx.coins)}</Text>
      </View>
    );
  };

  return (
    <View style={[styles().screen, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back"><Ionicons name="arrow-back" size={24} color={colors.ink} /></Pressable>
        <Text style={styles().headerTitle} numberOfLines={1}>Yella Coins Transactions</Text>
        <HomeButton />
      </View>
      <ScrollView style={styles().scrollView} contentContainerStyle={[styles().content, { paddingBottom: insets.bottom + spacing.xl }]} showsVerticalScrollIndicator={false}>
        <View style={styles().balanceCard}>
          <View style={styles().balanceCopy}><Text style={styles().balanceLabel}>Current coin balance</Text><Text style={styles().balanceValue}>{balance}{' coins'}</Text></View>
          <Ionicons name="disc" size={46} color={GOLD} accessibilityLabel="Yella Coin" />
        </View>
        <Text style={styles().sampleNote}>Sample reward activity recorded on this device. Only opened scratch-card coin rewards are listed.</Text>
        <View style={styles().filters}>
          {filterChip('all', 'All')}{filterChip('earned', 'Earned')}{filterChip('used', 'Used')}
        </View>

        {loading ? <View style={styles().stateBox}><ActivityIndicator color={colors.power} /><Text style={styles().stateText}>Loading transactions...</Text></View>
          : loadError ? <View style={styles().stateBox}><Ionicons name="cloud-offline-outline" size={34} color={colors.muted} /><Text style={styles().stateTitle}>Transactions unavailable</Text><Text style={styles().stateText}>Your coin history could not be loaded.</Text><Pressable style={styles().retry} onPress={() => { void load(); }} accessibilityRole="button"><Text style={styles().retryText}>Retry</Text></Pressable></View>
            : filtered.length === 0 ? <View style={styles().stateBox}><Ionicons name="disc-outline" size={42} color={GOLD} /><Text style={styles().stateTitle}>{filter === 'used' && transactions.length > 0 ? 'No used coins yet' : 'No coin transactions yet'}</Text><Text style={styles().stateText}>Open scratch-card rewards to earn Yella Coins. Coin use on bookings will appear here when available.</Text></View>
              : groups.map(([date, items]) => <View key={date} style={styles().dateGroup}><Text style={styles().dateHeading}>{date}</Text>{items.map(transactionRow)}</View>)}
      </ScrollView>
      <PlanFooter />
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background }, header: { minHeight: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, backgroundColor: colors.surface }, back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, headerTitle: { flex: 1, color: colors.ink, fontSize: 20, fontWeight: '800', marginLeft: spacing.sm }, scrollView: { flex: 1 }, content: { padding: spacing.md },
  balanceCard: { minHeight: 112, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, balanceCopy: { flex: 1 }, balanceLabel: { color: colors.muted, fontSize: 14, fontWeight: '600' }, balanceValue: { color: colors.ink, fontSize: 28, fontWeight: '900', marginTop: spacing.xs }, sampleNote: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: spacing.sm },
  filters: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.sm }, filterChip: { minHeight: 42, minWidth: 76, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: 22, backgroundColor: colors.surface }, filterChipOn: { borderColor: colors.power, backgroundColor: colors.power }, filterText: { color: colors.ink, fontSize: 14, fontWeight: '700' }, filterTextOn: { color: colors.white },
  dateGroup: { marginTop: spacing.md }, dateHeading: { color: colors.muted, fontSize: 14, fontWeight: '800', marginBottom: spacing.xs }, transactionCard: { minHeight: 84, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, marginBottom: spacing.sm, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, txIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }, creditIcon: { backgroundColor: colors.successSurface }, debitIcon: { backgroundColor: colors.dangerSurface }, txCopy: { flex: 1 }, txTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' }, txMeta: { color: colors.muted, fontSize: 12, marginTop: 3 }, amount: { fontSize: 17, fontWeight: '900' }, credit: { color: colors.success }, debit: { color: colors.danger },
  stateBox: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.xl, marginTop: spacing.md, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, stateTitle: { color: colors.ink, fontSize: 17, fontWeight: '800', textAlign: 'center' }, stateText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' }, retry: { minHeight: 42, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: 22, backgroundColor: colors.power }, retryText: { color: colors.white, fontWeight: '800' },
}));