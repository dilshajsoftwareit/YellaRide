import { LocalizedText as Text, LocalizedPressable as Pressable, localizedAlert } from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import type { Place } from '../../data/places';
import { getProfile } from '../../services/userProfile';
import { colors, radius, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import { useParcelDraft } from '../../context/ParcelDraftContext';
import { formatParcelPickup } from '../../services/parcels';
import { useLanguage } from '../../i18n/LanguageProvider';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelBooking'>;
type Field = 'pickup' | 'delivery';

function distinct(a: Place | null, b: Place | null) {
  if (!a || !b) return false;
  const dy = (a.latitude - b.latitude) * 111_320;
  const dx = (a.longitude - b.longitude) * 111_320 * Math.cos(((a.latitude + b.latitude) / 2) * Math.PI / 180);
  return Math.hypot(dx, dy) >= 20;
}

function AddressSummary({ field, place, person, phone, onPress }: { field: Field; place: Place | null; person?: string; phone?: string; onPress: () => void }) {
  const pickup = field === 'pickup';
  return (
    <Pressable style={styles().summaryCard} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${place ? 'Edit' : 'Choose'} ${pickup ? 'pickup' : 'delivery'}${place ? ` address, ${place.name}` : ' address'}`}>
      <View style={[styles().pin, pickup ? styles().pickupPin : styles().deliveryPin]}><Ionicons name={pickup ? 'location' : 'navigate'} size={18} color={colors.white} /></View>
      <View style={styles().summaryCopy}>
        <Text style={styles().summaryTitle}>{pickup ? 'Pickup from' : 'Drop to'}</Text>
        <Text style={[styles().summaryName, !place && styles().placeholder]} numberOfLines={2} translate={false}>{place?.name || (pickup ? 'Choose pickup address' : 'Search or choose a drop address')}</Text>
        {place?.address ? <Text style={styles().summaryAddress} numberOfLines={2} translate={false}>{place.address}</Text> : null}
        {!!person ? <Text style={styles().person} numberOfLines={1} translate={false}>{person}{phone ? `  (${phone})` : ''}</Text> : null}
      </View>
      <Ionicons name="create-outline" size={21} color={colors.muted} />
    </Pressable>
  );
}

export default function ParcelOverviewScreen({ navigation, route }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const { draft, setDraft } = useParcelDraft();
  const [profile, setProfile] = useState({ name: '', phone: '' });
  const [timingMenuOpen, setTimingMenuOpen] = useState(false);

  useEffect(() => {
    const incoming = route.params?.draft;
    if (incoming) {
      setDraft(incoming);
      navigation.setParams({ draft: undefined });
    }
  }, [route.params?.draft, navigation, setDraft]);

  useEffect(() => {
    const selection = route.params?.mapSelection;
    if (!selection) return;
    setDraft((current) => selection.field === 'pickup' ? { ...current, pickup: selection.place } : { ...current, delivery: selection.place });
    navigation.setParams({ mapSelection: undefined });
  }, [route.params?.mapSelection, navigation, setDraft]);

  useFocusEffect(useCallback(() => {
    getProfile().then((result) => {
      const details = { name: result.name ?? '', phone: result.phone ?? '' };
      setProfile(details);
      setDraft((current) => ({ ...current, senderName: current.senderName || details.name, senderPhone: current.senderPhone || details.phone }));
    }).catch(() => {});
  }, [setDraft]));

  const openParty = (field: Field) => navigation.navigate('ParcelPartyDetails', { field, draft });
  const locationError = !draft.pickup ? 'Choose a pickup address to continue.'
    : !draft.delivery ? 'Choose a delivery address to continue.'
      : !distinct(draft.pickup, draft.delivery) ? 'Choose two different locations.' : '';
  const continueToDetails = () => {
    if (locationError) return;
    navigation.navigate('ParcelDetails', { draft });
  };
  const locale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US';
  const pickupScheduleLabel = draft.pickupType === 'scheduled' && draft.scheduledPickup
    ? formatParcelPickup(draft.scheduledPickup, locale)
    : '';

  return (
    <View style={[styles().screen, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back"><Ionicons name="arrow-back" size={24} color={colors.ink} /></Pressable>
        <Text style={styles().headerTitle}>Parcel on Bike</Text>
      </View>
      <ScrollView contentContainerStyle={[styles().content, { paddingBottom: insets.bottom + spacing.xl }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Pressable style={styles().pickupTiming} onPress={() => setTimingMenuOpen(true)} accessibilityRole="button" accessibilityLabel={draft.pickupType === 'scheduled' ? `Scheduled pickup, ${pickupScheduleLabel || 'choose a time'}. Change pickup time` : 'Pickup now. Change pickup time'}>
          <Ionicons name="time-outline" size={19} color={colors.ink} />
          <View style={styles().pickupTimingCopy}>
            <Text style={styles().pickupTimingTitle}>{draft.pickupType === 'scheduled' ? 'Schedule pickup' : 'Pickup now'}</Text>
            {!!pickupScheduleLabel ? <Text style={styles().pickupTimingDate}>{pickupScheduleLabel}</Text> : null}
          </View>
          <Ionicons name="chevron-down" size={18} color={colors.ink} />
        </Pressable>
        <View style={styles().banner}>
          <View style={styles().bannerIcon}><Ionicons name="cube-outline" size={42} color={colors.power} /></View>
          <View style={styles().bannerText}><Text style={styles().eyebrow}>Doorstep pickup and delivery</Text><Text style={styles().bannerTitle}>Send a parcel</Text><Text style={styles().bannerSub}>Fast delivery across town</Text></View>
          <Ionicons name="bicycle-outline" size={44} color={colors.power} />
        </View>

        <AddressSummary field="pickup" place={draft.pickup} person={draft.senderName || profile.name} phone={draft.senderPhone || profile.phone} onPress={() => openParty('pickup')} />
        {!!draft.pickup && !!draft.delivery ? (
          <Pressable style={styles().switchButton} onPress={() => setDraft((current) => ({ ...current, pickup: current.delivery, delivery: current.pickup, pickupBuilding: current.deliveryBuilding, deliveryBuilding: current.pickupBuilding }))} accessibilityRole="button" accessibilityLabel="Switch pickup and delivery addresses">
            <Ionicons name="swap-vertical" size={18} color={colors.ink} /><Text style={styles().switchText}>Switch</Text>
          </Pressable>
        ) : null}
        <AddressSummary field="delivery" place={draft.delivery} person={draft.receiverName} phone={draft.receiverPhone} onPress={() => openParty('delivery')} />
        {!!locationError ? <Text style={styles().locationError} accessibilityRole="alert">{locationError}</Text> : null}
        <View style={styles().legal}>
          <Text style={styles().legalText}>Read about <Text key="prohibited-items-link" style={styles().link} onPress={() => localizedAlert('Prohibited items', 'Hazardous, illegal, perishable and restricted goods cannot be sent by parcel.')} accessibilityRole="link">prohibited items</Text></Text>
          <Text style={styles().legalText}>By continuing, you agree to our <Text key="terms-link" style={styles().link} onPress={() => localizedAlert('Terms and conditions', 'Parcel bookings are subject to YellaRide service terms.')} accessibilityRole="link">T&Cs</Text></Text>
        </View>
      </ScrollView>
      <View style={[styles().footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable style={[styles().primaryButton, !!locationError && styles().disabled]} disabled={!!locationError} onPress={continueToDetails} accessibilityRole="button" accessibilityState={{ disabled: !!locationError }} accessibilityHint={locationError || 'Continue to parcel details'}><Text style={styles().primaryText}>Continue</Text></Pressable>
      </View>
      <Modal visible={timingMenuOpen} transparent animationType="fade" onRequestClose={() => setTimingMenuOpen(false)}>
        <View style={styles().timingOverlay}>
          <Pressable style={styles().timingScrim} onPress={() => setTimingMenuOpen(false)} accessibilityRole="button" accessibilityLabel="Close pickup timing options" />
          <View style={[styles().timingMenu, { marginTop: insets.top + 64 }]}>
            <Pressable style={styles().timingOption} onPress={() => { setDraft((current) => ({ ...current, pickupType: 'now', scheduledPickup: null })); setTimingMenuOpen(false); }} accessibilityRole="radio" accessibilityState={{ selected: draft.pickupType === 'now' }}>
              <Ionicons name="flash-outline" size={20} color={colors.ink} /><Text style={styles().timingOptionText}>Pickup now</Text>{draft.pickupType === 'now' ? <Ionicons name="checkmark" size={20} color={colors.power} /> : null}
            </Pressable>
            <Pressable style={styles().timingOption} onPress={() => { setDraft((current) => ({ ...current, pickupType: 'scheduled' })); setTimingMenuOpen(false); navigation.navigate('ParcelSchedule'); }} accessibilityRole="radio" accessibilityState={{ selected: draft.pickupType === 'scheduled' }}>
              <Ionicons name="calendar-outline" size={20} color={colors.ink} /><Text style={styles().timingOptionText}>Schedule pickup</Text>{draft.pickupType === 'scheduled' ? <Ionicons name="checkmark" size={20} color={colors.power} /> : null}
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { marginLeft: spacing.sm, color: colors.ink, fontSize: 20, fontWeight: '800' },
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, flexGrow: 1 },
  pickupTiming: { minHeight: 54, alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, marginBottom: spacing.md, borderRadius: 28, backgroundColor: colors.subtleSurface },
  pickupTimingCopy: { flexShrink: 1 }, pickupTimingTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' }, pickupTimingDate: { color: colors.muted, fontSize: 12, marginTop: 2 },
  banner: { minHeight: 150, flexDirection: 'row', alignItems: 'center', padding: spacing.md, marginBottom: spacing.md, borderRadius: radius.card, backgroundColor: colors.powerLight, overflow: 'hidden' },
  bannerIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
  bannerText: { flex: 1 }, eyebrow: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  bannerTitle: { color: colors.ink, fontSize: 25, fontWeight: '900', marginTop: 3 }, bannerSub: { color: colors.muted, fontSize: 14, marginTop: 4 },
  summaryCard: { minHeight: 132, flexDirection: 'row', alignItems: 'flex-start', padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, elevation: 1 },
  pin: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm, marginTop: 1 }, pickupPin: { backgroundColor: colors.success }, deliveryPin: { backgroundColor: colors.danger },
  summaryCopy: { flex: 1, marginRight: spacing.sm }, summaryTitle: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  summaryName: { color: colors.ink, fontSize: 15, fontWeight: '600', marginTop: spacing.xs }, placeholder: { color: colors.muted }, summaryAddress: { color: colors.muted, fontSize: 13, marginTop: 2 },
  person: { color: colors.ink, fontSize: 13, fontWeight: '600', marginTop: spacing.sm },
  switchButton: { alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 42, paddingHorizontal: spacing.md, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, marginTop: -spacing.sm, marginBottom: -spacing.sm, zIndex: 1 }, switchText: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  locationError: { color: colors.danger, fontSize: 13, marginTop: spacing.sm },
  legal: { marginTop: 'auto', paddingTop: spacing.xl, paddingBottom: spacing.md, alignItems: 'center' }, legalText: { color: colors.muted, fontSize: 13, textAlign: 'center', lineHeight: 20 }, link: { color: colors.power, fontWeight: '700' },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.surface },
  primaryButton: { minHeight: 54, borderRadius: radius.button, backgroundColor: colors.power, alignItems: 'center', justifyContent: 'center' }, primaryText: { color: colors.white, fontSize: 16, fontWeight: '800' }, disabled: { backgroundColor: colors.disabledSurface },
  timingOverlay: { flex: 1, alignItems: 'flex-start', paddingHorizontal: spacing.md, backgroundColor: 'rgba(0,0,0,0.22)' }, timingScrim: { ...StyleSheet.absoluteFill }, timingMenu: { width: 250, maxWidth: '100%', paddingHorizontal: spacing.md, borderRadius: radius.card, backgroundColor: colors.surface, elevation: 12 },
  timingOption: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider }, timingOptionText: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '600' },
}));
