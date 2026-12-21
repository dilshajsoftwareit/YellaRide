import { LocalizedText as Text, LocalizedTextInput as TextInput, LocalizedPressable as Pressable, localizedAlert } from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Keyboard, Linking, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import * as Location from 'expo-location';
import MapView, { Marker } from '../../components/maps/AppMap';
import { accountStorage } from '../../services/storageService';
import { Contact, getPermissionsAsync, requestPermissionsAsync } from 'expo-contacts';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { defaultRegion, recentPlaces, type Place } from '../../data/places';
import { searchPlaces } from '../../services/places';
import { getProfile } from '../../services/userProfile';
import { colors, radius, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import type { ParcelDraft } from '../../types/parcelDraft';
import { useParcelDraft } from '../../context/ParcelDraftContext';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelPartyDetails'>;
type Field = 'pickup' | 'delivery';
type PhoneOption = { id: string; label: string; number: string };
const shortcuts = ['Home', 'Work', 'Gym', 'College', 'Hostel'];

const FOOTER = require('../../../assets/plan/footer-wave.png');
const FOOTER_DARK = require('../../../assets/plan/footer-wave-dark.png');
const PAGE = '#EAF5FF';
const DEEP = '#0B2A8A';
const CARD_BORDER = '#D5E8FA';
const SOFT_BLUE = '#B5D3F5'; // light, thin outline for cards, inputs, pills and chips
// Dark theme: light-blue headings and the theme's own border colour.
const deep = () => (colors.scheme === 'dark' ? '#8DB6FF' : DEEP);
const soft = () => (colors.scheme === 'dark' ? colors.border : SOFT_BLUE);

function validPoint(place: Place | null): place is Place {
  return !!place && !!place.name.trim() && !!place.address.trim()
    && Number.isFinite(place.latitude) && Math.abs(place.latitude) <= 90
    && Number.isFinite(place.longitude) && Math.abs(place.longitude) <= 180;
}
function different(a: Place | null, b: Place | null) {
  if (!a || !b) return true;
  const dy = (a.latitude - b.latitude) * 111_320;
  const dx = (a.longitude - b.longitude) * 111_320 * Math.cos(((a.latitude + b.latitude) / 2) * Math.PI / 180);
  return Math.hypot(dx, dy) >= 20;
}
function normalizedPhone(value: string) {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : '';
}
function coordText(lat: number, lng: number) { return `${lat.toFixed(5)}, ${lng.toFixed(5)}`; }

export default function ParcelPartyDetailsScreen({ navigation, route }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { field, draft: baseDraft, returnTo = 'ParcelBooking' } = route.params;
  const { setDraft: persistDraft } = useParcelDraft();
  const pickup = field === 'pickup';
  const title = pickup ? 'Pickup details' : 'Drop details';
  const placeInDraft = pickup ? baseDraft.pickup : baseDraft.delivery;
  const [place, setPlace] = useState<Place | null>(placeInDraft);
  const [building, setBuilding] = useState(pickup ? baseDraft.pickupBuilding : baseDraft.deliveryBuilding);
  const [name, setName] = useState(pickup ? baseDraft.senderName : baseDraft.receiverName);
  const [phone, setPhone] = useState(pickup ? baseDraft.senderPhone : baseDraft.receiverPhone);
  const [useMyContact, setUseMyContact] = useState(pickup ? baseDraft.senderUsesProfile : baseDraft.receiverUsesProfile);
  const [profile, setProfile] = useState({ name: '', phone: '' });
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [contactLoading, setContactLoading] = useState(false);
  const [phoneOptions, setPhoneOptions] = useState<PhoneOption[]>([]);
  const [savedShortcuts, setSavedShortcuts] = useState<{ Home: Place | null; Work: Place | null }>({ Home: null, Work: null });
  const [contactMessage, setContactMessage] = useState('');
  const searchRef = useRef<any>(null);

  // Footer picture height from the screen width. Falls back to a normal shape if the size is unknown.
  const footerSource = Image.resolveAssetSource(FOOTER);
  const footerW = footerSource?.width ?? 0;
  const footerHt = footerSource?.height ?? 0;
  const footerH = footerW > 0 && footerHt > 0 ? Math.round((width * footerHt) / footerW) : Math.round(width * 0.4);

  useEffect(() => {
    getProfile().then((result) => setProfile({ name: result.name ?? '', phone: result.phone ?? '' })).catch(() => {});
    accountStorage.multiGet(['savedHome', 'savedWork']).then(([home, work]) => {
      const parse = (entry: [string, string | null]): Place | null => {
        try { return entry[1] ? JSON.parse(entry[1]) as Place : null; } catch { return null; }
      };
      setSavedShortcuts({ Home: parse(home), Work: parse(work) });
    }).catch(() => {});
  }, []);
  useEffect(() => {
    const selection = route.params?.mapSelection;
    if (!selection || selection.field !== field) return;
    const unsubscribe = navigation.addListener('focus', applySelection);
    function applySelection() {
      if (!selection) return;
      setPlace(selection.place);
      navigation.setParams({ mapSelection: undefined });
    }
    if (navigation.isFocused()) {
      const frame = requestAnimationFrame(applySelection);
      return () => { cancelAnimationFrame(frame); unsubscribe(); };
    }
    return unsubscribe;
  }, [route.params?.mapSelection, field, navigation]);
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const timer = setTimeout(async () => {
      setSearching(true);
      try { setResults((await searchPlaces(q)).slice(0, 8)); }
      catch { setResults([]); }
      finally { setSearching(false); }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const otherPlace = pickup ? baseDraft.delivery : baseDraft.pickup;
  const addressIssue = !validPoint(place) ? `Choose a valid ${pickup ? 'pickup' : 'delivery'} address.`
    : !different(place, otherPlace) ? 'Pickup and delivery must be different locations.' : '';
  const nameIssue = name.trim().length < 2 ? `Enter the ${pickup ? 'sender' : 'receiver'} name.` : '';
  const phoneIssue = !normalizedPhone(phone) ? `Enter a valid ${pickup ? 'sender' : 'receiver'} phone number.` : '';
  const validation = addressIssue || nameIssue || phoneIssue;

  const persistParty = (patch: Partial<ParcelDraft>) => persistDraft((current) => ({ ...current, ...patch }));

  const chooseContact = async () => {
    if (contactLoading) return;
    setContactLoading(true);
    setContactMessage('');
    Keyboard.dismiss();
    try {
      if (Platform.OS === 'web') {
        setContactMessage('Contact selection is not supported on this device. Enter the details manually.');
        return;
      }
      let permission = await getPermissionsAsync();
      if (!permission.granted && permission.canAskAgain) permission = await requestPermissionsAsync();
      if (!permission.granted) {
        if (!permission.canAskAgain) {
          setContactMessage('Contacts access is turned off. Enter the details manually or enable Contacts in Settings.');
          localizedAlert('Contacts permission is off', 'YellaRide only uses the contact you select for this parcel. You can enter details manually or enable Contacts in Settings.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => { void Linking.openSettings().catch(() => {}); } },
          ]);
        } else {
          setContactMessage('Contacts permission was not granted. Enter the details manually or tap the contact icon to try again.');
        }
        return;
      }
      const contact = await Contact.presentPicker();
      if (!contact) return;
      const [fullName, numbers] = await Promise.all([contact.getFullName(), contact.getPhones()]);
      setName(fullName.trim());
      persistParty(pickup ? { senderName: fullName.trim() } : { receiverName: fullName.trim() });
      const options = numbers.filter((item) => !!item.number?.trim()).map((item, index) => ({
        id: item.id || `${index}-${item.number}`, label: item.label?.trim() || `Number ${index + 1}`, number: item.number!.trim(),
      }));
      if (!options.length) { setContactMessage('The selected contact has no phone number. Enter one manually.'); setPhoneOptions([]); }
      else if (options.length === 1) { const value = options[0].number.replace(/\D/g, '').slice(-10); setPhone(value); persistParty(pickup ? { senderPhone: value } : { receiverPhone: value }); setPhoneOptions([]); }
      else {
        setPhone('');
        persistParty(pickup ? { senderPhone: '' } : { receiverPhone: '' });
        setPhoneOptions(options);
      }
    } catch (pickerError) {
      const detail = pickerError instanceof Error ? pickerError.message : '';
      if (/native module|missing.*permission|permission.*missing|not available/i.test(detail)) {
        setContactMessage('Contact selection is not available in this app build. Update the app or enter the details manually.');
      } else {
        setContactMessage('The system contact picker could not open. Enter the details manually and try again later.');
      }
    }
    finally { setContactLoading(false); }
  };

  const toggleProfileContact = (enabled: boolean) => {
    setUseMyContact(enabled);
    if (enabled) {
      setName(profile.name); setPhone(profile.phone);
      persistParty(pickup ? { senderName: profile.name, senderPhone: profile.phone, senderUsesProfile: true } : { receiverName: profile.name, receiverPhone: profile.phone, receiverUsesProfile: true });
    } else persistParty(pickup ? { senderUsesProfile: false } : { receiverUsesProfile: false });
  };
  const getCurrentLocation = async () => {
    if (locating) return;
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) { localizedAlert('Location is off', 'Allow location access or choose an address on the map.'); return; }
      const result = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const point = { latitude: result.coords.latitude, longitude: result.coords.longitude };
      let address = coordText(point.latitude, point.longitude);
      try {
        const items = await Location.reverseGeocodeAsync(point);
        const item = items[0];
        if (item) address = [item.name, item.street, item.district, item.city, item.region, item.postalCode].filter(Boolean).join(', ') || address;
      } catch {}
      setPlace({ id: `parcel-current-${Date.now()}`, name: address, address, ...point });
    } catch { localizedAlert('Location unavailable', 'Could not get your current location. Choose the point on the map instead.'); }
    finally { setLocating(false); }
  };

  const openMap = () => {
    Keyboard.dismiss();
    navigation.navigate('MapPin', {
      start: place ? { latitude: place.latitude, longitude: place.longitude } : defaultRegion,
      target: 'parcelStep', field, parcelDraft: baseDraft,
    });
  };
  const confirm = () => {
    if (validation || !validPoint(place)) return;
    const next: ParcelDraft = pickup
      ? { ...baseDraft, pickup: place, pickupBuilding: building.trim(), senderName: name.trim(), senderPhone: normalizedPhone(phone), senderUsesProfile: useMyContact }
      : { ...baseDraft, delivery: place, deliveryBuilding: building.trim(), receiverName: name.trim(), receiverPhone: normalizedPhone(phone), receiverUsesProfile: useMyContact };
    persistDraft(next);
    if (returnTo === 'ParcelReview') navigation.navigate('ParcelReview', { draft: next });
    else navigation.navigate({ name: 'ParcelBooking', params: { draft: next }, merge: true });
  };

  const selectPlace = (next: Place) => {
    setPlace({ ...next, address: next.address?.trim() || next.name });
    setQuery(''); setResults([]); Keyboard.dismiss();
  };
  const selectShortcut = (label: string) => {
    if (label === 'Add New') { searchRef.current?.focus(); return; }
    if ((label === 'Home' || label === 'Work') && savedShortcuts[label]) {
      selectPlace(savedShortcuts[label]!);
      return;
    }
    setQuery(label);
    searchRef.current?.focus();
  };
  const placeRow = (item: Place, icon: 'time-outline' | 'search-outline', last: boolean) => (
    <Pressable key={`${item.id}-${item.name}`} style={[styles().placeRow, last && styles().placeRowLast]} onPress={() => selectPlace(item)} accessibilityRole="button" accessibilityLabel={`Use ${item.name} for ${pickup ? 'pickup' : 'delivery'}`}>
      <Ionicons name={icon} size={22} color={colors.muted} />
      <View style={styles().placeCopy}><Text style={styles().placeName} numberOfLines={1} translate={false}>{item.name}</Text><Text style={styles().placeAddress} numberOfLines={2} translate={false}>{item.address}</Text></View>
    </Pressable>
  );

  const searchActive = query.trim().length >= 2;
  const listItems = searchActive ? results : recentPlaces;

  return (
    <View style={[styles().screen, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back"><Ionicons name="arrow-back" size={26} color={deep()} /></Pressable>
        <Ionicons name="location" size={30} color={pickup ? colors.success : colors.danger} />
        <Text style={styles().title}>{title}</Text>
      </View>
      <ScrollView contentContainerStyle={[styles().content, { paddingBottom: footerH + 100 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles().placeCard}>
          <View style={styles().selectedHeading}><Text style={styles().cardTitle}>{pickup ? 'Pickup location' : 'Delivery location'}</Text><Pressable onPress={() => { void getCurrentLocation(); }} disabled={locating} accessibilityRole="button" accessibilityLabel={`Use current location for ${field}`}>
            {locating ? <ActivityIndicator color={colors.power} /> : <Ionicons name="locate-outline" size={26} color={colors.power} />}
          </Pressable></View>
          <View style={styles().mapPreview}>
            <MapView
              key={place?.id || `parcel-${field}-map`}
              style={styles().map}
              initialRegion={{ latitude: place?.latitude ?? defaultRegion.latitude, longitude: place?.longitude ?? defaultRegion.longitude, latitudeDelta: 0.012, longitudeDelta: 0.012 }}
              scrollEnabled={false}
              zoomEnabled={false}
              rotateEnabled={false}
              pitchEnabled={false}
              accessibilityLabel={`${pickup ? 'Pickup' : 'Delivery'} map preview`}
            >
              {place ? <Marker coordinate={{ latitude: place.latitude, longitude: place.longitude }} pinColor={pickup ? colors.success : colors.danger} /> : null}
            </MapView>
            <Pressable style={styles().mapOverlay} onPress={openMap} accessibilityRole="button" accessibilityLabel={`Adjust ${field} point on map`}><Ionicons name="options-outline" size={18} color={colors.white} /><Text style={styles().mapOverlayText}>Adjust pin</Text></Pressable>
          </View>
          {place ? <View style={styles().selectedPlace}><Ionicons name="location" size={20} color={pickup ? colors.success : colors.danger} /><View style={styles().placeCopy}><Text style={styles().placeName} numberOfLines={2} translate={false}>{place.name}</Text><Text style={styles().placeAddress} numberOfLines={2} translate={false}>{place.address}</Text></View><Pressable onPress={() => setPlace(null)} accessibilityRole="button" accessibilityLabel={`Clear ${field} draft`}><Ionicons name="close-circle-outline" size={22} color={colors.muted} /></Pressable></View> : null}
          <View style={styles().searchBox}><Ionicons name="search-outline" size={22} color={colors.ink} /><TextInput ref={searchRef} style={styles().searchInput} value={query} onChangeText={setQuery} placeholder={pickup ? 'Search pickup address' : 'Search drop address'} placeholderTextColor={colors.muted} returnKeyType="search" accessibilityLabel={`Search ${field} address`} />{searching ? <ActivityIndicator color={colors.power} /> : null}</View>
          <Pressable style={styles().mapButton} onPress={openMap} accessibilityRole="button" accessibilityLabel={`Select ${field} on map`}><Ionicons name="map-outline" size={22} color={colors.ink} /><Text style={styles().mapButtonText}>Select on map</Text></Pressable>
        </View>
        {!!addressIssue ? <Text style={styles().error} accessibilityRole="alert">{addressIssue}</Text> : null}
        {listItems.length ? <View style={styles().listCard}><Text style={styles().cardTitle}>{searchActive ? 'Suggestions' : 'Recent places'}</Text>{listItems.map((item, index) => placeRow(item, searchActive ? 'search-outline' : 'time-outline', index === listItems.length - 1))}</View> : null}
        {searchActive && !searching && results.length === 0 ? <Text style={styles().empty}>No places found. Try another address or choose on the map.</Text> : null}
        <Text style={styles().sectionTitle}>{pickup ? 'Pickup address detail' : 'Receiver details'}</Text>
        <View style={styles().inputWrap}><Ionicons name="home-outline" size={22} color={colors.muted} /><TextInput style={styles().input} value={building} onChangeText={(value) => { setBuilding(value); persistParty(pickup ? { pickupBuilding: value } : { deliveryBuilding: value }); }} placeholder="House no. / Building (optional)" placeholderTextColor={colors.muted} accessibilityLabel="House or building number, optional" /></View>
        <Text style={styles().sectionTitle}>Add contact details</Text>
        <Text style={styles().contactPrivacy}>Only the contact you select is used. Your address book is not imported.</Text>
        <View style={styles().inputWrap}><Ionicons name="person-outline" size={21} color={colors.ink} /><TextInput style={styles().input} value={name} onChangeText={(value) => { setName(value); setUseMyContact(false); setContactMessage(''); persistParty(pickup ? { senderName: value, senderUsesProfile: false } : { receiverName: value, receiverUsesProfile: false }); }} placeholder={pickup ? 'Sender name' : 'Receiver name'} placeholderTextColor={colors.muted} accessibilityLabel={pickup ? 'Sender name' : 'Receiver name'} /><Pressable onPress={() => { void chooseContact(); }} disabled={contactLoading} accessibilityRole="button" accessibilityLabel={contactLoading ? 'Opening contacts' : `Choose ${pickup ? 'sender' : 'receiver'} from contacts`} accessibilityHint="Opens the system picker. Only the contact you choose is used.">{contactLoading ? <ActivityIndicator color={colors.power} /> : <Ionicons name="person-circle-outline" size={26} color={colors.muted} />}</Pressable></View>
        {!!nameIssue ? <Text style={styles().fieldError} accessibilityRole="alert">{nameIssue}</Text> : null}
        <Pressable style={styles().checkboxRow} onPress={() => toggleProfileContact(!useMyContact)} accessibilityRole="checkbox" accessibilityState={{ checked: useMyContact }}><View style={[styles().checkbox, useMyContact && styles().checkboxOn]}>{useMyContact ? <Ionicons name="checkmark" size={15} color={colors.white} /> : null}</View><Text style={styles().checkboxText}>Use my contact for this booking</Text></Pressable>
        <View style={styles().inputWrap}><Ionicons name="call-outline" size={21} color={colors.ink} /><TextInput style={styles().input} value={phone} onChangeText={(value) => { const normalized = value.replace(/\D/g, '').slice(-10); setPhone(normalized); setUseMyContact(false); setContactMessage(''); persistParty(pickup ? { senderPhone: normalized, senderUsesProfile: false } : { receiverPhone: normalized, receiverUsesProfile: false }); }} placeholder="Phone number" placeholderTextColor={colors.muted} keyboardType="phone-pad" maxLength={10} accessibilityLabel={`${pickup ? 'Sender' : 'Receiver'} phone number`} /></View>
        {!!phoneIssue ? <Text style={styles().fieldError} accessibilityRole="alert">{phoneIssue}</Text> : null}
        {!!contactMessage ? <Text style={styles().contactMessage} accessibilityRole="alert">{contactMessage}</Text> : null}
        {phoneOptions.length > 1 ? <View style={styles().listCard}><Text style={styles().cardTitle}>Choose a phone number</Text>{phoneOptions.map((option) => <Pressable key={option.id} style={styles().phoneRow} onPress={() => { const value = option.number.replace(/\D/g, '').slice(-10); setPhone(value); persistParty(pickup ? { senderPhone: value } : { receiverPhone: value }); setPhoneOptions([]); }} accessibilityRole="button" accessibilityLabel={`${option.label}, ${option.number}`}><Text style={styles().placeName}>{option.label}</Text><Text style={styles().placeAddress}>{option.number}</Text></Pressable>)}</View> : null}
        <Text style={styles().sectionTitle}>Add to favourites</Text>
        <View style={styles().shortcuts}>{[...shortcuts, 'Add New'].map((label) => <Pressable key={label} style={styles().shortcut} onPress={() => selectShortcut(label)} accessibilityRole="button" accessibilityLabel={`${label} address shortcut`}><Ionicons name={label === 'Add New' ? 'add' : label === 'Home' ? 'home-outline' : label === 'Work' ? 'briefcase-outline' : 'bookmark-outline'} size={17} color={colors.muted} /><Text style={styles().shortcutText}>{label}</Text></Pressable>)}</View>
      </ScrollView>
      <View style={styles().footer} pointerEvents="box-none">
        <View style={styles().footerButtonWrap}>
          <Pressable style={[styles().confirmButton, !!validation && styles().disabled]} onPress={confirm} disabled={!!validation} accessibilityRole="button" accessibilityState={{ disabled: !!validation }} accessibilityHint={validation || `Save ${pickup ? 'pickup' : 'delivery'} and contact details`}><Text style={styles().confirmText}>Confirm {pickup ? 'pickup' : 'drop'} details</Text></Pressable>
        </View>
        <Image source={colors.scheme === 'dark' ? FOOTER_DARK : FOOTER} style={{ width, height: footerH }} resizeMode="stretch" pointerEvents="none" />
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.scheme === 'dark' ? '#0E121B' : PAGE },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: spacing.xs },
  title: { color: deep(), fontSize: 22, fontWeight: '800', marginLeft: spacing.sm },
  content: { padding: spacing.md },
  placeCard: { padding: spacing.md, borderWidth: 1, borderColor: soft(), borderRadius: 24, marginBottom: spacing.md, backgroundColor: colors.surface, shadowColor: '#1B5FA8', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  selectedHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  cardTitle: { color: deep(), fontSize: 21, fontWeight: '800', marginBottom: spacing.xs },
  sectionTitle: { color: deep(), fontSize: 20, fontWeight: '800', marginTop: spacing.md, marginBottom: spacing.sm },
  selectedPlace: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, marginBottom: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  placeCopy: { flex: 1 },
  placeName: { color: deep(), fontSize: 16, fontWeight: '700' },
  placeAddress: { color: colors.muted, fontSize: 14, marginTop: 2 },
  mapPreview: { height: 180, overflow: 'hidden', borderRadius: 18, marginBottom: spacing.sm, backgroundColor: colors.powerLight, borderWidth: 1, borderColor: soft() },
  map: { flex: 1 },
  mapOverlay: { position: 'absolute', right: spacing.sm, bottom: spacing.sm, minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, borderRadius: 20, backgroundColor: DEEP },
  mapOverlayText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  empty: { color: colors.muted, fontSize: 14, textAlign: 'center', marginBottom: spacing.md },
  searchBox: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderWidth: 1.5, borderColor: colors.power, borderRadius: 27, backgroundColor: colors.surface },
  searchInput: { flex: 1, minHeight: 50, color: colors.ink, fontSize: 16 },
  mapButton: { alignSelf: 'flex-start', minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, marginTop: spacing.sm, borderWidth: 1, borderColor: soft(), borderRadius: 24, backgroundColor: colors.surface },
  mapButtonText: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  listCard: { padding: spacing.md, marginBottom: spacing.md, borderWidth: 1, borderColor: soft(), borderRadius: 24, backgroundColor: colors.surface, shadowColor: '#1B5FA8', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  placeRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  placeRowLast: { borderBottomWidth: 0 },
  inputWrap: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, marginBottom: spacing.sm, borderWidth: 1, borderColor: soft(), borderRadius: 22, backgroundColor: colors.surface },
  input: { flex: 1, minHeight: 52, paddingVertical: 0, color: colors.ink, fontSize: 16 },
  contactPrivacy: { color: colors.muted, fontSize: 12, lineHeight: 17, marginBottom: spacing.xs },
  contactMessage: { color: colors.danger, fontSize: 13, lineHeight: 18, marginBottom: spacing.sm },
  fieldError: { color: colors.danger, fontSize: 13, lineHeight: 18, marginTop: -spacing.xs, marginBottom: spacing.sm },
  checkboxRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  checkbox: { width: 22, height: 22, borderWidth: 1.5, borderColor: colors.border, borderRadius: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  checkboxOn: { backgroundColor: colors.power, borderColor: colors.power },
  checkboxText: { color: colors.ink, fontSize: 14 },
  phoneRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.divider },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  shortcut: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: soft(), borderRadius: 22, backgroundColor: colors.surface },
  shortcutText: { color: colors.muted, fontSize: 13 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20, marginBottom: spacing.sm },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  footerButtonWrap: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  confirmButton: { minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 28, backgroundColor: colors.power },
  confirmText: { color: colors.white, fontSize: 17, fontWeight: '800' },
  disabled: { opacity: 0.55 },
}));