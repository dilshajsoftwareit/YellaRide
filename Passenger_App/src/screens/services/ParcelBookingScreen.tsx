import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput,
  localizedAlert,
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, Keyboard } from 'react-native';
import { Contact } from 'expo-contacts';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import type { Place } from '../../data/places';
import { getProfile } from '../../services/userProfile';
import { createParcel, parcelFare, PARCEL_TYPES, WEIGHTS } from '../../services/parcels';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelBooking'>;
type Field = 'pickup' | 'delivery';
type ContactPhone = { id: string; label: string; number: string };

function isValidPlace(place: Place | null): place is Place {
  return !!place
    && place.name.trim().length > 0
    && place.address.trim().length > 0
    && Number.isFinite(place.latitude)
    && Number.isFinite(place.longitude)
    && Math.abs(place.latitude) <= 90
    && Math.abs(place.longitude) <= 180;
}

function areDistinctPlaces(first: Place, second: Place) {
  const latitudeDelta = (first.latitude - second.latitude) * 111_320;
  const longitudeScale = Math.cos(((first.latitude + second.latitude) / 2) * Math.PI / 180);
  const longitudeDelta = (first.longitude - second.longitude) * 111_320 * longitudeScale;
  return Math.hypot(latitudeDelta, longitudeDelta) >= 20;
}

function normalizeIndianPhone(value: string): string | null {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('0091') && digits.length === 14) digits = digits.slice(4);
  else if (digits.startsWith('91') && digits.length === 13 && digits[2] === '0') digits = digits.slice(3);
  else if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

