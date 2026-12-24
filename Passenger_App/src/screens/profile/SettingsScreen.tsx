import { usePageStyle } from '../../theme/AppBackground';
import { getData, saveData } from '../../services/storageService';
import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getProfile } from '../../services/userProfile';
import { logoutCurrentAccount, clearUserData } from '../../services/authSession';
import { clearLastAccount, clearStoredSessionTokens } from '../../services/authStorage';
import { useParcelDraft } from '../../context/ParcelDraftContext';
import { emptyParcelDraft } from '../../types/parcelDraft';
import { useIntercityTrip } from '../../context/IntercityTripContext';
import HomeButton from '../../components/HomeButton';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import { useAppTheme, type ThemePreference } from '../../theme/ThemeProvider';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

type Row = {
  id: string;
  label: string;
  sub?: string;
  icon: keyof typeof Ionicons.glyphMap;
  danger?: boolean;
  onPress: () => void;
};

function Section({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <>
      <Text style={styles().section}>{title}</Text>
      <View style={styles().card}>
        {rows.map((r, i) => (
          <Pressable key={r.id} style={[styles().row, i > 0 && styles().rowBorder]} onPress={r.onPress}>
            <Ionicons name={r.icon} size={26} color={r.danger ? colors.danger : colors.muted} style={styles().icon} />
            <View style={{ flex: 1 }}>
              <Text style={[styles().label, r.danger && { color: colors.danger }]}>{r.label}</Text>
              {r.sub ? <Text style={styles().sub}>{r.sub}</Text> : null}
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.ink} />
          </Pressable>
        ))}
      </View>
    </>
  );
}

