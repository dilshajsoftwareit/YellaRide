import { LocalizedText as Text, LocalizedPressable as Pressable } from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getPaymentPrefs } from '../../services/paymentPrefs';
import { notify } from '../../services/notifications';
import { colors, radius, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelPayment'>;

const FOOTER = require('../../../assets/plan/footer-wave.png');
const FOOTER_DARK = require('../../../assets/plan/footer-wave-dark.png');
const PAGE = '#EAF5FF';
const DEEP = '#0B2A8A';
const SOFT_BLUE = '#B5D3F5';
const DARK_PAGE = '#0E121B';
const DARK_DEEP = '#CFE0FF';
const isDark = () => colors.scheme === 'dark';
const pageColor = () => (isDark() ? DARK_PAGE : PAGE);
const deepColor = () => (isDark() ? DARK_DEEP : DEEP);
const softColor = () => (isDark() ? colors.border : SOFT_BLUE);

export default function ParcelPaymentScreen({ navigation, route }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { parcel, waitCharge } = route.params;
  const [method, setMethod] = useState(parcel.paymentMethod ?? 'Cash');
  const [paying, setPaying] = useState(false);
  const total = parcel.fare + waitCharge;
  const cash = method === 'Cash';

  // Footer picture height from the screen width. Falls back to a normal shape if the size is unknown.
  const footerSource = Image.resolveAssetSource(FOOTER);
  const footerW = footerSource?.width ?? 0;
  const footerHt = footerSource?.height ?? 0;
  const footerH = footerW > 0 && footerHt > 0 ? Math.round((width * footerHt) / footerW) : Math.round(width * 0.4);

  // Use the method chosen on the vehicle screen, or the saved one.
  useEffect(() => {
    if (parcel.paymentMethod) return;
    getPaymentPrefs().then((prefs) => setMethod(prefs.method)).catch(() => {});
  }, [parcel.paymentMethod]);

  const onPay = async () => {
    if (paying) return;
    setPaying(true);
    // Mock payment. Later: call the payment API and wait for its result.
    await new Promise((resolve) => setTimeout(resolve, 900));
    void notify({
      key: 'parcel-paid:' + parcel.id,
      title: '✅ Parcel payment done',
      body: '₹' + total + ' paid by ' + method + ' for the parcel to ' + parcel.receiverName + '.',
      target: { type: 'none' },
    });
    setPaying(false);
    navigation.replace('ParcelRating', { parcel, total });
  };

  const line = (label: string, value: string, strong = false) => (
    <View style={styles().line}>
      <Text style={[styles().lineLabel, strong && styles().strong]}>{label}</Text>
      <Text style={[styles().lineValue, strong && styles().strong]} translate={false}>{value}</Text>
    </View>
  );

  return (
    <View style={[styles().screen, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Ionicons name="card" size={28} color={colors.power} />
        <Text style={styles().title}>Parcel payment</Text>
      </View>
      <ScrollView contentContainerStyle={[styles().content, { paddingBottom: footerH + 100 }]} showsVerticalScrollIndicator={false}>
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
          <View style={styles().method}>
            <Ionicons name={cash ? 'cash-outline' : 'wallet-outline'} size={24} color={colors.power} />
            <Text style={styles().methodText} translate={false}>{method}</Text>
            <Ionicons name="radio-button-on" size={22} color={colors.power} />
          </View>
          <Text style={styles().muted}>
            {cash ? 'Pay the rider in cash.' : 'The amount is taken from your ' + method + ' account.'}
          </Text>
        </View>
      </ScrollView>

      <View style={styles().footer} pointerEvents="box-none">
        <View style={styles().footerButtonWrap}>
          <Pressable style={[styles().button, paying && styles().disabled]} onPress={() => { void onPay(); }} disabled={paying} accessibilityRole="button">
            {paying ? <ActivityIndicator color={colors.white} /> : <Text style={styles().buttonText} translate={false}>{cash ? 'Confirm cash paid' : 'Pay ₹' + total}</Text>}
          </Pressable>
        </View>
        <Image source={isDark() ? FOOTER_DARK : FOOTER} style={{ width, height: footerH }} resizeMode="stretch" pointerEvents="none" />
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: pageColor() },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md },
  title: { color: deepColor(), fontSize: 22, fontWeight: '800', marginLeft: spacing.sm },
  content: { padding: spacing.md },
  done: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, marginBottom: spacing.md, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: softColor(), shadowColor: '#1B5FA8', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  doneCopy: { marginLeft: spacing.sm },
  doneTitle: { color: deepColor(), fontSize: 19, fontWeight: '800' },
  card: {
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: softColor(),
    borderRadius: 24,
    backgroundColor: colors.surface,
    shadowColor: '#1B5FA8',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  cardTitle: { color: deepColor(), fontSize: 21, fontWeight: '800', marginBottom: spacing.sm },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  lineLabel: { color: colors.muted, fontSize: 15 },
  lineValue: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  strong: { color: deepColor(), fontSize: 18, fontWeight: '800' },
  divider: { height: 1, marginVertical: spacing.xs, backgroundColor: colors.divider },
  method: { flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingHorizontal: spacing.md, marginBottom: spacing.sm, borderWidth: 1.5, borderColor: colors.power, borderRadius: 22, backgroundColor: colors.powerLight },
  methodText: { flex: 1, marginLeft: spacing.sm, color: colors.ink, fontSize: 16, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 13 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  footerButtonWrap: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  button: { minHeight: 56, borderRadius: 28, backgroundColor: colors.power, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.6 },
  buttonText: { color: colors.white, fontSize: 17, fontWeight: '800' },
}));