import { cards } from '../../theme/cards';
import { PageGradient } from '../../theme/AppBackground';
import { recordPaidRide } from '../../games/rewards';
import { localizedAlert ,
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, View, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { rideFare, routeKm } from '../../services/fares';
import { activeStopTrip, clearStopTrip } from '../../services/stopWaiting';
import { recordRide } from '../../services/history';
import { notify } from '../../services/notifications';
import { getPaymentPrefs, saveMethod } from '../../services/paymentPrefs';
import { getBalance, payFromWallet } from '../../services/wallet';
import ReceiptSheet from '../../components/ReceiptSheet';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'TripSummary'>;

const DARK_BG: [string, string, string] = ['#0E121B', '#0E121B', '#0E121B'];

const TIPS = [0, 10, 20, 30];



  const Row = ({ label, value }: { label: string; value: string }) => (
    <View style={styles().breakRow}>
      <Text style={styles().breakLabel}>{label}</Text>
      <Text style={styles().breakValue}>{value}</Text>
    </View>
  );

export default function TripSummaryScreen({ navigation, route }: Props) {
  useAppTheme();
  const { ride, rideId, driver } = route.params;
  const insets = useSafeAreaInsets();
  const saving = useRef<ReturnType<typeof recordPaidRide> | null>(null);
  const continuing = useRef(false);
  const proceed = async () => {
    if (continuing.current) return;
    continuing.current = true;
    try {
      const paidRide = await (saving.current ?? recordPaidRide(route.params));
      if (navigation.isFocused()) {
        if (paidRide.pending) navigation.replace('Rating', paidRide.pending);
        else navigation.reset({index:0,routes:[{name:'Main'}]});
      }
    } catch {
      saving.current = null;
      localizedAlert('Could not save ride', 'Please try again.');
    } finally {
      continuing.current = false;
    }
  };
  const v = ride.vehicle;
  // The method can be changed here, for example to Cash when the wallet is short.
  const [method, setMethod] = useState(ride.paymentMethod);
  const choosingPayment = useRef(false);
  const isCash = method === 'Cash';
  const isWallet = method === 'Wallet';
  const [tip, setTip] = useState(0);
  const { pickupWait, stopCharges, total } = rideFare(ride, tip);
  const paymentStarted = useRef(false);
  const [paid, setPaid] = useState(false);
  const [paying, setPaying] = useState(false);
  const [showBreakup, setShowBreakup] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [balance, setBalance] = useState(0);

  async function openPaymentOptions() {
    if (paying || paid || choosingPayment.current) return;
    choosingPayment.current = true;
    try {
      await saveMethod(method);
      navigation.navigate('PaymentOptions', { fare: total });
    } catch {
      choosingPayment.current = false;
      localizedAlert('Could not open payment options', 'Please try again.');
    }
  }

  // Reload the balance every time this screen is shown (for example after adding money).
  useFocusEffect(
    useCallback(() => {
      getBalance().then(setBalance);
      if (choosingPayment.current) {
        choosingPayment.current = false;
        getPaymentPrefs().then(p => setMethod(p.method));
      }
      if (!ride.stopTiming || paid) return;
      // Do not pop back to a fresh booking while the tracked trip is unpaid.
      const back = BackHandler.addEventListener('hardwareBackPress', () => true);
      return () => back.remove();
    }, [ride.stopTiming, paid])
  );

  const short = isWallet && !paid && balance < total;

  const km = Math.round(
    routeKm(ride.pickup, ride.destination, ride.stops) * 10
  ) / 10;

  // The wallet does not have enough money: nothing is taken and the ride is not marked paid.
  const askWhatNext = (current: number) => {
    localizedAlert(
      'Not enough balance',
      'Your wallet has \u20B9' + current + ' but this ride needs \u20B9' + total + '. Add money, choose a smaller tip, or pay another way.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Pay by Cash', onPress: () => setMethod('Cash') },
        { text: 'Add money', onPress: () => navigation.navigate('Wallet') },
      ]
    );
  };

  // Mock payment. Later: POST /payments/intent and the Cashfree SDK for UPI.
  // Wallet payments take the fare, waiting charge and tip out of the wallet balance.
  const onPaid = async () => {
    if (paying || paid || paymentStarted.current) return;
    paymentStarted.current = true;
    setPaying(true);
    try {
      if (ride.stopTiming && (await activeStopTrip())?.rideId !== rideId) {
        paymentStarted.current = false;
        setPaying(false);
        localizedAlert('Trip is no longer active', 'No payment was taken.', [
          { text: 'OK', onPress: () => navigation.reset({ index: 0, routes: [{ name: 'Main' }] }) },
        ]);
        return;
      }
      if (isWallet) {
        const res = await payFromWallet(total, rideId, ride.destination.name);
        setBalance(res.balance);
        if (!res.ok) {
          paymentStarted.current = false;
          setPaying(false);
          askWhatNext(res.balance);
          return;
        }
      } else {
        await new Promise((r) => setTimeout(r, isCash ? 700 : 1500));
      }
    } catch (e) {
      paymentStarted.current = false;
      console.log('Payment failed:', e);
      setPaying(false);
      localizedAlert('Demo payment failed', 'Please try again.');
      return;
    }
    if (ride.stopTiming) {
      await clearStopTrip(rideId).catch(error => console.warn('Could not clear paid trip', error));
    }
    setPaying(false);
    saving.current = recordPaidRide({ride: {...ride, paymentMethod: method}, rideId, driver});
    void saving.current.catch(() => { saving.current = null; });
    setPaid(true);
    // Save to My Rides with the method that was really used and the tip. Runs in the background.
    recordRide({ ...ride, paymentMethod: method }, rideId, 'completed', { driver, tip })
      .catch(error => console.warn('Saving completed ride failed', error));
    // In-app notification. Wallet payments already sent their own "Paid from wallet" message.
    if (!isWallet) {
      void notify({
        key: 'payment:' + rideId,
        title: '💵 DEMO payment recorded',
        body: '\u20B9' + total + ' paid by ' + method + ' for your ride to ' + ride.destination.name + '.' +
          (tip > 0 ? ' Includes a \u20B9' + tip + ' tip.' : ''),
        target: { type: 'ride', id: rideId },
      });
    }
  };

  const onReceipt = () => {
    if (!paid) {
      localizedAlert('Receipt', 'Please complete the payment first. Then you can send the receipt.');
      return;
    }
    setReceiptOpen(true);
  };

  return (
    <PageGradient
      colors={colors.scheme === 'dark' ? DARK_BG : [colors.primarySoft, colors.wash, '#FFFFFF']}
      locations={[0, 0.45, 1]}
      style={[styles().container, { paddingTop: insets.top + 8 }]}
    >
      <ScrollView style={styles().scroll} contentContainerStyle={styles().content} showsVerticalScrollIndicator={false}>
        <View style={styles().doneIcon}>
          <Ionicons name="checkmark" size={44} color={colors.white} />
        </View>
        <Text style={styles().title}>You have arrived</Text>
        <Text style={styles().sub} numberOfLines={1} translate={false}>{ride.destination.name}</Text>

        <View style={styles().card}>
          <Text style={styles().cardLabel}>Total fare</Text>
          <Text style={styles().total}>{'\u20B9'}{total}</Text>
          <Text style={styles().sub} translate={false}>{v.name} {'\u00B7'} {km} km</Text>

          <Pressable onPress={() => setShowBreakup(!showBreakup)}>
            <Text style={styles().link}>{showBreakup ? 'Hide fare breakup' : 'View fare breakup'}</Text>
          </Pressable>

          {showBreakup && (
            <View style={styles().breakup}>
              <Row label="Base fare" value={'\u20B9' + v.base} />
              <Row label={'Distance (' + km + ' km)'} value={'\u20B9' + (v.fare - v.base)} />
              {pickupWait > 0 && <Row label="Pickup waiting" value={'\u20B9' + pickupWait} />}
              {stopCharges.map((charge, i) => (
                <Row key={i} label={'Stop ' + (i + 1) + ' waiting'} value={'\u20B9' + charge} />
              ))}
              {tip > 0 && <Row label="Tip" value={'\u20B9' + tip} />}
              <Row label="Total" value={'\u20B9' + total} />
            </View>
          )}
        </View>

        {!paid && (
          <View style={styles().tipBox}>
            <Text style={styles().tipTitle} translate={false}>Add a tip for {driver.name}</Text>
            <View style={styles().tipRow}>
              {TIPS.map((t) => {
                const on = tip === t;
                return (
                  <Pressable
                    key={t}
                    style={[styles().tipChip, on && styles().tipChipOn, paying && styles().tipChipOff]}
                    onPress={() => setTip(t)}
                    disabled={paying}
                  >
                    <Text style={[styles().tipChipText, on && styles().tipChipTextOn]} translate={false}>
                      {t === 0 ? 'No tip' : '\u20B9' + t}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        <Pressable
          style={styles().statusRow}
          accessibilityRole="button"
          onPress={openPaymentOptions}
          disabled={paying || paid}
        >
          <Ionicons
            name={isCash ? 'cash-outline' : isWallet ? 'wallet-outline' : 'phone-portrait-outline'}
            size={22}
            color={colors.ink}
          />
          <Text style={styles().statusText}>Pay by {method}</Text>
          {paid ? (
            <View style={styles().tagPaid}>
              <Text style={styles().tagText}>DEMO paid</Text>
            </View>
          ) : (
            <View style={styles().change}>
              <Text style={styles().changeText}>Change</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.power} />
            </View>
          )}
        </Pressable>
        {!paid && (
          <Text style={[styles().hint, short && styles().hintBad]} translate={false}>
            {short
              ? 'Not enough balance. Wallet has \u20B9' + balance + ' and this ride needs \u20B9' + total + '.'
              : isCash
              ? 'Pay \u20B9' + total + ' in cash to ' + driver.name + ', then tap the button below.'
              : isWallet
              ? '\u20B9' + total + ' will be taken from your wallet. Balance: \u20B9' + balance + '.'
              : 'Pay securely with ' + method + '. Payment is simulated for now.'}
          </Text>
        )}
        {short && (
          <View style={styles().shortRow}>
            <Pressable style={styles().shortBtn} onPress={() => navigation.navigate('Wallet')}>
              <Text style={styles().shortBtnText}>Add money</Text>
            </Pressable>
            <Pressable style={styles().shortBtn} onPress={() => setMethod('Cash')}>
              <Text style={styles().shortBtnText}>Pay by Cash</Text>
            </Pressable>
          </View>
        )}

        <View style={styles().links}>
          <Pressable style={styles().linkBtn} onPress={onReceipt}>
            <Ionicons name="receipt-outline" size={20} color={colors.power} />
            <Text style={styles().linkBtnText}>Receipt</Text>
          </Pressable>
        </View>
      </ScrollView>

      <View style={[styles().footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {paid ? (
          <Pressable style={styles().button} onPress={proceed}>
            <Text style={styles().buttonText}>Continue</Text>
          </Pressable>
        ) : (
          <Pressable style={[styles().button, paying && styles().disabled]} onPress={onPaid} disabled={paying}>
            {paying ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles().buttonText}>
                {isCash
                  ? 'I paid \u20B9' + total + ' in cash'
                  : 'Pay \u20B9' + total + ' with ' + method}
              </Text>
            )}
          </Pressable>
        )}

      </View>

      <ReceiptSheet
        visible={receiptOpen}
        rideId={rideId}
        label={'#RD' + rideId}
        onClose={() => setReceiptOpen(false)}
      />
    </PageGradient>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1 },
  content: { padding: spacing.md, alignItems: 'center' },
  doneIcon: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: colors.success,
    alignItems: 'center', justifyContent: 'center', marginTop: spacing.md,
  },
  title: { fontSize: 26, fontWeight: '800', color: colors.ink, marginTop: spacing.md },
  sub: { fontSize: 14, color: colors.muted, marginTop: 4 },
  card: { ...cards.surface, alignSelf: 'stretch', alignItems: 'center', marginTop: spacing.lg, padding: 16 },
  cardLabel: { fontSize: 14, fontWeight: '600', color: colors.muted },
  total: { fontSize: 44, fontWeight: '800', color: colors.ink, marginTop: 4 },
  link: { marginTop: spacing.md, fontSize: 14, fontWeight: '700', color: colors.power },
  breakup: { alignSelf: 'stretch', marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  breakRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  breakLabel: { fontSize: 14, color: colors.muted },
  breakValue: { fontSize: 14, fontWeight: '700', color: colors.ink },
  tipBox: { alignSelf: 'stretch', marginTop: spacing.lg },
  tipTitle: { fontSize: 16, fontWeight: '700', color: colors.ink, marginBottom: spacing.sm },
  tipRow: { flexDirection: 'row', flexWrap: 'wrap' },
  tipChip: {
    minHeight: 44, paddingHorizontal: spacing.md, borderRadius: 22, borderWidth: 1.5,
    borderColor: colors.scheme === 'dark' ? colors.border : 'transparent', backgroundColor: colors.surface, justifyContent: 'center', marginRight: spacing.sm, marginBottom: spacing.sm,
    elevation: 2, shadowColor: '#1F3A6B', shadowOpacity: 0.07, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  tipChipOn: { backgroundColor: colors.primary, borderColor: colors.power },
  tipChipOff: { opacity: 0.6 },
  tipChipText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  tipChipTextOn: { color: colors.white },
  statusRow: {
    alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', marginTop: spacing.lg,
    minHeight: 44, gap: spacing.sm,
  },
  statusText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink },
  change: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, maxWidth: '50%' },
  changeText: { flexShrink: 1, fontSize: 14, fontWeight: '700', color: colors.power },
  tagPaid: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: colors.successSurface },
  tagText: { fontSize: 12, fontWeight: '700', color: colors.success },
  hint: { alignSelf: 'stretch', marginTop: spacing.sm, fontSize: 13, color: colors.muted },
  hintBad: { color: colors.danger, fontWeight: '700' },
  shortRow: { alignSelf: 'stretch', flexDirection: 'row', marginTop: spacing.sm, marginHorizontal: -4 },
  shortBtn: {
    flex: 1, marginHorizontal: 4, minHeight: 44, alignItems: 'center', justifyContent: 'center',
    borderRadius: 22, backgroundColor: colors.powerLight,
  },
  shortBtnText: { fontSize: 14, fontWeight: '700', color: colors.power },
  links: { alignSelf: 'stretch', flexDirection: 'row', marginTop: spacing.lg },
  linkBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12,
    borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent',
    elevation: 2, shadowColor: '#1F3A6B', shadowOpacity: 0.07, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  linkBtnText: { marginLeft: 6, fontSize: 14, fontWeight: '700', color: colors.power },
  footer: { paddingTop: spacing.sm },
  button: { marginHorizontal: spacing.md, backgroundColor: colors.primary, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  disabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));