export default function SettingsScreen({ navigation }: Props) {
  const pageStyle = usePageStyle();
  const insets = useSafeAreaInsets();
  const [alerts, setAlerts] = useState(true);
  const [phone, setPhone] = useState('');
  const [themeOpen, setThemeOpen] = useState(false);
  const { preference, setPreference, clearUser } = useAppTheme();
  const { setDraft } = useParcelDraft();
  const { resetTrip } = useIntercityTrip();
  const themeLabel = preference === 'auto' ? 'Auto' : preference === 'light' ? 'Light' : 'Dark';

  useFocusEffect(
    useCallback(() => {
      getData('banners').then(value => setAlerts(value !== 'off')).catch(() => setAlerts(true));
      getProfile().then((p) => setPhone(p.phone));
    }, [])
  );

  const goSplash = () => navigation.reset({ index: 0, routes: [{ name: 'Splash' }] });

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

  // Mock. Later: DELETE /users/me on the Java backend.
  const onDelete = () =>
    localizedAlert(
      'Delete account',
      'Remove this local profile and its ride history? Shared device preferences will remain. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await clearLastAccount();
              await clearStoredSessionTokens();
              await clearUserData();
              clearUser();
              setDraft(emptyParcelDraft());
              resetTrip();
              goSplash();
            } catch {
              localizedAlert('Could not delete account data', 'Please try again.');
            }
          },
        },
      ]
    );

  const general: Row[] = [
    {
      id: 'profile', label: 'Profile', sub: phone ? '+91 ' + phone : 'Add your phone number',
      icon: 'person-outline', onPress: () => navigation.navigate('EditProfile'),
    },
    {
      id: 'fav', label: 'Favourites', sub: 'Manage favourite locations',
      icon: 'heart-outline', onPress: () => navigation.navigate('SavedPlaces'),
    },
    {
      id: 'language', label: 'Language', icon: 'language-outline',
      onPress: () => navigation.navigate('LanguageSettings'),
    },
    {
      id: 'theme', label: 'Theme', sub: themeLabel, icon: 'color-palette-outline',
      onPress: () => setThemeOpen(true),
    },
  ];

  const others: Row[] = [
    { id: 'alerts', label: 'In-app notification banners', sub: alerts ? 'On' : 'Off. Alerts still appear in your inbox',
      icon: 'notifications-outline', onPress: async () => {
        try {
          await saveData('banners', alerts ? 'off' : 'on');
          setAlerts(!alerts);
        } catch { localizedAlert('Could not save notification settings'); }
      } },
    { id: 'privacy', label: 'Privacy policy', icon: 'shield-outline',
      onPress: () => localizedAlert('Privacy policy', 'This demo stores your profile, addresses, rides and messages on this device. Demo login does not protect private information. Use sample details. Location and photo access are optional. Sharing opens external apps.') },
    { id: 'terms', label: 'Terms and conditions', icon: 'document-text-outline',
      onPress: () => localizedAlert('Demo terms', 'Rides, drivers, fares, rewards, payments and support are simulated. No transport is booked and no money changes hands. Do not rely on this demo for emergency assistance.') },
    {
      id: 'about', label: 'About', sub: 'YellaRide 1.0.0', icon: 'information-circle-outline',
      onPress: () => localizedAlert('YellaRide', 'Version 1.0.0\nSafe rides. Fair fares.'),
    },
    { id: 'logout', label: 'Logout', icon: 'log-out-outline', onPress: onLogout },
    { id: 'delete', label: 'Delete Account', icon: 'trash-outline', danger: true, onPress: onDelete },
  ];

  return (
    <View style={[styles().container, { paddingTop: insets.top, paddingBottom: insets.bottom }, pageStyle]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Settings</Text>
        <HomeButton />
        <Pressable style={styles().helpBtn} onPress={() => navigation.navigate('Help')}>
          <Ionicons name="help-circle-outline" size={22} color={colors.ink} />
          <Text style={styles().helpText}>Help</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles().content} showsVerticalScrollIndicator={false}>
        <Section title="GENERAL" rows={general} />
        <Section title="OTHERS" rows={others} />
      </ScrollView>
      <Modal visible={themeOpen} transparent animationType="fade" onRequestClose={() => setThemeOpen(false)}>
        <View style={styles().modalOverlay}>
          <Pressable style={styles().modalBackdrop} onPress={() => setThemeOpen(false)} accessibilityRole="button" accessibilityLabel="Close theme settings" />
          <View style={styles().themeDialog} accessibilityViewIsModal>
            <Text style={styles().dialogTitle}>Theme</Text>
            <Text style={styles().dialogSubtitle}>Choose how YellaRide looks</Text>
            {(['auto', 'light', 'dark'] as ThemePreference[]).map((option) => {
              const selected = preference === option;
              const label = option === 'auto' ? 'Auto' : option === 'light' ? 'Light' : 'Dark';
              const detail = option === 'auto' ? 'Follow your device setting' : option === 'light' ? 'Use the light appearance' : 'Use the dark appearance';
              return (
                <Pressable key={option} style={[styles().themeOption, selected && styles().themeOptionSelected]} onPress={() => { void setPreference(option); setThemeOpen(false); }} accessibilityRole="radio" accessibilityState={{ selected }}>
                  <View style={{ flex: 1 }}><Text style={styles().optionTitle}>{label}</Text><Text style={styles().optionDetail}>{detail}</Text></View>
                  <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={23} color={selected ? colors.power : colors.muted} />
                </Pressable>
              );
            })}
            <Pressable style={styles().dialogDone} onPress={() => setThemeOpen(false)} accessibilityRole="button"><Text style={styles().dialogDoneText}>Done</Text></Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 24, fontWeight: '800', color: colors.ink, marginLeft: 4 },
  helpBtn: {
    flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: spacing.md,
    borderRadius: 22, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface,
  },
  helpText: { marginLeft: 6, fontSize: 15, fontWeight: '700', color: colors.ink },
  content: { padding: spacing.md, paddingBottom: spacing.xl * 2 },
  section: { fontSize: 16, fontWeight: '800', color: colors.section, marginTop: spacing.lg, marginBottom: spacing.sm },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, paddingHorizontal: spacing.md, elevation: 2 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 68 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
  icon: { width: 44 },
  label: { fontSize: 17, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 14, color: colors.muted, marginTop: 2 },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  modalBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)' },
  themeDialog: { width: '100%', maxWidth: 440, backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.lg, elevation: 12 },
  dialogTitle: { fontSize: 22, fontWeight: '800', color: colors.ink },
  dialogSubtitle: { color: colors.muted, fontSize: 14, marginTop: 4, marginBottom: spacing.sm },
  themeOption: { flexDirection: 'row', alignItems: 'center', minHeight: 68, borderBottomWidth: 1, borderBottomColor: colors.divider, paddingVertical: spacing.sm },
  themeOptionSelected: { backgroundColor: colors.background, paddingHorizontal: spacing.sm, borderRadius: radius.button },
  optionTitle: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  optionDetail: { color: colors.muted, fontSize: 13, marginTop: 2 },
  dialogDone: { alignSelf: 'flex-end', minWidth: 72, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  dialogDoneText: { color: colors.power, fontSize: 16, fontWeight: '700' },
}));