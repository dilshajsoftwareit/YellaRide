import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useState } from 'react';
import {
  View, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { sendOtp, isValidPhone, isValidEmail, normalizeEmail, type AuthMethod } from '../../services/auth';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
  useAppTheme();
  const [method, setMethod] = useState<AuthMethod>('phone');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sendError, setSendError] = useState('');

  const phoneValid = isValidPhone(phone);
  const emailValid = isValidEmail(email);
  const valid = method === 'phone' ? phoneValid : emailValid;
  const showError = method === 'phone'
    ? phone.length === 10 && !phoneValid
    : emailTouched && email.length > 0 && !emailValid;
  const canSend = valid && agreed && !loading;

  const onSend = async () => {
    const value = method === 'phone' ? phone : normalizeEmail(email);
    setLoading(true);
    setSendError('');
    try {
      await sendOtp(value, method);
      navigation.navigate('Otp', { method, value });
    } catch (e) {
      setSendError('Could not send the OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles().container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Text style={styles().logo}>YellaRide</Text>
      <Text style={styles().title}>Log in or create an account</Text>
      <Text style={styles().sub}>We will send you a 6-digit OTP</Text>

      <View style={styles().switchRow}>
        {(['phone', 'email'] as const).map((m) => (
          <Pressable
            key={m}
            style={[styles().switchBtn, method === m && styles().switchBtnOn]}
            onPress={() => { setMethod(m); setSendError(''); }}
            accessibilityRole="button"
            accessibilityState={{ selected: method === m }}
          >
            <Text style={[styles().switchText, method === m && styles().switchTextOn]}>
              {m === 'phone' ? 'Phone' : 'Email'}
            </Text>
          </Pressable>
        ))}
      </View>

      {method === 'phone' ? (
        <View style={[styles().inputRow, showError && styles().inputError]}>
          <Text style={styles().prefix}>+91</Text>
          <TextInput keyboardAppearance={colors.scheme}
            style={styles().input}
            value={phone}
            onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
            placeholder="10-digit mobile number"
            placeholderTextColor={colors.muted}
            keyboardType="number-pad"
            maxLength={10}
          />
        </View>
      ) : (
        <View style={[styles().inputRow, showError && styles().inputError]}>
          <TextInput keyboardAppearance={colors.scheme}
            style={styles().input}
            value={email}
            onChangeText={(t) => setEmail(t.replace(/\s/g, ''))}
            onBlur={() => setEmailTouched(true)}
            placeholder="you@example.com"
            placeholderTextColor={colors.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="emailAddress"
          />
        </View>
      )}
      {showError && (
        <Text style={styles().errorText}>
          {method === 'phone' ? 'Enter a valid mobile number' : 'Enter a valid email address'}
        </Text>
      )}

      <Pressable style={styles().termsRow} onPress={() => setAgreed(!agreed)}>
        <Ionicons
          name={agreed ? 'checkbox' : 'square-outline'}
          size={24}
          color={agreed ? colors.power : colors.muted}
        />
        <Text style={styles().termsText}>I agree to the Terms of Service and Privacy Policy</Text>
      </Pressable>

      {!!sendError && <Text style={styles().errorText}>{sendError}</Text>}

      <Pressable
        style={[styles().button, !canSend && styles().buttonDisabled]}
        onPress={onSend}
        disabled={!canSend}
      >
        {loading ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles().buttonText}>Send code</Text>
        )}
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, padding: spacing.lg, paddingTop: 90 },
  logo: { fontSize: 30, fontWeight: '800', color: colors.power, marginBottom: spacing.xl },
  title: { fontSize: 24, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 14, color: colors.muted, marginTop: 6, marginBottom: spacing.lg },
  switchRow: {
    flexDirection: 'row',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.button,
    padding: 4,
    marginBottom: spacing.md,
  },
  switchBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.button - 4 },
  switchBtnOn: { backgroundColor: colors.power },
  switchText: { fontSize: 15, fontWeight: '700', color: colors.muted },
  switchTextOn: { color: colors.white },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
  },
  inputError: { borderColor: colors.danger },
  prefix: { fontSize: 17, fontWeight: '600', color: colors.ink, marginRight: spacing.sm },
  input: { flex: 1, fontSize: 17, paddingVertical: 14, color: colors.ink },
  errorText: { color: colors.danger, fontSize: 13, marginTop: 6 },
  termsRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.lg },
  termsText: { flex: 1, marginLeft: spacing.sm, fontSize: 13, color: colors.muted },
  button: {
    marginTop: spacing.xl,
    backgroundColor: colors.power,
    borderRadius: radius.button,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonDisabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));