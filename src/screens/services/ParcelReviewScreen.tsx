import { LocalizedText as Text, LocalizedPressable as Pressable } from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { createParcel, formatParcelPickup, getParcelPickupSlots, parcelFare, WEIGHTS } from '../../services/parcels';
import { colors, radius, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import type { ParcelDraft } from '../../types/parcelDraft';
import { emptyParcelDraft } from '../../types/parcelDraft';
import { useParcelDraft } from '../../context/ParcelDraftContext';
import { useLanguage } from '../../i18n/LanguageProvider';
import { addScheduledRide } from '../../services/scheduled';
import { notify } from '../../services/notifications';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelReview'>;
function phone(value: string) {
  const digits = value.replace(/\D/g, '');
  return /^[6-9]\d{9}$/.test(digits) ? digits : '';
}
function distinct(a: ParcelDraft['pickup'], b: ParcelDraft['delivery']) {
  if (!a || !b) return false;
  const dy = (a.latitude - b.latitude) * 111_320;
  const dx = (a.longitude - b.longitude) * 111_320 * Math.cos(((a.latitude + b.latitude) / 2) * Math.PI / 180);
  return Math.hypot(dx, dy) >= 20;
}
function validPickupSchedule(schedule: ParcelDraft['scheduledPickup']): boolean {
  if (!schedule || !Number.isFinite(schedule.startAt) || !Number.isFinite(schedule.endAt) || schedule.startAt <= Date.now() || schedule.endAt - schedule.startAt !== 30 * 60 * 1000 || !/^\d{4}-\d{2}-\d{2}$/.test(schedule.localDate)) return false;
  try {
    const parts = new Intl.DateTimeFormat('en', { ...(schedule.timeZone === 'local' ? {} : { timeZone: schedule.timeZone }), year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(schedule.startAt);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}` === schedule.localDate;
  } catch {
    return false;
  }
}

export default function ParcelReviewScreen({ navigation, route }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const { draft, setDraft } = useParcelDraft();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setDraft(route.params.draft); }, [route.params.draft, setDraft]);
  const weight = WEIGHTS[draft.weightIndex];
  const estimate = draft.pickup && draft.delivery && weight?.ok ? parcelFare(draft.pickup, draft.delivery, draft.weightIndex) : null;
  const issue = !draft.pickup ? 'Choose a pickup address.' : !draft.delivery ? 'Choose a delivery address.'
    : !distinct(draft.pickup, draft.delivery) ? 'Choose different pickup and delivery locations.'
      : !draft.senderName.trim() || !phone(draft.senderPhone) ? 'Complete the sender details.'
        : !draft.receiverName.trim() || !phone(draft.receiverPhone) ? 'Complete the receiver details.'
          : !draft.type ? 'Choose a parcel category.' : !weight?.ok ? 'Choose a valid parcel weight.'
            : draft.pickupType === 'scheduled' && !draft.scheduledPickup ? 'Choose a pickup date and available time slot.'
              : draft.pickupType === 'scheduled' && !validPickupSchedule(draft.scheduledPickup) ? 'Choose a future available pickup time slot.' : '';

  const editParty = (field: 'pickup' | 'delivery') => navigation.navigate('ParcelPartyDetails', { field, draft, returnTo: 'ParcelReview' });
  const book = async () => {
    if (issue || !draft.pickup || !draft.delivery || !weight || !estimate) { setError(issue || 'Complete all parcel details.'); return; }
    setLoading(true); setError('');
    try {
      if (draft.pickupType === 'scheduled' && draft.scheduledPickup) {
        const day = new Date(draft.scheduledPickup.startAt);
        day.setHours(0, 0, 0, 0);
        const available = await getParcelPickupSlots(day.getTime());
        if (!available.some((slot) => slot.startAt === draft.scheduledPickup!.startAt && slot.endAt === draft.scheduledPickup!.endAt)) {
          setError('That pickup slot is no longer available. Choose another time and try again.');
          return;
        }
        // A scheduled parcel is saved under Upcoming → Parcel. No rider search or tracking starts now.
        // addScheduledRide also sends the "scheduled" notification and sets the phone reminders.
        await addScheduledRide({
          at: draft.scheduledPickup.startAt,
          repeat: 'once',
          serviceType: 'passenger',
          bookingType: 'scheduled',
          pickup: { latitude: draft.pickup.latitude, longitude: draft.pickup.longitude },
          pickupName: draft.pickup.name,
          pickupAddress: draft.pickup.address,
          destination: draft.delivery,
          vehicleId: 'bike',
          vehicleName: 'Parcel \u00B7 ' + draft.type + ' \u00B7 ' + weight.label,
          vehicleIcon: 'package-variant',
          fare: estimate.fare,
          paymentMethod: 'Cash',
          womenPriority: false,
          extraLuggage: false,
          rider: null,
        });
        setDraft(emptyParcelDraft());
        navigation.reset({
          index: 1,
          routes: [{ name: 'Main' }, { name: 'MyRides', params: { tab: 'upcoming', filter: 'parcel' } }],
        });
        return;
      }
      const parcel = await createParcel({
        pickup: { latitude: draft.pickup.latitude, longitude: draft.pickup.longitude },
        pickupName: draft.pickup.name,
        pickupAddress: draft.pickup.address,
        pickupBuilding: draft.pickupBuilding,
        scheduledPickup: draft.pickupType === 'scheduled' ? draft.scheduledPickup ?? undefined : undefined,
        deliveryBuilding: draft.deliveryBuilding,
        senderName: draft.senderName.trim(),
        senderPhone: phone(draft.senderPhone),
        drop: draft.delivery,
        type: draft.type,
        weightLabel: weight.label,
        notes: draft.notes.trim() || undefined,
        receiverName: draft.receiverName.trim(),
        receiverPhone: phone(draft.receiverPhone),
        fare: estimate.fare,
      });
      // In-app notification. Saved once per parcel.
      void notify({
        key: 'parcel-booked:' + parcel.id,
        title: '📦 Parcel booked',
        body: 'Parcel for ' + draft.receiverName.trim() + ' \u00B7 \u20B9' + estimate.fare + '. Finding a rider near you.',
        target: { type: 'ride', id: parcel.id },
      });
      setDraft(emptyParcelDraft());
      navigation.replace('ParcelTracking', { parcel });
    } catch { setError('Could not book the parcel. Please try again.'); }
    finally { setLoading(false); }
  };

  const addressSection = (field: 'pickup' | 'delivery') => {
    const place = field === 'pickup' ? draft.pickup : draft.delivery;
    const details = field === 'pickup' ? draft.pickupBuilding : draft.deliveryBuilding;
    return <View style={styles().card}>
      <View style={styles().cardHead}><Text style={styles().cardTitle}>{field === 'pickup' ? 'Pickup' : 'Delivery'}</Text><Pressable onPress={() => editParty(field)} accessibilityRole="button" accessibilityLabel={`Edit ${field} details`}><Text style={styles().edit}>Edit</Text></Pressable></View>
      <Text style={styles().value} translate={false}>{place?.name || 'Address required'}</Text><Text style={styles().muted} numberOfLines={2} translate={false}>{place?.address || ''}</Text>{!!details ? <Text style={styles().muted} translate={false}>{details}</Text> : null}
      <Text style={styles().contact} translate={false}>{field === 'pickup' ? draft.senderName : draft.receiverName} · {field === 'pickup' ? draft.senderPhone : draft.receiverPhone}</Text>
    </View>;
  };

  return (
    <View style={[styles().screen, { paddingTop: insets.top }]}>
      <View style={styles().header}><Pressable style={styles().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back"><Ionicons name="arrow-back" size={24} color={colors.ink} /></Pressable><Text style={styles().title}>Review parcel</Text></View>
      <ScrollView contentContainerStyle={[styles().content, { paddingBottom: insets.bottom + 90 }]}>
        <Text style={styles().intro}>Check your booking details</Text>
        <View style={styles().card}>
          <View style={styles().cardHead}><Text style={styles().cardTitle}>{draft.pickupType === 'scheduled' ? 'Scheduled pickup' : 'Pickup now'}</Text><Pressable onPress={() => navigation.navigate('ParcelBooking', { draft })} accessibilityRole="button" accessibilityLabel="Change pickup timing"><Text style={styles().edit}>Edit</Text></Pressable></View>
          <Text style={styles().value}>{draft.pickupType === 'scheduled' && draft.scheduledPickup
            ? formatParcelPickup(draft.scheduledPickup, language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US')
            : draft.pickupType === 'scheduled' ? 'Choose a pickup date and time' : 'As soon as a rider is available'}</Text>
        </View>
        {addressSection('pickup')}
        {addressSection('delivery')}
        <View style={styles().card}>
          <View style={styles().cardHead}><Text style={styles().cardTitle}>Parcel details</Text><Pressable onPress={() => navigation.navigate('ParcelDetails', { draft })} accessibilityRole="button" accessibilityLabel="Edit parcel details"><Text style={styles().edit}>Edit</Text></Pressable></View>
          <Text style={styles().value}>{draft.type || 'Category required'}</Text><Text style={styles().muted}>{weight?.label || 'Weight required'}</Text>{draft.notes.trim() ? <Text style={styles().muted}>{draft.notes}</Text> : null}
        </View>
        {estimate ? <View style={styles().fare}><View><Text style={styles().cardTitle}>Estimated fare</Text><Text style={styles().muted}>{estimate.km} km · {weight.label}</Text></View><Text style={styles().fareValue}>{'₹'}{estimate.fare}</Text></View> : null}
        {!!(error || issue) ? <Text style={styles().error} accessibilityRole="alert">{error || issue}</Text> : null}
      </ScrollView>
      <View style={[styles().footer, { paddingBottom: insets.bottom + 10 }]}><Pressable style={[styles().button, (!!issue || loading) && styles().disabled]} disabled={!!issue || loading} onPress={() => { void book(); }} accessibilityRole="button" accessibilityState={{ disabled: !!issue || loading }} accessibilityHint={issue || 'Book this parcel'}>{loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles().buttonText}>Book parcel</Text>}</Pressable></View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface }, header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }, back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, title: { marginLeft: spacing.sm, color: colors.ink, fontSize: 20, fontWeight: '800' }, content: { padding: spacing.md }, intro: { color: colors.muted, fontSize: 15, marginBottom: spacing.md }, card: { padding: spacing.md, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface }, cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, cardTitle: { color: colors.ink, fontSize: 16, fontWeight: '800' }, edit: { color: colors.power, fontSize: 14, fontWeight: '700' }, value: { color: colors.ink, fontSize: 15, fontWeight: '700', marginTop: spacing.sm }, muted: { color: colors.muted, fontSize: 13, marginTop: 3 }, contact: { color: colors.ink, fontSize: 14, fontWeight: '600', marginTop: spacing.sm }, fare: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.powerLight }, fareValue: { color: colors.ink, fontSize: 25, fontWeight: '900' }, error: { color: colors.danger, fontSize: 13, marginBottom: spacing.md }, footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.surface }, button: { minHeight: 54, borderRadius: radius.button, backgroundColor: colors.power, alignItems: 'center', justifyContent: 'center' }, buttonText: { color: colors.white, fontSize: 16, fontWeight: '800' }, disabled: { backgroundColor: colors.disabledSurface },
}));