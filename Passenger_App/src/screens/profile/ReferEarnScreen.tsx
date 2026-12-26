import { ThemedBackground } from '../../theme/AppBackground';
import { useAppTheme } from '../../theme/ThemeProvider';
import { localizedAlert ,
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput
} from '../../i18n/Localized';

import { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, ScrollView, FlatList, Modal, ActivityIndicator, Share, Linking } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import * as Clipboard from 'expo-clipboard';
import * as Contacts from 'expo-contacts/legacy';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getProfile } from '../../services/userProfile';
import { normalizePhone } from '../../services/emergency';
import { colors, type getProfileTheme, spacing, radius } from '../../theme/colors';

type Props = NativeStackScreenProps<RootStackParamList, 'ReferEarn'>;
type Friend = { name: string; phone: string };

// Change the offer here. These are sample values until a backend tracks referrals.
const YOU_EARN = 50;
const FRIEND_GETS = 25;
const DAYS = 7;
// Paste your Play Store or website link here. While empty, the message has no link.
const APP_LINK = '';

function buildMessage(code: string): string {
  const lines = [
    'Ride with YellaRide, every day!',
    'Get ₹' + FRIEND_GETS + ' cashback on your first Bike or Auto ride.',
    'Use my referral code ' + code + ' when you sign up.',
    'Enjoy low-price, comfortable and quick rides.',
  ];
  if (APP_LINK) lines.push('Download the app: ' + APP_LINK);
  return lines.join('\n\n');
}

export default function ReferEarnScreen({ navigation }: Props) {
  const { profileTheme: referral, userPhone } = useAppTheme();
  return <ReferralContent key={userPhone} navigation={navigation} referral={referral} />;
}

