import { usePageStyle } from '../../theme/AppBackground';
import { LocalizedText as Text, LocalizedPressable as Pressable, localizedAlert } from '../../i18n/Localized';
import { useCallback, useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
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

const DARK_PAGE = '#0E121B';
const INK = '#0F1F4A';
const MUTED = '#5B6B8C';
type Field = 'pickup' | 'delivery';
const T = () => (colors.scheme === 'dark'
  ? { page: DARK_PAGE, deep: colors.powerDark, ink: colors.ink, muted: colors.muted, card: colors.surface, line: colors.border }
  : { page: colors.primarySoft, deep: colors.powerDark, ink: INK, muted: MUTED, card: '#FFFFFF', line: colors.primarySoft });

const tips = [
  { icon: 'cube-outline', label: 'Pack it securely' },
  { icon: 'call-outline', label: 'Keep phone reachable' },
  { icon: 'ban-outline', label: 'No prohibited items' },
] as const;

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
        <Text style={[styles().summaryName, !place && styles().placeholder]} translate={false}>{place?.name || (pickup ? 'Choose pickup address' : 'Search or choose a drop address')}</Text>
        {place?.address ? <Text style={styles().summaryAddress} translate={false}>{place.address}</Text> : null}
        {!!person ? <Text style={styles().person} translate={false}>{person.replace(/(^|\s)\S/g, part => part.toUpperCase())}{phone ? `  (${phone})` : ''}</Text> : null}
      </View>
      <View style={styles().edit}><Ionicons name="create-outline" size={21} color={colors.muted} /></View>
    </Pressable>
  );
}

