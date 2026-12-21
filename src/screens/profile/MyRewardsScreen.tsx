import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Modal, ActivityIndicator, PanResponder, Image, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import { recordCoinRewardOpened } from '../../services/coinTransactionStore';
import { notify } from '../../services/notifications';
import HomeButton from '../../components/HomeButton';
import PlanFooter from '../../components/ui/PlanFooter';


const PAGE_BG = '#EEF4FE';
const INK = '#0F1F4A';
const MUTED = '#5B6B8C';
const DEEP_BLUE = '#0B3AA0';
const DARK_PAGE = '#0E121B';
const isDark = () => colors.scheme === 'dark';
// Colours for the body of the screen. The hero keeps its own light panel in dark theme, because its picture has a light background.
const T = () => (isDark()
  ? { page: DARK_PAGE, ink: colors.ink, muted: colors.muted, deep: '#8DB6FF', card: colors.surface, line: colors.border }
  : { page: PAGE_BG, ink: INK, muted: MUTED, deep: DEEP_BLUE, card: '#FFFFFF', line: '#DCE4F2' });

const HERO_ART = require('../../../assets/rewards/rewards-hero.webp');        // 340 x 242
const COIN_ICON = require('../../../assets/rewards/rewards-coin.webp');       // 78 x 74
const VOUCHER_ICON = require('../../../assets/rewards/rewards-voucher.webp'); // 86 x 72
const GIFT_ICON = require('../../../assets/rewards/rewards-gift.webp');       // 82 x 74
const BOTTOM_ART = require('../../../assets/rewards/rewards-bottom.webp');    // 719 x 160
// The whole scratch cover: blue background, gift and "Scratch here".
const SCRATCH_COVER = require('../../../assets/rewards/rewards-scratch-cover.webp'); // 756 x 756

// One colour for each scratch card, repeated if there are more cards.
const CARD_THEMES = [
  { bg: '#125CF1', art: require('../../../assets/rewards/rewards-card-blue.webp') },
  { bg: '#5C48DB', art: require('../../../assets/rewards/rewards-card-purple.webp') },
  { bg: '#FD7004', art: require('../../../assets/rewards/rewards-card-orange.webp') },
  { bg: '#19AE52', art: require('../../../assets/rewards/rewards-card-green.webp') },
]; // each picture is 312 x 218

type Props = NativeStackScreenProps<RootStackParamList, 'MyRewards'>;
type Kind = 'coins' | 'voucher' | 'gift';
export type Reward = { id: string; kind: Kind; title: string; detail: string; coins?: number };

// Sample rewards. Later these will come from the backend.
export const REWARDS: Reward[] = [
  { id: 's1', kind: 'voucher', title: '\u20B925 off', detail: 'On your next ride. Code: YELLA25' },
  { id: 's2', kind: 'gift', title: 'Water bottle', detail: 'A YellaRide gift. Claim details will follow.' },
  { id: 's3', kind: 'coins', title: '10 coins', detail: 'Added to your coin balance.', coins: 10 },
  { id: 's4', kind: 'voucher', title: '10% off', detail: 'On your next Bike ride. Code: BIKE10' },
];

const ICONS: Record<Kind, 'ticket' | 'gift' | 'star-sharp'> = {
  voucher: 'ticket',
  gift: 'gift',
  coins: 'star-sharp',
};

// Scratch area: SIZE x SIZE, covered by GRID x GRID small tiles.
const SIZE = 252;
const GRID = 18;
const TILE = SIZE / GRID;
const BRUSH = 22; // how far from the finger the cover is removed
const REVEAL_AT = 0.5; // open fully once half is scratched

// Opened cards are saved on this phone, separately for each phone number.
export async function storageKey() {
  const phone = (await AsyncStorage.getItem('userPhone')) ?? 'guest';
  return 'scratch:' + phone;
}

