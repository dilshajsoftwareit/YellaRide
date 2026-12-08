import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { PAY_OPTIONS, getPaymentPrefs, saveMethod, type PayOption } from '../../services/paymentPrefs';
import { getBalance, LOW_BALANCE } from '../../services/wallet';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'PaymentOptions'>;

export default function PaymentOptionsScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const [method, setMethod] = useState('Cash');
  const [balance, setBalance] = useState(0);

  useEffect(() => {
    getPaymentPrefs().then((p) => setMethod(p.method));
    getBalance().then(setBalance);
  }, []);

  const onPick = (o: PayOption) => {
    // Wallet cannot be chosen with no money in it.
    if (o.id === 'wallet' && balance <= 0) {
      localizedAlert('Not enough balance', 'Your wallet is empty. Add money to pay with Wallet.');
      return;
    }
    setMethod(o.label);
  };

  const onDone = async () => {
    await saveMethod(method);
    navigation.goBack();
  };

  const low = balance < LOW_BALANCE;

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Payment method</Text>
      </View>

      <ScrollView contentContainerStyle={styles().content}>
        <Text style={styles().section}>Pay with</Text>
        {PAY_OPTIONS.map((o) => {
          const on = method === o.label;
          const isWallet = o.id === 'wallet';
          const sub = isWallet ? (low ? 'Low balance: ' : 'Balance: ') + '\u20B9' + balance : o.sub;
          return (
            <Pressable
              key={o.id}
              style={[styles().option, on && styles().optionOn]}
              onPress={() => onPick(o)}
            >
              <View style={[styles().badge, { backgroundColor: o.color }]}>
                <Text style={styles().badgeText}>{o.badge}</Text>
              </View>
              <View style={{ flex: 1, marginHorizontal: spacing.sm }}>
                <Text style={styles().name}>{o.label}</Text>
                <Text style={[styles().sub, isWallet && low && styles().subLow]}>{sub}</Text>
              </View>
              <Ionicons
                name={on ? 'radio-button-on' : 'radio-button-off'}
                size={24}
                color={on ? colors.power : colors.muted}
              />
            </Pressable>
          );
        })}

        <View style={styles().note}>
          <Ionicons name="information-circle" size={20} color={colors.muted} />
          <Text style={styles().noteText}>
            Wallet payments are taken from your balance at the end of the trip. UPI and Cash are paid at the end of the trip too. Here you only choose how you want to pay.
          </Text>
        </View>
      </ScrollView>

      <View style={[styles().footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable style={styles().button} onPress={onDone}>
          <Text style={styles().buttonText}>Done</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: colors.ink, marginLeft: 4 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  section: { fontSize: 16, fontWeight: '700', color: colors.ink, marginBottom: spacing.sm },
  option: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.md, marginBottom: spacing.sm,
    borderRadius: radius.card, borderWidth: 1.5, borderColor: colors.border,
  },
  optionOn: { borderColor: colors.power, backgroundColor: colors.powerLight },
  badge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 14, fontWeight: '800', color: colors.white },
  name: { fontSize: 15, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  subLow: { color: colors.danger },
  note: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.md, marginTop: spacing.sm,
    borderRadius: radius.card, backgroundColor: colors.background,
  },
  noteText: { flex: 1, marginLeft: spacing.sm, fontSize: 13, color: colors.ink },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  button: { backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));