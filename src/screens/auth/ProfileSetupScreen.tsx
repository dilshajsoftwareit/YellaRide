import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import {
  View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, Modal, Linking, Keyboard, useWindowDimensions } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { saveProfile, getIdentity, getContactOwner, type Identity } from '../../services/userProfile';
import { isValidEmail } from '../../services/auth';
import { parseDob } from '../../utils/dob';
import DobDatePicker from '../../components/DobDatePicker';
import Avatar from '../../components/Avatar';
import YellaRideLogo from '../../components/brand/YellaRideLogo';
import ProfileSetupHeroIllustration from '../../components/auth/ProfileSetupHeroIllustration';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ProfileSetup'>;
type Errors = { name?: string; email?: string; phone?: string; dob?: string };

const genders = ['Female', 'Male', 'Other', 'Prefer not to say'];
const genderIcons: Record<string, keyof typeof MaterialCommunityIcons.glyphMap> = {
  Female: 'gender-female',
  Male: 'gender-male',
  Other: 'account-outline',
  'Prefer not to say': 'eye-off-outline',
};

function SheetRow({
  icon, label, onPress,
}: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable style={styles().sheetRow} onPress={onPress}>
      <Ionicons name={icon} size={24} color={colors.ink} />
      <Text style={styles().sheetText}>{label}</Text>
    </Pressable>
  );
}

