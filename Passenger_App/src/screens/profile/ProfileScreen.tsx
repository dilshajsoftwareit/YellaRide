import { cards } from '../../theme/cards';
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
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { getHistory } from '../../services/history';
import { getCoinBalance } from '../../services/coins';

type Item = {
  id: string;
  label: string;
  sub?: string;
  icon: keyof typeof Ionicons.glyphMap;
  route?: string;
};

const groups: { title: string; items: Item[] }[] = [
  { title: 'Account', items: [
    { id: 'payment', label: 'Payment', icon: 'cash-outline', route: 'Payments' },
    { id: 'rides', label: 'My Rides', icon: 'time-outline', route: 'MyRides' },
    { id: 'notifications', label: 'Notifications', icon: 'notifications-outline', route: 'Notifications' },
    { id: 'settings', label: 'Settings', icon: 'settings-outline', route: 'Settings' },
  ] },
  { title: 'Rewards', items: [
    { id: 'rewards', label: 'My Rewards', icon: 'ribbon-outline', route: 'MyRewards' },
    { id: 'coins', label: 'Yella Coins', icon: 'disc-outline', route: 'YellaCoins' },
    { id: 'refer', label: 'Refer and Earn', sub: 'Get \u20B950', icon: 'gift-outline', route: 'ReferEarn' },
    { id: 'games', label: 'YellaGames', sub: 'Play and have fun', icon: 'game-controller-outline', route: 'YellaGames' },
  ] },
  { title: 'Support', items: [
    { id: 'help', label: 'Help', icon: 'help-circle-outline', route: 'Help' },
    { id: 'safety', label: 'Safety', icon: 'shield-checkmark-outline', route: 'Safety' },
  ] },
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

  const [rides, setRides] = useState<number>();
  const [coins, setCoins] = useState<number>();
  const reduced = useReducedMotion();
  const enter = (index: number) => reduced ? undefined : FadeInDown.duration(280).delay(index * 55);

  // Reload every time the tab is opened, so edits show straight away.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([getProfile(), getMyRating(), getHistory().catch(() => null), getCoinBalance().catch(() => undefined)])
        .then(([nextProfile, nextRating, history, balance]) => {
          if (!active) return;
          setProfile(nextProfile);
          setRating(nextRating);
          setRides(history?.filter(item => item.kind === 'ride' && item.status === 'completed').length);
          setCoins(balance);
        });
      return () => { active = false; };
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

  const stats = [
    { label: 'My Rating', icon: 'star', color: '#F5B301', route: 'MyRating', value: rating?.average.toFixed(2) ?? t('No rating yet') },
    { label: 'My Rides', icon: 'car', color: colors.power, route: 'MyRides', value: rides },
    { label: 'Yella Coins', icon: 'disc', color: '#DF8900', route: 'YellaCoins', value: coins },
  ] as const;
  const missing = status.missing.map(field => t(field));
  const hint = missing.length > 1
    ? missing.slice(0, -1).join(', ') + ' ' + t('and') + ' ' + missing[missing.length - 1]
    : missing[0];
  const bottom = tabBarSpace + insets.bottom;
  const st = styles();

  return (
    <View style={[st.container, { paddingTop: insets.top + 8 }, pageStyle]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.md, paddingBottom: bottom + 32 }}>
        <Text style={st.title}>Profile</Text>
        <Animated.View entering={enter(0)}>
          <Pressable onPress={() => navigation.navigate('EditProfile')} accessibilityRole="button"
            accessibilityHint={t('Open profile details')} style={({ pressed }) => pressed && st.pressed}>
            <LinearGradient colors={colors.primaryGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.hero}>
              <View style={st.identity}>
                <View>
                  <Avatar uri={profile.photo} name={profile.name} size={72} />
                  <View style={st.camera}><Ionicons name="camera" size={15} color={colors.primary} /></View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={st.name} translate={false}>{profile.name || t('Add your name')}</Text>
                  <Text style={st.phone} translate={false}>{profile.phone ? '+91 ' + profile.phone : t('Add your phone number')}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="white" />
              </View>
              <View style={st.wrap}>
                <View style={st.chip}>
                  <Ionicons name={status.phoneVerified ? 'checkmark' : 'alert-circle-outline'} size={14} color={status.phoneVerified ? '#77FFBC' : 'white'} />
                  <Text style={st.small}>{status.phoneVerified ? 'Phone verified' : 'Phone not verified'}</Text>
                </View>
                <View style={st.chip}>
                  <View style={[st.dot, !status.active && { backgroundColor: '#FFB7AD' }]} />
                  <Text style={st.small}>{status.active ? 'Account active' : 'Account inactive'}</Text>
                </View>
              </View>
              {status.percent < 100 && (
                <View style={{ gap: 8 }}>
                  <View style={st.track}><View style={[st.fill, { width: `${status.percent}%` }]} /></View>
                  <View style={[st.wrap, { justifyContent: 'space-between' }]}>
                    <Text style={st.small}>{status.percent}% {t('complete')}</Text>
                    <Text style={[st.small, { textDecorationLine: 'underline' }]}>{hint ? t('Add') + ' ' + hint : t('Edit profile')}</Text>
                  </View>
                </View>
              )}
            </LinearGradient>
          </Pressable>
        </Animated.View>

        <Animated.View entering={enter(1)} style={st.stats}>
          {stats.map(stat => (
            <Pressable key={stat.route} accessibilityRole="button" onPress={() => navigation.navigate(stat.route)}
              style={({ pressed }) => [st.tile, pressed && st.pressed]}>
              <Ionicons name={stat.icon} size={22} color={stat.color} />
              <Text style={[st.value, stat.route === 'MyRating' && !rating && { fontSize: 13 }]}>{stat.value ?? '\u2014'}</Text>
              <Text style={st.label}>{stat.label}</Text>
            </Pressable>
          ))}
        </Animated.View>

        {groups.map((group, index) => (
          <Animated.View key={group.title} entering={enter(index + 2)}>
            <Text accessibilityRole="header" style={st.section}>{group.title}</Text>
            <View style={st.card}>
              {group.items.map((item, i) => (
                <Pressable key={item.id} accessibilityRole="button" onPress={() => onItem(item)}
                  style={({ pressed }) => [st.row, i > 0 && st.divider, pressed && st.highlight]}>
                  <View style={[st.icon, { backgroundColor: colors.powerLight }]}>
                    <Ionicons name={item.icon} size={21} color={colors.power} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={st.rowLabel}>{item.label}</Text>
                    {item.sub && <Text style={st.sub}>{item.sub}</Text>}
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.power} />
                </Pressable>
              ))}
            </View>
          </Animated.View>
        ))}
        <Animated.View entering={enter(5)} style={{ marginTop: 18 }}>
          <Pressable accessibilityRole="button" onPress={onLogout} style={({ pressed }) => [st.card, st.row, pressed && st.highlight]}>
            <View style={[st.icon, { backgroundColor: '#FFECEF' }]}>
              <Ionicons name="log-out-outline" size={21} color={colors.danger} />
            </View>
            <Text style={[st.rowLabel, { color: colors.danger }]}>Log out</Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  title: { fontSize: 28, fontWeight: '800', color: colors.ink, minHeight: 64, paddingRight: 62 },
  hero: { padding: 18, borderRadius: 24, gap: 15 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  camera: { position: 'absolute', bottom: 0, right: 0, width: 26, height: 26, borderRadius: 13,
    backgroundColor: 'white', alignItems: 'center', justifyContent: 'center', borderColor: colors.primary, borderWidth: 2 },
  name: { fontSize: 20, fontWeight: '800', color: 'white' },
  phone: { fontSize: 14, color: 'white', marginTop: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 5,
    borderRadius: 16, backgroundColor: colors.deep + '77' },
  small: { flexShrink: 1, color: 'white', fontWeight: '600', fontSize: 12 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#77FFBC' },
  track: { height: 5, borderRadius: 3, backgroundColor: '#FFFFFF55' },
  fill: { height: 5, borderRadius: 3, backgroundColor: colors.primarySoft },
  stats: { flexDirection: 'row', gap: 9, marginTop: 14 },
  tile: { ...cards.surface, flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, paddingHorizontal: 4, gap: 4 },
  value: { color: colors.ink, fontWeight: '800', fontSize: 18, textAlign: 'center', minHeight: 22, textAlignVertical: 'center' },
  label: { color: colors.muted, fontSize: 12, fontWeight: '600', textAlign: 'center' },
  section: { color: colors.ink, fontWeight: '700', fontSize: 15, marginTop: 20, marginBottom: 8, marginLeft: 4 },
  card: { ...cards.surface, overflow: 'hidden' },
  row: { minHeight: 60, paddingHorizontal: 15, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.divider },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 16, fontWeight: '600', color: colors.ink },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  pressed: { opacity: 0.83 },
  highlight: { backgroundColor: colors.powerLight },
}));