function phoneInputValue(value: string) {
  return normalizeIndianPhone(value) ?? value.replace(/\D/g, '').slice(-10);
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles().chip, on && styles().chipOn]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
      <Text style={[styles().chipText, on && styles().chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export default function ParcelBookingScreen({ navigation, route }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const [pickup, setPickup] = useState<Place | null>(null);
  const [drop, setDrop] = useState<Place | null>(null);
  const [pickupBuilding, setPickupBuilding] = useState('');
  const [senderName, setSenderName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [senderProfile, setSenderProfile] = useState({ name: '', phone: '' });
  const [useMyContact, setUseMyContact] = useState(false);
  const [typeIdx, setTypeIdx] = useState(-1);
  const [weightIdx, setWeightIdx] = useState(-1);
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [contactPhones, setContactPhones] = useState<ContactPhone[]>([]);
  const [pickingContact, setPickingContact] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useFocusEffect(useCallback(() => {
    getProfile().then((profile) => {
      const details = { name: profile.name ?? '', phone: profile.phone ?? '' };
      setSenderProfile(details);
      setSenderName((current) => current || details.name);
      setSenderPhone((current) => current || details.phone);
    }).catch(() => {});
  }, []));

  useEffect(() => {
    const selection = route.params?.mapSelection;
    if (!selection) return;
    const frame = requestAnimationFrame(() => {
      if (selection.field === 'pickup') setPickup(selection.place);
      if (selection.field === 'delivery') setDrop(selection.place);
      setError('');
      navigation.setParams({ mapSelection: undefined });
    });
    return () => cancelAnimationFrame(frame);
  }, [route.params?.mapSelection, navigation]);

  const overWeight = weightIdx >= 0 && !WEIGHTS[weightIdx].ok;
  const addressIssue = !isValidPlace(pickup)
    ? 'Choose a valid pickup address.'
    : !isValidPlace(drop)
      ? 'Choose a valid delivery address.'
      : !areDistinctPlaces(pickup, drop)
        ? 'Pickup and delivery must be different locations.'
        : '';
  const bookingDisabled = loading || overWeight || !!addressIssue;
  const est = pickup && drop && typeIdx >= 0 && weightIdx >= 0 && !overWeight
    ? parcelFare(pickup, drop, weightIdx)
    : null;

  const openAddress = (field: Field) => {
    Keyboard.dismiss();
    const current = field === 'pickup' ? pickup : drop;
    navigation.navigate('ParcelAddress', {
      field,
      initialText: current?.name,
      initialPlace: current ?? undefined,
    });
  };

  const onUseMyContact = (enabled: boolean) => {
    setUseMyContact(enabled);
    if (enabled) {
      setSenderName(senderProfile.name);
      setSenderPhone(senderProfile.phone);
    }
  };

  const chooseReceiverContact = async () => {
    if (pickingContact) return;
    setPickingContact(true);
    setError('');
    try {
      const contact = await Contact.presentPicker();
      if (!contact) return;
      const [fullName, numbers] = await Promise.all([contact.getFullName(), contact.getPhones()]);
      setReceiverName(fullName.trim());
      const options = numbers.filter((item) => item.number?.trim()).map((item, index) => ({
        id: item.id || `${index}-${item.number}`,
        label: item.label?.trim() || `Number ${index + 1}`,
        number: item.number!.trim(),
      }));
      setContactPhones(options);
      if (options.length === 0) {
        setReceiverPhone('');
        setError('This contact has no phone number. Choose another contact or enter a number manually.');
      } else if (options.length === 1) {
        setReceiverPhone(phoneInputValue(options[0].number));
        if (!normalizeIndianPhone(options[0].number)) setError('Choose an Indian mobile number with 10 digits, or enter one manually.');
      } else {
        setReceiverPhone('');
      }
    } catch {
      localizedAlert('Contacts unavailable', 'The contact picker could not open. You can enter the receiver name and number manually.');
    } finally {
      setPickingContact(false);
    }
  };

  const selectReceiverPhone = (item: ContactPhone) => {
    setReceiverPhone(phoneInputValue(item.number));
    setError(normalizeIndianPhone(item.number) ? '' : 'Choose an Indian mobile number with 10 digits, or enter one manually.');
    setContactPhones([]);
  };

  const validate = () => {
    if (addressIssue) return addressIssue;
    if (typeIdx < 0) return 'Choose a parcel type.';
    if (weightIdx < 0) return 'Choose the parcel weight.';
    if (overWeight) return 'Parcels over 10 kg are too heavy for a bike. Choose a lighter parcel.';
    if (receiverName.trim().length < 2) return 'Enter the receiver name.';
    if (!normalizeIndianPhone(receiverPhone)) return 'Enter a valid 10-digit receiver mobile number.';
    if (senderPhone && !normalizeIndianPhone(senderPhone)) return 'Enter a valid 10-digit sender mobile number.';
    return '';
  };

  const onBook = async () => {
    const issue = validate();
    if (issue) {
      setError(issue);
      return;
    }
    if (!isValidPlace(pickup) || !isValidPlace(drop) || typeIdx < 0 || weightIdx < 0 || !est) return;
    setError('');
    setLoading(true);
    try {
      const parcel = await createParcel({
        pickup: { latitude: pickup.latitude, longitude: pickup.longitude },
        pickupName: pickup.name,
        pickupAddress: pickup.address,
        pickupBuilding,
        senderName: senderName.trim(),
        senderPhone: normalizeIndianPhone(senderPhone) ?? senderPhone,
        drop,
        type: PARCEL_TYPES[typeIdx],
        weightLabel: WEIGHTS[weightIdx].label,
        receiverName: receiverName.trim(),
        receiverPhone: normalizeIndianPhone(receiverPhone)!,
        fare: est.fare,
      });
      navigation.replace('ParcelTracking', { parcel });
    } catch {
      setError('Could not book the parcel. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Parcel on Bike</Text>
      </View>

      <ScrollView contentContainerStyle={styles().content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles().locationsCard}>
          <Pressable style={styles().locationRow} onPress={() => openAddress('pickup')} accessibilityRole="button" accessibilityLabel={pickup ? `Edit pickup address, ${pickup.name}` : 'Choose pickup address'}>
            <View style={styles().locationDotGreen} />
            <View style={styles().locationCopy}>
              <Text style={styles().locationLabel}>Pickup</Text>
              {pickup
                ? <Text style={styles().locationValue} numberOfLines={2} translate={false}>{pickup.name}</Text>
                : <Text style={[styles().locationValue, styles().placeholder]} numberOfLines={2}>Choose pickup address</Text>}
              {pickup?.address ? <Text style={styles().locationAddress} numberOfLines={2} translate={false}>{pickup.address}</Text> : null}
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </Pressable>
          <View style={styles().locationDivider} />
          <Pressable style={styles().locationRow} onPress={() => openAddress('delivery')} accessibilityRole="button" accessibilityLabel={drop ? `Edit delivery address, ${drop.name}` : 'Choose delivery address'}>
            <View style={styles().locationDotRed} />
            <View style={styles().locationCopy}>
              <Text style={styles().locationLabel}>Where to deliver?</Text>
              {drop
                ? <Text style={styles().locationValue} numberOfLines={2} translate={false}>{drop.name}</Text>
                : <Text style={[styles().locationValue, styles().placeholder]} numberOfLines={2}>Choose delivery address</Text>}
              {drop?.address ? <Text style={styles().locationAddress} numberOfLines={2} translate={false}>{drop.address}</Text> : null}
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </Pressable>
        </View>
        {!!addressIssue ? <Text style={styles().addressError} accessibilityRole="alert">{addressIssue}</Text> : null}

        <Text style={styles().section}>Pickup details</Text>
        <TextInput keyboardAppearance={colors.scheme} style={styles().input} placeholder="House or building number (optional)" placeholderTextColor={colors.muted} value={pickupBuilding} onChangeText={setPickupBuilding} accessibilityLabel="House or building number, optional" />
        <View style={styles().contactTitleRow}>
          <Text style={styles().section}>Sender contact</Text>
          <Pressable style={styles().useContact} onPress={() => onUseMyContact(!useMyContact)} accessibilityRole="checkbox" accessibilityState={{ checked: useMyContact }}>
            <View style={[styles().checkbox, useMyContact && styles().checkboxOn]}>{useMyContact && <Ionicons name="checkmark" size={15} color={colors.white} />}</View>
            <Text style={styles().useContactText}>Use my contact</Text>
          </Pressable>
        </View>
        <TextInput keyboardAppearance={colors.scheme} style={styles().input} placeholder="Sender name" placeholderTextColor={colors.muted} value={senderName} onChangeText={(value) => { setSenderName(value); setUseMyContact(false); }} />
        <TextInput keyboardAppearance={colors.scheme} style={styles().input} placeholder="Sender phone (10 digits)" placeholderTextColor={colors.muted} keyboardType="phone-pad" maxLength={10} value={senderPhone} onChangeText={(value) => { setSenderPhone(value.replace(/\D/g, '')); setUseMyContact(false); }} />

        <Text style={styles().section}>Parcel type</Text>
        <View style={styles().chips}>
          {PARCEL_TYPES.map((type, index) => <Chip key={type} label={type} on={typeIdx === index} onPress={() => { setTypeIdx(index); setError(''); }} />)}
        </View>

        <Text style={styles().section}>Weight</Text>
        <View style={styles().chips}>
          {WEIGHTS.map((weight, index) => <Chip key={weight.label} label={weight.label} on={weightIdx === index} onPress={() => { setWeightIdx(index); setError(''); }} />)}
        </View>
        {overWeight ? <Text style={styles().weightWarning}>Parcels over 10 kg are too heavy for a bike. Choose a lighter parcel.</Text> : null}

        <Text style={styles().section}>Receiver</Text>
        <TextInput keyboardAppearance={colors.scheme} style={styles().input} placeholder="Receiver name" placeholderTextColor={colors.muted} value={receiverName} onChangeText={(value) => { setReceiverName(value); setError(''); }} />
        <Pressable style={styles().contactButton} onPress={() => { void chooseReceiverContact(); }} disabled={pickingContact} accessibilityRole="button" accessibilityLabel="Choose receiver from contacts" accessibilityHint="Opens the system contact picker. Only the selected contact is used.">
          {pickingContact ? <ActivityIndicator color={colors.power} /> : <Ionicons name="people-outline" size={19} color={colors.power} />}
          <Text style={styles().contactButtonText}>{pickingContact ? 'Opening contacts...' : 'Choose receiver from contacts'}</Text>
        </Pressable>
        <TextInput keyboardAppearance={colors.scheme} style={styles().input} placeholder="Receiver phone (10 digits)" placeholderTextColor={colors.muted} keyboardType="phone-pad" maxLength={10} value={receiverPhone} onChangeText={(value) => { setReceiverPhone(value.replace(/\D/g, '')); setContactPhones([]); setError(''); }} />
        {contactPhones.length > 1 ? (
          <View style={styles().phoneOptions}>
            <Text style={styles().fieldLabel}>Choose a phone number</Text>
            {contactPhones.map((item) => (
              <Pressable key={item.id} style={styles().phoneChoice} onPress={() => selectReceiverPhone(item)} accessibilityRole="button" accessibilityLabel={`${item.label}, ${item.number}`}>
                <Text style={styles().phoneChoiceLabel}>{item.label}</Text>
                <Text style={styles().phoneChoiceNumber} translate={false}>{item.number}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        {!!error ? <Text style={styles().error}>{error}</Text> : null}

        {est ? (
          <View style={styles().fareCard}>
            <View>
              <Text style={styles().fareLabel}>Estimated fare</Text>
              <Text style={styles().fareSub}>{est.km} km {'\u00B7'} {WEIGHTS[weightIdx].label}</Text>
            </View>
            <Text style={styles().fare}>{'\u20B9'}{est.fare}</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles().footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable style={[styles().button, bookingDisabled && styles().disabled]} onPress={() => { void onBook(); }} disabled={bookingDisabled} accessibilityRole="button" accessibilityState={{ disabled: bookingDisabled }} accessibilityHint={addressIssue || (overWeight ? 'Choose a parcel weight of 10 kilograms or less.' : undefined)}>
          {loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles().buttonText}>Book parcel</Text>}
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, marginLeft: spacing.sm },
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.xl },
  locationsCard: { padding: spacing.md, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface, elevation: 2 },
  locationRow: { flexDirection: 'row', alignItems: 'center', minHeight: 88, paddingVertical: spacing.xs },
  locationDotGreen: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.success, marginHorizontal: spacing.sm },
  locationDotRed: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.danger, marginHorizontal: spacing.sm },
  locationCopy: { flex: 1, paddingVertical: spacing.xs },
  locationLabel: { fontSize: 14, color: colors.muted, fontWeight: '600' },
  locationValue: { fontSize: 16, color: colors.ink, fontWeight: '700', marginTop: 3, flexShrink: 1 },
  placeholder: { color: colors.muted, fontWeight: '500' },
  locationAddress: { fontSize: 13, color: colors.muted, marginTop: 2, flexShrink: 1 },
  locationDivider: { height: 1, backgroundColor: colors.divider, marginLeft: 36 },
  section: { fontSize: 16, fontWeight: '800', color: colors.ink, marginTop: spacing.lg, marginBottom: spacing.sm },
  contactTitleRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  useContact: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  useContactText: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  checkbox: { width: 22, height: 22, borderWidth: 1.5, borderColor: colors.border, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: colors.power, borderColor: colors.power },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.border, justifyContent: 'center', marginRight: spacing.sm, marginBottom: spacing.sm, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.power, borderColor: colors.power },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  chipTextOn: { color: colors.white },
  input: { minHeight: 52, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: spacing.md, fontSize: 15, color: colors.ink, marginBottom: spacing.sm },
  fieldLabel: { fontSize: 14, fontWeight: '700', color: colors.ink, marginBottom: spacing.xs },
  contactButton: { alignSelf: 'flex-start', minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: 22 },
  contactButtonText: { color: colors.power, fontSize: 14, fontWeight: '700' },
  phoneOptions: { gap: spacing.xs, marginBottom: spacing.sm },
  phoneChoice: { minHeight: 48, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.md, borderRadius: radius.button, borderWidth: 1, borderColor: colors.border },
  phoneChoiceLabel: { color: colors.ink, fontSize: 14, fontWeight: '600', textTransform: 'capitalize' },
  phoneChoiceNumber: { color: colors.muted, fontSize: 14 },
  weightWarning: { color: colors.danger, fontSize: 13, lineHeight: 18, marginBottom: spacing.sm },
  error: { color: colors.danger, fontSize: 13, lineHeight: 18, marginBottom: spacing.sm },
  addressError: { color: colors.danger, fontSize: 13, lineHeight: 18, marginTop: spacing.xs },
  fareCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md, padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.powerLight },
  fareLabel: { fontSize: 15, fontWeight: '700', color: colors.ink },
  fareSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  fare: { fontSize: 26, fontWeight: '800', color: colors.ink },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.surface },
  button: { minHeight: 54, backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center', justifyContent: 'center' },
  disabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));
