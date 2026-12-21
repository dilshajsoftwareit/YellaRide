import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, Image, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { cancelRide } from '../../services/rides';
import { recordRide } from '../../services/history';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'CancelRide'>;

// Page colour in dark theme (same as the top edge of footer-wave-dark.png).
const DARK_BG: [string, string, string] = ['#0E121B', '#0E121B', '#0E121B'];

// Same footer picture as the other screens.
const footerImage = require('../../../assets/plan/footer-wave.png');
const footerImageDark = require('../../../assets/plan/footer-wave-dark.png');

// Reasons while the app is still looking for a driver.
const SEARCH_REASONS = [
  'Taking too long to find a driver',
  'Changed my plan',
  'Booked by mistake',
  'Want to change pickup or drop',
  'Fare is too high',
  'Other',
];

// Reasons after a driver is assigned.
const DRIVER_REASONS = [
  'Driver is taking too long',
  'Changed my plan',
  'Booked by mistake',
  'Driver asked me to cancel',
  'Want to change pickup or drop',
  'Other',
];

const FEE = 20; // mock fee. Later it comes from the API.

export default function CancelRideScreen({ navigation, route }: Props) {
  useAppTheme();
  const { ride, rideId, feeApplies, stage = 'assigned' } = route.params;
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const footerH = Math.round(screenW * 0.30);     // visible footer height (above the system bar)
  const footerImgH = Math.round(screenW / 1.988); // footer-wave.png is 815x410
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const searching = stage === 'searching';
  const reasons = searching ? SEARCH_REASONS : DRIVER_REASONS;
  // No fee is ever charged while searching, whatever the caller passed.
  const fee = !searching && feeApplies;
  const waitCharge = fee ? ride?.waiting?.charge ?? 0 : 0;

  const onCancel = async () => {
    if (!reason) {
      localizedAlert(searching ? 'Cancel search' : 'Cancel ride', 'Please choose a reason.');
      return;
    }
    setBusy(true);
    try {
      // Later: send the reason too, e.g. cancelRide(rideId, { reason, stage }).
      await cancelRide(rideId);
      // Save to My Rides. Runs in the background so the screen never waits for it.
      if (ride) recordRide(ride, rideId, 'cancelled', { fee: fee ? FEE + waitCharge : 0 }).catch(() => {});
      navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
    } catch (e) {
      setBusy(false);
      localizedAlert('Could not cancel', 'Please try again.');
    }
  };

  return (
    <LinearGradient
      colors={colors.scheme === 'dark' ? DARK_BG : ['#DCEAFF', '#EEF4FF', '#FFFFFF']}
      locations={[0, 0.45, 1]}
      style={[styles().container, { paddingTop: insets.top + spacing.md, paddingBottom: footerH + insets.bottom + spacing.sm }]}
    >
      <Text style={styles().title}>{searching ? 'Cancel search?' : 'Cancel ride?'}</Text>

      <View style={[styles().notice, fee ? styles().noticeFee : styles().noticeFree]}>
        <Ionicons
          name={fee ? 'alert-circle-outline' : 'checkmark-circle-outline'}
          size={22}
          color={fee ? colors.danger : colors.success}
        />
        <Text style={styles().noticeText}>
          {fee
            ? 'Your driver has arrived. A cancellation fee of \u20B9' + FEE + ' applies.' +
              (waitCharge > 0 ? ' The waiting charge of \u20B9' + waitCharge + ' is also added.' : '')
            : searching
            ? 'Free cancellation. We will stop looking for a driver.'
            : 'Free cancellation. No fee will be charged.'}
        </Text>
      </View>

      <Text style={styles().section}>Why are you cancelling?</Text>
      <ScrollView style={styles().reasonsCard} contentContainerStyle={styles().reasonsContent} showsVerticalScrollIndicator={false}>
        {reasons.map((r) => {
          const on = reason === r;
          return (
            <Pressable key={r} style={styles().reason} onPress={() => setReason(r)}>
              <Ionicons
                name={on ? 'radio-button-on' : 'radio-button-off'}
                size={24}
                color={on ? colors.power : colors.muted}
              />
              <Text style={styles().reasonText}>{r}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Pressable style={styles().keep} onPress={() => navigation.goBack()} disabled={busy}>
        <Text style={styles().keepText}>{searching ? 'Keep searching' : 'Keep ride'}</Text>
      </Pressable>
      <Pressable style={[styles().cancel, busy && styles().disabled]} onPress={onCancel} disabled={busy}>
        {busy ? <ActivityIndicator color={colors.white} /> : <Text style={styles().cancelText}>Cancel ride</Text>}
      </Pressable>

      {/* Footer picture below the buttons */}
      <View style={[styles().footerWrap, { height: footerH + insets.bottom }]} pointerEvents="none">
        <Image
          source={colors.scheme === 'dark' ? footerImageDark : footerImage}
          style={[styles().footerImage, { width: screenW, height: footerImgH }]}
          resizeMode="cover"
        />
      </View>
    </LinearGradient>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, padding: spacing.lg, paddingBottom: 0 },
  footerWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  footerImage: { position: 'absolute', left: 0, bottom: 0 },
  title: { fontSize: 24, fontWeight: '800', color: colors.ink },
  notice: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, padding: spacing.md,
    borderRadius: 22, borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent',
  },
  noticeFree: {
    backgroundColor: colors.surface,
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
  },
  noticeFee: { backgroundColor: colors.dangerSurface },
  noticeText: { flex: 1, marginLeft: spacing.sm, fontSize: 14, fontWeight: '600', color: colors.ink },
  section: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: spacing.lg, marginBottom: spacing.sm },
  reasonsCard: {
    flexGrow: 0, flexShrink: 1, borderRadius: 22, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent',
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
  },
  reasonsContent: { paddingHorizontal: spacing.md },
  reason: {
    flexDirection: 'row', alignItems: 'center', minHeight: 54,
    borderBottomWidth: 1, borderBottomColor: colors.divider,
  },
  reasonText: { marginLeft: spacing.sm, fontSize: 15, fontWeight: '600', color: colors.ink, flex: 1 },
  keep: { marginTop: spacing.md, backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  keepText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  cancel: {
    marginTop: spacing.sm, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.danger,
    backgroundColor: colors.surface, paddingVertical: 14, alignItems: 'center',
  },
  disabled: { backgroundColor: '#F5B5B0' },
  cancelText: { color: colors.danger, fontSize: 16, fontWeight: '700' },
}));