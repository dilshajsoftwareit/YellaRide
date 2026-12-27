import { cards } from '../../theme/cards';
import { usePageStyle } from '../../theme/AppBackground';
import { localizedAlert, LocalizedText as Text, LocalizedPressable as Pressable } from '../../i18n/Localized';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getBalance, payFromWallet } from '../../services/wallet';
import { saveParcelPayment } from '../../services/parcels';
import { recordParcel } from '../../services/history';
import { getPaymentPrefs, normalizeMethod, saveMethod } from '../../services/paymentPrefs';
import { notify } from '../../services/notifications';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelPayment'>;

const DARK_PAGE = '#0E121B';
const isDark = () => colors.scheme === 'dark';
const pageColor = () => (isDark() ? DARK_PAGE : colors.primarySoft);
const softColor = () => (isDark() ? colors.border : colors.primaryDisabled);

export default function ParcelPaymentScreen({ navigation, route }: Props) {
  const pageStyle = usePageStyle();
  const insets = useSafeAreaInsets();
  const { parcel, waitCharge } = route.params;
  const [method, setMethod] = useState(normalizeMethod(parcel.paymentMethod));
  const [balance, setBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(!parcel.paymentMethod);
  const [paying, setPaying] = useState(false);
  const [paid, setPaid] = useState(!!parcel.paidAt);
  const choosingPayment = useRef(false);
  const busy = useRef(false);
  const total = parcel.fare + waitCharge;
  const cash = method === 'Cash';
  const wallet = method === 'Wallet';
  const disabled = loading || paying;

  // Older bookings may have no method. Otherwise keep the booking selection.
  useEffect(() => {
    if (parcel.paymentMethod) return;
    getPaymentPrefs().then(p => setMethod(p.method)).catch(() => setMethod('Cash'))
      .finally(() => setLoading(false));
  }, [parcel.paymentMethod]);

  useFocusEffect(useCallback(() => {
    let active = true;
    getBalance().then(value => { if (active) setBalance(value); });
    if (choosingPayment.current) {
      choosingPayment.current = false;
      getPaymentPrefs().then(p => setMethod(p.method))
        .catch(() => localizedAlert('Could not load payment method', 'Please try again.'))
        .finally(() => {
          busy.current = false;
          setLoading(false);
        });
    }
    return () => { active = false; };
  }, []));

  const openPaymentOptions = async () => {
    if (busy.current || disabled || paid) return;
    busy.current = true;
    setLoading(true);
    try {
      await saveMethod(method);
      choosingPayment.current = true;
      navigation.navigate('PaymentOptions', { fare: total });
    } catch {
      choosingPayment.current = false;
      busy.current = false;
      setLoading(false);
      localizedAlert('Could not open payment options', 'Please try again.');
    }
  };

  const onPay = async () => {
    if (busy.current || disabled) return;
    busy.current = true;
    setPaying(true);
    let settled = paid;
    try {
      if (!settled) {
        if (wallet) {
          const result = await payFromWallet(total, 'parcel-' + parcel.id, parcel.drop.name, 'parcel');
          setBalance(result.balance);
          if (!result.ok) {
            if (result.balance < total) {
              localizedAlert('Not enough balance',
                'Your wallet has \u20B9' + result.balance + ' but this parcel needs \u20B9' + total + '.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Add money', onPress: () => navigation.navigate('Wallet') },
                  { text: 'Pay by Cash', onPress: () => setMethod('Cash') },
                ]);
            } else {
              localizedAlert('Wallet payment failed', 'Please try again.');
            }
            return;
          }
        } else {
          await new Promise(resolve => setTimeout(resolve, 900));
        }
        // A storage retry must never collect payment a second time.
        settled = true;
        setPaid(true);
      }
      const saved = await saveParcelPayment(parcel.id, method);
      await recordParcel(saved, waitCharge);
      await notify({
        key: 'parcel-paid:' + parcel.id,
        title: '\u2705 Parcel payment done',
        body: '\u20B9' + total + ' paid by ' + saved.paymentMethod + ' for the parcel to ' + parcel.receiverName + '.',
        target: { type: 'none' },
      });
      navigation.replace('ParcelRating', { parcel: saved, total });
    } catch {
      localizedAlert(settled ? 'Could not save payment' : 'Payment failed', 'Please try again.');
    } finally {
      busy.current = false;
      setPaying(false);
    }
  };

  const line = (label: string, value: string, strong = false) => (
    <View style={styles().line}>
      <Text style={[styles().lineLabel, strong && styles().strong]}>{label}</Text>
      <Text style={[styles().lineValue, strong && styles().strong]} translate={false}>{value}</Text>
    </View>
  );

  return (
    <View style={[styles().screen, { paddingTop: insets.top }, pageStyle]}>
      <View style={styles().header}>
        <Ionicons name="card" size={28} color={colors.power} />
        <Text style={styles().title}>Parcel payment</Text>
      </View>
      <ScrollView contentContainerStyle={[styles().content, { paddingBottom: spacing.md }]} showsVerticalScrollIndicator={false}>
        <View style={styles().done}>
          <Ionicons name="checkmark-circle" size={44} color={colors.success} />
          <View style={styles().doneCopy}>
            <Text style={styles().doneTitle}>Parcel delivered</Text>
            <Text style={styles().muted} translate={false}>To {parcel.receiverName}</Text>
          </View>
        </View>

        <View style={styles().card}>
          <Text style={styles().cardTitle}>Fare details</Text>
          {line(parcel.vehicleName ?? 'Parcel delivery', '₹' + parcel.fare)}
          {waitCharge > 0 ? line('Waiting charge', '₹' + waitCharge) : null}
          <View style={styles().divider} />
          {line('Total to pay', '₹' + total, true)}
        </View>

        <View style={styles().card}>
          <Text style={styles().cardTitle}>Payment method</Text>
          <Pressable style={styles().method} onPress={openPaymentOptions}
            accessibilityRole="button" disabled={disabled || paid}>
            <Ionicons name={cash ? 'cash-outline' : wallet ? 'wallet-outline' : 'phone-portrait-outline'}
              size={24} color={colors.power} />
            <Text style={styles().methodText} translate={false}>{method}</Text>
            {!paid && (
              <>
                <Text style={styles().change}>Change</Text>
                <Ionicons name="chevron-forward" size={20} color={colors.power} />
              </>
            )}
          </Pressable>
          <Text style={styles().muted}>
            {cash ? 'Pay the delivery partner in cash.'
              : wallet ? (balance === null ? 'Checking balance...' : 'Balance: \u20B9' + balance)
              : 'The amount is taken from your UPI account.'}
          </Text>
        </View>
      </ScrollView>

      <View style={[styles().footer, { paddingBottom: insets.bottom + spacing.sm }]} pointerEvents="box-none">
        <View style={styles().footerButtonWrap}>
          <Pressable style={[styles().button, disabled && styles().disabled]} onPress={onPay} disabled={disabled} accessibilityRole="button">
            {paying ? <ActivityIndicator color={colors.white} /> : <Text style={styles().buttonText} translate={false}>{paid ? 'Continue' : cash ? 'Confirm cash paid' : 'Pay ₹' + total}</Text>}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: pageColor() },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md },
  title: { color: colors.powerDark, fontSize: 22, fontWeight: '800', marginLeft: spacing.sm },
  content: { padding: spacing.md },
  done: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, marginBottom: spacing.md, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: softColor(), shadowColor: colors.powerDark, shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  doneCopy: { marginLeft: spacing.sm },
  doneTitle: { color: colors.powerDark, fontSize: 19, fontWeight: '800' },
  card: { ...cards.surface, padding: spacing.md, marginBottom: spacing.md },
  cardTitle: { color: colors.powerDark, fontSize: 21, fontWeight: '800', marginBottom: spacing.sm },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  lineLabel: { color: colors.muted, fontSize: 15 },
  lineValue: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  strong: { color: colors.powerDark, fontSize: 18, fontWeight: '800' },
  divider: { height: 1, marginVertical: spacing.xs, backgroundColor: colors.divider },
  method: { flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingHorizontal: spacing.md, marginBottom: spacing.sm, borderWidth: 1.5, borderColor: colors.power, borderRadius: 22, backgroundColor: colors.powerLight },
  change: { color: colors.power, fontWeight: '700', marginRight: spacing.xs },
  methodText: { flex: 1, marginLeft: spacing.sm, color: colors.ink, fontSize: 16, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 13 },
  footer: { flexShrink: 0 },
  footerButtonWrap: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  button: { minHeight: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.6 },
  buttonText: { color: colors.white, fontSize: 17, fontWeight: '800' },
}));