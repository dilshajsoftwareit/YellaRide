import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Image, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import {
  couponDiscount, findCoupon, getPaymentPrefs, saveCoupon,
} from '../../services/paymentPrefs';
import { fetchOffers, isOfferApplicable, isOfferLive, type Offer } from '../../services/offers';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Offers'>;

// Page colour in dark theme (same as the top edge of footer-wave-dark.png).
const DARK_BG: [string, string, string] = ['#0E121B', '#0E121B', '#0E121B'];

// Same footer picture as the other screens.
const planImages = {
  footer: require('../../../assets/plan/footer-wave.png'),
  footerDark: require('../../../assets/plan/footer-wave-dark.png'),
};

// Small ticket-style icon for each offer: % ticket, rupee ticket or a calendar.
function OfferIcon({ code, title }: { code: string; title: string }) {
  const isWeekend = code.toUpperCase().includes('WEEKEND');
  const symbol = title.includes('\u20B9') ? '\u20B9' : '%';
  return (
    <View style={styles().iconWrap}>
      <View style={[styles().iconTile, isWeekend && styles().iconTileCalendar]}>
        {isWeekend ? (
          <Ionicons name="star" size={18} color="#FFC21A" />
        ) : (
          <Text style={styles().iconSymbol} translate={false}>{symbol}</Text>
        )}
      </View>
      <Ionicons name="sparkles" size={14} color="#FFC21A" style={styles().iconSpark} />
    </View>
  );
}

export default function OffersScreen({ navigation, route }: Props) {
  useAppTheme();
  const { fare } = route.params;
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  // Picture sizes as a share of screen width.
  const footerH = Math.round(screenW * 0.30);
  const footerImgH = Math.round(screenW / 1.988); // footer-wave.png is 815x410
  const [coupon, setCoupon] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [offers, setOffers] = useState<Offer[]>([]);

  useEffect(() => {
    getPaymentPrefs().then((p) => setCoupon(p.coupon));
    fetchOffers().then(setOffers).catch(() => setOffers([]));
  }, []);

  // Expired or switched-off offers are not listed.
  const liveOffers = offers.filter((o) => isOfferLive(o));

  const apply = (raw: string) => {
    const c = findCoupon(raw);
    if (!c) {
      localizedAlert('Coupon', 'This coupon code is not valid.');
      return;
    }
    if (fare < c.minFare) {
      localizedAlert('Coupon', c.code + ' is valid on rides above \u20B9' + c.minFare + '.');
      return;
    }
    setCoupon(c.code);
    setInput('');
  };

  const discount = couponDiscount(coupon, fare);

  const onDone = async () => {
    await saveCoupon(coupon);
    navigation.goBack();
  };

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
        <Text style={styles().headerTitle}>Offers</Text>
      </View>

      <ScrollView style={styles().scroll} contentContainerStyle={styles().content} keyboardShouldPersistTaps="handled">
        <Text style={styles().section}>Coupon</Text>
        {coupon ? (
          <View style={styles().applied}>
            <Ionicons name="pricetag" size={22} color={colors.success} />
            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              <Text style={styles().name}>{coupon} applied</Text>
              <Text style={styles().sub}>You save {'\u20B9'}{discount} on this ride</Text>
            </View>
            <Pressable hitSlop={10} onPress={() => setCoupon(null)}>
              <Text style={styles().remove}>Remove</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles().couponCard}>
            <View style={styles().couponInputRow}>
              <Ionicons name="ticket-outline" size={24} color={colors.power} />
              <TextInput keyboardAppearance={colors.scheme}
                style={styles().input}
                placeholder="Enter coupon code"
                placeholderTextColor={colors.muted}
                autoCapitalize="characters"
                value={input}
                onChangeText={setInput}
              />
            </View>
            <Pressable style={styles().applyBtn} onPress={() => apply(input)}>
              <Text style={styles().applyText}>Apply</Text>
            </Pressable>
          </View>
        )}

        {!coupon && liveOffers.length > 0 && (
          <>
            <Text style={[styles().section, styles().sectionOffers]}>Available offers</Text>
            {liveOffers.map((c) => (
              <Pressable
                key={c.code}
                style={[styles().offer, !isOfferApplicable(c, fare) && styles().offerOff]}
                onPress={() => apply(c.code)}
              >
                <OfferIcon code={c.code} title={c.title} />
                <View style={styles().offerText}>
                  <Text style={styles().offerCode} translate={false}>{c.code}</Text>
                  <Text style={styles().offerTitle}>{c.title}</Text>
                  <Text style={styles().sub}>{c.desc}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.ink} />
              </Pressable>
            ))}
          </>
        )}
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
  sectionOffers: { marginTop: spacing.lg },
  name: { fontSize: 15, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },

  // Coupon entry
  couponCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: cardBorder,
    backgroundColor: colors.surface,
    elevation: 3,
    shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
  },
  couponInputRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', paddingLeft: 14 },
  input: { flex: 1, minHeight: 48, marginLeft: 10, fontSize: 15, fontWeight: '600', color: colors.ink },
  applyBtn: {
    marginLeft: spacing.sm,
    paddingHorizontal: 22,
    minHeight: 46,
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: colors.powerLight,
  },
  applyText: { fontSize: 16, fontWeight: '800', color: colors.power },
  applied: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderRadius: 22, backgroundColor: colors.successSurface,
  },
  remove: { fontSize: 14, fontWeight: '700', color: colors.danger },

  // Offer cards
  offer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: 16,
    marginBottom: 12,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: cardBorder,
    backgroundColor: colors.surface,
    elevation: 2,
    shadowColor: '#1F3A6B', shadowOpacity: 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  offerOff: { opacity: 0.55 },
  offerText: { flex: 1, marginLeft: 14 },
  offerCode: { fontSize: 15, fontWeight: '800', color: colors.power },
  offerTitle: { fontSize: 17, fontWeight: '800', color: colors.ink, marginTop: 2 },

  // Offer icon
  iconWrap: { width: 64, height: 56, alignItems: 'center', justifyContent: 'center' },
  iconTile: {
    width: 50, height: 38, borderRadius: 10, backgroundColor: colors.power,
    alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-12deg' }],
  },
  iconTileCalendar: { width: 42, height: 42, borderRadius: 12, transform: [{ rotate: '-6deg' }] },
  iconSymbol: { color: colors.white, fontSize: 22, fontWeight: '900' },
  iconSpark: { position: 'absolute', top: 0, right: 4 },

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