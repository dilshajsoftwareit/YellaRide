import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, ScrollView, Modal, ActivityIndicator, PanResponder } from 'react-native';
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
  const cleared = useRef(new Set<number>());
  const origin = useRef({ x: 0, y: 0 });
  const last = useRef({ x: 0, y: 0 });
  const finished = useRef(false);
  const [, setCount] = useState(0);

  const clearAt = (x: number, y: number) => {
    for (let row = 0; row < GRID; row++) {
      for (let col = 0; col < GRID; col++) {
        const dx = (col + 0.5) * TILE - x;
        const dy = (row + 0.5) * TILE - y;
        if (dx * dx + dy * dy <= BRUSH * BRUSH) cleared.current.add(row * GRID + col);
      }
    }
  };

  // Clear along the whole path, so a fast swipe leaves no gaps.
  const scratchTo = (x: number, y: number) => {
    const from = last.current;
    const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / (BRUSH / 2)));
    for (let i = 1; i <= steps; i++) {
      clearAt(from.x + ((x - from.x) * i) / steps, from.y + ((y - from.y) * i) / steps);
    }
    last.current = { x, y };
    setCount(cleared.current.size);
    if (!finished.current && cleared.current.size >= GRID * GRID * REVEAL_AT) {
      finished.current = true;
      onReveal();
    }
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { pageX, pageY, locationX, locationY } = e.nativeEvent;
        origin.current = { x: pageX - locationX, y: pageY - locationY };
        last.current = { x: locationX, y: locationY };
        scratchTo(locationX, locationY);
      },
      onPanResponderMove: (e) => {
        const { pageX, pageY } = e.nativeEvent;
        scratchTo(pageX - origin.current.x, pageY - origin.current.y);
      },
    })
  ).current;

  const tiles = [];
  for (let i = 0; i < GRID * GRID; i++) {
    if (cleared.current.has(i)) continue;
    const row = Math.floor(i / GRID);
    const col = i % GRID;
    tiles.push(
      <View key={i} style={[styles().tile, { left: col * TILE, top: row * TILE }]} />
    );
  }

  return (
    <View style={StyleSheet.absoluteFill} {...pan.panHandlers}>
      {/* The children ignore touches, so positions are measured from the cover itself. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {tiles}
        {cleared.current.size === 0 && (
          <View style={styles().hint}>
            <Ionicons name="gift" size={64} color={colors.white} />
            <Text style={styles().hintText}>Scratch here</Text>
          </View>
        )}
      </View>
    </View>
  );
}

export default function MyRewardsScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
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

  const stats = [
    { label: 'Coins', value: coins },
    { label: 'Vouchers', value: vouchers },
    { label: 'Gifts', value: gifts },
  ];

  return (
    <View style={styles().container}>
      <View style={[styles().top, { paddingTop: insets.top }]}>
        <View style={styles().header}>
          <Pressable style={styles().back} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.ink} />
          </Pressable>
          <Text style={styles().headerTitle} numberOfLines={1}>My Rewards</Text>
          <HomeButton />
          <Pressable style={styles().help} onPress={() => navigation.navigate('Help')}>
            <Ionicons name="help-circle-outline" size={20} color={colors.ink} />
            <Text style={styles().helpText}>Help</Text>
          </Pressable>
        </View>

        <View style={styles().summary}>
          {stats.map((s, i) => (
            <View key={s.label} style={[styles().stat, i > 0 && styles().divider]}>
              <Text style={styles().statLabel}>{s.label}</Text>
              <Text style={styles().statValue}>{s.value}</Text>
            </View>
          ))}
        </View>
      </View>

      {!loaded ? (
        <ActivityIndicator color={colors.power} style={{ marginTop: spacing.xl }} />
      ) : (
        <ScrollView contentContainerStyle={[styles().grid, { paddingBottom: insets.bottom + 24 }]}>
          {REWARDS.map((r) => {
            const isOpen = opened.includes(r.id);
            return (
              <Pressable key={r.id} style={[styles().card, isOpen && styles().cardOpen]} onPress={() => setActive(r)}>
                <Ionicons
                  name={isOpen ? ICONS[r.kind] : 'gift'}
                  size={56}
                  color={isOpen ? colors.power : colors.white}
                />
                <Text style={[styles().cardText, isOpen && styles().cardTextOpen]}>
                  {isOpen ? r.title : 'Scratch card'}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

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
  tile: { position: 'absolute', width: TILE + 1, height: TILE + 1, backgroundColor: colors.power },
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