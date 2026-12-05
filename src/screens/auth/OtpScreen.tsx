import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useRef, useState, type ElementRef } from 'react';
import {
  View, StyleSheet, ActivityIndicator } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { sendOtp, verifyOtp } from '../../services/auth';
import { loginAs } from '../../services/userProfile';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Otp'>;

export default function OtpScreen({ navigation, route }: Props) {
  const { activateUser } = useAppTheme();
  const { method, value } = route.params;
  const inputRef = useRef<ElementRef<typeof TextInput>>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [seconds, setSeconds] = useState(30);

  const isEmail = method === 'email';
  const target = isEmail ? value : '+91 ' + value;

  // Resend countdown
  useEffect(() => {
    if (seconds === 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  // Verify automatically when 6 digits are typed
  useEffect(() => {
    if (code.length !== 6) return;
    (async () => {
      setLoading(true);
      setError('');
      const res = await verifyOtp(value, code, method);
      setLoading(false);
      if (res.success) {
        // loginAs finds the account this phone or email belongs to
        const { hasProfile, accountId } = await loginAs(value);
        await activateUser(accountId);
        navigation.reset({
          index: 0,
          routes: [{ name: hasProfile ? 'Main' : 'ProfileSetup' }],
        });
      } else {
        setError('Wrong OTP. Please try again.');
        setCode('');
      }
    })();
  }, [code, activateUser, navigation, value, method]);

  const onResend = async () => {
    await sendOtp(value, method);
    setSeconds(30);
    setCode('');
    setError('');
  };

  return (
    <View style={styles().container}>
      <Text style={styles().title}>{isEmail ? 'Verify your email' : 'Verify your phone'}</Text>
      <Text style={styles().sub} translate={false}>
        {'Enter the 6-digit OTP sent to ' + target}
      </Text>
      <Pressable onPress={() => navigation.goBack()}>
        <Text style={styles().link}>{isEmail ? 'Edit email' : 'Edit number'}</Text>
      </Pressable>

      <Pressable style={styles().boxes} onPress={() => inputRef.current?.focus()}>
        {Array.from({ length: 6 }).map((_, i) => (
          <View
            key={i}
            style={[
              styles().box,
              code.length === i && styles().boxActive,
              !!error && styles().boxError,
            ]}
          >
            <Text style={styles().boxText}>{code[i] ?? ''}</Text>
          </View>
        ))}
      </Pressable>

      <TextInput keyboardAppearance={colors.scheme}
        ref={inputRef}
        style={styles().hiddenInput}
        value={code}
        onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        maxLength={6}
        autoFocus
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
      />

      {!!error && <Text style={styles().errorText}>{error}</Text>}
      {loading && <ActivityIndicator color={colors.power} style={{ marginTop: spacing.md }} />}

      <View style={styles().resendRow}>
        {seconds > 0 ? (
          <Text style={styles().sub}>Resend OTP in {seconds}s</Text>
        ) : (
          <Pressable onPress={onResend}>
            <Text style={styles().link}>Resend OTP</Text>
          </Pressable>
        )}
      </View>

      <Text style={styles().hint}>Test mode: use OTP 123456</Text>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, padding: spacing.lg, paddingTop: 90 },
  title: { fontSize: 24, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 14, color: colors.muted, marginTop: 6 },
  link: { fontSize: 14, color: colors.power, fontWeight: '700', marginTop: 6 },
  boxes: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xl },
  box: {
    width: 48,
    height: 56,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxActive: { borderColor: colors.power, backgroundColor: colors.powerLight },
  boxError: { borderColor: colors.danger },
  boxText: { fontSize: 22, fontWeight: '700', color: colors.ink },
  hiddenInput: { position: 'absolute', opacity: 0, height: 1, width: 1 },
  errorText: { color: colors.danger, fontSize: 13, marginTop: spacing.md },
  resendRow: { marginTop: spacing.lg },
  hint: { marginTop: spacing.xl, fontSize: 12, color: colors.muted },
}));