import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Image, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { PAY_OPTIONS, getPaymentPrefs, saveMethod, type PayOption } from '../../services/paymentPrefs';
import { getBalance, LOW_BALANCE } from '../../services/wallet';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'PaymentOptions'>;

// Page colour in dark theme (same as the top edge of footer-wave-dark.png).
const DARK_BG: [string, string, string] = ['#0E121B', '#0E121B', '#0E121B'];

// Same footer picture as the other screens.
const planImages = {
  footer: require('../../../assets/plan/footer-wave.png'),
  footerDark: require('../../../assets/plan/footer-wave-dark.png'),
};

export default function PaymentOptionsScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  // Picture sizes as a share of screen width.
  const footerH = Math.round(screenW * 0.30);      // visible footer height (above the system bar)
  const footerImgH = Math.round(screenW / 1.988);  // footer-wave.png is 815x410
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
    <LinearGradient
      colors={colors.scheme === 'dark' ? DARK_BG : ['#DCEAFF', '#EEF4FF', '#FFFFFF']}
      locations={[0, 0.45, 1]}
      style={[styles().container, { paddingTop: insets.top }]}
    >
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Payment method</Text>
      </View>

      <ScrollView style={styles().scroll} contentContainerStyle={styles().content}>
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
          <Ionicons name="information-circle" size={20} color={colors.power} />
          <Text style={styles().noteText}>
            Wallet payments are taken from your balance at the end of the trip. UPI and Cash are paid at the end of the trip too. Here you only choose how you want to pay.
          </Text>
        </View>
      </ScrollView>

      <View style={styles().footer}>
        <Pressable style={styles().button} onPress={onDone}>
          <Text style={styles().buttonText}>Done</Text>
        </Pressable>

        {/* Footer picture below the Done button */}
        <View style={[styles().footerWrap, { height: footerH + insets.bottom }]} pointerEvents="none">
          <Image
            source={colors.scheme === 'dark' ? planImages.footerDark : planImages.footer}
            style={[styles().footerImage, { width: screenW, height: footerImgH }]}
            resizeMode="cover"
          />
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = themedStyles(() => {
  // Outline that makes cards stand out: soft blue in light theme, lighter navy in dark theme.
  const cardBorder = colors.scheme === 'dark' ? '#33436A' : '#D6E2F5';
  return StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: colors.ink, marginLeft: 6 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.lg },
  section: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: spacing.lg, marginBottom: spacing.sm },

  // Payment method cards
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
    marginBottom: 12,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: cardBorder,
    backgroundColor: colors.surface,
    elevation: 2,
    shadowColor: '#1F3A6B', shadowOpacity: 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  optionOn: { borderColor: colors.power, backgroundColor: colors.powerLight },
  badge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 14, fontWeight: '800', color: colors.white },
  name: { fontSize: 16, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  subLow: { color: colors.danger },
  note: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.md, marginTop: spacing.xs,
    borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: cardBorder,
    elevation: 1, shadowColor: '#1F3A6B', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 1 },
  },
  noteText: { flex: 1, marginLeft: spacing.sm, fontSize: 13, color: colors.ink },

  // Bottom: Done button with the footer picture below it
  footer: { paddingTop: spacing.sm },
  button: {
    marginHorizontal: spacing.md,
    backgroundColor: colors.power,
    borderRadius: radius.button,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  footerWrap: { marginTop: spacing.md, overflow: 'hidden' },
  footerImage: { position: 'absolute', left: 0, bottom: 0 },
});
});