export default function ParcelOverviewScreen({ navigation, route }: Props) {
  const pageStyle = usePageStyle();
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
      setDraft((current) => ({
        ...current,
        senderName: current.senderUsesProfile ? details.name : current.senderName || details.name,
        receiverName: current.receiverUsesProfile ? details.name : current.receiverName,
        senderPhone: current.senderPhone || details.phone,
      }));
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
    <View style={[styles().screen, pageStyle]}>
      <View style={[styles().header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={T().deep} />
        </Pressable>
        <Text style={styles().headerTitle}>Parcel</Text>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles().content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View>
          <View style={styles().intro}>
            <View style={{ flex: 1 }}>
              <Text style={styles().headline}>Your Parcel, <Text style={{ color: colors.power }}>Our Priority</Text></Text>
              <View style={styles().underline} />
            </View>
            <View style={styles().parcelIcon}>
              <Ionicons name="cube" size={44} color="#FFC107" />
            </View>
          </View>
          <Pressable style={styles().pickupTiming} onPress={() => setTimingMenuOpen(true)} accessibilityRole="button" accessibilityLabel={draft.pickupType === 'scheduled' ? `Scheduled pickup, ${pickupScheduleLabel || 'choose a time'}. Change pickup time` : 'Pickup now. Change pickup time'}>
            <Ionicons name="time-outline" size={17} color={T().ink} />
            <Text style={styles().pickupTimingTitle}>{draft.pickupType === 'scheduled' ? (pickupScheduleLabel || 'Schedule pickup') : 'Pickup now'}</Text>
            <Ionicons name="chevron-down" size={16} color={T().ink} />
          </Pressable>
        </View>

        <View style={styles().routeCard}>
          <View>
            <View pointerEvents="none" style={styles().connector}>
              <Svg width="4" height="100%">
                <Line x1="2" x2="2" y1="0" y2="100%" stroke={T().muted} strokeWidth={2} strokeDasharray="1 5" strokeLinecap="round" />
              </Svg>
            </View>
            <AddressSummary field="pickup" place={draft.pickup} person={draft.senderName || profile.name} phone={draft.senderPhone || profile.phone} onPress={() => openParty('pickup')} />
            {!!draft.pickup && !!draft.delivery ? (
              <Pressable style={styles().switchButton} onPress={() => setDraft((current) => ({ ...current, pickup: current.delivery, delivery: current.pickup, pickupBuilding: current.deliveryBuilding, deliveryBuilding: current.pickupBuilding }))} accessibilityRole="button" accessibilityLabel="Switch pickup and delivery addresses">
                <Ionicons name="swap-vertical" size={18} color={T().ink} /><Text style={styles().switchText}>Switch</Text>
              </Pressable>
            ) : null}
            <View style={styles().divider} />
          </View>
          <AddressSummary field="delivery" place={draft.delivery} person={draft.receiverName} phone={draft.receiverPhone} onPress={() => openParty('delivery')} />
        </View>
        {!!locationError && (
          <View style={styles().warning} accessibilityRole="alert">
            <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
            <Text style={styles().locationError}>{locationError}</Text>
          </View>
        )}
        <View style={styles().tips}>
          {tips.map(({ icon, label }) => (
            <View key={label} style={styles().tile}>
              <Ionicons name={icon} size={24} color={colors.power} />
              <Text style={styles().tipText}>{label}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={[styles().footer, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles().legal}>
          <Text style={styles().legalText}>Read about <Text key="prohibited-items-link" style={styles().link} onPress={() => localizedAlert('Prohibited items', 'Hazardous, illegal, perishable and restricted goods cannot be sent by parcel.')} accessibilityRole="link">prohibited items</Text></Text>
          <Text style={styles().legalText}>By continuing, you agree to our <Text key="terms-link" style={styles().link} onPress={() => localizedAlert('Terms and conditions', 'Parcel bookings are subject to YellaRide service terms.')} accessibilityRole="link">T&Cs</Text></Text>
        </View>
        <Pressable style={[styles().primaryButton, !!locationError && styles().disabled]} disabled={!!locationError} onPress={continueToDetails} accessibilityRole="button" accessibilityState={{ disabled: !!locationError }} accessibilityHint={locationError || 'Continue to parcel details'}><Text style={styles().primaryText}>Continue</Text></Pressable>
      </View>
      <Modal visible={timingMenuOpen} transparent animationType="fade" onRequestClose={() => setTimingMenuOpen(false)}>
        <View style={styles().timingOverlay}>
          <Pressable style={styles().timingScrim} onPress={() => setTimingMenuOpen(false)} accessibilityRole="button" accessibilityLabel="Close pickup timing options" />
          <View style={[styles().timingMenu, { marginTop: insets.top + 104 }]}>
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
  screen: { flex: 1, backgroundColor: T().page },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md },
  back: { backgroundColor: T().card, borderRadius: 22, elevation: 2, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flexShrink: 1, marginLeft: spacing.sm, color: T().deep, fontSize: 22, fontWeight: '700' },
  content: { padding: 16 },
  intro: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 20,
    backgroundColor: colors.powerLight,
  },
  parcelIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: T().card, alignItems: 'center', justifyContent: 'center' },
  headline: { color: T().deep, fontSize: 22, fontWeight: '800', fontStyle: 'italic' },
  underline: { height: 3, width: 72, borderRadius: 3, backgroundColor: '#FFC107', marginTop: spacing.xs },
  pickupTiming: { alignSelf: 'flex-start', marginVertical: spacing.md, paddingVertical: 8, minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, borderRadius: 20, backgroundColor: colors.scheme === 'dark' ? colors.surface : 'rgba(255,255,255,0.92)', borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent', elevation: 2 },
  pickupTimingTitle: { flexShrink: 1, color: T().ink, fontSize: 14, fontWeight: '700' },
  routeCard: {
    backgroundColor: T().card, borderRadius: 20, elevation: 3, shadowColor: '#102E59',
    shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.1, shadowRadius: 8,
  },
  summaryCard: { flexDirection: 'row', alignItems: 'flex-start', padding: 16, paddingRight: 8 },
  pin: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  pickupPin: { backgroundColor: colors.success },
  deliveryPin: { backgroundColor: colors.danger },
  connector: { position: 'absolute', left: 32, top: 52, bottom: -16 },
  divider: { height: 1, marginLeft: 64, marginRight: 16, backgroundColor: T().line },
  edit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  summaryCopy: { flex: 1, gap: 4 },
  summaryTitle: { color: T().muted, fontSize: 13 },
  summaryName: { color: T().ink, fontSize: 17, fontWeight: '700' },
  placeholder: { color: colors.power, fontSize: 15, fontWeight: '600' },
  summaryAddress: { color: T().muted, fontSize: 13 },
  person: { color: T().ink, fontSize: 13, fontWeight: '600', marginTop: 4 },
  switchButton: {
    alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44,
    paddingHorizontal: 16, marginHorizontal: 16, marginBottom: 8, borderRadius: 22, borderWidth: 1, borderColor: T().line,
  },
  switchText: { flexShrink: 1, color: T().ink, fontSize: 14, fontWeight: '700' },
  warning: {
    alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
    backgroundColor: colors.scheme === 'dark' ? '#391D29' : '#FFEBEB',
  },
  locationError: { flexShrink: 1, color: colors.danger, fontSize: 13 },
  tips: { flexDirection: 'row', gap: 8, marginTop: 16 },
  tile: {
    flex: 1, alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 4,
    backgroundColor: T().card, borderRadius: 16, borderColor: T().line, borderWidth: 1,
  },
  tipText: { textAlign: 'center', fontSize: 12, color: T().ink, fontWeight: '600' },
  legal: { alignItems: 'center', gap: 4 },
  legalText: { color: T().muted, fontSize: 13, textAlign: 'center', lineHeight: 20 },
  link: { color: colors.power, fontWeight: '700' },
  footer: { paddingHorizontal: 16, paddingTop: 8, gap: 16 },
  primaryButton: { minHeight: 54, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: colors.white, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  disabled: { backgroundColor: colors.primaryDisabled },
  timingOverlay: { flex: 1, alignItems: 'flex-start', paddingHorizontal: spacing.md, backgroundColor: 'rgba(0,0,0,0.22)' }, timingScrim: { ...StyleSheet.absoluteFill }, timingMenu: { width: 250, maxWidth: '100%', paddingHorizontal: spacing.md, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent', elevation: 12 },
  timingOption: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider }, timingOptionText: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '600' },
}));