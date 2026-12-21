import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Rect } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { sendOtp, isValidPhone } from '../../services/auth';
import YellaRideLogo from '../../components/brand/YellaRideLogo';
import AppBackButton from '../../components/ui/AppBackButton';
import CitySkylineFooter from '../../components/brand/CitySkylineFooter';
import LoginHeroIllustration from '../../components/auth/LoginHeroIllustration';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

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

import { loginAs } from '../../services/userProfile';
import { useAppTheme } from '../../theme/ThemeProvider';

export default function LoginScreen({ navigation, route }: Props) {

  const { height } = useWindowDimensions();
  const { activateUser } = useAppTheme();
  const [phone, setPhone] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sendError, setSendError] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [phoneFocused, setPhoneFocused] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const phoneValid = isValidPhone(phone);
  const showPhoneError = (phoneTouched && phone.length > 0 && !phoneValid) || (phone.length === 10 && !phoneValid);
  const canSend = phoneValid && agreed && !loading;
  const heroHeight = keyboardVisible ? 130 : Math.min(205, Math.max(145, height * 0.25));

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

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
    <SafeAreaView style={styles().safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <LinearGradient
        colors={colors.scheme === 'dark' ? [colors.background, colors.surface] : ['#F7FAFF', '#FFFFFF']}
        style={styles().container}
      >
        {navigation.canGoBack() ? <AppBackButton style={styles().backButton} /> : null}
        <KeyboardAvoidingView
          style={styles().keyboardArea}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            style={styles().scroll}
            contentContainerStyle={styles().content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles().header}>
              <YellaRideLogo />
            </View>

            <View
              style={[styles().hero, { height: heroHeight }]}
              accessible
              accessibilityLabel="Phone with OTP verification and a YellaRide car"
            >
              <LoginHeroIllustration />
            </View>

            <Text style={styles().title}>
              {route.params?.createAccount ? 'Create an account' : 'Log in or create an account'}
            </Text>
            <Text style={styles().subtitle}>
              Enter your mobile number to book rides, track trips and enjoy a seamless YellaRide experience.
            </Text>

            <Text style={styles().fieldLabel}>Mobile Number</Text>
            <View
              style={[
                styles().inputRow,
                phoneFocused && !showPhoneError && styles().inputFocused,
                showPhoneError && styles().inputError,
              ]}
            >
              <View style={styles().countryCode} accessible accessibilityLabel="India country code plus 91">
                <IndianFlag />
                <Text style={styles().prefix} translate={false}>+91</Text>
              </View>
              <View style={styles().inputDivider} />
              <Ionicons name="call-outline" size={20} color={colors.muted} />
              <TextInput
                keyboardAppearance={colors.scheme}
                style={styles().input}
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
                placeholder="Enter 10-digit mobile number"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                maxLength={10}
                accessibilityLabel="Mobile number"
                accessibilityHint="Enter a 10-digit Indian mobile number starting with 6, 7, 8, or 9"
              />
            </View>
            {showPhoneError ? (
              <Text style={styles().errorText} accessibilityRole="alert">
                Enter a valid 10-digit mobile number starting with 6–9.
              </Text>
            ) : null}

            <View style={styles().termsRow}>
              <Pressable
                style={styles().checkboxButton}
                onPress={toggleAgreed}
                accessibilityRole="checkbox"
                accessibilityLabel="Agree to the Terms of Service and Privacy Policy"
                accessibilityState={{ checked: agreed }}
              >
                {agreed ? (
                  <View style={styles().checkedBox}>
                    <Ionicons name="checkmark" size={17} color="#FFFFFF" />
                  </View>
                ) : (
                  <View style={styles().uncheckedBox} />
                )}
              </Pressable>
              <View style={styles().termsCopy}>
                <Pressable style={styles().termsPart} onPress={toggleAgreed} accessibilityRole="button" accessibilityLabel="Toggle agreement">
                  <Text style={styles().termsText}>I agree to the </Text>
                </Pressable>
                <Pressable
                  style={styles().termsPart}
                  onPress={() => openPolicyNotice('Terms of Service')}
                  accessibilityRole="link"
                  accessibilityLabel="Terms of Service"
                >
                  <Text style={styles().termsLink}>Terms of Service</Text>
                </Pressable>
                <Pressable style={styles().termsPart} onPress={toggleAgreed} accessibilityRole="button" accessibilityLabel="Toggle agreement">
                  <Text style={styles().termsText}> and </Text>
                </Pressable>
                <Pressable
                  style={styles().termsPart}
                  onPress={() => openPolicyNotice('Privacy Policy')}
                  accessibilityRole="link"
                  accessibilityLabel="Privacy Policy"
                >
                  <Text style={styles().termsLink}>Privacy Policy.</Text>
                </Pressable>
              </View>
            </View>

            {!!sendError && <Text style={styles().errorText} accessibilityRole="alert">{sendError}</Text>}

            <Pressable
              style={[styles().button, !canSend && styles().buttonDisabled]}
              onPress={() => { void onSend(); }}
              disabled={!canSend}
              accessibilityRole="button"
              accessibilityLabel="Send OTP"
              accessibilityState={{ disabled: !canSend, busy: loading }}
            >
              {loading ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles().buttonText}>Send OTP</Text>
              )}
            </Pressable>

            <Pressable disabled={!canSend} style={{padding:12, opacity:canSend ? 1 : 0.5}} onPress={async () => {
              setLoading(true);
              try {
                const { accountId, hasProfile } = await loginAs(phone);
                await activateUser(accountId);
                navigation.reset({index:0, routes:[{name:hasProfile ? 'Main' : 'ProfileSetup'}]});
              } catch { setSendError('Could not open local profile.'); }
              finally { setLoading(false); }
            }}>
              <Text style={{textAlign:'center', color:colors.power}}>Continue with Google (demo using phone)</Text>
            </Pressable>
            <View style={styles().infoNote}>
              <Ionicons name="shield-checkmark-outline" size={19} color={colors.muted} />
              <Text style={styles().infoText}>
                Demo OTP 123456. No SMS or Google connection.
              </Text>
            </View>

            {!keyboardVisible ? (
              <View style={styles().supportSection}>
                <View style={styles().divider} />
                <Pressable
                  style={styles().supportRow}
                  onPress={() => navigation.navigate('Help')}
                  accessibilityRole="button"
                  accessibilityLabel="Contact support"
                >
                  <Ionicons name="headset-outline" size={20} color={colors.muted} />
                  <Text style={styles().supportText}>Need help?</Text>
                  <Text style={styles().supportLink}>Contact Support</Text>
                </Pressable>
              </View>
            ) : null}
          </ScrollView>

          {!keyboardVisible ? (
            <View style={styles().cityFooter} pointerEvents="none">
              <CitySkylineFooter />
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.surface },
  container: { flex: 1 },
  backButton: { position: 'absolute', left: spacing.sm, top: spacing.xs, zIndex: 10 },
  keyboardArea: { flex: 1 },
  scroll: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  header: { alignItems: 'center', marginBottom: spacing.xs },
  hero: { width: '100%', alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.ink, fontSize: 28, lineHeight: 34, fontWeight: '800', textAlign: 'center' },
  subtitle: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  fieldLabel: { color: colors.ink, fontSize: 15, fontWeight: '700', marginTop: spacing.md, marginBottom: spacing.xs },
  inputRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.button,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  inputFocused: { borderColor: colors.power, borderWidth: 1.5 },
  inputError: { borderColor: colors.danger, borderWidth: 1.5 },
  countryCode: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  prefix: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  inputDivider: { width: 1, height: 28, backgroundColor: colors.border },
  input: { flex: 1, minWidth: 0, paddingVertical: spacing.sm, color: colors.ink, fontSize: 15 },
  errorText: { color: colors.danger, fontSize: 12, marginTop: 5 },
  termsRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: spacing.xs },
  checkboxButton: { width: 48, minHeight: 48, alignItems: 'flex-start', justifyContent: 'center' },
  checkedBox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0050C8',
  },
  uncheckedBox: { width: 24, height: 24, borderWidth: 1.5, borderColor: colors.muted, borderRadius: 6 },
  termsCopy: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  termsPart: { minHeight: 48, justifyContent: 'center' },
  termsText: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  termsLink: { color: '#0050C8', fontSize: 13, lineHeight: 19, fontWeight: '700', textDecorationLine: 'underline' },
  button: {
    minHeight: 56,
    marginTop: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.largeButton,
    backgroundColor: '#0050C8',
  },
  buttonDisabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 17, fontWeight: '800' },
  infoNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, marginTop: spacing.sm },
  infoText: { flexShrink: 1, color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  supportSection: { marginTop: 'auto', paddingTop: spacing.sm },
  divider: { height: 1, backgroundColor: colors.border },
  supportRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  supportText: { color: colors.muted, fontSize: 14 },
  supportLink: { color: '#0050C8', fontSize: 14, fontWeight: '700' },
  cityFooter: { height: 98, width: '100%' },
}));