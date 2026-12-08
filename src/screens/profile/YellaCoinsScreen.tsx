import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import {
  getCoinBalance, getCoinTransactions, getAlwaysUse, setAlwaysUse, type CoinTx,
} from '../../services/coins';
import HomeButton from '../../components/HomeButton';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'YellaCoins'>;

const GOLD = '#F5A623';

export default function YellaCoinsScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const [balance, setBalance] = useState(0);
  const [txs, setTxs] = useState<CoinTx[]>([]);
  const [always, setAlways] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const [nextBalance, nextTransactions, nextAlways] = await Promise.all([getCoinBalance(), getCoinTransactions(), getAlwaysUse()]);
          setBalance(nextBalance);
          setTxs(nextTransactions);
          setAlways(nextAlways);
          setLoadError(false);
        } catch {
          setLoadError(true);
        }
      })();
    }, [])
  );

  const onToggle = (v: boolean) => {
    setAlways(v);
    setAlwaysUse(v);
  };

  const onLearn = () =>
    localizedAlert(
      'Yella coins',
      'You earn coins from scratch cards and offers. 1 coin equals \u20B91 off, used together with coupons. Using coins on a booking is added with the backend.'
    );

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Yella Coins</Text>
        <HomeButton />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles().content}>
        <View style={styles().hero}>
          <View style={{ flex: 1 }}>
            <Text style={styles().heroTitle}>Use Yella coins</Text>
            <Text style={styles().heroSub}>& get discounts on rides!</Text>
            <View style={styles().point}>
              <Ionicons name="ellipse-outline" size={24} color={colors.ink} />
              <Text style={styles().pointText}>1 coin equals {'\u20B9'}1</Text>
            </View>
            <View style={styles().point}>
              <Ionicons name="pricetag-outline" size={24} color={colors.ink} />
              <Text style={styles().pointText}>Use with coupons</Text>
            </View>
            <Pressable onPress={onLearn} hitSlop={10}>
              <Text style={styles().learn}>LEARN MORE  {'\u203A'}</Text>
            </Pressable>
          </View>
          <Ionicons name="disc" size={96} color={GOLD} />
        </View>

        <View style={styles().card}>
          <View style={styles().balanceRow}>
            <Text style={styles().balanceLabel}>Yella Coin Balance</Text>
            <Text style={styles().balance}>{balance}</Text>
            <Ionicons name="disc" size={26} color={GOLD} style={{ marginLeft: 6 }} />
          </View>
          <View style={styles().inner}>
            <View style={styles().toggleRow}>
              <Text style={styles().toggleText}>Always use Yella Coins</Text>
              <Switch
                value={always}
                onValueChange={onToggle}
                trackColor={{ false: colors.border, true: colors.power }}
                thumbColor={colors.white}
              />
            </View>
            <View style={styles().tip}>
              <Ionicons name="sparkles" size={20} color={GOLD} />
              <Text style={styles().tipText}>Use Yella coins and get discounts on your rides</Text>
            </View>
          </View>
        </View>

        <View style={styles().sectionRow}>
          <Ionicons name="pricetag" size={20} color={colors.power} />
          <Text style={styles().section}>COIN TRANSACTIONS</Text>
        </View>
        <View style={styles().listCard}>
          <Pressable style={styles().allRow} onPress={() => navigation.navigate('YellaCoinTransactions')} accessibilityRole="button" accessibilityLabel="View all coin transactions">
            <Text style={styles().allText}>View all transactions</Text>
            <Ionicons name="chevron-forward" size={22} color={colors.ink} />
          </Pressable>
          {loadError ? <Text style={styles().empty}>Coin transaction history is unavailable.</Text> : txs.length === 0 ? <Text style={styles().empty}>No coin transactions yet</Text> : (
            <View style={styles().tx}>
              <Text style={styles().txText} numberOfLines={1}>{txs[0].text}</Text>
              <Text style={[styles().txCoins, txs[0].coins < 0 && styles().txCoinsUsed]}>{txs[0].coins >= 0 ? '+' : '−'}{Math.abs(txs[0].coins)} coins</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, backgroundColor: colors.surface },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 22, fontWeight: '800', color: colors.ink, marginLeft: 4 },
  content: { paddingBottom: spacing.xl * 2 },
  hero: { flexDirection: 'row', alignItems: 'center', padding: spacing.lg, backgroundColor: colors.surface },
  heroTitle: { fontSize: 28, fontWeight: '800', color: colors.ink },
  heroSub: { fontSize: 20, fontWeight: '600', color: colors.ink, marginBottom: spacing.md },
  point: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  pointText: { marginLeft: 10, fontSize: 18, fontWeight: '600', color: colors.ink },
  learn: { marginTop: spacing.md, fontSize: 14, fontWeight: '800', color: colors.power },
  card: { marginHorizontal: spacing.md, marginTop: -4, padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.surface, elevation: 3 },
  balanceRow: { flexDirection: 'row', alignItems: 'center' },
  balanceLabel: { flex: 1, fontSize: 17, fontWeight: '700', color: colors.ink },
  balance: { fontSize: 26, fontWeight: '800', color: colors.ink },
  inner: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.card, borderWidth: 1.5, borderColor: colors.border },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toggleText: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.ink },
  tip: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
  tipText: { flex: 1, marginLeft: 10, fontSize: 15, fontWeight: '600', color: colors.power },
  sectionRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.sm, paddingHorizontal: spacing.md },
  section: { marginLeft: 10, fontSize: 18, fontWeight: '800', color: colors.power },
  listCard: { marginHorizontal: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.card, backgroundColor: colors.surface },
  allRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60 },
  allText: { fontSize: 16, fontWeight: '700', color: colors.ink },
  empty: { textAlign: 'center', color: colors.muted, paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.divider },
  tx: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.divider },
  txText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink },
  txCoins: { fontSize: 15, fontWeight: '800', color: colors.success },
  txCoinsUsed: { color: colors.danger },
}));