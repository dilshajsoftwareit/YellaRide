import { LocalizedText as Text, LocalizedPressable as Pressable, localizedAlert } from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useState } from 'react';
import { Image, Modal, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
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

const HERO = require('../../../assets/plan/parcel-hero.png'); // 1200 x 450
const FOOTER = require('../../../assets/plan/footer-wave.png');
const FOOTER_DARK = require('../../../assets/plan/footer-wave-dark.png');
const DARK_PAGE = '#0E121B';
const SKY = '#23C8FC';
const PAGE = '#EEF7FE';
const INK = '#0F1F4A';
const DEEP = '#0B2A8A';
const MUTED = '#5B6B8C';
type Field = 'pickup' | 'delivery';
// Colours for the body of the screen. The top banner keeps its own light colours.
const T = () => (colors.scheme === 'dark'
  ? { page: DARK_PAGE, deep: '#8DB6FF', ink: colors.ink, muted: colors.muted, card: colors.surface, line: colors.border }
  : { page: PAGE, deep: DEEP, ink: INK, muted: MUTED, card: '#FFFFFF', line: '#E1EEFB' });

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
  const { width } = useWindowDimensions();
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

  // Picture sizes, worked out from the screen width so nothing is stretched.
  const heroH = Math.round(width * 450 / 1200);
  const heroTop = insets.top + 76; // the banner starts below the back arrow and title
  const skyH = heroTop + Math.round(heroH * 0.3);
  const footerSource = Image.resolveAssetSource(FOOTER);
  const footerW = footerSource?.width ?? 0;
  const footerHt = footerSource?.height ?? 0;
  // If the picture size cannot be read, fall back to a typical footer shape.
  const footerH = footerW > 0 && footerHt > 0 ? Math.round((width * footerHt) / footerW) : Math.round(width * 0.4);
  const locale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US';
  const pickupScheduleLabel = draft.pickupType === 'scheduled' && draft.scheduledPickup
    ? formatParcelPickup(draft.scheduledPickup, locale)
    : '';

  return (
    <View style={styles().screen}>
      <ScrollView contentContainerStyle={styles().content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* Top picture: sky colour, banner, back arrow, title and pickup time */}
        <View style={{ height: heroTop + heroH }}>
          <View style={[styles().sky, { height: skyH }]} />
          <Image source={HERO} style={{ position: 'absolute', left: 0, top: heroTop, width, height: heroH }} resizeMode="stretch" />
          {colors.scheme === 'dark' && (
            <LinearGradient
              colors={['rgba(14,18,27,0)', DARK_PAGE]}
              style={{ position: 'absolute', left: 0, right: 0, top: heroTop + Math.round(heroH * 0.5), height: Math.round(heroH * 0.5) }}
              pointerEvents="none"
            />
          )}
          <View style={[styles().header, { paddingTop: insets.top }]}>
            <Pressable style={styles().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back"><Ionicons name="arrow-back" size={24} color={DEEP} /></Pressable>
            <Text style={styles().headerTitle}>Parcel</Text>
          </View>
          <Pressable style={[styles().pickupTiming, { top: insets.top + 60 }]} onPress={() => setTimingMenuOpen(true)} accessibilityRole="button" accessibilityLabel={draft.pickupType === 'scheduled' ? `Scheduled pickup, ${pickupScheduleLabel || 'choose a time'}. Change pickup time` : 'Pickup now. Change pickup time'}>
            <Ionicons name="time-outline" size={17} color={T().ink} />
            <Text style={styles().pickupTimingTitle} numberOfLines={1}>{draft.pickupType === 'scheduled' ? (pickupScheduleLabel || 'Schedule pickup') : 'Pickup now'}</Text>
            <Ionicons name="chevron-down" size={16} color={T().ink} />
          </Pressable>
        </View>

        <View style={styles().body}>
          <AddressSummary field="pickup" place={draft.pickup} person={draft.senderName || profile.name} phone={draft.senderPhone || profile.phone} onPress={() => openParty('pickup')} />
          {!!draft.pickup && !!draft.delivery ? (
            <Pressable style={styles().switchButton} onPress={() => setDraft((current) => ({ ...current, pickup: current.delivery, delivery: current.pickup, pickupBuilding: current.deliveryBuilding, deliveryBuilding: current.pickupBuilding }))} accessibilityRole="button" accessibilityLabel="Switch pickup and delivery addresses">
              <Ionicons name="swap-vertical" size={18} color={T().ink} /><Text style={styles().switchText}>Switch</Text>
            </Pressable>
          ) : null}
          <View style={{ height: spacing.sm }} />
          <AddressSummary field="delivery" place={draft.delivery} person={draft.receiverName} phone={draft.receiverPhone} onPress={() => openParty('delivery')} />
          {!!locationError ? <Text style={styles().locationError} accessibilityRole="alert">{locationError}</Text> : null}
          <View style={styles().legal}>
            <Text style={styles().legalText}>Read about <Text key="prohibited-items-link" style={styles().link} onPress={() => localizedAlert('Prohibited items', 'Hazardous, illegal, perishable and restricted goods cannot be sent by parcel.')} accessibilityRole="link">prohibited items</Text></Text>
            <Text style={styles().legalText}>By continuing, you agree to our <Text key="terms-link" style={styles().link} onPress={() => localizedAlert('Terms and conditions', 'Parcel bookings are subject to YellaRide service terms.')} accessibilityRole="link">T&Cs</Text></Text>
          </View>
        </View>
      </ScrollView>

      <View style={styles().footer}>
        <Pressable style={[styles().primaryButton, !!locationError && styles().disabled]} disabled={!!locationError} onPress={continueToDetails} accessibilityRole="button" accessibilityState={{ disabled: !!locationError }} accessibilityHint={locationError || 'Continue to parcel details'}><Text style={styles().primaryText}>Continue</Text></Pressable>
      </View>
      <Image source={colors.scheme === 'dark' ? FOOTER_DARK : FOOTER} style={{ width, height: footerH }} resizeMode="stretch" />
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
  sky: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: SKY },
  header: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingBottom: spacing.xs },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { marginLeft: spacing.sm, color: DEEP, fontSize: 21, fontWeight: '800' },
  content: { flexGrow: 1 },
  body: { flexGrow: 1, paddingHorizontal: spacing.md },
  pickupTiming: { position: 'absolute', left: spacing.md, maxWidth: '75%', minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, borderRadius: 20, backgroundColor: colors.scheme === 'dark' ? colors.surface : 'rgba(255,255,255,0.92)', borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent', elevation: 2 },
  pickupTimingTitle: { flexShrink: 1, color: T().ink, fontSize: 14, fontWeight: '700' },
  summaryCard: { flexDirection: 'row', alignItems: 'flex-start', padding: spacing.md, borderRadius: 28, backgroundColor: T().card, borderWidth: 1, borderColor: T().line, elevation: 3 },
  pin: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm, marginTop: 1 }, pickupPin: { backgroundColor: colors.success }, deliveryPin: { backgroundColor: colors.danger },
  summaryCopy: { flex: 1, marginRight: spacing.sm }, summaryTitle: { color: T().deep, fontSize: 17, fontWeight: '800' },
  summaryName: { color: T().ink, fontSize: 15, fontWeight: '600', marginTop: spacing.xs }, placeholder: { color: T().muted }, summaryAddress: { color: T().muted, fontSize: 13, marginTop: 2 },
  person: { color: T().ink, fontSize: 13, fontWeight: '600', marginTop: spacing.sm },
  switchButton: { alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 42, paddingHorizontal: spacing.md, borderRadius: 22, borderWidth: 1, borderColor: T().line, backgroundColor: T().card, marginTop: -spacing.sm, marginBottom: -spacing.sm, zIndex: 1 }, switchText: { color: T().ink, fontSize: 14, fontWeight: '700' },
  locationError: { color: colors.danger, fontSize: 13, marginTop: spacing.sm },
  legal: { marginTop: 'auto', paddingTop: spacing.xl, paddingBottom: spacing.md, alignItems: 'center' }, legalText: { color: T().muted, fontSize: 13, textAlign: 'center', lineHeight: 20 }, link: { color: colors.power, fontWeight: '700' },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  primaryButton: { minHeight: 54, borderRadius: radius.button, backgroundColor: colors.power, alignItems: 'center', justifyContent: 'center' }, primaryText: { color: colors.white, fontSize: 16, fontWeight: '800' }, disabled: { backgroundColor: colors.disabledSurface },
  timingOverlay: { flex: 1, alignItems: 'flex-start', paddingHorizontal: spacing.md, backgroundColor: 'rgba(0,0,0,0.22)' }, timingScrim: { ...StyleSheet.absoluteFill }, timingMenu: { width: 250, maxWidth: '100%', paddingHorizontal: spacing.md, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent', elevation: 12 },
  timingOption: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider }, timingOptionText: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '600' },
}));