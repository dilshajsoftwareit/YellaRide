import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView, Switch, Image, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import {
  getCoinBalance, getCoinTransactions, getAlwaysUse, setAlwaysUse, type CoinTx,
} from '../../services/coins';
import HomeButton from '../../components/HomeButton';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import PlanFooter from '../../components/ui/PlanFooter';

type Props = NativeStackScreenProps<RootStackParamList, 'YellaCoins'>;

const PAGE_BG = '#EEF5FE';
const BLUE = '#1456E8';
const INK = '#0F1F4A';
const MUTED = '#5B6B8C';
const GREEN = '#12A150';
const RED = '#E5484D';
const DARK_PAGE = '#0E121B';
const isDark = () => colors.scheme === 'dark';
// Body colours. The hero keeps a light panel in dark theme, because its picture has a light background.
const T = () => (isDark()
  ? { page: DARK_PAGE, ink: colors.ink, muted: colors.muted, blue: '#7FA8FF', card: colors.surface, tip: colors.powerLight, line: colors.border }
  : { page: PAGE_BG, ink: INK, muted: MUTED, blue: BLUE, card: '#FFFFFF', tip: '#DCE8FD', line: '#DCE8FD' });

const HERO_ART = require('../../../assets/coins/coins-hero.webp');          // 353 x 346
const SKYLINE_ART = require('../../../assets/coins/coins-skyline.webp');    // 396 x 184
const COIN = require('../../../assets/coins/coins-coin.webp');              // 80 x 80
const TICKET = require('../../../assets/coins/coins-ticket.webp');          // 64 x 40
const SPARKLE = require('../../../assets/coins/coins-sparkle.webp');        // 84 x 84
const GIFT = require('../../../assets/coins/coins-gift.webp');              // 72 x 72
const WALLET = require('../../../assets/coins/coins-wallet.webp');          // 238 x 184
const BOTTOM_ART = require('../../../assets/coins/coins-bottom.webp');      // 719 x 192

