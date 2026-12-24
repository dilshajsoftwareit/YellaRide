import { PageGradient } from '../../theme/AppBackground';
import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Rect } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { sendOtp, isValidPhone } from '../../services/auth';
import AppBackButton from '../../components/ui/AppBackButton';
import { colors } from '../../theme/colors';


type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

function IndianFlag() {
  return (
    <Svg width={25} height={17} viewBox="0 0 25 17" accessibilityLabel="India flag">
      <Rect x="0.5" y="0.5" width="24" height="16" rx="2" fill="#FFFFFF" stroke="#D8E0EA" />
      <Rect x="1" y="1" width="23" height="5" fill="#FF9933" />
      <Rect x="1" y="11" width="23" height="5" fill="#138808" />
      <Circle cx="12.5" cy="8.5" r="2.1" fill="none" stroke="#000080" strokeWidth="0.8" />
      <Circle cx="12.5" cy="8.5" r="0.45" fill="#000080" />
    </Svg>
  );
}

export default function LoginScreen({ navigation, route }: Props) {

  const [phone, setPhone] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sendError, setSendError] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [phoneFocused, setPhoneFocused] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const phoneValid = isValidPhone(phone);
  const showPhoneError = (phoneTouched && phone.length > 0 && !phoneValid) || (phone.length === 10 && !phoneValid);
  const canSend = phoneValid && agreed && !loading;

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboardVisible(true);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (keyboardVisible) scroll.current?.scrollToEnd({ animated: true });
      else scroll.current?.scrollTo({ y: 0, animated: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [keyboardVisible]);

  const toggleAgreed = () => setAgreed((current) => !current);

  const openPolicyNotice = (policy: 'Terms of Service' | 'Privacy Policy') => {
    localizedAlert(
      `${policy} unavailable`,
      `The ${policy} page has not been configured yet. Contact support for more information.`,
      [
        { text: 'Contact Support', onPress: () => navigation.navigate('Help') },
        { text: 'Close', style: 'cancel' },
      ],
    );
  };

  const onSend = async () => {
    if (!canSend) return;
    setLoading(true);
    setSendError('');
    try {
      const result = await sendOtp(phone, 'phone');
      if (!result.success) {
        setSendError('Could not send the OTP. Please try again.');
        return;
      }
      navigation.navigate('Otp', { method: 'phone', value: phone });
    } catch {
      setSendError('Could not send the OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageGradient colors={['#EAF2FF', '#FFFFFF']} style={styles.container}>
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            ref={scroll}
            style={styles.container}
            contentContainerStyle={[styles.content, keyboardVisible && styles.compactContent]}
            onContentSizeChange={() => {
              if (keyboardVisible) scroll.current?.scrollToEnd({ animated: false });
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {navigation.canGoBack() ? <AppBackButton color={navy} style={styles.backButton} /> : null}
            <View style={[styles.header, keyboardVisible && styles.compactHeader]} accessible accessibilityRole="image" accessibilityLabel="YellaRide logo">
              <View style={[styles.pin, keyboardVisible && styles.compactPin]}>
                <Ionicons name="location-sharp" size={keyboardVisible ? 30 : 44} color="#FFC107" />
              </View>
              {!keyboardVisible && <Text translate={false} style={styles.wordmark}>YellaRide</Text>}
            </View>

            <Text style={[styles.title, keyboardVisible && styles.compactTitle]} numberOfLines={2} adjustsFontSizeToFit>
              {route.params?.createAccount ? 'Create an account' : 'Log in or create an account'}
            </Text>
            {!keyboardVisible && (
              <Text style={styles.subtitle}>
                Enter your mobile number to book rides, track trips and enjoy a seamless YellaRide experience.
              </Text>
            )}

            <View style={[styles.form, keyboardVisible && styles.compactForm]}>
              <Text style={styles.fieldLabel}>Mobile Number</Text>
              <View
                style={[
                  styles.inputRow,
                  phoneFocused && !showPhoneError && styles.inputFocused,
                  showPhoneError && styles.inputError,
                ]}
              >
                <View style={styles.countryCode} accessible accessibilityLabel="India country code plus 91">
                  <IndianFlag />
                  <Text style={styles.prefix} translate={false}>+91</Text>
                </View>
                <View style={styles.inputDivider} />
                <Ionicons name="call-outline" size={20} color={muted} />
                <View style={styles.inputArea}>
                  <Text pointerEvents="none" accessible={false} style={[styles.placeholder, { opacity: phone ? 0 : 1 }]}>
                    Enter 10-digit mobile number
                  </Text>
                  <TextInput
                    keyboardAppearance={colors.scheme}
                    style={styles.input}
                    value={phone}
                    onChangeText={(value) => {
                      setPhone(value.replace(/\D/g, '').slice(0, 10));
                      setSendError('');
                    }}
                    onFocus={() => setPhoneFocused(true)}
                    onBlur={() => {
                      setPhoneFocused(false);
                      setPhoneTouched(true);
                    }}
                    keyboardType="number-pad"
                    maxLength={10}
                    accessibilityLabel="Mobile number"
                    accessibilityHint="Enter a 10-digit Indian mobile number starting with 6, 7, 8, or 9"
                  />
                </View>
              </View>
              {showPhoneError ? (
                <Text style={styles.errorText} accessibilityRole="alert">
                  Enter a valid 10-digit mobile number starting with 6–9.
                </Text>
              ) : null}

              <View style={styles.termsRow}>
                <Pressable
                  style={styles.checkboxButton}
                  hitSlop={8}
                  onPress={toggleAgreed}
                  accessibilityRole="checkbox"
                  accessibilityLabel="Agree to the Terms of Service and Privacy Policy"
                  accessibilityState={{ checked: agreed }}
                >
                  {agreed ? (
                    <View style={styles.checkedBox}>
                      <Ionicons name="checkmark" size={17} color="#FFFFFF" />
                    </View>
                  ) : (
                    <View style={styles.uncheckedBox} />
                  )}
                </Pressable>
                <Text style={styles.termsCopy} translate={false}>
                  <Text onPress={toggleAgreed} accessibilityRole="button">I agree to the </Text>
                  <Text style={styles.termsLink} onPress={() => openPolicyNotice('Terms of Service')} accessibilityRole="link">Terms of Service</Text>
                  <Text onPress={toggleAgreed} accessibilityRole="button"> and </Text>
                  <Text style={styles.termsLink} onPress={() => openPolicyNotice('Privacy Policy')} accessibilityRole="link">Privacy Policy.</Text>
                </Text>
              </View>

              {!!sendError && <Text style={styles.errorText} accessibilityRole="alert">{sendError}</Text>}

              <Pressable
                style={[styles.button, !canSend && styles.buttonDisabled]}
                onPress={() => { void onSend(); }}
                disabled={!canSend}
                accessibilityRole="button"
                accessibilityLabel="Send OTP"
                accessibilityState={{ disabled: !canSend, busy: loading }}
              >
                {loading ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.buttonText}>Send OTP</Text>
                )}
              </Pressable>
            </View>

            {!keyboardVisible && (
              <View style={styles.infoNote}>
                <Ionicons name="shield-checkmark-outline" size={19} color={muted} />
                <Text style={styles.infoText}>
                  Demo OTP 123456. No SMS is sent.
                </Text>
              </View>
            )}

            {!keyboardVisible ? (
              <View style={styles.supportSection}>
                <Pressable
                  style={styles.supportRow}
                  onPress={() => navigation.navigate('Help')}
                  accessibilityRole="button"
                  accessibilityLabel="Contact support"
                >
                  <Ionicons name="headset-outline" size={20} color={muted} />
                  <Text style={styles.supportText}>Need help?</Text>
                  <Text style={styles.supportLink}>Contact Support</Text>
                </Pressable>
              </View>
            ) : null}
          </ScrollView>

        </KeyboardAvoidingView>
      </SafeAreaView>
    </PageGradient>
  );
}

const navy = '#0B1F3A';
const muted = '#596879';
const blue = '#0B57D0';
const shadow = {
  shadowColor: '#163C78', shadowOpacity: 0.1, shadowRadius: 14,
  shadowOffset: { width: 0, height: 5 }, elevation: 4,
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24 },
  backButton: { ...shadow, width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF' },
  header: { alignItems: 'center', gap: 8, marginTop: 8, marginBottom: 24 },
  compactContent: { paddingBottom: 8 },
  compactHeader: { marginBottom: 8 },
  compactPin: { width: 48, height: 48, borderRadius: 24 },
  compactTitle: { fontSize: 22 },
  compactForm: { marginTop: 12, paddingVertical: 12 },
  pin: {
    ...shadow, width: 72, height: 72, borderRadius: 36, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center',
  },
  wordmark: { fontSize: 24, fontWeight: '700', color: navy },
  title: { fontSize: 26, fontWeight: '700', color: navy, textAlign: 'center' },
  subtitle: { color: muted, fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 8, paddingHorizontal: 8 },
  form: { ...shadow, marginTop: 24, padding: 20, borderRadius: 24, backgroundColor: '#FFFFFF' },
  fieldLabel: { color: navy, fontSize: 15, fontWeight: '700', marginBottom: 8 },
  inputRow: {
    minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 8,
    borderWidth: 1, borderColor: '#C7D4E6', borderRadius: 16,
  },
  inputFocused: { borderColor: blue, borderWidth: 1.5 },
  inputError: { borderColor: '#BB263B', borderWidth: 1.5 },
  countryCode: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  prefix: { color: navy, fontSize: 16, fontWeight: '700' },
  inputDivider: { width: 1, height: 24, backgroundColor: '#D6DFED' },
  inputArea: { flex: 1, minHeight: 52, justifyContent: 'center' },
  placeholder: { color: muted, fontSize: 14, lineHeight: 18, paddingVertical: 8 },
  input: { ...StyleSheet.absoluteFill, backgroundColor: 'transparent', padding: 0, color: navy, fontSize: 16, textAlignVertical: 'center' },
  errorText: { color: '#BB263B', fontSize: 13, marginTop: 8 },
  termsRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 16, gap: 10 },
  checkboxButton: { width: 24, height: 24 },
  checkedBox: { flex: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: blue },
  uncheckedBox: { flex: 1, borderWidth: 1.5, borderColor: muted, borderRadius: 6 },
  termsCopy: { flex: 1, color: muted, fontSize: 13, lineHeight: 21 },
  termsLink: { color: blue, fontWeight: '600', textDecorationLine: 'underline' },
  button: {
    minHeight: 54, marginTop: 20, paddingVertical: 8, alignItems: 'center',
    justifyContent: 'center', borderRadius: 16, backgroundColor: blue,
  },
  buttonDisabled: { backgroundColor: '#A9C4F5' },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  infoNote: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, alignSelf: 'center',
    marginTop: 16, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: '#EAF2FF', borderRadius: 32,
  },
  infoText: { flexShrink: 1, color: '#405B80', fontSize: 13, lineHeight: 18, textAlign: 'center' },
  supportSection: { marginTop: 'auto', paddingTop: 24 },
  supportRow: { minHeight: 44, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 4 },
  supportText: { color: muted, fontSize: 14 },
  supportLink: { color: blue, fontSize: 14, fontWeight: '700', textAlign: 'center' },
});
