import { ThemedBackground } from '../theme/AppBackground';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput,
  localizedAlert,
} from '../i18n/Localized';
import { useAppTheme } from '../theme/ThemeProvider';
import { useState } from 'react';
import {
  Modal, View, StyleSheet, KeyboardAvoidingView, ScrollView, ActivityIndicator, Platform, Linking
} from 'react-native';
import { Contact, getPermissionsAsync, requestPermissionsAsync } from 'expo-contacts';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, radius } from '../theme/colors';
import { themedStyles } from '../theme/runtime';

const edge = () => (colors.scheme === 'dark' ? '#3B4A6E' : 'transparent');

export type Rider = { id: string; name: string; phone: string };
type ContactPhone = { id: string; label: string; number: string };

function normalizeSupportedPhone(value: string): string | null {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('0091') && digits.length === 14) digits = digits.slice(4);
  else if (digits.startsWith('91') && digits.length === 13 && digits[2] === '0') digits = digits.slice(3);
  else if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

function phoneInputValue(value: string) {
  const normalized = normalizeSupportedPhone(value);
  if (normalized) return normalized;
  return value.replace(/\D/g, '').slice(-10);
}

type Props = {
  visible: boolean;
  riders: Rider[];
  selected: Rider | null; // null = Myself
  onSelect: (r: Rider | null) => void;
  onAdd: (r: Rider) => void;
  onRemove?: (r: Rider) => void;
  onClose: () => void;
  title?: string;
  selfLabel?: string;
  addLabel?: string;
  addTitle?: string;
  saveLabel?: string;
  enableContactPicker?: boolean;
};