export default function ProfileSetupScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('');
  const [dobText, setDobText] = useState('');
  const [dobPickerOpen, setDobPickerOpen] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [photo, setPhoto] = useState('');
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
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
  const heroHeight = Math.min(190, Math.max(120, height * 0.2));
  const canGoBack = navigation.canGoBack();
  const dobIso = parseDob(dobText);
  const emailError = !email.trim()
    ? 'Email is required.'
    : !isValidEmail(email)
      ? 'Please enter a valid email address.'
      : undefined;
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

  const onContinue = async () => {
    const e: Errors = {};
    if (name.trim().length < 2) e.name = 'Please enter your name.';
    if (emailError) e.email = emailError;
    if (!phoneVerified) e.phone = 'A verified phone number is required to continue.';
    if (!dobText.trim()) e.dob = 'Please enter your date of birth.';
    else if (!dobIso) e.dob = 'Enter a valid date of birth, like 25/12/2000.';
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    setSaving(true);
    setSubmitError('');
    try {
      const owner = email.trim() ? await getContactOwner(email.trim()) : null;
      if (owner && owner !== identity.value) {
        setErrors({ email: 'This email is already linked to another account.' });
        return;
      }

      await saveProfile({
        name: name.trim(),
        email: email.trim(),
        gender,
        dob: dobIso ?? '',
        ...(photo ? { photo } : {}),
      });
      navigation.navigate('Permissions');
    } catch {
      setSubmitError('Could not save your account details. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.surface }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[
          styles().container,
          { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.lg },
        ]}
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
              <Ionicons name="arrow-back" size={24} color={colors.ink} />
            </Pressable>
          ) : <View style={styles().headerSide} />}
          <YellaRideLogo />
          <View style={styles().headerSide} />
        </View>

        {!keyboardVisible && (
          <View style={[styles().hero, { height: heroHeight }]}>
            <ProfileSetupHeroIllustration />
          </View>
        )}

        <Pressable
          style={[styles().avatar, keyboardVisible && styles().avatarCompact]}
          onPress={() => setPhotoSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={photo ? 'Change profile photo' : 'Add profile photo'}
          accessibilityHint="Opens camera and gallery options"
        >
          <Avatar uri={photo} name={name} size={keyboardVisible ? 68 : 82} />
          <View style={styles().camera}>
            <Ionicons name="camera" size={16} color={colors.white} />
          </View>
        </Pressable>

        <Text style={styles().title}>Create an account</Text>
        <Text style={styles().sub}>Tell us a little about you</Text>

        {phoneVerified ? (
          <View style={styles().verified}>
            <View style={styles().verifiedLeft}>
              <Ionicons name="call-outline" size={19} color={colors.power} />
              <Text style={styles().verifiedLabel}>Phone verified</Text>
              <View style={styles().verifiedCheck}>
                <Ionicons name="checkmark" size={12} color={colors.white} />
              </View>
            </View>
            <View style={styles().verifiedDivider} />
            <Text style={styles().verifiedNumber} numberOfLines={1} translate={false}>
              +91 {identity.value}
            </Text>
          </View>
        ) : (
          <View style={[styles().verified, styles().verifiedWarning]}>
            <Ionicons name="alert-circle-outline" size={20} color={colors.danger} />
            <Text style={styles().verifiedWarningText}>
              Phone verification is required to continue
            </Text>
          </View>
        )}
        {!!errors.phone && <Text style={styles().errorText} translate={false}>{errors.phone}</Text>}

        <View style={styles().sectionHeader}>
          <View style={styles().sectionHeading}>
            <View style={styles().sectionMarker} />
            <Text style={styles().sectionTitle}>Personal details</Text>
          </View>
          <Text style={styles().requiredHint}><Text style={styles().asterisk}>*</Text> Required</Text>
        </View>

        <Text style={styles().label}>Full name <Text style={styles().asterisk}>*</Text></Text>
        <View style={[
          styles().inputShell,
          focusedField === 'name' && styles().inputFocused,
          !!errors.name && styles().inputError,
        ]}>
          <Ionicons name="person-outline" size={20} color={colors.muted} />
          <TextInput
            keyboardAppearance={colors.scheme}
            style={styles().inputTextInput}
            value={name}
            onChangeText={(t) => {
              setName(t);
              setErrors((x) => ({ ...x, name: t.trim().length >= 2 ? undefined : x.name }));
            }}
            onFocus={() => setFocusedField('name')}
            onBlur={() => {
              setFocusedField(null);
              if (name.trim().length < 2) setErrors((x) => ({ ...x, name: 'Please enter your name.' }));
            }}
            placeholder="Your name"
            placeholderTextColor={colors.muted}
            maxLength={50}
            accessibilityLabel="Full name"
          />
        </View>
        {!!errors.name && <Text style={styles().errorText} translate={false}>{errors.name}</Text>}

        <Text style={styles().label}>Email *</Text>
        <View style={[
          styles().inputShell,
          focusedField === 'email' && styles().inputFocused,
          !!errors.email && styles().inputError,
        ]}>
          <Ionicons name="mail-outline" size={20} color={colors.muted} />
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
            placeholderTextColor={colors.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="emailAddress"
            accessibilityLabel="Email address, required"
          />
        </View>
        {!!errors.email && <Text style={styles().errorText} translate={false}>{errors.email}</Text>}

        <Text style={styles().label}>Date of birth <Text style={styles().asterisk}>*</Text></Text>
        <Pressable
          style={[
            styles().inputShell,
            styles().dobInput,
            dobPickerOpen && styles().inputFocused,
            !!errors.dob && styles().inputError,
          ]}
          onPress={() => setDobPickerOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`Date of birth, ${dobText || 'not selected'}. Open calendar`}
          accessibilityHint="Opens the date picker"
        >
          <Ionicons name="calendar-outline" size={20} color={colors.muted} />
          <Text style={[styles().dobText, !dobText && styles().dobPlaceholder]}>{dobText || 'DD/MM/YYYY'}</Text>
          <Ionicons name="calendar" size={20} color={colors.power} />
        </Pressable>
        {!!errors.dob && <Text style={styles().errorText}>{errors.dob}</Text>}

        <Text style={styles().label}>Gender</Text>
        <Text style={styles().help}>Used for women-first ride options</Text>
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
                <MaterialCommunityIcons
                  name={genderIcons[g]}
                  size={19}
                  color={active ? colors.power : colors.muted}
                />
                <Text style={[styles().chipText, active && styles().chipTextActive]} numberOfLines={1}>{g}</Text>
                {active && (
                  <View style={styles().chipCheck}>
                    <Ionicons name="checkmark" size={11} color={colors.white} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        {!!submitError && <Text style={styles().errorText}>{submitError}</Text>}
        <Pressable
          style={[styles().button, !canContinue && styles().buttonDisabled]}
          onPress={onContinue}
          disabled={!canContinue}
          accessibilityRole="button"
          accessibilityLabel="Continue"
          accessibilityState={{ disabled: !canContinue, busy: saving }}
        >
          {saving ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <>
              <Text style={styles().buttonText}>Continue</Text>
              <Ionicons name="arrow-forward" size={20} color={canContinue ? colors.white : colors.muted} />
            </>
          )}
        </Pressable>
      </ScrollView>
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
  container: { flexGrow: 1, paddingHorizontal: spacing.lg },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  headerSide: { width: 44, height: 44 },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: { width: '100%', marginBottom: spacing.xs },
  avatar: {
    width: 90, height: 90, borderRadius: 45,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  avatarCompact: { width: 76, height: 76, borderRadius: 38 },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    color: colors.ink,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  sub: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: spacing.md,
  },
  camera: {
    position: 'absolute', right: 0, bottom: 0, width: 30, height: 30, borderRadius: 15,
    backgroundColor: colors.power, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: colors.white,
  },
  verified: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 16,
    backgroundColor: colors.powerLight,
    marginBottom: spacing.md,
  },
  verifiedLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  verifiedLabel: { fontSize: 12, fontWeight: '700', color: colors.power },
  verifiedCheck: {
    width: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedDivider: { width: 1, height: 30, backgroundColor: colors.border, marginHorizontal: spacing.sm },
  verifiedNumber: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.ink, textAlign: 'right' },
  verifiedWarning: { gap: spacing.sm },
  verifiedWarningText: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.danger },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionMarker: { width: 4, height: 20, borderRadius: 2, backgroundColor: colors.power },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  requiredHint: { fontSize: 12, color: colors.muted },
  asterisk: { color: colors.danger, fontWeight: '700' },
  label: { fontSize: 14, fontWeight: '700', color: colors.ink, marginTop: spacing.sm, marginBottom: 6 },
  help: { fontSize: 12, color: colors.muted, marginBottom: spacing.sm, marginTop: -4 },
  inputShell: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 15,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  inputFocused: { borderColor: colors.power, borderWidth: 1.5 },
  inputError: { borderColor: colors.danger },
  inputTextInput: { flex: 1, minHeight: 54, paddingVertical: 0, fontSize: 16, color: colors.ink },
  dobInput: { paddingVertical: 0 },
  dobText: { flex: 1, fontSize: 15, color: colors.ink },
  dobPlaceholder: { color: colors.muted },
  errorText: { color: colors.danger, fontSize: 13, marginTop: 6 },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.sm },
  chip: {
    width: '48.5%',
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.surface,
    position: 'relative',
  },
  chipActive: { borderColor: colors.power, backgroundColor: colors.powerLight, borderWidth: 1.5 },
  chipCheck: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: colors.power,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { flexShrink: 1, fontSize: 12, color: colors.ink },
  chipTextActive: { color: colors.power, fontWeight: '700' },
  button: {
    height: 56,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    backgroundColor: '#0050C8',
    borderRadius: 28,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonDisabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: spacing.lg, paddingTop: spacing.sm,
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.md },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, marginBottom: spacing.sm },
  sheetRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  sheetText: { marginLeft: spacing.md, fontSize: 17, fontWeight: '600', color: colors.ink },
  sheetCancel: { alignItems: 'center', paddingVertical: 16 },
  sheetCancelText: { fontSize: 16, fontWeight: '700', color: colors.muted },
}));