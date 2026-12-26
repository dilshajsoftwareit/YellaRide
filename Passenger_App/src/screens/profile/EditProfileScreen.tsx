import { genderOptions as GENDERS } from '../../services/profileRules';
import { ThemedBackground, usePageStyle } from '../../theme/AppBackground';
import { isValidPhone, isValidEmail } from '../../services/auth';
import { localizedAlert ,
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getProfile, saveProfile } from '../../services/userProfile';
import { displayDob, parseDob } from '../../utils/dob';
import DobDatePicker from '../../components/DobDatePicker';
import Avatar from '../../components/Avatar';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'EditProfile'>;
type Errors = { email?: string; dob?: string; line?: string; pin?: string };

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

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

export default function EditProfileScreen({ navigation }: Props) {
  const pageStyle = usePageStyle();
  const { setSavedGender, waves } = useAppTheme();
  const fieldSurface = waves && { backgroundColor: colors.surface };
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [savedGender, setLockedGender] = useState('');
  const [gender, setGender] = useState('');
  const [dobText, setDobText] = useState('');
  const [dobPickerOpen, setDobPickerOpen] = useState(false);
  const [photo, setPhoto] = useState('');
  const [preview, setPreview] = useState('');
  const [photoSaving, setPhotoSaving] = useState(false);
  const [addressLine, setAddressLine] = useState('');
  const [area, setArea] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getProfile().then((p) => {
      setName(p.name);
      setPhone(p.phone);
      setEmail(p.email);
      setLockedGender(p.gender);
      setGender(p.gender);
      setDobText(displayDob(p.dob));
      setPhoto(p.photo ?? '');
      setAddressLine(p.addressLine ?? '');
      setArea(p.area ?? '');
      setCity(p.city ?? '');
      setPincode(p.pincode ?? '');
      setLoading(false);
    });
  }, []);

  // Pick and crop. The new photo shows on the avatar with Save photo and Cancel buttons.
  const pickPhoto = async (from: 'camera' | 'gallery') => {
    setSheetOpen(false);
    try {
      if (from === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          localizedAlert('Camera', 'Allow camera access in Settings to take a photo.');
          return;
        }
      }
      const options = { allowsEditing: true, aspect: [1, 1] as [number, number], quality: 0.7 };
      const res =
        from === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      if (res.canceled || !res.assets || !res.assets[0]) return;
      const asset = res.assets[0];
      if (asset.fileSize && asset.fileSize > MAX_PHOTO_BYTES) {
        localizedAlert('Photo', 'This photo is too large. Please choose one under 5 MB.');
        return;
      }
      setPreview(asset.uri);
    } catch {
      localizedAlert('Photo', 'Could not open the photo. Please try again.');
    }
  };

  // Save the photo straight away. Later: upload to S3, then PUT /users/me with the photo URL.
  const onSavePhoto = async () => {
    setPhotoSaving(true);
    try {
      await saveProfile({ photo: preview });
      setPhoto(preview);
      setPreview('');
      setPhotoSaving(false);
      localizedAlert('Photo saved', 'Your profile photo is updated.');
    } catch {
      setPhotoSaving(false);
      localizedAlert('Could not save', 'Please try again.');
    }
  };

  const onRemovePhoto = () => {
    localizedAlert('Remove photo', 'Do you want to remove your profile photo?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await saveProfile({ photo: '' });
            setPhoto('');
          } catch {
            localizedAlert('Could not remove', 'Please try again.');
          }
        },
      },
    ]);
  };

  const onSave = () => {
    const e: Errors = {};
    if (!isValidPhone(phone)) return localizedAlert('Enter a valid 10-digit mobile number.');
    if (email.trim() && !isValidEmail(email)) {
      e.email = 'That email address does not look right.';
    }
    const dobIso = parseDob(dobText);
    if (!dobText.trim()) e.dob = 'Please enter your date of birth.';
    else if (!dobIso) e.dob = 'Enter a valid date of birth, like 25/12/2000.';
    const anyAddress = addressLine.trim() || area.trim() || city.trim() || pincode.trim();
    if (anyAddress) {
      if (addressLine.trim().length < 3) e.line = 'Enter your house number and street.';
      if (!/^\d{6}$/.test(pincode)) e.pin = 'Enter a 6-digit pincode.';
    }
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    if (!savedGender && gender) {
      localizedAlert('Confirm gender', `Gender: ${gender}\nYou can't change this later.`, [
        { text: 'Edit', style: 'cancel' },
        { text: 'Confirm', onPress: () => persistChanges(dobIso) },
      ]);
      return;
    }
    void persistChanges(dobIso);
  };

  const persistChanges = async (dobIso: string | null | undefined) => {
    setSaving(true);
    try {
      await saveProfile({
        phone,
        email: email.trim() || null,
        ...(!savedGender && gender ? { gender } : {}),
        dob: dobIso ?? '',
        addressLine: addressLine.trim(),
        area: area.trim(),
        city: city.trim(),
        pincode,
      });
      setLockedGender(gender);
      setSavedGender(gender);
      setSaving(false);
      localizedAlert('Profile updated', 'Your changes are saved.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch {
      setSaving(false);
      localizedAlert('Could not save', 'Please try again.');
    }
  };

  if (loading) {
    return (
      <View style={[styles().center, { paddingTop: insets.top }, pageStyle]}>
        <ActivityIndicator color={colors.power} size="large" />
      </View>
    );
  }

  return (
    <View style={[styles().container, { paddingTop: insets.top }, pageStyle]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Edit profile</Text>
      </View>

      <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={styles().content} keyboardShouldPersistTaps="handled">
        <Pressable style={styles().avatarWrap} onPress={() => setSheetOpen(true)}>
          <Avatar uri={preview || photo} name={name} size={96} />
          <View style={styles().camera}>
            <Ionicons name="camera" size={16} color={colors.white} />
          </View>
        </Pressable>

        {preview ? (
          <>
            <Text style={styles().pending}>New photo, not saved yet</Text>
            <View style={styles().photoBtns}>
              <Pressable
                style={[styles().photoSave, photoSaving && styles().disabled]}
                onPress={onSavePhoto}
                disabled={photoSaving}
              >
                {photoSaving ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles().photoSaveText}>Save photo</Text>
                )}
              </Pressable>
              <Pressable
                style={styles().photoOutline}
                onPress={() => setPreview('')}
                disabled={photoSaving}
              >
                <Text style={styles().photoOutlineText}>Cancel</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <View style={styles().photoBtns}>
            <Pressable style={styles().photoOutline} onPress={() => setSheetOpen(true)}>
              <Text style={styles().photoOutlineText}>{photo ? 'Change photo' : 'Add photo'}</Text>
            </Pressable>
            {photo ? (
              <Pressable style={styles().photoRemove} onPress={onRemovePhoto}>
                <Text style={styles().photoRemoveText}>Remove photo</Text>
              </Pressable>
            ) : null}
          </View>
        )}

        <Text style={styles().label}>Name</Text>
        <View accessible accessibilityState={{ disabled: true }} style={[styles().input, styles().locked]}>
          <Text translate={false} style={styles().lockedText}>{name}</Text>
          <Ionicons name="lock-closed-outline" size={18} color="#606B79" />
        </View>
        <Text style={styles().hint}>To correct this, contact support.</Text>

        <Text style={styles().label}>Phone</Text>
        <TextInput style={[styles().input, fieldSurface]} value={phone} keyboardType="phone-pad"
          maxLength={10} onChangeText={t => setPhone(t.replace(/\D/g, ''))} />

        <Text style={styles().label}>Email (optional)</Text>
        <TextInput keyboardAppearance={colors.scheme}
          style={[styles().input, fieldSurface, !!errors.email && styles().inputError]}
          placeholder="you@example.com"
          placeholderTextColor={colors.muted}
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={(t) => {
            setEmail(t);
            setErrors((x) => ({ ...x, email: undefined }));
          }}
        />
        {!!errors.email && <Text style={styles().error} translate={false}>{errors.email}</Text>}

        <Text style={styles().label}>Date of birth</Text>
        <Pressable style={[styles().input, fieldSurface, styles().dobInput, !!errors.dob && styles().inputError]} onPress={() => setDobPickerOpen(true)} accessibilityRole="button" accessibilityLabel={`Date of birth, ${dobText || 'not selected'}. Open calendar`}>
          <Text style={[styles().dobText, !dobText && styles().dobPlaceholder]}>{dobText || 'DD/MM/YYYY'}</Text>
          <Ionicons name="calendar-outline" size={20} color={colors.muted} />
        </Pressable>
        {!!errors.dob && <Text style={styles().error}>{errors.dob}</Text>}

        {savedGender ? (
          <>
            <Text style={styles().label}>Gender</Text>
            <View accessible accessibilityState={{ disabled: true }}
              style={[styles().chip, styles().locked, { alignSelf: 'flex-start' }]}>
              <Text style={styles().lockedText}>{savedGender}</Text>
              <Ionicons name="lock-closed-outline" size={16} color="#606B79" />
            </View>
            <Text style={styles().hint}>To correct this, contact support.</Text>
          </>
        ) : (
          <>
            <Text style={styles().label}>Gender (optional)</Text>
            <Text style={styles().hint}>Used only for women-first ride options.</Text>
            <View style={styles().chips}>
              {GENDERS.map((g) => (
                <Pressable
                  key={g}
                  style={[styles().chip, fieldSurface, gender === g && styles().chipOn]}
                  onPress={() => setGender(gender === g ? '' : g)}
                >
                  <Text style={[styles().chipText, gender === g && styles().chipTextOn]}>{g}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles().hint}>{"You can't change this later."}</Text>
          </>
        )}

        <Text style={styles().section}>Address (optional)</Text>

        <Text style={styles().label}>House number and street</Text>
        <TextInput keyboardAppearance={colors.scheme}
          style={[styles().input, fieldSurface, !!errors.line && styles().inputError]}
          placeholder="e.g. 31-5-1, Daba Gardens"
          placeholderTextColor={colors.muted}
          maxLength={80}
          value={addressLine}
          onChangeText={(t) => {
            setAddressLine(t);
            setErrors((x) => ({ ...x, line: undefined }));
          }}
        />
        {!!errors.line && <Text style={styles().error}>{errors.line}</Text>}

        <Text style={styles().label}>Area or locality</Text>
        <TextInput keyboardAppearance={colors.scheme}
          style={[styles().input, fieldSurface]}
          placeholder="Area"
          placeholderTextColor={colors.muted}
          maxLength={50}
          value={area}
          onChangeText={setArea}
        />

        <View style={styles().twoCols}>
          <View style={{ flex: 1, marginRight: spacing.sm }}>
            <Text style={styles().label}>City</Text>
            <TextInput keyboardAppearance={colors.scheme}
              style={[styles().input, fieldSurface]}
              placeholder="City"
              placeholderTextColor={colors.muted}
              maxLength={40}
              value={city}
              onChangeText={setCity}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles().label}>Pincode</Text>
            <TextInput keyboardAppearance={colors.scheme}
              style={[styles().input, fieldSurface, !!errors.pin && styles().inputError]}
              placeholder="6 digits"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              maxLength={6}
              value={pincode}
              onChangeText={(t) => {
                setPincode(t.replace(/\D/g, ''));
                setErrors((x) => ({ ...x, pin: undefined }));
              }}
            />
          </View>
        </View>
        {!!errors.pin && <Text style={styles().error}>{errors.pin}</Text>}
      </ScrollView>

      <View style={[styles().footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable style={[styles().button, saving && styles().disabled]} onPress={onSave} disabled={saving}>
          {saving ? <ActivityIndicator color={colors.white} /> : <Text style={styles().buttonText}>Save</Text>}
        </Pressable>
      </View>


      {/* Photo source options */}
      <Modal visible={sheetOpen} transparent animationType="slide" onRequestClose={() => setSheetOpen(false)}>
        <View style={styles().fill}>
          <Pressable style={styles().backdrop} onPress={() => setSheetOpen(false)} />
          <View style={[styles().sheet, { paddingBottom: insets.bottom + 12 }]}>
            <ThemedBackground topRadius={24} />
            <View style={styles().handle} />
            <Text style={styles().sheetTitle}>Profile photo</Text>
            <SheetRow icon="camera-outline" label="Take photo" onPress={() => pickPhoto('camera')} />
            <SheetRow icon="images-outline" label="Choose from gallery" onPress={() => pickPhoto('gallery')} />
            <Pressable style={styles().sheetCancel} onPress={() => setSheetOpen(false)}>
              <Text style={styles().sheetCancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <DobDatePicker visible={dobPickerOpen} value={dobText} onSelect={(date) => { setDobText(date); setErrors((x) => ({ ...x, dob: undefined })); }} onClose={() => setDobPickerOpen(false)} />
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flexShrink: 1, fontSize: 20, fontWeight: '700', color: colors.ink, marginLeft: 4 },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  avatarWrap: { alignSelf: 'center', marginBottom: spacing.sm },
  camera: {
    position: 'absolute', right: 0, bottom: 0, width: 30, height: 30, borderRadius: 15,
    backgroundColor: colors.power, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: colors.white,
  },
  pending: { alignSelf: 'center', fontSize: 12, color: colors.muted, marginBottom: spacing.sm },
  photoBtns: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: spacing.sm },
  photoSave: {
    minHeight: 44, minWidth: 130, paddingHorizontal: spacing.md, borderRadius: 22,
    backgroundColor: colors.power, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm,
  },
  photoSaveText: { fontSize: 15, fontWeight: '800', color: colors.white },
  photoOutline: {
    minHeight: 44, paddingHorizontal: spacing.md, borderRadius: 22, borderWidth: 1.5,
    borderColor: colors.power, alignItems: 'center', justifyContent: 'center',
  },
  photoOutlineText: { fontSize: 15, fontWeight: '700', color: colors.power },
  photoRemove: {
    minHeight: 44, paddingHorizontal: spacing.md, borderRadius: 22, borderWidth: 1.5,
    borderColor: colors.danger, alignItems: 'center', justifyContent: 'center', marginLeft: spacing.sm,
  },
  photoRemoveText: { fontSize: 15, fontWeight: '700', color: colors.danger },
  section: { fontSize: 18, fontWeight: '800', color: colors.ink, marginTop: spacing.xl },
  label: { fontSize: 14, fontWeight: '700', color: colors.ink, marginTop: spacing.md, marginBottom: 6 },
  hint: { fontSize: 12, color: colors.muted, marginBottom: 8 },
  error: { fontSize: 12, color: colors.danger, marginTop: 4 },
  input: {
    minHeight: 52, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.border,
    paddingHorizontal: spacing.md, fontSize: 15, color: colors.ink, justifyContent: 'center',
  },
  inputError: { borderColor: colors.danger },
  dobInput: { flexDirection: 'row', alignItems: 'center' },
  dobText: { flex: 1, fontSize: 15, color: colors.ink },
  dobPlaceholder: { color: colors.muted },
  locked: {
    backgroundColor: '#F1F3F6', flexDirection: 'row', alignItems: 'center',
    gap: 8, paddingVertical: 10, marginBottom: 6,
  },
  lockedText: { color: '#606B79', fontSize: 15, flexShrink: 1, marginRight: 'auto' },
  phoneRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  offText: { fontSize: 15, color: colors.muted },
  verified: { flexDirection: 'row', alignItems: 'center' },
  verifiedText: { marginLeft: 4, fontSize: 13, fontWeight: '700', color: colors.success },
  twoCols: { flexDirection: 'row' },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: {
    minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.button, borderWidth: 1.5,
    borderColor: colors.border, justifyContent: 'center', marginRight: spacing.sm, marginBottom: spacing.sm,
  },
  chipOn: { backgroundColor: colors.power, borderColor: colors.power },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  chipTextOn: { color: colors.white },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  button: { backgroundColor: '#0056FF', borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  disabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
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
