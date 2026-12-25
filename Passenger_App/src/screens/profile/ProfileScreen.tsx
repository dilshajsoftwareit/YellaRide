import { tabBarSpace } from '../../navigation/ScreenWrapper';
import { usePageStyle } from '../../theme/AppBackground';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  localizedAlert,
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { translateCurrent, useLanguage } from '../../i18n/LanguageProvider';
import { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView, Share } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import {
  getProfile, getProfileStatus, type Profile,
} from '../../services/userProfile';
import Avatar from '../../components/Avatar';
import { getMyRating, type MyRating } from '../../services/ratings';
import { logoutCurrentAccount } from '../../services/authSession';
import { useParcelDraft } from '../../context/ParcelDraftContext';
import { emptyParcelDraft } from '../../types/parcelDraft';
import { useIntercityTrip } from '../../context/IntercityTripContext';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Item = {
  id: string;
  label: string;
  sub?: string;
  icon: keyof typeof Ionicons.glyphMap;
  route?: string;
};

const ITEMS: Item[] = [
  { id: 'help', label: 'Help', icon: 'help-circle-outline', route: 'Help' },
  { id: 'payment', label: 'Payment', icon: 'cash-outline', route: 'Payments' },
  { id: 'rides', label: 'My Rides', icon: 'time-outline', route: 'MyRides' },
  { id: 'safety', label: 'Safety', icon: 'shield-checkmark-outline', route: 'Safety' },
  { id: 'refer', label: 'Refer and Earn', sub: 'Get \u20B950', icon: 'gift-outline', route: 'ReferEarn' },
  { id: 'rewards', label: 'My Rewards', icon: 'ribbon-outline', route: 'MyRewards' },
  { id: 'games', label: 'YellaGames', sub: 'Play and have fun', icon: 'game-controller-outline', route: 'YellaGames' },
  { id: 'coins', label: 'Yella Coins', icon: 'disc-outline', route: 'YellaCoins' },
  { id: 'notifications', label: 'Notifications', icon: 'notifications-outline', route: 'Notifications' },
  { id: 'settings', label: 'Settings', icon: 'settings-outline', route: 'Settings' },
];

