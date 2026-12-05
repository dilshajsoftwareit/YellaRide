import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { cancelRide } from '../../services/rides';
import { recordRide } from '../../services/history';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'CancelRide'>;

const REASONS = [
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
  const { ride, rideId, feeApplies } = route.params;
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const waitCharge = ride?.waiting?.charge ?? 0;

  const onCancel = async () => {
    if (!reason) {
      localizedAlert('Cancel ride', 'Please choose a reason.');
      return;
    }
    setBusy(true);
    try {
      await cancelRide(rideId);
      // Save to My Rides. Runs in the background so the screen never waits for it.
      if (ride) recordRide(ride, rideId, 'cancelled', { fee: feeApplies ? FEE + waitCharge : 0 }).catch(() => {});
      navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
    } catch (e) {
      setBusy(false);
      localizedAlert('Could not cancel', 'Please try again.');
    }
  };

  return (
    <View style={[styles().container, { paddingBottom: insets.bottom + 16 }]}>
      <Text style={styles().title}>Cancel ride?</Text>

      <View style={[styles().notice, feeApplies ? styles().noticeFee : styles().noticeFree]}>
        <Ionicons
          name={feeApplies ? 'alert-circle-outline' : 'checkmark-circle-outline'}
          size={22}
          color={feeApplies ? colors.danger : colors.success}
        />
        <Text style={styles().noticeText}>
          {feeApplies
            ? 'Your driver has arrived. A cancellation fee of \u20B9' + FEE + ' applies.' +
              (waitCharge > 0 ? ' The waiting charge of \u20B9' + waitCharge + ' is also added.' : '')
            : 'Free cancellation. No fee will be charged.'}
        </Text>
      </View>

      <Text style={styles().section}>Why are you cancelling?</Text>
      <ScrollView showsVerticalScrollIndicator={false}>
        {REASONS.map((r) => {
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
        <Text style={styles().keepText}>Keep ride</Text>
      </Pressable>
      <Pressable style={[styles().cancel, busy && styles().disabled]} onPress={onCancel} disabled={busy}>
        {busy ? <ActivityIndicator color={colors.white} /> : <Text style={styles().cancelText}>Cancel ride</Text>}
      </Pressable>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, padding: spacing.lg },
  title: { fontSize: 24, fontWeight: '800', color: colors.ink },
  notice: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, padding: spacing.md,
    borderRadius: radius.card,
  },
  noticeFree: { backgroundColor: colors.successSurface },
  noticeFee: { backgroundColor: colors.dangerSurface },
  noticeText: { flex: 1, marginLeft: spacing.sm, fontSize: 14, fontWeight: '600', color: colors.ink },
  section: { fontSize: 16, fontWeight: '700', color: colors.muted, marginTop: spacing.lg, marginBottom: spacing.sm },
  reason: {
    flexDirection: 'row', alignItems: 'center', minHeight: 54,
    borderBottomWidth: 1, borderBottomColor: colors.divider,
  },
  reasonText: { marginLeft: spacing.sm, fontSize: 15, fontWeight: '600', color: colors.ink, flex: 1 },
  keep: { marginTop: spacing.md, backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  keepText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  cancel: {
    marginTop: spacing.sm, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.danger,
    paddingVertical: 14, alignItems: 'center',
  },
  disabled: { backgroundColor: '#F5B5B0' },
  cancelText: { color: colors.danger, fontSize: 16, fontWeight: '700' },
}));