function Row({
  icon, label, sub, on, onPress, onRemove,
}: { icon: keyof typeof Ionicons.glyphMap; label: string; sub?: string; on: boolean; onPress: () => void; onRemove?: () => void }) {
  return (
    <View style={styles().row}>
      <Pressable style={styles().rowSelect} onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }}>
        <Ionicons name={icon} size={28} color={colors.ink} />
        <View style={styles().rowText}>
          <Text style={styles().rowLabel}>{label}</Text>
          {sub ? <Text style={styles().rowSub}>{sub}</Text> : null}
        </View>
        <View style={[styles().radio, on && styles().radioOn]}>
          {on && <View style={styles().radioDot} />}
        </View>
      </Pressable>
      {onRemove ? (
        <Pressable
          style={styles().removeButton}
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${label}`}
          accessibilityHint="Removes this saved rider from the app"
        >
          <Ionicons name="trash-outline" size={21} color={colors.danger} />
        </Pressable>
      ) : null}
    </View>
  );
}

export default function BookingForSheet({ visible, riders, selected, onSelect, onAdd, onRemove, onClose, title = 'Booking ride for', selfLabel = 'Myself', addLabel = 'Add new rider', addTitle = 'Add new rider', saveLabel = 'Save rider', enableContactPicker = true }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [nameError, setNameError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [contactPhones, setContactPhones] = useState<ContactPhone[]>([]);
  const [pickingContact, setPickingContact] = useState(false);

  const close = () => {
    setAdding(false);
    setNameError('');
    setPhoneError('');
    setContactPhones([]);
    setName('');
    setPhone('');
    onClose();
  };

  const cancelAdding = () => {
    setAdding(false);
    setNameError('');
    setPhoneError('');
    setContactPhones([]);
    setName('');
    setPhone('');
  };

  const save = () => {
    if (name.trim().length < 2) {
      setNameError('Enter the rider name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setPhoneError('Enter a valid 10-digit mobile number.');
      return;
    }
    onAdd({ id: String(Date.now()), name: name.trim(), phone });
    setName('');
    setPhone('');
    setNameError('');
    setPhoneError('');
    setAdding(false);
    setContactPhones([]);
  };

  const chooseFromContacts = async () => {
    if (pickingContact) return;
    setPickingContact(true);
    try {
      if (Platform.OS === 'web') {
        localizedAlert('Contacts unavailable', 'Contact selection is not supported on this device. Enter the details manually.');
        return;
      }

      // Open the system picker first. Request address-book permission only if
      // reading the selected contact requires it on this Android device.
      const contact = await Contact.presentPicker();
      if (!contact) return;
      const readSelectedContact = () => Promise.all([contact.getFullName(), contact.getPhones()]);
      let details: Awaited<ReturnType<typeof readSelectedContact>>;
      try {
        details = await readSelectedContact();
      } catch (readError) {
        const message = readError instanceof Error ? readError.message : '';
        if (Platform.OS !== 'android' || !/missing.*permission|permission.*missing|permission.*denied/i.test(message)) throw readError;

        localizedAlert(
          'Allow contact access',
          'YellaRide needs permission to read details from the contact you selected. Only that contact is used in this form.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Continue',
              onPress: () => {
                void (async () => {
                  try {
                    const current = await getPermissionsAsync();
                    if (!current.granted && !current.canAskAgain) {
                      localizedAlert('Contacts permission is off', 'Contacts access is turned off. Enter the details manually or enable Contacts in Settings.', [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Open Settings', onPress: () => { void Linking.openSettings().catch(() => {}); } },
                      ]);
                      return;
                    }
                    const permission = current.granted ? current : await requestPermissionsAsync();
                    if (!permission.granted) {
                      localizedAlert('Contacts permission is off', 'Contacts permission was not granted. Enter the details manually or tap the contact icon to try again.');
                      return;
                    }
                    const [selectedName, selectedNumbers] = await readSelectedContact();
                    applyContactDetails(selectedName, selectedNumbers);
                  } catch (permissionError) {
                    showContactPickerError(permissionError);
                  }
                })();
              },
            },
          ]
        );
        return;
      }
      const [fullName, numbers] = details;
      applyContactDetails(fullName, numbers);
    } catch (pickerError) {
      showContactPickerError(pickerError);
    } finally {
      setPickingContact(false);
    }
  };

  const applyContactDetails = (fullName: string, numbers: Awaited<ReturnType<Contact['getPhones']>>) => {
      const contactName = fullName.trim();
      setName(contactName);
      setNameError(contactName ? '' : 'This contact has no name. Enter a name manually.');
      const choices = numbers
        .filter((item) => item.number?.trim())
        .map((item, index) => ({
          id: item.id || `${index}-${item.number}`,
          label: item.label?.trim() || `Number ${index + 1}`,
          number: item.number!.trim(),
        }));
      setContactPhones(choices);
      if (choices.length === 0) {
        setPhone('');
        setPhoneError('This contact has no phone number. Enter a mobile number manually.');
      } else if (choices.length === 1) {
        const normalized = normalizeSupportedPhone(choices[0].number);
        setPhone(phoneInputValue(choices[0].number));
        setPhoneError(normalized ? '' : 'Choose an Indian mobile number with 10 digits, or enter one manually.');
      } else {
        setPhone('');
        setPhoneError('Choose a mobile number from this contact.');
      }
  };

  const showContactPickerError = (error: unknown) => {
    const message = error instanceof Error ? error.message : '';
    if (/native module|cannot find native module|not available/i.test(message)) {
      localizedAlert('Contacts unavailable', 'Contact selection is not available in this app build. Update the app or enter the details manually.');
    } else {
      localizedAlert('Contacts unavailable', 'The contact picker could not open. You can enter the rider name and number manually.');
    }
  };

  const choosePhone = (choice: ContactPhone) => {
    const normalized = normalizeSupportedPhone(choice.number);
    setPhone(phoneInputValue(choice.number));
    setPhoneError(normalized ? '' : 'Choose an Indian mobile number with 10 digits, or enter one manually.');
    setContactPhones([]);
  };

  const confirmRemove = (rider: Rider) => {
    localizedAlert(
      'Remove saved contact',
      `Remove ${rider.name} from your saved riders?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => onRemove?.(rider),
        },
      ]
    );
  };

  const sheetGradient: [string, string, ...string[]] =
    colors.scheme === 'dark' ? [colors.surface, colors.surface] : [colors.primarySoft, colors.wash, '#FFFFFF'];
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView style={styles().fill} behavior="padding">
        <Pressable style={styles().backdrop} onPress={close} />
        <LinearGradient colors={sheetGradient} style={[styles().sheet, { paddingBottom: insets.bottom + 16 }]}>
          <ThemedBackground topRadius={24} />
          <View style={styles().handle} />

          {!adding ? (
            <>
              <Text style={styles().title}>{title}</Text>

              <View style={styles().listCard}>
              <Row icon="person-circle-outline" label={selfLabel} on={selected === null} onPress={() => onSelect(null)} />
              {riders.map((r) => (
                <Row
                  key={r.id}
                  icon="person-outline"
                  label={r.name}
                  sub={'+91 ' + r.phone}
                  on={selected?.id === r.id}
                  onPress={() => onSelect(r)}
                  onRemove={onRemove ? () => confirmRemove(r) : undefined}
                />
              ))}

              <Pressable style={styles().addRow} onPress={() => setAdding(true)}>
                <Ionicons name="person-add" size={26} color={colors.power} />
                <Text style={styles().addText}>{addLabel}</Text>
              </Pressable>
              </View>

              <View style={styles().note}>
                <Ionicons name="information-circle" size={22} color={colors.muted} />
                <Text style={styles().noteText}>Contact name won&apos;t be shared with captain</Text>
              </View>

              <Pressable style={styles().done} onPress={close}>
                <Text style={styles().doneText}>Done</Text>
              </Pressable>
            </>
          ) : (
            <ScrollView style={styles().formScroll} contentContainerStyle={styles().formContent} keyboardShouldPersistTaps="handled">
              <Text style={styles().title}>{addTitle}</Text>
              {enableContactPicker ? (
                <View style={styles().nameInputWrap}>
                  <TextInput keyboardAppearance={colors.scheme}
                    style={styles().nameInput}
                    placeholder="Rider name"
                    placeholderTextColor={colors.muted}
                    value={name}
                    onChangeText={(value) => { setName(value); setNameError(''); }}
                    accessibilityLabel="Rider name"
                  />
                  <Pressable
                    style={styles().nameContactButton}
                    onPress={() => { void chooseFromContacts(); }}
                    disabled={pickingContact}
                    accessibilityRole="button"
                    accessibilityLabel="Choose from phone contacts"
                    accessibilityHint="Opens the system contact picker and uses only the contact you select."
                  >
                    {pickingContact ? <ActivityIndicator size="small" color={colors.power} /> : <Ionicons name="book-outline" size={22} color={colors.power} />}
                  </Pressable>
                </View>
              ) : (
                <TextInput keyboardAppearance={colors.scheme}
                  style={styles().input}
                  placeholder="Rider name"
                  placeholderTextColor={colors.muted}
                  value={name}
                  onChangeText={(value) => { setName(value); setNameError(''); }}
                  accessibilityLabel="Rider name"
                />
              )}
              {!!nameError && <Text style={styles().error} accessibilityRole="alert">{nameError}</Text>}
              <Text style={styles().fieldLabel}>Mobile number (10 digits)</Text>
              <TextInput keyboardAppearance={colors.scheme}
                style={styles().input}
                placeholder="Mobile number (10 digits)"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                maxLength={10}
                value={phone}
                onChangeText={(t) => { setPhone(t.replace(/\D/g, '')); setPhoneError(''); setContactPhones([]); }}
              />
              {contactPhones.length > 1 && (
                <View style={styles().phoneOptions}>
                  <Text style={styles().fieldLabel}>Choose a phone number</Text>
                  {contactPhones.map((choice) => (
                    <Pressable key={choice.id} style={styles().phoneChoice} onPress={() => choosePhone(choice)} accessibilityRole="button" accessibilityLabel={`${choice.label}, ${choice.number}`}>
                      <Text style={styles().phoneChoiceLabel}>{choice.label}</Text>
                      <Text style={styles().phoneChoiceNumber} translate={false}>{choice.number}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
              {!!phoneError && <Text style={styles().error} accessibilityRole="alert">{phoneError}</Text>}

              <Pressable style={styles().done} onPress={save}>
                <Text style={styles().doneText}>{saveLabel}</Text>
              </Pressable>
              <Pressable
                style={styles().cancel}
                onPress={cancelAdding}
              >
                <Text style={styles().cancelText}>Cancel</Text>
              </Pressable>
            </ScrollView>
          )}
        </LinearGradient>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    borderTopWidth: 1, borderColor: edge(),
    backgroundColor: colors.surface,
    maxHeight: '90%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.md },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, marginBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64 },
  rowSelect: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 64 },
  rowText: { flex: 1, marginLeft: spacing.md },
  rowLabel: { fontSize: 18, fontWeight: '600', color: colors.ink },
  rowSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  removeButton: { width: 44, height: 44, marginLeft: spacing.sm, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  radio: {
    width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  radioOn: { borderColor: colors.power },
  radioDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.power },
  addRow: { flexDirection: 'row', alignItems: 'center', minHeight: 60 },
  addText: { marginLeft: spacing.md, fontSize: 18, fontWeight: '600', color: colors.power },
  note: { borderWidth: 1, borderColor: edge(),
    flexDirection: 'row', alignItems: 'center', padding: spacing.md, marginTop: spacing.sm,
    borderRadius: 22, backgroundColor: colors.surface,
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  listCard: { borderWidth: 1, borderColor: edge(), paddingHorizontal: spacing.md, borderRadius: 22, backgroundColor: colors.surface, elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  noteText: { marginLeft: spacing.sm, fontSize: 14, color: colors.ink, flex: 1 },
  done: {
    marginTop: spacing.lg, backgroundColor: colors.primary, borderRadius: 32,
    paddingVertical: 16, alignItems: 'center',
  },
  doneText: { color: colors.white, fontSize: 17, fontWeight: '700' },
  input: {
    minHeight: 54, borderRadius: radius.button, borderWidth: 1, borderColor: colors.scheme === 'dark' ? '#3B4A6E' : colors.border, backgroundColor: colors.surface,
    paddingHorizontal: spacing.md, fontSize: 16, color: colors.ink, marginBottom: spacing.sm,
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  nameInputWrap: { minHeight: 54, flexDirection: 'row', alignItems: 'center', borderRadius: radius.button, borderWidth: 1, borderColor: colors.scheme === 'dark' ? '#3B4A6E' : colors.border, backgroundColor: colors.surface, marginBottom: spacing.sm, elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  nameInput: { flex: 1, minWidth: 0, minHeight: 52, paddingHorizontal: spacing.md, fontSize: 16, color: colors.ink },
  nameContactButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: 3, borderRadius: 24 },
  formScroll: { flexShrink: 1 },
  formContent: { paddingBottom: spacing.sm },
  fieldLabel: { fontSize: 14, fontWeight: '700', color: colors.ink },
  phoneOptions: { marginBottom: spacing.sm, gap: spacing.xs },
  phoneChoice: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: colors.scheme === 'dark' ? '#3B4A6E' : colors.border, backgroundColor: colors.surface, borderRadius: radius.button, paddingHorizontal: spacing.md },
  phoneChoiceLabel: { fontSize: 14, fontWeight: '600', color: colors.ink, textTransform: 'capitalize' },
  phoneChoiceNumber: { fontSize: 14, color: colors.muted },
  error: { color: colors.danger, fontSize: 13, marginBottom: spacing.xs },
  cancel: { alignItems: 'center', paddingVertical: 14 },
  cancelText: { color: colors.muted, fontSize: 15, fontWeight: '600' },
}));