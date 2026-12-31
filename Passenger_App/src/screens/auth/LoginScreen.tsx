import { useAppTheme } from '../../theme/ThemeProvider';
import { themedStyles } from '../../theme/runtime';
import { LinearGradient } from 'expo-linear-gradient';
import YellaRideLogo from '../../components/brand/YellaRideLogo';
import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  StatusBar,
  useWindowDimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { editMobile } from './mobileInput';
import { demoOtp, sendOtp, isValidPhone } from '../../services/auth';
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

export default function LoginScreen({ navigation }: Props) {
  useAppTheme();

  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sending = useRef(false);
  const [motion, setMotion] = useState(false);
  const [ready, setReady] = useState(false);
  const [entrance] = useState(() => new Animated.Value(0));
  const [phone, setPhone] = useState('');
  const phoneSelection = useRef({ start: 0, end: 0 });
  const [restoreSelection, setRestoreSelection] = useState<typeof phoneSelection.current>();
  // Supply the old cursor only while React Native rolls back a rejected edit.
  useEffect(() => {
    if (!restoreSelection) return;
    const frame = requestAnimationFrame(() => setRestoreSelection(undefined));
    return () => cancelAnimationFrame(frame);
  }, [restoreSelection]);
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sendError, setSendError] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [phoneFocused, setPhoneFocused] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    let mounted = true;
    const update = (reduce: boolean) => { if (mounted) setMotion(!reduce); };
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', update);
    AccessibilityInfo.isReduceMotionEnabled().then(update).catch(() => update(true));
    return () => { mounted = false; listener.remove(); };
  }, []);

  useEffect(() => {
    if (!motion || !ready) return;
    entrance.setValue(0);
    const animation = Animated.timing(entrance, {
      toValue: 1, duration: 680, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [motion, ready, entrance]);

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
      if (keyboardVisible) scroll.current?.scrollToEnd({ animated: false });
      else scroll.current?.scrollTo({ y: 0, animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [keyboardVisible]);

  const toggleAgreed = () => !sending.current && setAgreed((current) => !current);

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
    if (!canSend || sending.current) return;
    sending.current = true;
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
      sending.current = false;
      setLoading(false);
    }
  };

  const heroHeight = keyboardVisible ? insets.top + 72 : height * 0.4 + 24;
  const sceneWidth = Math.min(width * 1.28, heroHeight * 1.78);
  const animate = motion && ready;
  return (
    <KeyboardAvoidingView style={styles().container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles().content}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never"
        onContentSizeChange={() => {
          if (keyboardVisible) scroll.current?.scrollToEnd({ animated: false });
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles().hero, { height: heroHeight }]}>
          {!keyboardVisible && (
            <>
              <Image source={require('../../../assets/login/coast.webp')} fadeDuration={0}
                style={{ position: 'absolute', bottom: 0, width: Math.max(width, sceneWidth), height: sceneWidth * 0.563 }} />
              <LinearGradient colors={[colors.primarySoft, colors.primarySoft + '00']}
                style={{ position: 'absolute', bottom: sceneWidth * 0.42, height: sceneWidth * 0.15, width: '100%' }} />
              <Animated.Image source={require('../../../assets/login/sedan.webp')} fadeDuration={0}
                onLoad={() => setReady(true)}
                style={[styles().car, { opacity: ready ? 1 : 0, width: width * 0.61, height: width * 0.305 },
                  animate && { transform: [{ translateX: entrance.interpolate({ inputRange: [0, 1], outputRange: [width * 0.65, 0] }) }] }]} />
              <LinearGradient colors={['#FFFFFF00', '#FFFFFF']} style={styles().fade} />
            </>
          )}
          <View style={[styles().header, { top: insets.top }]}>
            {navigation.canGoBack() && <AppBackButton color={navy} style={styles().backButton} />}
            <YellaRideLogo onLightBackground />
          </View>
        </View>

        <Animated.View style={[styles().form, { paddingBottom: keyboardVisible ? 12 : insets.bottom + 10 },
          animate && { transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}>
          {!keyboardVisible && (
            <>
              <Text style={styles().title} accessibilityRole="header">Welcome to YellaRide</Text>
              <Text style={styles().subtitle}>Enter your mobile number to log in or sign up</Text>
            </>
          )}
          <View
            style={[
              styles().inputRow,
              phoneFocused && !showPhoneError && styles().inputFocused,
              showPhoneError && styles().inputError,
            ]}
          >
            <View style={styles().countryCode} accessible accessibilityLabel="India country code plus 91">
              <IndianFlag />
              <Text maxFontSizeMultiplier={1.2} style={styles().prefix} translate={false}>+91</Text>
            </View>
            <View style={styles().inputDivider} />
            <View style={styles().inputArea}>
              <TextInput
                placeholder="Mobile number"
                placeholderTextColor={muted}
                editable={!loading}
                autoComplete="tel-national"
                maxFontSizeMultiplier={1.2}
                keyboardAppearance={colors.scheme}
                style={styles().input}
                value={phone}
                selection={restoreSelection}
                onSelectionChange={({ nativeEvent }) => { phoneSelection.current = nativeEvent.selection; }}
                onChangeText={(value) => {
                  const edit = editMobile(phone, value, phoneSelection.current);
                  setPhone(edit.phone);
                  setRestoreSelection(edit.selection);
                  setSendError(edit.overflow ? 'Enter only 10 digits after +91.' : '');
                }}
                onFocus={() => setPhoneFocused(true)}
                onBlur={() => {
                  setPhoneFocused(false);
                  setPhoneTouched(true);
                }}
                keyboardType="number-pad"
                accessibilityLabel="Mobile number"
                accessibilityHint="Enter a 10-digit Indian mobile number starting with 6, 7, 8, or 9"
              />
            </View>
            {phoneValid && <Ionicons name="checkmark-circle" color="#12864D" size={22} />}
          </View>
          {showPhoneError ? (
            <Text style={styles().errorText} accessibilityRole="alert">
              Enter a valid 10-digit mobile number starting with 6–9.
            </Text>
          ) : null}
          {!!sendError && <Text style={styles().errorText} accessibilityRole="alert">{sendError}</Text>}
          <View style={styles().termsRow}>
            <Pressable
              style={styles().checkboxButton}
              hitSlop={8}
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
            <Text style={styles().termsCopy} translate={false}>
              <Text onPress={toggleAgreed} accessibilityRole="button">I agree to the </Text>
              <Text style={styles().termsLink} onPress={() => openPolicyNotice('Terms of Service')} accessibilityRole="link">Terms of Service</Text>
              <Text onPress={toggleAgreed} accessibilityRole="button"> and </Text>
              <Text style={styles().termsLink} onPress={() => openPolicyNotice('Privacy Policy')} accessibilityRole="link">Privacy Policy.</Text>
            </Text>
          </View>

          <Pressable
            style={({ pressed }) => [styles().button, !canSend && styles().buttonDisabled,
              motion && pressed && canSend && styles().pressed]}
            onPress={onSend}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Send OTP"
            accessibilityState={{ disabled: !canSend, busy: loading }}
          >
            <LinearGradient colors={colors.primaryGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles().gradient}>
              {loading ? <ActivityIndicator color="#FFFFFF" /> : (
                <>
                  <Text style={styles().buttonText}>Send OTP</Text>
                  <Ionicons name="arrow-forward" size={21} color="#FFFFFF" />
                </>
              )}
            </LinearGradient>
          </Pressable>

          {!keyboardVisible && (
            <>
              <View style={styles().infoNote}>
                <Ionicons name="shield-checkmark-outline" size={18} color={muted} />
                <Text style={styles().infoText}>
                  {demoOtp ? 'Demo OTP 123456. No SMS is sent.' : 'SMS verification · In-app help'}
                </Text>
              </View>
              <View style={styles().supportSection}>
                <Pressable
                  style={styles().supportRow}
                  onPress={() => navigation.navigate('Help')}
                  accessibilityRole="button"
                  accessibilityLabel="Contact support"
                >
                  <Ionicons name="headset-outline" size={20} color={muted} />
                  <Text style={styles().supportText}>Need help?</Text>
                  <Text style={styles().supportLink}>Contact Support</Text>
                </Pressable>
              </View>
            </>
          )}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const navy = '#0B1F3A';
const muted = '#596879';

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { flexGrow: 1 },
  hero: { backgroundColor: colors.primarySoft, alignItems: 'center', overflow: 'hidden' },
  header: { position: 'absolute', width: '100%', height: 46, alignItems: 'center', justifyContent: 'center' },
  backButton: { position: 'absolute', left: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF' },
  car: { position: 'absolute', right: 0, bottom: 31 },
  fade: { position: 'absolute', bottom: 0, width: '100%', height: 60 },
  title: { fontSize: 26, fontWeight: '800', color: navy },
  subtitle: { color: muted, fontSize: 15, lineHeight: 22, marginTop: 6, marginBottom: 22 },
  form: {
    flexGrow: 1, marginTop: -24, paddingHorizontal: 24, paddingTop: 26,
    borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: '#FFFFFF',
    shadowColor: '#183358', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: -4 }, elevation: 5,
  },
  inputRow: {
    height: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 8,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#C7D4E6', borderRadius: 16,
  },
  inputFocused: { borderColor: colors.primary, borderWidth: 1.5, boxShadow: '0 0 0 4px ' + colors.primary + '1A' },
  inputError: { borderColor: '#BB263B', borderWidth: 1.5 },
  countryCode: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  prefix: { color: navy, fontSize: 16, fontWeight: '700' },
  inputDivider: { width: 1, height: 24, backgroundColor: '#D6DFED' },
  inputArea: { flex: 1, minHeight: 52, justifyContent: 'center' },
  input: { ...StyleSheet.absoluteFill, backgroundColor: 'transparent', padding: 0, color: navy, fontSize: 16, textAlignVertical: 'center' },
  errorText: { color: '#BB263B', fontSize: 13, marginTop: 8 },
  termsRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 16, gap: 10 },
  checkboxButton: { width: 24, height: 24 },
  checkedBox: { flex: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  uncheckedBox: { flex: 1, borderWidth: 1.5, borderColor: muted, borderRadius: 6 },
  termsCopy: { flex: 1, color: muted, fontSize: 13, lineHeight: 21 },
  termsLink: { color: colors.primary, fontWeight: '600', textDecorationLine: 'underline' },
  button: { marginTop: 20, borderRadius: 16, overflow: 'hidden' },
  gradient: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonDisabled: { opacity: 0.48 },
  pressed: { transform: [{ scale: 0.975 }] },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  infoNote: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, alignSelf: 'center',
    marginTop: 16, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: colors.primarySoft, borderRadius: 32,
  },
  infoText: { flexShrink: 1, color: '#405B80', fontSize: 13, lineHeight: 18, textAlign: 'center' },
  supportSection: { marginTop: 'auto', paddingTop: 24 },
  supportRow: { minHeight: 44, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 4 },
  supportText: { color: muted, fontSize: 14 },
  supportLink: { color: colors.primary, fontSize: 14, fontWeight: '700', textAlign: 'center' },
}));
