import { LocalizedText as Text, LocalizedPressable as Pressable, LocalizedTextInput as TextInput, localizedAlert } from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { cancelParcel } from '../../services/parcels';
import { emptyParcelDraft } from '../../types/parcelDraft';
import { useParcelDraft } from '../../context/ParcelDraftContext';
import { colors, radius, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelCancel'>;
const FOOTER = require('../../../assets/plan/footer-wave.png');


// Before booking (on the Review screen).
const REVIEW_REASONS = ['Changed my plan', 'Booked by mistake', 'Want to change pickup or drop', 'Fare is too high', 'Other'];
// While the app is still looking for a rider.
const FINDING_REASONS = ['Taking too long to find a rider', 'Changed my plan', 'Booked by mistake', 'Want to change pickup or drop', 'Fare is too high', 'Other'];
// After a rider is assigned.
const RIDER_REASONS = ['Rider is taking too long', 'Changed my plan', 'Booked by mistake', 'Rider asked me to cancel', 'Want to change pickup or drop', 'Other'];

const FEE = 20; // mock fee after the rider has arrived. Later it comes from the API.

export default function ParcelCancelScreen({ navigation, route }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const footerSource = Image.resolveAssetSource(FOOTER);
  const footerH = footerSource?.width && footerSource?.height ? Math.round((width * footerSource.height) / footerSource.width) : Math.round(width * 0.4);
  const { setDraft } = useParcelDraft();
  const { parcel, stage, waitCharge = 0 } = route.params;
  const [reason, setReason] = useState<string | null>(null);
  const [other, setOther] = useState('');
  const [busy, setBusy] = useState(false);

  const bgGradient: [string, string, ...string[]] =
    colors.scheme === 'dark' ? [colors.surface, colors.surface] : ['#E4EEFF', '#F4F8FF', '#FFFFFF'];
  const reasons = stage === 'review' ? REVIEW_REASONS : stage === 'finding' ? FINDING_REASONS : RIDER_REASONS;
  const fee = stage === 'arrived';
  const total = fee ? FEE + waitCharge : 0;
  const title = stage === 'review' ? 'Cancel order?' : stage === 'finding' ? 'Cancel search?' : 'Cancel parcel?';

  const notice = fee
    ? 'Your rider has arrived. A cancellation fee of ₹' + FEE + ' applies.' + (waitCharge > 0 ? ' The waiting charge of ₹' + waitCharge + ' is also added.' : '')
    : stage === 'review'
      ? 'Nothing is booked yet, so there is no fee.'
      : stage === 'finding'
        ? 'Free cancellation. We will stop looking for a rider.'
        : 'Free cancellation. No fee will be charged.';

  const onCancel = async () => {
    if (!reason) {
      localizedAlert('Cancel', 'Please choose a reason.');
      return;
    }
    setBusy(true);
    try {
      const finalReason = reason === 'Other' && other.trim() ? 'Other: ' + other.trim() : reason;
      // Later: send the reason to the API too.
      if (parcel) await cancelParcel(parcel.id, finalReason, total);
      if (stage === 'review') setDraft(emptyParcelDraft());
      navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
    } catch {
      setBusy(false);
      localizedAlert('Could not cancel', 'Please try again.');
    }
  };

  return (
    <LinearGradient colors={bgGradient} style={{ flex: 1 }}>
    <View style={[styles().container, { paddingTop: insets.top + spacing.md, paddingBottom: spacing.sm }]}>
      <Text style={styles().title}>{title}</Text>

      <View style={[styles().notice, fee ? styles().noticeFee : styles().noticeFree]}>
        <Ionicons name={fee ? 'alert-circle-outline' : 'checkmark-circle-outline'} size={22} color={fee ? colors.danger : colors.success} />
        <Text style={styles().noticeText}>{notice}</Text>
      </View>

      <Text style={styles().section}>Why are you cancelling?</Text>
      <View style={styles().list}>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {reasons.map((item) => {
          const on = reason === item;
          return (
            <Pressable key={item} style={styles().reason} onPress={() => setReason(item)} accessibilityRole="radio" accessibilityState={{ selected: on }}>
              <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={24} color={on ? colors.power : colors.muted} />
              <Text style={styles().reasonText}>{item}</Text>
            </Pressable>
          );
        })}
        {reason === 'Other' ? (
          <TextInput
            style={styles().input}
            value={other}
            onChangeText={setOther}
            placeholder="Tell us more (optional)"
            placeholderTextColor={colors.muted}
            multiline
            maxLength={150}
            accessibilityLabel="Other reason"
          />
        ) : null}
      </ScrollView>
      </View>

      <Pressable style={styles().keep} onPress={() => navigation.goBack()} disabled={busy} accessibilityRole="button">
        <Text style={styles().keepText}>{stage === 'review' ? 'Keep order' : 'Keep parcel booking'}</Text>
      </Pressable>
      <Pressable style={[styles().cancel, busy && styles().disabled]} onPress={() => { void onCancel(); }} disabled={busy} accessibilityRole="button">
        {busy ? <ActivityIndicator color={colors.danger} /> : <Text style={styles().cancelText}>{stage === 'review' ? 'Cancel order' : 'Cancel parcel'}</Text>}
      </Pressable>
    </View>
    <Image source={FOOTER} style={{ width, height: footerH }} resizeMode="stretch" pointerEvents="none" />
    </LinearGradient>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent', padding: spacing.lg },
  title: { fontSize: 24, fontWeight: '800', color: colors.ink },
  notice: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, padding: spacing.md, borderRadius: 22, backgroundColor: colors.surface, elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  noticeFree: {},
  noticeFee: {},
  list: { flexShrink: 1, paddingHorizontal: spacing.md, borderRadius: 22, backgroundColor: colors.surface, elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  noticeText: { flex: 1, marginLeft: spacing.sm, fontSize: 14, fontWeight: '600', color: colors.ink },
  section: { fontSize: 16, fontWeight: '700', color: colors.muted, marginTop: spacing.lg, marginBottom: spacing.sm },
  reason: { flexDirection: 'row', alignItems: 'center', minHeight: 54, borderBottomWidth: 1, borderBottomColor: colors.divider },
  reasonText: { marginLeft: spacing.sm, fontSize: 15, fontWeight: '600', color: colors.ink, flex: 1 },
  input: { minHeight: 80, marginTop: spacing.sm, padding: spacing.md, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface, color: colors.ink, fontSize: 15, textAlignVertical: 'top' },
  keep: { marginTop: spacing.md, backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  keepText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  cancel: { marginTop: spacing.sm, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.danger, paddingVertical: 14, alignItems: 'center' },
  disabled: { opacity: 0.5 },
  cancelText: { color: colors.danger, fontSize: 16, fontWeight: '700' },
}));