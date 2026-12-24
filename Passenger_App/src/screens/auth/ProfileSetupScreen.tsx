import { genderOptions as genders } from '../../services/profileRules';
import { useFocusEffect } from '@react-navigation/native';
import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  Image, View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, Modal, Linking, Keyboard } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { saveProfile, getIdentity, getContactOwner, type Identity } from '../../services/userProfile';
import { isValidEmail } from '../../services/auth';
import { parseDob } from '../../utils/dob';
import DobDatePicker from '../../components/DobDatePicker';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ProfileSetup'>;
type Errors = { name?: string; email?: string; phone?: string; dob?: string };

const blue = '#0056FF';
const ink = '#0B1F3A';
const muted = '#606D80';
const icons = {
  'arrow-back': 'M20 12H4m7-7-7 7 7 7',
  'arrow-forward': 'M4 12h16m-7-7 7 7-7 7',
  'person-outline': 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  'camera-outline': 'M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  'images-outline': 'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M16 8h.5',
  'trash-outline': 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  'mail-outline': 'M2 5h20v14H2zM2 6l10 8 10-8',
  calendar: 'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 14h1m5 0h1m-7 3h1',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2',
  checkmark: 'M4 12l5 5L20 6',
  settings: 'M10 2h4l.7 2.6 2 .9L19 4.3 21.7 7l-1.2 2.3.9 2L23 12v2l-2.6.7-.9 2 1.2 2.3-2.7 2.7-2.3-1.2-2 .9L13 23h-2l-.7-2.6-2-.9L6 20.7 3.3 18l1.2-2.3-.9-2L1 13v-2l2.6-.7.9-2L3.3 6 6 3.3l2.3 1.2L10 4zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
};

