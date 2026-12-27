import { cards } from '../../theme/cards';
import { beginPermissions, resumePermissions } from '../../services/permissionOnboarding';
import { useKeyboardForm } from '../../hooks/useKeyboardForm';
import { isValidName, normalizeName, genderOptions as genders } from '../../services/profileRules';
import { useFocusEffect } from '@react-navigation/native';
import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image, View, StyleSheet, ScrollView, ActivityIndicator, Modal, Linking, Keyboard } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import YellaRideLogo from '../../components/brand/YellaRideLogo';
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

const cardEntrance = FadeInDown.duration(320).withInitialValues({ transform: [{ translateY: 14 }] });
const ink = '#0B1F3A';
const muted = '#606D80';
const icons = {
  'arrow-back': 'M20 12H4m7-7-7 7 7 7',
  'arrow-forward': 'M4 12h16m-7-7 7 7-7 7',
  'person-outline': 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  'camera-outline': 'M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  'images-outline': 'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M16 8h.5',
  'trash-outline': 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  phone: 'M6 3H4a2 2 0 0 0-2 2c0 9.4 7.6 17 17 17a2 2 0 0 0 2-2v-3l-5-2-2 2a16 16 0 0 1-7-7l2-2-2-5z',
  'mail-outline': 'M2 5h20v14H2zM2 6l10 8 10-8',
  calendar: 'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 14h1m5 0h1m-7 3h1',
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

function FieldIcon({ name }: { name: keyof typeof icons }) {
  return <View style={styles().fieldIcon}><Icon name={name} size={18} color={colors.primary} /></View>;
}

function ValidTick() {
  return <Ionicons name="checkmark-circle" color="#12864D" size={20} accessible={false} />;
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
  const reduced = useReducedMotion();
  const [footerHeight, setFooterHeight] = useState(74 + insets.bottom);
  const pressScale = (pressed: boolean) => pressed && !reduced && styles().pressed;
  const { scroll, scrollProps, label, input, padding, open: keyboardOpen } = useKeyboardForm(2);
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
  const offsets = useRef({ card: 0, name: 0, phone: 0, email: 0, dob: 0 });
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [focusedField, setFocusedField] = useState<'name' | 'email' | null>(null);

  // Who just verified: a phone number or an email.
  useEffect(() => {
    getIdentity().then((currentIdentity) => {
      setIdentity(currentIdentity);
      if (currentIdentity?.method === 'email') setEmail(currentIdentity.value);
    });
  }, []);


  if (!identity) {
    return (
      <View style={{ flex: 1, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.power} />
      </View>
    );
  }

  const phoneVerified = identity.method === 'phone';
  const openDob = () => {
    Keyboard.dismiss();
    setDobPickerOpen(true);
  };
  const dobIso = parseDob(dobText);
  const emailError = email.trim() && !isValidEmail(email)
      ? 'Please enter a valid email address.'
      : undefined;
  const formattedName = normalizeName(name).replace(/\S+/g, word => word[0].toUpperCase() + word.slice(1));
  const nameValid = isValidName(formattedName);
  const canContinue =
    nameValid &&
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
      scroll.current?.scrollTo({ y: offsets.current.card + offsets.current[first] - 16, animated: !reduced });
    }
  };

  const onContinue = async () => {
    if (busy.current || saving) return;
    Keyboard.dismiss();
    setSubmitError('');
    const e: Errors = {};
    if (!isValidName(formattedName)) e.name = 'Enter a valid name';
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
      await beginPermissions(identity.value);
      await saveProfile({
        name: formattedName,
        email: email.trim() || null,
        gender,
        dob: dobIso,
        ...(photo ? { photo } : {}),
      });
      setSavedGender(gender);
      const next = await resumePermissions(identity.value);
      navigation.reset({ index: 0, routes: [{ name: next }] });
    } catch {
      busy.current = false;
      setSubmitError('Could not save your account. Your details are still here. Tap Continue to try again.');
      setSaving(false);
    }
  };

  return (
    <View
      style={{ flex: 1, backgroundColor: 'transparent', paddingTop: insets.top }}
    >
      <ScrollView
        ref={scroll} {...scrollProps}
        pointerEvents={saving ? 'none' : 'auto'}
        contentContainerStyle={[
          styles().container,
          { paddingTop: 4, paddingBottom: keyboardOpen ? 16 : footerHeight },
          padding,
        ]}
        style={{ flex: 1 }}
      >
        <View style={styles().header}>
          <Pressable
            style={({ pressed }) => [styles().backButton, pressScale(pressed)]}
            onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.replace('Login')}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Icon name="arrow-back" size={24} color={ink} />
          </Pressable>
          <YellaRideLogo onLightBackground />
          <Pressable style={({ pressed }) => [styles().backButton, pressScale(pressed)]} accessibilityRole="button" accessibilityLabel="App settings"
            onPress={() => Linking.openSettings().catch(() => localizedAlert('Settings unavailable'))}>
            <Icon name="settings" size={22} color={ink} />
          </Pressable>
        </View>

        <Pressable
          style={({ pressed }) => [styles().photoButton, pressScale(pressed)]}
          onPress={() => setPhotoSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={photo ? 'Change profile photo' : 'Add profile photo'}
          accessibilityHint="Opens camera and gallery options"
        >
          <View style={styles().avatar}>
            {photo ? <Image source={{ uri: photo }} style={styles().photo} /> :
              <Icon name="person-outline" size={40} color={colors.primary} />}
            <View style={styles().camera}>
              <Icon name="camera-outline" size={17} color={colors.white} />
            </View>
          </View>
          <Text style={styles().photoText}>{photo ? 'Change photo' : 'Add photo (optional)'}</Text>
        </Pressable>

        <Text style={styles().title}>Create your account</Text>
        <Text style={styles().sub}>Just a few details to get started</Text>

        <Animated.View entering={reduced ? undefined : cardEntrance} style={styles().card} onLayout={e => { offsets.current.card = e.nativeEvent.layout.y; }}>
          <View style={styles().sectionHeader}>
            <Text style={styles().sectionTitle}>Personal details</Text>
            <Text style={styles().requiredHint}><Text style={styles().asterisk}>*</Text> Required</Text>
          </View>

          <Text {...label(0)} style={styles().label} onLayout={e => { offsets.current.name = e.nativeEvent.layout.y; }}>Name <Text style={styles().asterisk}>*</Text></Text>
          <View style={[
            styles().inputShell,
            focusedField === 'name' && styles().inputFocused,
            !!errors.name && styles().inputError,
          ]}>
            <FieldIcon name="person-outline" />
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
                setErrors((x) => ({ ...x, name: isValidName(t) ? undefined : x.name }));
              }}
              {...input(0, () => setFocusedField('name'))}
              onBlur={() => {
                setFocusedField(null);
                setName(formattedName);
                if (!isValidName(formattedName)) setErrors((x) => ({ ...x, name: 'Enter a valid name' }));
              }}
              placeholder="Your name"
              placeholderTextColor={muted}
              maxLength={50}
              accessibilityLabel="Name"
            />
            {nameValid && !errors.name && <ValidTick />}
          </View>
          {!!errors.name && <Text style={styles().errorText} translate={false}>{errors.name}</Text>}

          <Text style={styles().label} onLayout={e => { offsets.current.phone = e.nativeEvent.layout.y; }}>Phone</Text>
          <View style={[styles().inputShell, styles().phone, !phoneVerified && styles().inputError]}>
            {phoneVerified ? (
              <>
                <View style={styles().phoneIdentity}>
                  <FieldIcon name="phone" />
                  <Text style={styles().phoneNumber} translate={false}>+91 {identity.value}</Text>
                </View>
                <View style={styles().verified}>
                  <Icon name="checkmark" size={14} color="#087847" />
                  <Text style={styles().verifiedLabel}>Verified</Text>
                </View>
              </>
            ) : <Text style={styles().errorText}>Phone verification is required to continue</Text>}
          </View>
          {!!errors.phone && <Text style={styles().errorText} translate={false}>{errors.phone}</Text>}

          <Text {...label(1)} style={styles().label} onLayout={e => { offsets.current.email = e.nativeEvent.layout.y; }}>Email (optional)</Text>
          <View style={[
            styles().inputShell,
            focusedField === 'email' && styles().inputFocused,
            !!errors.email && styles().inputError,
          ]}>
            <FieldIcon name="mail-outline" />
            <TextInput
              keyboardAppearance={colors.scheme}
              style={styles().inputTextInput}
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                setErrors((x) => ({ ...x, email: undefined }));
              }}
              {...input(1, () => setFocusedField('email'))}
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
            {!!email.trim() && !emailError && !errors.email && <ValidTick />}
          </View>
          {!!errors.email && <Text style={styles().errorText} translate={false}>{errors.email}</Text>}

          <Text onPress={openDob} style={styles().label} onLayout={e => { offsets.current.dob = e.nativeEvent.layout.y; }}>Date of birth <Text style={styles().asterisk}>*</Text></Text>
          <Pressable
            style={[
              styles().inputShell,
              dobPickerOpen && styles().inputFocused,
              !!errors.dob && styles().inputError,
            ]}
            onPress={openDob}
            accessibilityRole="button"
            accessibilityLabel={`Date of birth, ${dobText || 'not selected'}. Open calendar`}
            accessibilityHint="Opens the date picker"
          >
            <FieldIcon name="calendar" />
            <Text style={[styles().dobText, !dobText && styles().dobPlaceholder]}>{dobText || 'DD/MM/YYYY'}</Text>
            {dobIso && <ValidTick />}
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
                  style={({ pressed }) => [styles().chip, active && styles().chipActive, pressScale(pressed)]}
                  onPress={() => setGender(active ? '' : g)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={g}
                  accessibilityHint={active ? 'Tap again to clear this selection' : 'Select this gender option'}
                >
                  <Ionicons name={g === 'Female' ? 'female' : g === 'Male' ? 'male' : 'eye-off-outline'}
                    color={active ? colors.primary : muted} size={18} />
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

        </Animated.View>
      </ScrollView>
      {!keyboardOpen && <View
        onLayout={e => setFooterHeight(e.nativeEvent.layout.height)}
        style={[styles().footer, { paddingBottom: insets.bottom + 12 }]}
      >
        {!!submitError && (
          <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={styles().saveError}>
            {submitError}
          </Text>
        )}
        <Pressable
          style={({ pressed }) => [styles().button, pressScale(pressed)]}
          onPress={onContinue}
          disabled={!canContinue}
          accessibilityRole="button"
          accessibilityLabel="Continue"
          accessibilityState={{ disabled: !canContinue, busy: saving }}
        >
          <LinearGradient
            colors={canContinue || saving ? colors.primaryGradient : [colors.primaryDisabled, colors.primaryDisabled]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles().gradient}
          >
            {saving ? <ActivityIndicator color={colors.white} /> : (
              <>
                <Text style={[styles().buttonText, !canContinue && styles().disabledText]}>Continue</Text>
                <Icon name="arrow-forward" size={20} color={canContinue ? colors.white : '#435B7B'} />
              </>
            )}
          </LinearGradient>
        </Pressable>
      </View>}
      <Modal visible={photoSheetOpen} transparent animationType={reduced ? "none" : "slide"} onRequestClose={() => setPhotoSheetOpen(false)}>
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
      <DobDatePicker
        visible={dobPickerOpen}
        value={dobText}
        onSelect={date => {
          setDobText(date);
          setErrors(x => ({ ...x, dob: parseDob(date) ? undefined : 'Enter a valid date of birth.' }));
        }}
        onClose={() => setDobPickerOpen(false)}
      />
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { paddingHorizontal: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pressed: { transform: [{ scale: 0.97 }] },
  backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  photoButton: { alignSelf: 'center', alignItems: 'center', gap: 5 },
  photoText: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  avatar: {
    alignSelf: 'center', width: 88, height: 88, borderRadius: 44, borderWidth: 2, borderColor: colors.primary,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft,
    boxShadow: '0px 3px 10px rgba(26,72,138,0.09)',
  },
  photo: { width: 80, height: 80, borderRadius: 40 },
  camera: {
    position: 'absolute', bottom: 0, right: 0, width: 30, height: 30, borderRadius: 15,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, borderWidth: 2, borderColor: '#FFFFFF',
  },
  title: { fontSize: 24, fontWeight: '700', textAlign: 'center', color: ink, marginTop: 10 },
  sub: { fontSize: 14, color: muted, textAlign: 'center', marginTop: 4 },
  card: { ...cards.surface, marginTop: 16, padding: 16 },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  sectionTitle: { flexShrink: 1, fontSize: 17, fontWeight: '700', color: ink },
  requiredHint: { flexShrink: 1, fontSize: 12, color: muted },
  asterisk: { color: '#C73544' },
  label: { fontSize: 15, fontWeight: '600', color: ink, marginTop: 16, marginBottom: 6 },
  inputShell: {
    flexDirection: 'row', gap: 8, alignItems: 'center', minHeight: 54, paddingHorizontal: 12,
    borderRadius: 14, borderColor: '#D6DFEB', borderWidth: 1, backgroundColor: '#FFFFFF',
  },
  fieldIcon: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primarySoft,
    alignItems: 'center', justifyContent: 'center',
  },
  inputFocused: { borderColor: colors.primary, boxShadow: '0 0 0 3px ' + colors.primary + '1A' },
  inputError: { borderColor: colors.danger, boxShadow: 'none' },
  inputTextInput: { flex: 1, minHeight: 52, fontSize: 16, color: ink, padding: 0 },
  help: { fontSize: 13, lineHeight: 18, color: muted, marginBottom: 8 },
  errorText: { fontSize: 13, color: colors.danger, marginTop: 6 },
  phone: { backgroundColor: '#F5F8FC', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 6, paddingVertical: 8 },
  phoneIdentity: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  phoneNumber: { flexShrink: 1, fontSize: 15, color: ink, fontWeight: '600' },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 16, paddingHorizontal: 8, paddingVertical: 5, backgroundColor: '#DEF7EB' },
  verifiedLabel: { color: '#087847', fontSize: 12, fontWeight: '700' },
  dobText: { flex: 1, color: ink, fontSize: 16 },
  dobPlaceholder: { color: muted },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  chip: {
    flexBasis: '45%', flexGrow: 1, minHeight: 46, flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: '#D6DFEB', borderRadius: 40, paddingHorizontal: 8, paddingVertical: 8,
  },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { flexShrink: 1, fontSize: 13, textAlign: 'center', color: ink, fontWeight: '500' },
  chipTextActive: { color: colors.primary, fontWeight: '700' },
  chipCheck: { width: 15, height: 15, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 16, paddingTop: 8 },
  button: { borderRadius: 27, overflow: 'hidden' },
  gradient: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  disabledText: { color: '#435B7B' },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  saveError: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 8, color: '#B42318', fontSize: 14, textAlign: 'center', marginBottom: 8 },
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