function ReferralContent({ navigation, referral }: Pick<Props, 'navigation'> & { referral: ReturnType<typeof getProfileTheme> }) {
  const styles = useMemo(() => createStyles(referral), [referral]);
  const insets = useSafeAreaInsets();
  const [code, setCode] = useState('YELLA2026');
  const [ownPhone, setOwnPhone] = useState('');
  const [copied, setCopied] = useState(false);
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  // Reads the phonebook on this phone. Nothing is uploaded.
  const readContacts = async (own: string): Promise<Friend[]> => {
    const res = await Contacts.getContactsAsync({
      fields: [Contacts.Fields.PhoneNumbers],
      sort: Contacts.SortTypes.FirstName,
    });
    const seen: Record<string, boolean> = {};
    const out: Friend[] = [];
    for (const c of res.data) {
      let phone: string | null = null;
      for (const n of c.phoneNumbers ?? []) {
        phone = n.number ? normalizePhone(n.number) : null;
        if (phone) break;
      }
      if (!phone || phone === own || seen[phone]) continue;
      seen[phone] = true;
      out.push({ name: (c.name || '').trim() || phone, phone });
    }
    return out;
  };

  // Show the friend count straight away if contacts are already allowed.
  useEffect(() => {
    (async () => {
      try {
        const p = await getProfile();
        setOwnPhone(p.phone);
        // Sample code from the phone number. A backend will issue real codes later.
        if (p.phone.length >= 4) setCode('YELLA' + p.phone.slice(-4));
        const perm = await Contacts.getPermissionsAsync();
        if (perm.granted) setFriends(await readContacts(p.phone));
      } catch (e) {
        console.log('Refer screen load failed:', e);
      }
    })();
  }, []);

  const onCopy = async () => {
    await Clipboard.setStringAsync(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shareOther = async () => {
    try {
      await Share.share({ message: buildMessage(code) });
    } catch {
      localizedAlert('Could not share', 'Please try again.');
    }
  };

  // With a number, opens that chat. Without one, WhatsApp asks who to send to.
  const shareWhatsApp = async (phone?: string) => {
    const url = 'https://wa.me/' + (phone ? '91' + phone : '') + '?text=' + encodeURIComponent(buildMessage(code));
    try {
      await Linking.openURL(url);
    } catch {
      shareOther();
    }
  };

  const openContacts = async () => {
    setLoading(true);
    try {
      const perm = await Contacts.requestPermissionsAsync();
      if (!perm.granted) {
        localizedAlert('Contacts access is off', 'Allow contacts to invite friends from your phonebook.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ]);
        return;
      }
      setFriends(await readContacts(ownPhone));
      setQuery('');
      setOpen(true);
    } catch (e) {
      console.log('Reading contacts failed:', e);
      localizedAlert('Contacts', 'Could not read your contacts.');
    } finally {
      setLoading(false);
    }
  };

  const shown = useMemo(() => {
    const list = friends ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    const digits = q.replace(/\D/g, '');
    return list.filter((f) => f.name.toLowerCase().includes(q) || (digits.length > 0 && f.phone.includes(digits)));
  }, [friends, query]);

  const showFaqs = () =>
    localizedAlert(
      'Referral FAQs',
      'How do I refer?\nTap Refer Now and send the message to a friend.\n\n' +
        'When do I earn?\nAfter your friend completes 1 ride within ' + DAYS + ' days of registration.'
    );

  const showTerms = () =>
    localizedAlert(
      'Terms and conditions',
      'For new users only. Your friend must use your code at sign-up and complete 1 ride within ' + DAYS +
        ' days. Rewards are up to ₹' + YOU_EARN + ' per friend. YellaRide may change or end this offer.'
    );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable style={styles.back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={referral.navy} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>Refer and Earn</Text>
        <Pressable style={styles.faq} onPress={showFaqs}>
          <Ionicons name="help-circle-outline" size={20} color={referral.navy} />
          <Text style={styles.faqText}>FAQs</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
            <Svg width="100%" height="100%" viewBox="0 0 360 240" preserveAspectRatio="none">
              <Path d="M0 38 C146 101 206 -38 360 5 V240 H0Z" fill={referral.soft} opacity={0.24} />
              <Path d="M0 62 C151 136 229 8 360 20 V192 C227 152 149 252 0 216Z"
                fill={referral.soft} opacity={0.35} />
            </Svg>
          </View>
          <Ionicons name="gift" size={44} color={referral.navy} />
          <Text style={styles.heroTitle}>Invite a friend, earn up to {'₹'}{YOU_EARN}</Text>
          <Text style={styles.heroSub}>Share your code and ride together on YellaRide.</Text>
          <Pressable style={styles.codeBox} onPress={onCopy} accessibilityLabel="Copy referral code">
            <View>
              <Text style={styles.codeLabel}>{copied ? 'Copied' : 'Your code'}</Text>
              <Text style={styles.code}>{code}</Text>
            </View>
            <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={24} color={referral.accent} />
          </Pressable>
        </View>

        <Pressable style={styles.row} onPress={shareOther}>
          <Ionicons name="share-social-outline" size={24} color={styles.link.color} />
          <Text style={styles.rowText}>Share with other apps</Text>
          <Text style={styles.link}>Invite</Text>
        </Pressable>

        <View style={styles.sectionRow}>
          <Text style={styles.section}>How it works</Text>
          <Pressable hitSlop={10} onPress={showTerms}>
            <Text style={styles.link}>T&Cs</Text>
          </Pressable>
        </View>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepTitle}>Your friend completes 1 ride</Text>
            <Text style={styles.muted}>within {DAYS} days of registration</Text>
          </View>
          <View style={styles.earn}>
            <Text style={[styles.muted, styles.earnLabel]}>You earn</Text>
            <Text style={styles.earnValue}>{'₹'}{YOU_EARN}</Text>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable style={({ pressed }) => [styles.outline, pressed && styles.pressed, loading && styles.disabled]} onPress={openContacts} disabled={loading}>
          {loading ? (
            <ActivityIndicator color={referral.accent} />
          ) : (
            <Text style={styles.outlineText}>
              {friends && friends.length > 0 ? 'Invite from ' + friends.length + ' contacts' : 'Invite from contacts'}
            </Text>
          )}
        </Pressable>
        <Pressable style={({ pressed }) => [styles.primary, pressed && styles.pressed]} onPress={() => shareWhatsApp()}>
          <Ionicons name="logo-whatsapp" size={20} color={referral.navy} />
          <Text style={styles.primaryText}>Refer Now</Text>
        </Pressable>
      </View>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={[styles.sheet, { paddingTop: insets.top }]}>
          <ThemedBackground />
          <View style={styles.header}>
            <Pressable style={styles.back} onPress={() => setOpen(false)}>
              <Ionicons name="arrow-back" size={24} color={referral.navy} />
            </Pressable>
            <Text style={styles.headerTitle}>Invite friends</Text>
          </View>
          <TextInput keyboardAppearance={colors.scheme}
            style={styles.search}
            placeholder="Search contacts"
            placeholderTextColor={referral.muted}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
          />
          <FlatList
            data={shown}
            keyExtractor={(f) => f.phone}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
            ListEmptyComponent={<Text style={styles.empty}>No contacts found.</Text>}
            renderItem={({ item }) => (
              <View style={styles.friend}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText} translate={false}>{item.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={styles.friendText}>
                  <Text style={styles.stepTitle} numberOfLines={1} translate={false}>{item.name}</Text>
                  <Text style={styles.muted} translate={false}>+91 {item.phone}</Text>
                </View>
                <Pressable hitSlop={10} onPress={() => shareWhatsApp(item.phone)}>
                  <Text style={styles.link}>Invite</Text>
                </Pressable>
              </View>
            )}
          />
        </View>
      </Modal>
    </View>
  );
}

const createStyles = (referral: ReturnType<typeof getProfileTheme>) => StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 22, fontWeight: '800', color: referral.navy, marginLeft: 6 },
  faq: {
    flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: spacing.md,
    borderRadius: 22, borderWidth: 1.5, borderColor: referral.border, backgroundColor: colors.white,
  },
  faqText: { marginLeft: 6, fontSize: 15, fontWeight: '700', color: referral.navy },
  content: { padding: spacing.md, paddingBottom: spacing.lg },
  hero: { padding: spacing.lg, borderRadius: radius.card, backgroundColor: referral.fill, overflow: 'hidden' },
  heroTitle: { fontSize: 24, fontWeight: '800', color: referral.navy, marginTop: spacing.sm },
  heroSub: { fontSize: 14, color: referral.navy, marginTop: 6 },
  codeBox: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md,
    padding: spacing.md, borderRadius: radius.button, backgroundColor: colors.white,
  },
  codeLabel: { fontSize: 12, color: referral.navy },
  code: { fontSize: 24, fontWeight: '800', color: referral.navy, letterSpacing: 2 },
  row: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, padding: spacing.md,
    borderRadius: radius.card, backgroundColor: colors.white, elevation: 1,
  },
  rowText: { flex: 1, marginLeft: spacing.sm, fontSize: 16, fontWeight: '700', color: referral.navy },
  link: { fontSize: 15, fontWeight: '800', color: referral.accent },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.lg },
  section: { fontSize: 18, fontWeight: '800', color: referral.navy },
  stepTitle: { fontSize: 16, fontWeight: '700', color: referral.navy },
  muted: { fontSize: 13, color: referral.muted, marginTop: 2 },
  earn: {
    alignItems: 'center', marginLeft: spacing.sm, padding: spacing.sm,
    borderRadius: radius.button, backgroundColor: referral.soft,
  },
  earnLabel: { color: referral.navy },
  earnValue: { fontSize: 22, fontWeight: '800', color: referral.navy },
  pressed: { backgroundColor: referral.soft },
  disabled: { backgroundColor: referral.soft, borderColor: referral.fill },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.md },
  outline: {
    minHeight: 52, alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.button, borderWidth: 1.5, borderColor: referral.accent, backgroundColor: colors.white,
  },
  outlineText: { fontSize: 15, fontWeight: '700', color: referral.accent },
  primary: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 52,
    marginTop: spacing.sm, borderRadius: radius.button, backgroundColor: referral.fill,
  },
  primaryText: { marginLeft: 8, fontSize: 16, fontWeight: '700', color: referral.navy },
  sheet: { flex: 1, backgroundColor: colors.white },
  search: {
    marginHorizontal: spacing.md, minHeight: 52, paddingHorizontal: spacing.md,
    borderRadius: 26, backgroundColor: referral.search, fontSize: 16, color: referral.navy,
  },
  friend: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.md,
    borderBottomWidth: 1, borderBottomColor: referral.border,
  },
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: referral.soft,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontSize: 18, fontWeight: '700', color: referral.accent },
  friendText: { flex: 1, marginHorizontal: spacing.md },
  empty: { textAlign: 'center', color: referral.muted, marginTop: spacing.xl },
});