// The cover. Rubbing it removes tiles and shows the reward underneath.
function ScratchCover({ onReveal }: { onReveal: () => void }) {
  const [clearedTiles, setTiles] = useState(new Set<number>());
  const [pan] = useState(() => {
  const cleared = new Set<number>();
  let origin = { x: 0, y: 0 };
  let last = { x: 0, y: 0 };
  let finished = false;

  const clearAt = (x: number, y: number) => {
    for (let row = 0; row < GRID; row++) {
      for (let col = 0; col < GRID; col++) {
        const dx = (col + 0.5) * TILE - x;
        const dy = (row + 0.5) * TILE - y;
        if (dx * dx + dy * dy <= BRUSH * BRUSH) cleared.add(row * GRID + col);
      }
    }
  };

  // Clear along the whole path, so a fast swipe leaves no gaps.
  const scratchTo = (x: number, y: number) => {
    const from = last;
    const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / (BRUSH / 2)));
    for (let i = 1; i <= steps; i++) {
      clearAt(from.x + ((x - from.x) * i) / steps, from.y + ((y - from.y) * i) / steps);
    }
    last = { x, y };
    setTiles(new Set(cleared));
    if (!finished && cleared.size >= GRID * GRID * REVEAL_AT) {
      finished = true;
      onReveal();
    }
  };

  return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { pageX, pageY, locationX, locationY } = e.nativeEvent;
        origin = { x: pageX - locationX, y: pageY - locationY };
        last = { x: locationX, y: locationY };
        scratchTo(locationX, locationY);
      },
      onPanResponderMove: (e) => {
        const { pageX, pageY } = e.nativeEvent;
        scratchTo(pageX - origin.x, pageY - origin.y);
      },
    });
  });

  const tiles = [];
  for (let i = 0; i < GRID * GRID; i++) {
    if (clearedTiles.has(i)) continue;
    const row = Math.floor(i / GRID);
    const col = i % GRID;
    // Each tile shows its own piece of the cover picture, so the tiles
    // together look like one image. Scratching removes the pieces.
    tiles.push(
      <View key={i} style={[styles().tile, { left: col * TILE, top: row * TILE }]}>
        <Image
          source={SCRATCH_COVER}
          style={{ position: 'absolute', left: -col * TILE, top: -row * TILE, width: SIZE, height: SIZE }}
          resizeMode="stretch"
          fadeDuration={0}
        />
      </View>
    );
  }

  return (
    <View style={StyleSheet.absoluteFill} {...pan.panHandlers}>
      {/* The children ignore touches, so positions are measured from the cover itself. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {tiles}
      </View>
    </View>
  );
}

export default function MyRewardsScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [opened, setOpened] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState<Reward | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(await storageKey());
        if (raw) setOpened(JSON.parse(raw));
      } catch (e) {
        console.log('Loading rewards failed:', e);
      }
      setLoaded(true);
    })();
  }, []);

  const won = REWARDS.filter((r) => opened.includes(r.id));
  const coins = won.reduce((sum, r) => sum + (r.coins ?? 0), 0);
  const vouchers = won.filter((r) => r.kind === 'voucher').length;
  const gifts = won.filter((r) => r.kind === 'gift').length;

  const onReveal = async (id: string) => {
    const next = opened.includes(id) ? opened : [...opened, id];
    setOpened(next);
    try {
      await AsyncStorage.setItem(await storageKey(), JSON.stringify(next));
    } catch (e) {
      console.log('Saving reward failed:', e);
    }
    const reward = REWARDS.find((r) => r.id === id);
    if (reward?.kind === 'coins') {
      try { await recordCoinRewardOpened(id); }
      catch (e) { console.log('Saving coin transaction time failed:', e); }
    }
    // In-app notification. Saved once per scratch card.
    if (reward) {
      if (reward.kind === 'coins') {
        const total = REWARDS
          .filter((r) => r.kind === 'coins' && next.includes(r.id))
          .reduce((sum, r) => sum + (r.coins ?? 0), 0);
        void notify({
          key: 'reward:' + id,
          title: '\uD83E\uDE99 Yella Coins earned',
          body: '+' + (reward.coins ?? 0) + ' coins from your scratch card. Balance: ' + total + ' coins.',
          target: { type: 'coins' },
        });
      } else {
        void notify({
          key: 'reward:' + id,
          title: reward.kind === 'voucher' ? '\uD83C\uDF9F\uFE0F You won a voucher' : '\uD83C\uDF81 You won a gift',
          body: reward.title + '. ' + reward.detail,
          target: { type: 'rewards' },
        });
      }
    }
  };

  const isActiveOpen = !!active && opened.includes(active.id);

  // Exact picture sizes, worked out from the screen width.
  const heroArtW = Math.round(width * 0.5);
  const heroArtH = Math.round((heroArtW * 242) / 340);
  const cardW = Math.floor((width - 28 - 14) / 2);
  const cardH = Math.round(cardW * 1.3);
  const cardArtH = Math.round((cardW * 218) / 312);
  const bottomH = Math.round((width * 160) / 719);

  const stats = [
    { label: 'Coins', value: coins, icon: COIN_ICON, w: 40, h: 38 },
    { label: 'Vouchers', value: vouchers, icon: VOUCHER_ICON, w: 46, h: 38 },
    { label: 'Gifts', value: gifts, icon: GIFT_ICON, w: 42, h: 38 },
  ];

  return (
    <View style={ui().container}>
      <View style={[ui().header, { paddingTop: insets.top + 8 }]}>
        <Pressable style={ui().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={T().ink} />
        </Pressable>
        <Text style={ui().headerTitle} numberOfLines={1}>My Rewards</Text>
        <HomeButton />
        <Pressable style={ui().help} onPress={() => navigation.navigate('Help')}>
          <Ionicons name="help-circle-outline" size={20} color={T().ink} />
          <Text style={ui().helpText}>Help</Text>
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 0 }}>
        {/* Hero */}
        <View style={[ui().hero, { height: heroArtH }]}>
          <Image source={HERO_ART} style={{ width: heroArtW, height: heroArtH }} resizeMode="stretch" />
          <View style={ui().heroTextBox}>
            <View style={ui().heroTextTilt}>
              <Text style={ui().heroLine1}>Collect Rewards</Text>
              <Text style={ui().heroLine2}>and Make Your Journey</Text>
              <Text style={ui().heroLine3}>More Exciting!</Text>
              <View style={ui().swoosh} />
            </View>
          </View>
        </View>

        {/* Totals */}
        <View style={ui().summary}>
          {stats.map((s, i) => (
            <View key={s.label} style={[ui().stat, i > 0 && ui().divider]}>
              <Image source={s.icon} style={{ width: s.w, height: s.h }} resizeMode="stretch" />
              <Text style={ui().statLabel}>{s.label}</Text>
              <Text style={ui().statValue}>{s.value}</Text>
            </View>
          ))}
        </View>

        {/* Scratch cards */}
        {!loaded ? (
          <ActivityIndicator color={colors.power} style={{ marginTop: spacing.xl }} />
        ) : (
          <View style={ui().grid}>
            {REWARDS.map((r, index) => {
              const isOpen = opened.includes(r.id);
              const theme = CARD_THEMES[index % CARD_THEMES.length];
              return (
                <Pressable
                  key={r.id}
                  style={[ui().card, { width: cardW, height: cardH, backgroundColor: theme.bg }]}
                  onPress={() => setActive(r)}
                  accessibilityRole="button"
                  accessibilityLabel={isOpen ? r.title : 'Scratch card'}
                >
                  <Image
                    source={theme.art}
                    style={{ position: 'absolute', top: 4, left: 0, width: cardW, height: cardArtH }}
                    resizeMode="stretch"
                  />
                  <View style={ui().cardBottom}>
                    <Text style={ui().cardTitle} numberOfLines={1}>{isOpen ? r.title : 'Scratch Card'}</Text>
                    <Text style={ui().cardSub} numberOfLines={1}>
                      {isOpen ? 'Reward unlocked' : 'Scratch & win exciting rewards'}
                    </Text>
                    <View style={ui().cardBtn}>
                      <Text style={[ui().cardBtnText, { color: theme.bg }]}>{isOpen ? 'View' : 'Get Now'}</Text>
                      <Ionicons name="chevron-forward" size={14} color={theme.bg} style={{ marginLeft: 4 }} />
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {isDark() ? (
          <View style={{ marginTop: spacing.sm }}><PlanFooter /></View>
        ) : (
          <Image
            source={BOTTOM_ART}
            style={{ width, height: bottomH, marginTop: spacing.sm }}
            resizeMode="stretch"
          />
        )}
      </ScrollView>

      <Modal visible={!!active} transparent animationType="fade" onRequestClose={() => setActive(null)}>
        <View style={styles().backdrop}>
          {active && (
            <View style={styles().popup}>
              <Text style={styles().popupTitle}>
                {isActiveOpen ? 'You won!' : 'Scratch to see your reward'}
              </Text>

              <View style={styles().scratchBox}>
                <Ionicons name={ICONS[active.kind]} size={72} color={colors.power} />
                <Text style={styles().rewardTitle}>{active.title}</Text>
                <Text style={styles().rewardDetail}>{active.detail}</Text>
                {!isActiveOpen && <ScratchCover key={active.id} onReveal={() => onReveal(active.id)} />}
              </View>

              <Pressable style={styles().primary} onPress={() => setActive(null)}>
                <Text style={styles().primaryText}>{isActiveOpen ? 'Done' : 'Close'}</Text>
              </Pressable>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

// New look. Fixed light colours, so it matches the design in any theme.
const ui = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: T().page },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingBottom: spacing.sm },
  back: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: T().card, borderWidth: 1, borderColor: isDark() ? colors.border : 'transparent',
    alignItems: 'center', justifyContent: 'center', elevation: 1,
  },
  headerTitle: { flex: 1, fontSize: 24, fontWeight: '900', color: T().deep, marginLeft: 12 },
  help: {
    flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: spacing.md,
    borderRadius: 22, backgroundColor: T().card, borderWidth: 1, borderColor: isDark() ? colors.border : 'transparent', elevation: 1, marginLeft: 8,
  },
  helpText: { marginLeft: 6, fontSize: 15, fontWeight: '800', color: T().ink },
  hero: { flexDirection: 'row', alignItems: 'flex-end', ...(isDark() ? { marginHorizontal: 14, borderRadius: 28, overflow: 'hidden', backgroundColor: '#EEF4FE' } : {}) },
  heroTextBox: { flex: 1, justifyContent: 'center', alignSelf: 'stretch', paddingRight: spacing.sm },
  heroTextTilt: { transform: [{ rotate: '-5deg' }] },
  heroLine1: { fontSize: 22, fontWeight: '900', color: DEEP_BLUE },
  heroLine2: { fontSize: 13, fontWeight: '800', color: DEEP_BLUE, marginTop: 2 },
  heroLine3: { fontSize: 18, fontWeight: '900', color: DEEP_BLUE, marginTop: 2 },
  swoosh: { width: 90, height: 4, borderRadius: 2, backgroundColor: '#FFC21A', marginTop: 6, marginLeft: 20 },
  summary: {
    flexDirection: 'row', marginHorizontal: 12, marginTop: -6, paddingVertical: spacing.md,
    borderRadius: 28, backgroundColor: T().card, borderWidth: 1, borderColor: isDark() ? colors.border : 'transparent', elevation: 3,
  },
  stat: { flex: 1, alignItems: 'center' },
  divider: { borderLeftWidth: 1, borderLeftColor: T().line },
  statLabel: { fontSize: 15, fontWeight: '600', color: T().muted, marginTop: 4 },
  statValue: { fontSize: 30, fontWeight: '900', color: T().ink },
  grid: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between',
    paddingHorizontal: 14, marginTop: spacing.md,
  },
  card: { borderRadius: 24, overflow: 'hidden', marginBottom: 14, elevation: 3 },
  cardBottom: { position: 'absolute', left: 0, right: 0, bottom: 12, alignItems: 'center', paddingHorizontal: 10 },
  cardTitle: { fontSize: 17, fontWeight: '900', color: '#FFFFFF' },
  cardSub: { fontSize: 10.5, color: 'rgba(255,255,255,0.88)', marginTop: 2 },
  cardBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch',
    marginTop: 8, marginHorizontal: 6, paddingVertical: 8, borderRadius: 20, backgroundColor: '#FFFFFF',
  },
  cardBtnText: { fontSize: 14, fontWeight: '900' },
}));

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  top: {
    backgroundColor: colors.powerLight, paddingBottom: spacing.lg,
    borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card,
  },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 24, fontWeight: '800', color: colors.ink, marginLeft: 6 },
  help: {
    flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: spacing.md,
    borderRadius: 22, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface,
  },
  helpText: { marginLeft: 6, fontSize: 15, fontWeight: '700', color: colors.ink },
  summary: {
    flexDirection: 'row', marginHorizontal: spacing.md, marginTop: spacing.md, paddingVertical: spacing.lg,
    borderRadius: radius.card, backgroundColor: colors.surface, elevation: 3,
  },
  stat: { flex: 1, alignItems: 'center' },
  divider: { borderLeftWidth: 1, borderLeftColor: colors.border },
  statLabel: { fontSize: 15, fontWeight: '700', color: colors.muted },
  statValue: { fontSize: 30, fontWeight: '800', color: colors.ink, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', padding: spacing.md },
  card: {
    width: '47%', aspectRatio: 1, marginBottom: spacing.md, padding: spacing.sm,
    alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.card, backgroundColor: colors.power, elevation: 2,
  },
  cardOpen: { backgroundColor: colors.powerLight },
  cardText: { marginTop: spacing.sm, fontSize: 15, fontWeight: '800', color: colors.white, textAlign: 'center' },
  cardTextOpen: { color: colors.ink },
  backdrop: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    padding: spacing.md, backgroundColor: 'rgba(0,0,0,0.6)',
  },
  popup: { alignItems: 'center', padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.surface },
  popupTitle: { width: SIZE, fontSize: 18, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  scratchBox: {
    width: SIZE, height: SIZE, marginTop: spacing.md, alignItems: 'center', justifyContent: 'center',
    padding: spacing.md, overflow: 'hidden', borderRadius: radius.card, backgroundColor: colors.powerLight,
  },
  rewardTitle: { marginTop: spacing.sm, fontSize: 26, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  rewardDetail: { marginTop: 6, fontSize: 14, color: colors.muted, textAlign: 'center' },
  // One pixel larger than the grid step, so no lines show between tiles.
  // Blue shows only for a moment while the picture loads.
  tile: {
    position: 'absolute', width: TILE + 1, height: TILE + 1,
    overflow: 'hidden', backgroundColor: '#005BFE',
  },
  hint: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center', justifyContent: 'center',
  },
  hintText: { marginTop: spacing.sm, fontSize: 18, fontWeight: '800', color: colors.white },
  primary: {
    alignSelf: 'stretch', alignItems: 'center', marginTop: spacing.md, paddingVertical: 14,
    borderRadius: radius.button, backgroundColor: colors.power,
  },
  primaryText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));