function Icon({ name, size, color }: { name: keyof typeof icons; size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path d={icons[name]} fill="none" stroke={color} strokeWidth={name === 'checkmark' ? 3 : 1.8}
        strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function SheetRow({
  icon, label, onPress,
}: { icon: keyof typeof icons; label: string; onPress: () => void }) {
  return (
    <Pressable style={styles().sheetRow} onPress={onPress}>
      <Icon name={icon} size={24} color={colors.ink} />
      <Text style={styles().sheetText}>{label}</Text>
    </Pressable>
  );
}

export default function ProfileSetupScreen({ navigation }: Props) {
  const { setSavedGender, setPreviewGender } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('');
  useFocusEffect(useCallback(() => {
    setPreviewGender(gender);
    return () => setPreviewGender(null);
  }, [gender, setPreviewGender]));

  const [dobText, setDobText] = useState('');
  const [dobPickerOpen, setDobPickerOpen] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [photo, setPhoto] = useState('');
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const busy = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef({ card: 0, name: 0, phone: 0, email: 0, dob: 0 });
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [focusedField, setFocusedField] = useState<'name' | 'email' | null>(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  // Who just verified: a phone number or an email.
  useEffect(() => {
    getIdentity().then((currentIdentity) => {
      setIdentity(currentIdentity);
      if (currentIdentity?.method === 'email') setEmail(currentIdentity.value);
    });
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (!identity) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.power} />
      </View>
    );
  }

  const phoneVerified = identity.method === 'phone';
  const canGoBack = navigation.canGoBack();
  const dobIso = parseDob(dobText);
  const emailError = email.trim() && !isValidEmail(email)
      ? 'Please enter a valid email address.'
      : undefined;
  const formattedName = name.trim().replace(/\S+/g, word => word[0].toUpperCase() + word.slice(1));
  const canContinue =
    name.trim().length >= 2 &&
    !emailError &&
    !!dobIso &&
    phoneVerified &&
    !saving;

  const pickPhoto = async (from: 'camera' | 'gallery') => {
    setPhotoSheetOpen(false);
    try {
      // Android 13+ uses the system photo picker; older Android and iOS request access here.
      const permission = from === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        const label = from === 'camera' ? 'Camera' : 'Photo library';
        const message = from === 'camera'
          ? 'Camera permission is needed to take a profile photo.'
          : 'Photo access is needed to choose a profile photo.';
        if (permission.canAskAgain) {
          localizedAlert(`${label} permission needed`, message);
        } else {
          localizedAlert(`${label} permission is off`, message, [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Open Settings',
              onPress: () => {
                void Linking.openSettings().catch(() => {
                  localizedAlert('Settings unavailable', 'Open your device settings to allow photo access.');
                });
              },
            },
          ]);
        }
        return;
      }

      const options = {
        mediaTypes: ['images'] as ImagePicker.MediaType[],
        allowsEditing: true,
        aspect: [1, 1] as [number, number],
        quality: 1,
      };
      const result = from === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled || !result.assets[0]) return;
      setPhoto(result.assets[0].uri);
    } catch {
      localizedAlert('Photo', 'Could not open the photo. Please try again.');
    }
  };

  const showErrors = (next: Errors) => {
    setErrors(next);
    const first = (['name', 'phone', 'email', 'dob'] as const).find(key => next[key]);
    if (first) {
      scroll.current?.scrollTo({ y: offsets.current.card + offsets.current[first] - 16 });
    }
  };

  const onContinue = async () => {
    if (busy.current) return;
    Keyboard.dismiss();
    setSubmitError('');
    const e: Errors = {};
    if (name.trim().length < 2) e.name = 'Please enter your name.';
    if (emailError) e.email = emailError;
    if (!phoneVerified) e.phone = 'A verified phone number is required to continue.';
    if (!dobText.trim()) e.dob = 'Please enter your date of birth.';
    else if (!dobIso) e.dob = 'Enter a valid date of birth, like 25/12/2000.';
    if (!dobIso || Object.keys(e).length) return showErrors(e);

    busy.current = true;
    setSaving(true);
    setErrors({});
    setName(formattedName);
    try {
      const owner = email.trim() ? await getContactOwner(email.trim()) : null;
      if (owner && owner !== identity.value) {
        busy.current = false;
        setSaving(false);
        return showErrors({ email: 'This email is already linked to another account.' });
      }
      await saveProfile({
        name: formattedName,
        email: email.trim() || null,
        gender,
        dob: dobIso,
        ...(photo ? { photo } : {}),
      });
      setSavedGender(gender);
      navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
    } catch {
      busy.current = false;
      setSubmitError('Could not save your account. Your details are still here. Tap Continue to try again.');
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: 'transparent', paddingTop: insets.top }}
      behavior="padding"
    >
      <ScrollView
        ref={scroll}
        pointerEvents={saving ? 'none' : 'auto'}
        contentContainerStyle={[
          styles().container,
          { paddingTop: 4, paddingBottom: 24 },
        ]}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      >
        <View style={styles().header}>
          {canGoBack ? (
            <Pressable
              style={styles().backButton}
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={8}
            >
              <Icon name="arrow-back" size={24} color={colors.ink} />
            </Pressable>
          ) : <View style={styles().headerSide} />}
          <Text translate={false} style={styles().wordmark}>YellaRide</Text>
          <Pressable style={styles().backButton} accessibilityRole="button" accessibilityLabel="App settings"
            onPress={() => Linking.openSettings().catch(() => localizedAlert('Settings unavailable'))}>
            <Icon name="settings" size={22} color={ink} />
          </Pressable>
        </View>


        <Pressable
          style={styles().avatar}
          onPress={() => setPhotoSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={photo ? 'Change profile photo' : 'Add profile photo'}
          accessibilityHint="Opens camera and gallery options"
        >
          {photo ? <Image source={{ uri: photo }} style={styles().photo} /> :
            <Icon name="person-outline" size={44} color={blue} />}
          <View style={styles().camera}>
            <Icon name="camera-outline" size={17} color={colors.white} />
          </View>
        </Pressable>

        <Text style={styles().title}>Create an account</Text>
        <Text style={styles().sub}>Tell us a little about you</Text>

        <View style={styles().card} onLayout={e => { offsets.current.card = e.nativeEvent.layout.y; }}>
          <View style={styles().sectionHeader}>
            <Text style={styles().sectionTitle}>Personal details</Text>
            <Text style={styles().requiredHint}><Text style={styles().asterisk}>*</Text> Required</Text>
          </View>

          <Text style={styles().label} onLayout={e => { offsets.current.name = e.nativeEvent.layout.y; }}>Name <Text style={styles().asterisk}>*</Text></Text>
          <View style={[
            styles().inputShell,
            focusedField === 'name' && styles().inputFocused,
            !!errors.name && styles().inputError,
          ]}>
            <Icon name="person-outline" size={20} color={muted} />
            <TextInput
              keyboardAppearance={colors.scheme}
              style={styles().inputTextInput}
              value={name}
              autoCapitalize="words"
              autoComplete="off"
              importantForAutofill="no"
              textContentType="none"
              autoCorrect={false}
              onChangeText={(t) => {
                setName(t);
                setErrors((x) => ({ ...x, name: t.trim().length >= 2 ? undefined : x.name }));
              }}
              onFocus={() => setFocusedField('name')}
              onBlur={() => {
                setFocusedField(null);
                setName(formattedName);
                if (name.trim().length < 2) setErrors((x) => ({ ...x, name: 'Please enter your name.' }));
              }}
              placeholder="Your name"
              placeholderTextColor={muted}
              maxLength={50}
              accessibilityLabel="Name"
            />
          </View>
          {!!errors.name && <Text style={styles().errorText} translate={false}>{errors.name}</Text>}
          <View style={styles().lockHint}>
            <Icon name="lock" size={14} color={muted} />
            <Text style={styles().helperText}>{"You can't change this later."}</Text>
          </View>

          <Text style={styles().label} onLayout={e => { offsets.current.phone = e.nativeEvent.layout.y; }}>Phone</Text>
          <View style={[styles().inputShell, styles().phone]}>
            {phoneVerified ? (
              <>
                <Text style={styles().phoneNumber} translate={false}>+91 {identity.value}</Text>
                <View style={styles().verified}>
                  <Icon name="checkmark" size={14} color="#087847" />
                  <Text style={styles().verifiedLabel}>Verified</Text>
                </View>
              </>
            ) : <Text style={styles().errorText}>Phone verification is required to continue</Text>}
          </View>
          {!!errors.phone && <Text style={styles().errorText} translate={false}>{errors.phone}</Text>}

          <Text style={styles().label} onLayout={e => { offsets.current.email = e.nativeEvent.layout.y; }}>Email</Text>
          <View style={[
            styles().inputShell,
            focusedField === 'email' && styles().inputFocused,
            !!errors.email && styles().inputError,
          ]}>
            <Icon name="mail-outline" size={20} color={muted} />
            <TextInput
              keyboardAppearance={colors.scheme}
              style={styles().inputTextInput}
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                setErrors((x) => ({ ...x, email: undefined }));
              }}
              onFocus={() => setFocusedField('email')}
              onBlur={() => {
                setFocusedField(null);
                if (emailError) setErrors((x) => ({ ...x, email: emailError }));
              }}
              placeholder="you@example.com"
              placeholderTextColor={muted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
              accessibilityLabel="Email address, optional"
            />
          </View>
          {!!errors.email && <Text style={styles().errorText} translate={false}>{errors.email}</Text>}

          <Text style={styles().label} onLayout={e => { offsets.current.dob = e.nativeEvent.layout.y; }}>Date of birth <Text style={styles().asterisk}>*</Text></Text>
          <Pressable
            style={[
              styles().inputShell,
              dobPickerOpen && styles().inputFocused,
              !!errors.dob && styles().inputError,
            ]}
            onPress={() => setDobPickerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Date of birth, ${dobText || 'not selected'}. Open calendar`}
            accessibilityHint="Opens the date picker"
          >
            <Text style={[styles().dobText, !dobText && styles().dobPlaceholder]}>{dobText || 'DD/MM/YYYY'}</Text>
            <Icon name="calendar" size={21} color={blue} />
          </Pressable>
          {!!errors.dob && <Text style={styles().errorText}>{errors.dob}</Text>}

          <Text style={styles().label}>Gender</Text>
          <Text style={styles().help}>{"Used only for women-first ride options. You can't change this later."}</Text>
          <View style={styles().chipGrid}>
            {genders.map((g) => {
              const active = gender === g;
              return (
                <Pressable
                  key={g}
                  style={[styles().chip, active && styles().chipActive]}
                  onPress={() => setGender(active ? '' : g)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={g}
                  accessibilityHint={active ? 'Tap again to clear this selection' : 'Select this gender option'}
                >
                  <Text style={[styles().chipText, active && styles().chipTextActive]}>{g}</Text>
                  {active && (
                    <View style={styles().chipCheck}>
                      <Icon name="checkmark" size={11} color={colors.white} />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>

        </View>
      </ScrollView>
      <View style={[styles().footer, { paddingBottom: keyboardVisible ? 8 : insets.bottom + 12 }]}>
        {!!submitError && (
          <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={styles().saveError}>
            {submitError}
          </Text>
        )}
        <Pressable
          style={[styles().button, !canContinue && !saving && styles().buttonDisabled]}
          onPress={onContinue}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel="Continue"
          accessibilityState={{ disabled: saving, busy: saving }}
        >
          {saving ? (
            <ActivityIndicator size="large" color={colors.white} />
          ) : (
            <>
              <Text style={styles().buttonText}>Continue</Text>
              <Icon name="arrow-forward" size={20} color={colors.white} />
            </>
          )}
        </Pressable>
      </View>
      <Modal visible={photoSheetOpen} transparent animationType="slide" onRequestClose={() => setPhotoSheetOpen(false)}>
        <View style={styles().fill}>
          <Pressable style={styles().backdrop} onPress={() => setPhotoSheetOpen(false)} accessibilityRole="button" accessibilityLabel="Close photo options" />
          <View style={[styles().sheet, { paddingBottom: insets.bottom + 12 }]}>
            <View style={styles().handle} />
            <Text style={styles().sheetTitle}>Profile photo</Text>
            <SheetRow icon="camera-outline" label="Take a photo" onPress={() => { void pickPhoto('camera'); }} />
            <SheetRow icon="images-outline" label="Choose from Gallery" onPress={() => { void pickPhoto('gallery'); }} />
            {photo ? (
              <SheetRow icon="trash-outline" label="Remove photo" onPress={() => { setPhoto(''); setPhotoSheetOpen(false); }} />
            ) : null}
            <Pressable style={styles().sheetCancel} onPress={() => setPhotoSheetOpen(false)}>
              <Text style={styles().sheetCancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <DobDatePicker visible={dobPickerOpen} value={dobText} onSelect={(date) => { setDobText(date); setErrors((x) => ({ ...x, dob: undefined })); }} onClose={() => setDobPickerOpen(false)} />
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerSide: { width: 44, height: 44 },
  backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  wordmark: { flex: 1, textAlign: 'center', fontSize: 21, fontWeight: '800', color: ink },
  avatar: {
    alignSelf: 'center', width: 88, height: 88, marginTop: 4, borderRadius: 44,
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAF2FF',
    boxShadow: '0px 3px 10px rgba(26,72,138,0.09)',
  },
  photo: { width: 88, height: 88, borderRadius: 44 },
  camera: {
    position: 'absolute', bottom: 0, right: 0, width: 30, height: 30, borderRadius: 15,
    alignItems: 'center', justifyContent: 'center', backgroundColor: blue, borderWidth: 2, borderColor: '#FFFFFF',
  },
  title: { fontSize: 26, fontWeight: '700', textAlign: 'center', color: ink, marginTop: 10 },
  sub: { fontSize: 15, color: muted, textAlign: 'center', marginTop: 4 },
  card: {
    marginTop: 16, padding: 16, borderRadius: 24, backgroundColor: '#FFFFFF',
    boxShadow: '0px 5px 18px rgba(11,31,58,0.09)',
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: ink },
  requiredHint: { fontSize: 12, color: muted },
  asterisk: { color: '#C73544' },
  label: { fontSize: 15, fontWeight: '600', color: ink, marginTop: 20, marginBottom: 8 },
  inputShell: {
    flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 56, paddingHorizontal: 16,
    borderRadius: 14, borderColor: '#D6DFEB', borderWidth: 1, backgroundColor: '#FFFFFF',
  },
  inputFocused: { borderColor: blue },
  inputError: { borderColor: colors.danger },
  inputTextInput: { flex: 1, minHeight: 54, fontSize: 16, color: ink, padding: 0 },
  lockHint: { marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 5 },
  helperText: { flex: 1, color: muted, fontSize: 13 },
  help: { fontSize: 13, lineHeight: 18, color: muted, marginBottom: 8 },
  errorText: { fontSize: 13, color: colors.danger, marginTop: 6 },
  phone: { backgroundColor: '#F5F8FC', justifyContent: 'space-between', flexWrap: 'wrap', paddingVertical: 8 },
  phoneNumber: { fontSize: 15, color: ink, fontWeight: '600' },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 16, paddingHorizontal: 8, paddingVertical: 5, backgroundColor: '#DEF7EB' },
  verifiedLabel: { color: '#087847', fontSize: 12, fontWeight: '700' },
  dobText: { flex: 1, color: ink, fontSize: 16 },
  dobPlaceholder: { color: muted },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  chip: {
    flexBasis: '45%', flexGrow: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: '#D6DFEB', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8,
  },
  chipActive: { borderColor: blue, backgroundColor: '#EAF2FF' },
  chipText: { fontSize: 13, textAlign: 'center', color: ink, fontWeight: '500' },
  chipTextActive: { color: blue, fontWeight: '700' },
  chipCheck: { position: 'absolute', right: 3, top: 3, width: 15, height: 15, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: blue },
  footer: { paddingHorizontal: 20, paddingTop: 8 },
  button: {
    minHeight: 56, backgroundColor: blue, borderRadius: 28, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  buttonDisabled: { backgroundColor: '#A9C4F5' },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  saveError: { color: '#B42318', fontSize: 14, textAlign: 'center', marginBottom: 8 },
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: spacing.md, paddingTop: spacing.sm,
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.md },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, marginBottom: spacing.sm },
  sheetRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  sheetText: { marginLeft: spacing.md, fontSize: 17, fontWeight: '600', color: colors.ink },
  sheetCancel: { alignItems: 'center', paddingVertical: 16 },
  sheetCancelText: { fontSize: 16, fontWeight: '700', color: colors.muted },
}));