export default function YellaCoinsScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [balance, setBalance] = useState(0);
  const [txs, setTxs] = useState<CoinTx[]>([]);
  const [always, setAlways] = useState(false);
  const [loadError, setLoadError] = useState(false);

  // Exact picture sizes, worked out from the screen width.
  const heroArtW = Math.round(width * 0.54);
  const heroArtH = Math.round((heroArtW * 346) / 353);
  const cardW = width - 28;
  const skylineW = Math.round(cardW * 0.62);
  const skylineH = Math.round((skylineW * 184) / 396);
  const bottomH = Math.round((width * 192) / 719);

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
          <Ionicons name="arrow-back" size={24} color={T().ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Yella Coins</Text>
        <HomeButton />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles().content}>
        {/* Hero */}
        <View style={[styles().hero, { minHeight: heroArtH }]}>
          <Image
            source={HERO_ART}
            style={{ position: 'absolute', right: 0, bottom: 0, width: heroArtW, height: heroArtH }}
            resizeMode="stretch"
          />
          <View style={styles().heroText}>
            <View style={styles().titleRow}>
              <Text style={styles().heroTitle}>Use</Text>
              <Text style={[styles().heroTitle, { color: BLUE }]}>Yella</Text>
              <Text style={styles().heroTitle}>coins</Text>
            </View>
            <Text style={styles().heroSub}>& get discounts on rides!</Text>
            <View style={styles().point}>
              <Image source={COIN} style={{ width: 30, height: 30 }} resizeMode="stretch" />
              <Text style={styles().pointText}>1 coin equals {'\u20B9'}1</Text>
            </View>
            <View style={styles().point}>
              <Image source={TICKET} style={{ width: 30, height: 19 }} resizeMode="stretch" />
              <Text style={styles().pointText}>Use with coupons</Text>
            </View>
            <Pressable style={styles().learnBtn} onPress={onLearn} accessibilityRole="button">
              <Text style={styles().learnText}>LEARN MORE</Text>
              <Ionicons name="arrow-forward" size={16} color={BLUE} style={{ marginLeft: 6 }} />
            </Pressable>
          </View>
        </View>

        {/* Balance */}
        <View style={styles().balanceCard}>
          {!isDark() && (
            <Image
              source={SKYLINE_ART}
              style={{ position: 'absolute', right: 0, bottom: 0, width: skylineW, height: skylineH }}
              resizeMode="stretch"
            />
          )}
          <View style={styles().balanceTop}>
            <Image source={COIN} style={{ width: 30, height: 30 }} resizeMode="stretch" />
            <Text style={styles().balanceLabel}>Yella Coin Balance</Text>
          </View>
          <View style={styles().balanceBottom}>
            <Image source={COIN} style={{ width: 40, height: 40 }} resizeMode="stretch" />
            <Text style={styles().balance}>{balance}</Text>
          </View>
        </View>

        {/* Always use */}
        <View style={styles().alwaysCard}>
          <Image source={SPARKLE} style={{ width: 46, height: 46 }} resizeMode="stretch" />
          <View style={{ flex: 1, marginHorizontal: spacing.sm }}>
            <Text style={styles().alwaysTitle}>Always use Yella Coins</Text>
            <Text style={styles().alwaysSub}>Get the best value on every ride!</Text>
          </View>
          <Switch
            value={always}
            onValueChange={onToggle}
            trackColor={{ false: isDark() ? colors.border : '#CBD5E1', true: T().blue }}
            thumbColor={'#FFFFFF'}
          />
        </View>

        {/* Tip */}
        <Pressable style={styles().tipCard} onPress={onLearn} accessibilityRole="button">
          <Image source={GIFT} style={{ width: 36, height: 36 }} resizeMode="stretch" />
          <Text style={styles().tipText}>Use Yella coins and get discounts on your rides</Text>
          <Ionicons name="chevron-forward" size={22} color={T().blue} />
        </Pressable>

        {/* Transactions */}
        <View style={styles().sectionRow}>
          <Ionicons name="pricetag" size={24} color={T().blue} />
          <Text style={styles().section}>COIN TRANSACTIONS</Text>
          <Pressable
            style={styles().viewAll}
            onPress={() => navigation.navigate('YellaCoinTransactions')}
            accessibilityRole="button"
            accessibilityLabel="View all coin transactions"
          >
            <Text style={styles().viewAllText}>View All</Text>
            <Ionicons name="arrow-forward" size={16} color={T().blue} style={{ marginLeft: 4 }} />
          </Pressable>
        </View>
        <View style={styles().listCard}>
          {loadError ? (
            <Text style={styles().empty}>Coin transaction history is unavailable.</Text>
          ) : txs.length === 0 ? (
            <View style={styles().emptyRow}>
              <Image source={WALLET} style={{ width: 118, height: 91 }} resizeMode="stretch" />
              <View style={{ flex: 1, marginLeft: spacing.sm }}>
                <Text style={styles().emptyTitle}>No coin transactions yet</Text>
                <Text style={styles().emptySub}>Start riding to earn Yella coins!</Text>
              </View>
            </View>
          ) : (
            <View style={styles().tx}>
              <Text style={styles().txText} numberOfLines={1}>{txs[0].text}</Text>
              <Text style={[styles().txCoins, txs[0].coins < 0 && styles().txCoinsUsed]}>
                {txs[0].coins >= 0 ? '+' : '\u2212'}{Math.abs(txs[0].coins)} coins
              </Text>
            </View>
          )}
        </View>

        {isDark() ? (
          <View style={{ marginTop: spacing.lg }}><PlanFooter /></View>
        ) : (
          <Image
            source={BOTTOM_ART}
            style={{ width, height: bottomH, marginTop: spacing.lg }}
            resizeMode="stretch"
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: T().page },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 22, fontWeight: '800', color: T().ink, marginLeft: 4 },
  content: { paddingBottom: 0 },
  hero: { justifyContent: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, ...(isDark() ? { marginHorizontal: 14, borderRadius: 28, overflow: 'hidden', backgroundColor: '#EEF5FE' } : {}) },
  heroText: { alignItems: 'flex-start' },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  heroTitle: { fontSize: 30, fontWeight: '900', color: INK, marginRight: 8 },
  heroSub: { fontSize: 17, fontWeight: '600', color: INK, marginBottom: spacing.md },
  point: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  pointText: { marginLeft: 10, fontSize: 16, fontWeight: '600', color: INK },
  learnBtn: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm,
    paddingHorizontal: 18, paddingVertical: 10, borderRadius: 22, backgroundColor: 'rgba(20,86,232,0.12)',
  },
  learnText: { fontSize: 14, fontWeight: '800', color: BLUE },
  balanceCard: {
    marginHorizontal: 14, marginTop: spacing.sm, padding: spacing.md, minHeight: 124,
    borderRadius: 28, backgroundColor: T().card, borderWidth: 2, borderColor: T().line,
    overflow: 'hidden', elevation: 2,
  },
  balanceTop: { flexDirection: 'row', alignItems: 'center' },
  balanceLabel: { marginLeft: 10, fontSize: 19, fontWeight: '800', color: T().ink },
  balanceBottom: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  balance: { marginLeft: 12, fontSize: 44, fontWeight: '900', color: T().ink },
  alwaysCard: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 14, marginTop: spacing.md,
    padding: spacing.md, borderRadius: 24, backgroundColor: T().card, borderWidth: 1, borderColor: isDark() ? colors.border : 'transparent', elevation: 1,
  },
  alwaysTitle: { fontSize: 17, fontWeight: '800', color: T().ink },
  alwaysSub: { fontSize: 13, color: T().muted, marginTop: 2 },
  tipCard: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 14, marginTop: spacing.sm,
    padding: spacing.md, borderRadius: 24, backgroundColor: T().tip, borderWidth: 1, borderColor: isDark() ? colors.border : 'transparent', 
  },
  tipText: { flex: 1, marginHorizontal: spacing.sm, fontSize: 14, fontWeight: '700', color: T().blue },
  sectionRow: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.sm,
    paddingHorizontal: 14,
  },
  section: { flex: 1, marginLeft: 10, fontSize: 19, fontWeight: '900', color: T().ink },
  viewAll: { flexDirection: 'row', alignItems: 'center' },
  viewAllText: { fontSize: 15, fontWeight: '800', color: T().blue },
  listCard: {
    marginHorizontal: 14, padding: spacing.md, borderRadius: 24, backgroundColor: T().card, borderWidth: 1, borderColor: isDark() ? colors.border : 'transparent', elevation: 1,
  },
  emptyRow: { flexDirection: 'row', alignItems: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: T().ink },
  emptySub: { fontSize: 13, color: T().muted, marginTop: 4 },
  empty: { textAlign: 'center', color: T().muted, paddingVertical: spacing.sm },
  tx: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  txText: { flex: 1, fontSize: 15, fontWeight: '600', color: T().ink },
  txCoins: { fontSize: 15, fontWeight: '800', color: GREEN },
  txCoinsUsed: { color: RED },
}));