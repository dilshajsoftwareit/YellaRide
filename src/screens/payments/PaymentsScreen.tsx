import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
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

const pick = (ids: string[]) => PAY_OPTIONS.filter((o) => ids.indexOf(o.id) >= 0);
const UPI_APPS = pick(['gpay', 'phonepe', 'paytm', 'upi']);
const PAY_LATER = pick(['drop']);
const OTHERS = pick(['cash', 'card']);

function OptionRow({
  o, on, first, onPress,
}: { o: PayOption; on: boolean; first: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles().row, !first && styles().rowBorder, !o.enabled && styles().rowOff]} onPress={onPress}>
      <View style={[styles().badge, { backgroundColor: o.color }]}>
        <Text style={styles().badgeText}>{o.badge}</Text>
      </View>
      <View style={{ flex: 1, marginHorizontal: spacing.sm }}>
        <Text style={styles().name}>{o.label}</Text>
        {o.id === 'drop' || o.id === 'upi' || !o.enabled ? <Text style={styles().sub}>{o.sub}</Text> : null}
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
    if (!o.enabled) {
      localizedAlert(o.label, 'Cards are added with the payment partner later.');
      return;
    }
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

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Payments</Text>
        <Pressable style={styles().helpBtn} onPress={() => navigation.navigate('Help')}>
          <Ionicons name="help-circle-outline" size={22} color={colors.ink} />
          <Text style={styles().helpText}>Help</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles().content} showsVerticalScrollIndicator={false}>
        <Text style={styles().section}>Wallets</Text>
        <View style={styles().card}>
          <Pressable style={styles().walletRow} onPress={() => navigation.navigate('Wallet')}>
            <View style={styles().walletIcon}>
              <Ionicons name="wallet-outline" size={26} color={colors.ink} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles().walletName}>Yella Wallet</Text>
              <Text style={[styles().balance, low && styles().balanceLow]}>
                {low ? 'Low balance: ' : 'Balance: '}{'\u20B9'}{balance}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={colors.ink} />
          </Pressable>
          <Pressable style={styles().addMoney} onPress={onAddMoney}>
            <Ionicons name="add" size={22} color={colors.ink} />
            <Text style={styles().addMoneyText}>Add Money</Text>
          </Pressable>
        </View>

        <Text style={styles().section}>Pay by any UPI app</Text>
        <View style={styles().card}>
          {UPI_APPS.map((o, i) => (
            <OptionRow key={o.id} o={o} first={i === 0} on={method === o.label} onPress={() => onSelect(o)} />
          ))}
        </View>

        <Text style={styles().section}>Pay Later</Text>
        <View style={styles().card}>
          {PAY_LATER.map((o, i) => (
            <OptionRow key={o.id} o={o} first={i === 0} on={method === o.label} onPress={() => onSelect(o)} />
          ))}
        </View>

        <Text style={styles().section}>Others</Text>
        <View style={styles().card}>
          {OTHERS.map((o, i) => (
            <OptionRow key={o.id} o={o} first={i === 0} on={method === o.label} onPress={() => onSelect(o)} />
          ))}
        </View>

        <View style={[styles().card, { marginTop: spacing.lg }]}>
          <Pressable style={styles().passbookRow} onPress={() => navigation.navigate('Passbook')}>
            <Ionicons name="receipt-outline" size={26} color={colors.ink} style={{ width: 44 }} />
            <Text style={styles().passbookText}>Passbook</Text>
            <Ionicons name="chevron-forward" size={22} color={colors.ink} />
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm,
    backgroundColor: colors.surface, elevation: 3,
  },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 22, fontWeight: '800', color: colors.ink, marginLeft: 4 },
  helpBtn: {
    flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: spacing.md,
    borderRadius: 22, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface,
  },
  helpText: { marginLeft: 6, fontSize: 15, fontWeight: '700', color: colors.ink },
  content: { padding: spacing.md, paddingBottom: spacing.xl * 2 },
  section: { fontSize: 18, fontWeight: '800', color: colors.ink, marginTop: spacing.md, marginBottom: spacing.sm },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, paddingHorizontal: spacing.md, elevation: 1 },
  walletRow: { flexDirection: 'row', alignItems: 'center', paddingTop: spacing.md },
  walletIcon: { width: 44 },
  walletName: { fontSize: 17, fontWeight: '800', color: colors.ink },
  balance: { fontSize: 14, fontWeight: '600', color: colors.muted, marginTop: 2 },
  balanceLow: { color: colors.danger },
  addMoney: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 48,
    paddingHorizontal: spacing.lg, borderRadius: 24, borderWidth: 1.5, borderColor: colors.border,
    marginVertical: spacing.md,
  },
  addMoneyText: { marginLeft: 8, fontSize: 16, fontWeight: '700', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
  rowOff: { opacity: 0.55 },
  badge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 13, fontWeight: '800', color: colors.white },
  name: { fontSize: 16, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  passbookRow: { flexDirection: 'row', alignItems: 'center', minHeight: 64 },
  passbookText: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.ink },
}));