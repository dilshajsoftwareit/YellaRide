import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, Image, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { PAY_OPTIONS, getPaymentPrefs, saveMethod, type PayOption } from '../../services/paymentPrefs';
import { getBalance } from '../../services/wallet';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Payments'>;

const LOW_BALANCE = 50;

// Same footer picture as the other screens.
const planImages = {
  footer: require('../../../assets/plan/footer-wave.png'),
  footerDark: require('../../../assets/plan/footer-wave-dark.png'),
};
const DARK_PAGE = '#0E121B';
const edge = () => (colors.scheme === 'dark' ? colors.border : 'transparent');

function OptionRow({
  o, sub, subLow, on, first, onPress,
}: { o: PayOption; sub: string; subLow?: boolean; on: boolean; first: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles().row, !first && styles().rowBorder]} onPress={onPress}>
      <View style={[styles().badge, { backgroundColor: o.color }]}>
        <Text style={styles().badgeText}>{o.badge}</Text>
      </View>
      <View style={{ flex: 1, marginHorizontal: spacing.sm }}>
        <Text style={styles().name}>{o.label}</Text>
        <Text style={[styles().sub, subLow && styles().subLow]}>{sub}</Text>
      </View>
      <Ionicons
        name={on ? 'radio-button-on' : 'radio-button-off'}
        size={24}
        color={on ? colors.power : colors.muted}
      />
    </Pressable>
  );
}

export default function PaymentsScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  // Picture sizes as a share of screen width.
  const footerH = Math.round(screenW * 0.30);      // visible footer height (above the system bar)
  const footerImgH = Math.round(screenW / 1.988);  // footer-wave.png is 815x410
  const [loading, setLoading] = useState(true);
  const [method, setMethod] = useState('Cash');
  const [balance, setBalance] = useState(0);

  const load = useCallback(async () => {
    const [p, b] = await Promise.all([getPaymentPrefs(), getBalance()]);
    setMethod(p.method);
    setBalance(b);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onSelect = async (o: PayOption) => {
    await saveMethod(o.label);
    setMethod(o.label);
  };

  // Placeholder. Later: the Cashfree payment sheet and POST /wallet/topup.
  const onAddMoney = () =>
    localizedAlert('Add Money', 'Adding money to your wallet is available soon, with online payments.');

  if (loading) {
    return (
      <View style={[styles().center, { paddingTop: insets.top }]}>
        <ActivityIndicator color={colors.power} size="large" />
      </View>
    );
  }

  const low = balance < LOW_BALANCE;

  // The sub line under each method. Wallet shows the balance.
  const subFor = (o: PayOption) =>
    o.id === 'wallet' ? (low ? 'Low balance: ' : 'Balance: ') + '\u20B9' + balance : o.sub;

  return (
    <LinearGradient
      colors={colors.scheme === 'dark' ? [DARK_PAGE, DARK_PAGE, DARK_PAGE] : ['#DCEAFF', '#EEF4FF', '#FFFFFF']}
      locations={[0, 0.45, 1]}
      style={[styles().container, { paddingTop: insets.top }]}
    >
      {/* Footer picture at the bottom of the screen */}
      <View style={[styles().footerWrap, { height: footerH + insets.bottom }]} pointerEvents="none">
        <Image
          source={colors.scheme === 'dark' ? planImages.footerDark : planImages.footer}
          style={[styles().footerImage, { width: screenW, height: footerImgH }]}
          resizeMode="cover"
        />
      </View>

      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Payments</Text>
        <Pressable style={styles().helpBtn} onPress={() => navigation.navigate('Help')}>
          <Ionicons name="help-circle-outline" size={20} color={colors.ink} />
          <Text style={styles().helpText}>Help</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles().content, { paddingBottom: footerH + insets.bottom + spacing.lg }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles().section}>Pay with</Text>
        <View style={styles().card}>
          {PAY_OPTIONS.map((o, i) => (
            <OptionRow
              key={o.id}
              o={o}
              sub={subFor(o)}
              subLow={o.id === 'wallet' && low}
              first={i === 0}
              on={method === o.label}
              onPress={() => onSelect(o)}
            />
          ))}
        </View>

        <Text style={styles().section}>Wallets</Text>
        <View style={styles().card}>
          <Pressable style={styles().walletRow} onPress={() => navigation.navigate('Wallet')}>
            <View style={styles().walletIcon}>
              <Ionicons name="wallet-outline" size={24} color={colors.power} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles().walletName}>Yella Wallet</Text>
              <Text style={[styles().balance, low && styles().balanceLow]}>
                {low ? 'Low balance: ' : 'Balance: '}{'\u20B9'}{balance}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.ink} />
          </Pressable>
          <Pressable style={styles().addMoney} onPress={onAddMoney}>
            <Ionicons name="add" size={22} color={colors.power} />
            <Text style={styles().addMoneyText}>Add Money</Text>
          </Pressable>
        </View>

        <View style={[styles().card, { marginTop: spacing.lg }]}>
          <Pressable style={styles().passbookRow} onPress={() => navigation.navigate('Passbook')}>
            <View style={styles().walletIcon}>
              <Ionicons name="receipt-outline" size={24} color={colors.power} />
            </View>
            <Text style={styles().passbookText}>Passbook</Text>
            <Ionicons name="chevron-forward" size={20} color={colors.ink} />
          </Pressable>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  footerWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  footerImage: { position: 'absolute', left: 0, bottom: 0 },

  // Top bar
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 24, fontWeight: '800', color: colors.ink, marginLeft: 6 },
  helpBtn: {
    flexDirection: 'row', alignItems: 'center', minHeight: 38, paddingHorizontal: 14,
    borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: edge(),
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  helpText: { marginLeft: 6, fontSize: 14, fontWeight: '700', color: colors.ink },

  content: { paddingHorizontal: spacing.md, paddingTop: spacing.md },
  section: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: spacing.lg, marginBottom: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: edge(),
    paddingHorizontal: spacing.md,
    elevation: 2,
    shadowColor: '#1F3A6B', shadowOpacity: 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },

  // Wallet card
  walletRow: { flexDirection: 'row', alignItems: 'center', paddingTop: spacing.md },
  walletIcon: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.powerLight,
    alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm,
  },
  walletName: { fontSize: 17, fontWeight: '800', color: colors.ink },
  balance: { fontSize: 14, fontWeight: '600', color: colors.muted, marginTop: 2 },
  balanceLow: { color: colors.danger },
  addMoney: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44,
    paddingHorizontal: spacing.lg, borderRadius: 22, backgroundColor: colors.powerLight,
    marginVertical: spacing.md,
  },
  addMoneyText: { marginLeft: 8, fontSize: 16, fontWeight: '800', color: colors.power },

  // Pay with rows
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
  badge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 13, fontWeight: '800', color: colors.white },
  name: { fontSize: 16, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  subLow: { color: colors.danger },
  passbookRow: { flexDirection: 'row', alignItems: 'center', minHeight: 64 },
  passbookText: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.ink },
}));