export default function ProfileScreen() {
  const pageStyle = usePageStyle();
  const { clearUser } = useAppTheme();
  const { setDraft } = useParcelDraft();
  const { resetTrip } = useIntercityTrip();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { t } = useLanguage();
  const [profile, setProfile] = useState<Profile>({ name: '', phone: '', email: '', gender: '' });
  const [rating, setRating] = useState<MyRating | null>(null);

  // Reload every time the tab is opened, so edits show straight away.
  useFocusEffect(
    useCallback(() => {
      Promise.all([getProfile(), getMyRating()]).then(([nextProfile, nextRating]) => {
        setProfile(nextProfile);
        setRating(nextRating);
      });
    }, [])
  );

  const status = getProfileStatus(profile);

  const onItem = (item: Item) => {
    if (item.route) {
      navigation.navigate(item.route);
    } else if (item.id === 'refer') {
      Share.share({ message: translateCurrent('Safe rides. Fair fares.') });
    } else {
      localizedAlert(item.label, item.label + ' is added in a later step.');
    }
  };

  const onLogout = () =>
    localizedAlert('Log out of YellaRide?', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          try {
            const hasLastAccount = await logoutCurrentAccount();
            clearUser();
            setDraft(emptyParcelDraft());
            resetTrip();
            navigation.reset({
              index: 0,
              routes: [{ name: hasLastAccount ? 'WelcomeBack' : 'Login' }],
            });
          } catch {
            localizedAlert('Could not log out', 'Please try again.');
          }
        },
      },
    ]);

  return (
    <View style={[styles().container, { paddingTop: insets.top + 8 }, pageStyle]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles().content, { paddingBottom: spacing.xl + tabBarSpace + insets.bottom }]}>
        <Text style={styles().title}>Profile</Text>
        <View style={styles().card}>
          <Pressable style={styles().profileMain} onPress={() => navigation.navigate('EditProfile')} accessibilityRole="button" accessibilityLabel={t('Open profile details')}>
            <Avatar uri={profile.photo} name={profile.name} size={56} />
            <View style={styles().cardText}>
              <Text style={styles().name} numberOfLines={1} translate={false}>{profile.name || 'Add your name'}</Text>
              <Text style={styles().phone} translate={false}>{profile.phone ? '+91 ' + profile.phone : 'Add your phone number'}</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={colors.ink} />
          </Pressable>
          <View style={styles().cardDivider} />
          <Pressable style={styles().ratingRow} onPress={() => navigation.navigate('MyRating')} accessibilityRole="button" accessibilityLabel={rating ? `${rating.average.toFixed(2)} ${t('out of 5')}, ${t('My Rating')}${rating.demo ? `, ${t('Demo data')}` : ''}` : `${t('My Rating')}, ${t('No ratings yet')}`}>
            <Ionicons name="star" size={25} color="#F5B301" style={styles().ratingIcon} />
            <View style={styles().ratingText}>
              <Text style={styles().ratingLabel}>My Rating</Text>
              {rating ? <View style={styles().ratingDetail}>
                <Text style={styles().ratingValue} translate={false}>{rating.average.toFixed(2)} / 5</Text>
                {rating.demo ? <Text style={styles().ratingDemo}>Demo data</Text> : null}
              </View> : <Text style={styles().ratingValue}>No ratings yet</Text>}
            </View>
            <Ionicons name="chevron-forward" size={22} color={colors.ink} />
          </Pressable>
        </View>

        <Pressable style={styles().status} onPress={() => navigation.navigate('EditProfile')}>
          <View style={styles().statusTop}>
            <View style={styles().badge}>
              <Ionicons
                name={status.phoneVerified ? 'shield-checkmark' : 'shield-outline'}
                size={16}
                color={status.phoneVerified ? colors.success : colors.muted}
              />
              <Text style={styles().badgeText}>
                {status.phoneVerified ? 'Phone verified' : 'Phone not verified'}
              </Text>
            </View>
            <View style={styles().badge}>
              <View style={[styles().dot, { backgroundColor: status.active ? colors.success : colors.danger }]} />
              <Text style={styles().badgeText}>{status.active ? 'Account active' : 'Account inactive'}</Text>
            </View>
          </View>

          <View style={styles().progressRow}>
            <View style={styles().track}>
              <View style={[styles().fill, { flex: status.percent }]} />
              <View style={{ flex: 100 - status.percent }} />
            </View>
            <Text style={styles().percent}>{status.percent}%</Text>
          </View>
          <Text style={styles().statusHint}>
            {status.missing.length === 0
              ? 'Your profile is complete'
              : 'Add: ' + status.missing.join(', ')}
          </Text>
        </Pressable>

        {ITEMS.map((item) => (
          <Pressable key={item.id} style={styles().row} onPress={() => onItem(item)}>
            <Ionicons name={item.icon} size={26} color={colors.muted} style={styles().rowIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles().rowLabel}>{item.label}</Text>
              {item.sub ? <Text style={styles().rowSub}>{item.sub}</Text> : null}
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.ink} />
          </Pressable>
        ))}

        <Pressable style={styles().row} onPress={onLogout}>
          <Ionicons name="log-out-outline" size={26} color={colors.danger} style={styles().rowIcon} />
          <Text style={[styles().rowLabel, { color: colors.danger, flex: 1 }]}>Log out</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  title: { fontSize: 28, fontWeight: '800', color: colors.ink, marginBottom: spacing.md },
  content: { paddingHorizontal: spacing.md },
  card: {
    paddingHorizontal: spacing.md, borderRadius: radius.card,
    backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, elevation: 3, marginBottom: spacing.sm,
  },
  profileMain: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, minHeight: 80 },
  cardText: { flex: 1, marginHorizontal: spacing.md },
  name: { fontSize: 17, fontWeight: '800', color: colors.ink },
  phone: { fontSize: 14, color: colors.muted, marginTop: 2 },
  cardDivider: { height: 1, backgroundColor: colors.divider },
  ratingRow: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingVertical: spacing.sm },
  ratingIcon: { width: 44, marginLeft: 4 },
  ratingText: { flex: 1 },
  ratingDetail: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  ratingLabel: { fontSize: 16, fontWeight: '700', color: colors.ink },
  ratingValue: { fontSize: 13, color: colors.muted, marginTop: 2 },
  ratingDemo: { fontSize: 11, color: colors.power, marginTop: 2, fontWeight: '700' },
  status: {
    padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.background, marginBottom: spacing.sm,
  },
  statusTop: { flexDirection: 'row', justifyContent: 'space-between' },
  badge: { flexDirection: 'row', alignItems: 'center' },
  badgeText: { marginLeft: 6, fontSize: 13, fontWeight: '700', color: colors.ink },
  dot: { width: 10, height: 10, borderRadius: 5 },
  progressRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
  track: {
    flex: 1, flexDirection: 'row', height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden',
  },
  fill: { backgroundColor: colors.power },
  percent: { marginLeft: spacing.sm, fontSize: 13, fontWeight: '800', color: colors.ink },
  statusHint: { marginTop: 6, fontSize: 13, color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowIcon: { width: 44 },
  rowLabel: { fontSize: 16, fontWeight: '700', color: colors.ink },
  rowSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
}));