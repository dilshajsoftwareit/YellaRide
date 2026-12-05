import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import {
  View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { saveProfile, getIdentity, getContactOwner, type Identity } from '../../services/userProfile';
import { isValidEmail, isValidPhone } from '../../services/auth';
import { parseDob } from '../../utils/dob';
import DobDatePicker from '../../components/DobDatePicker';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ProfileSetup'>;
type Errors = { name?: string; email?: string; phone?: string; dob?: string };

const genders = ['Female', 'Male', 'Other', 'Prefer not to say'];

export default function ProfileSetupScreen({ navigation }: Props) {
  useAppTheme();
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState('');
  const [dobText, setDobText] = useState('');
  const [dobPickerOpen, setDobPickerOpen] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  // Who just verified: a phone number or an email.
  useEffect(() => {
    getIdentity().then(setIdentity);
  }, []);

  if (!identity) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.power} />
      </View>
    );
  }

  const byEmail = identity.method === 'email';

  const onContinue = async () => {
    const e: Errors = {};
    if (name.trim().length < 2) e.name = 'Please enter your name.';
    if (byEmail) {
      if (!isValidPhone(phone)) e.phone = 'Enter a valid 10-digit mobile number.';
    } else if (email.trim() && !isValidEmail(email)) {
      e.email = 'Enter a valid email address.';
    }
    const dobIso = parseDob(dobText);
    if (!dobText.trim()) e.dob = 'Please enter your date of birth.';
    else if (!dobIso) e.dob = 'Enter a valid date of birth, like 25/12/2000.';
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    // The other contact must not already belong to a different account.
    const other = byEmail ? phone : email.trim();
    if (other) {
      const owner = await getContactOwner(other);
      if (owner && owner !== identity.value) {
        setErrors(byEmail
          ? { phone: 'This mobile number is already linked to another account.' }
          : { email: 'This email is already linked to another account.' });
        return;
      }
    }

    await saveProfile({
      name: name.trim(),
      gender,
      dob: dobIso ?? '',
      // The contact they did not verify: mobile number for email accounts, email for phone accounts.
      ...(byEmail ? { phone } : { email: email.trim() }),
    });
    navigation.navigate('Permissions');
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.surface }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles().container} keyboardShouldPersistTaps="handled">
        <Text style={styles().title}>Create an account</Text>
        <Text style={styles().sub}>Tell us a little about you</Text>

        <View style={styles().avatar}>
          {name.trim().length > 0 ? (
            <Text style={styles().avatarText}>{name.trim()[0].toUpperCase()}</Text>
          ) : (
            <Ionicons name="person" size={44} color={colors.power} />
          )}
        </View>

        <View style={styles().verified}>
          <Ionicons name="checkmark-circle" size={20} color={colors.power} />
          <Text style={styles().verifiedText} translate={false}>
            {byEmail ? 'Email verified: ' + identity.value : 'Phone verified: +91 ' + identity.value}
          </Text>
        </View>

        <Text style={styles().label}>Full name</Text>
        <TextInput keyboardAppearance={colors.scheme}
          style={[styles().input, !!errors.name && styles().inputError]}
          value={name}
          onChangeText={(t) => {
            setName(t);
            setErrors((x) => ({ ...x, name: undefined }));
          }}
          placeholder="Your name"
          placeholderTextColor={colors.muted}
        />
        {!!errors.name && <Text style={styles().errorText} translate={false}>{errors.name}</Text>}

        {byEmail ? (
          <>
            <Text style={styles().label}>Mobile number</Text>
            <View style={[styles().inputRow, !!errors.phone && styles().inputError]}>
              <Text style={styles().prefix}>+91</Text>
              <TextInput keyboardAppearance={colors.scheme}
                style={styles().inputInRow}
                value={phone}
                onChangeText={(t) => {
                  setPhone(t.replace(/\D/g, '').slice(0, 10));
                  setErrors((x) => ({ ...x, phone: undefined }));
                }}
                placeholder="10-digit mobile number"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                maxLength={10}
              />
            </View>
            {!!errors.phone && <Text style={styles().errorText} translate={false}>{errors.phone}</Text>}
          </>
        ) : (
          <>
            <Text style={styles().label}>Email</Text>
            <TextInput keyboardAppearance={colors.scheme}
              style={[styles().input, !!errors.email && styles().inputError]}
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                setErrors((x) => ({ ...x, email: undefined }));
              }}
              placeholder="you@example.com"
              placeholderTextColor={colors.muted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {!!errors.email && <Text style={styles().errorText} translate={false}>{errors.email}</Text>}
          </>
        )}

        <Text style={styles().label}>Date of birth</Text>
        <Pressable style={[styles().input, styles().dobInput, !!errors.dob && styles().inputError]} onPress={() => setDobPickerOpen(true)} accessibilityRole="button" accessibilityLabel={`Date of birth, ${dobText || 'not selected'}. Open calendar`}>
          <Text style={[styles().dobText, !dobText && styles().dobPlaceholder]}>{dobText || 'DD/MM/YYYY'}</Text>
          <Ionicons name="calendar-outline" size={20} color={colors.muted} />
        </Pressable>
        {!!errors.dob && <Text style={styles().errorText}>{errors.dob}</Text>}

        <Text style={styles().label}>Gender</Text>
        <Text style={styles().help}>Used for women-first ride options</Text>
        <View style={styles().chips}>
          {genders.map((g) => {
            const active = gender === g;
            return (
              <Pressable
                key={g}
                style={[styles().chip, active && styles().chipActive]}
                onPress={() => setGender(active ? '' : g)}
              >
                <Text style={[styles().chipText, active && styles().chipTextActive]}>{g}</Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable style={styles().button} onPress={onContinue}>
          <Text style={styles().buttonText}>Continue</Text>
        </Pressable>
      </ScrollView>
      <DobDatePicker visible={dobPickerOpen} value={dobText} onSelect={(date) => { setDobText(date); setErrors((x) => ({ ...x, dob: undefined })); }} onClose={() => setDobPickerOpen(false)} />
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { padding: spacing.lg, paddingTop: 80, paddingBottom: spacing.xl },
  title: { fontSize: 24, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 14, color: colors.muted, marginTop: 6 },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.powerLight,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginVertical: spacing.lg,
  },
  avatarText: { fontSize: 40, fontWeight: '800', color: colors.power },
  verified: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.powerLight,
    marginBottom: spacing.sm,
  },
  verifiedText: { marginLeft: 8, fontSize: 14, fontWeight: '600', color: colors.ink },
  label: { fontSize: 14, fontWeight: '600', color: colors.ink, marginTop: spacing.md, marginBottom: 6 },
  help: { fontSize: 12, color: colors.muted, marginBottom: 8, marginTop: -2 },
  input: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.ink,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
  },
  prefix: { fontSize: 16, fontWeight: '600', color: colors.ink, marginRight: spacing.sm },
  inputInRow: { flex: 1, fontSize: 16, paddingVertical: 14, color: colors.ink },
  inputError: { borderColor: colors.danger },
  dobInput: { flexDirection: 'row', alignItems: 'center' },
  dobText: { flex: 1, fontSize: 16, color: colors.ink },
  dobPlaceholder: { color: colors.muted },
  errorText: { color: colors.danger, fontSize: 13, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 8,
    marginBottom: 8,
  },
  chipActive: { borderColor: colors.power, backgroundColor: colors.powerLight },
  chipText: { fontSize: 14, color: colors.ink },
  chipTextActive: { color: colors.power, fontWeight: '700' },
  button: {
    marginTop: spacing.xl,
    backgroundColor: colors.power,
    borderRadius: radius.button,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));