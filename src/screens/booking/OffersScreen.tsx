import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import {
  COUPONS, couponDiscount, findCoupon, getPaymentPrefs, saveCoupon,
} from '../../services/paymentPrefs';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Offers'>;

export default function OffersScreen({ navigation, route }: Props) {
  useAppTheme();
  const { fare } = route.params;
  const insets = useSafeAreaInsets();
  const [coupon, setCoupon] = useState<string | null>(null);
  const [input, setInput] = useState('');

  useEffect(() => {
    getPaymentPrefs().then((p) => setCoupon(p.coupon));
  }, []);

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
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Offers</Text>
      </View>

      <ScrollView contentContainerStyle={styles().content} keyboardShouldPersistTaps="handled">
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
          <View style={styles().couponRow}>
            <TextInput keyboardAppearance={colors.scheme}
              style={styles().input}
              placeholder="Enter coupon code"
              placeholderTextColor={colors.muted}
              autoCapitalize="characters"
              value={input}
              onChangeText={setInput}
            />
            <Pressable style={styles().applyBtn} onPress={() => apply(input)}>
              <Text style={styles().applyText}>Apply</Text>
            </Pressable>
          </View>
        )}

        {!coupon && (
          <>
            <Text style={styles().section}>Available offers</Text>
            {COUPONS.map((c) => (
              <Pressable key={c.code} style={styles().offer} onPress={() => apply(c.code)}>
                <Text style={styles().offerCode}>{c.code}</Text>
                <Text style={styles().name}>{c.title}</Text>
                <Text style={styles().sub}>{c.desc}</Text>
              </Pressable>
            ))}
          </>
        )}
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
  section: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: spacing.sm, marginBottom: spacing.sm },
  name: { fontSize: 15, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  couponRow: { flexDirection: 'row', alignItems: 'center' },
  input: {
    flex: 1, minHeight: 52, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.border,
    paddingHorizontal: spacing.md, fontSize: 15, color: colors.ink,
  },
  applyBtn: { marginLeft: spacing.sm, paddingHorizontal: spacing.md, minHeight: 52, justifyContent: 'center' },
  applyText: { fontSize: 15, fontWeight: '800', color: colors.power },
  applied: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.successSurface,
  },
  remove: { fontSize: 14, fontWeight: '700', color: colors.danger },
  offer: { padding: spacing.md, marginBottom: spacing.sm, borderRadius: radius.card, borderWidth: 1.5, borderColor: colors.border },
  offerCode: { fontSize: 12, fontWeight: '800', color: colors.power, marginBottom: 2 },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  button: { backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));