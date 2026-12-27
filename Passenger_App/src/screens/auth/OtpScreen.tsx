import { cards } from '../../theme/cards';
import { themedStyles } from '../../theme/runtime';
import { resumePermissions } from '../../services/permissionOnboarding';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { useReducedMotion } from 'react-native-reanimated';
import YellaRideLogo from '../../components/brand/YellaRideLogo';
import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useMemo, useRef, useState, type ElementRef } from 'react';
import {
  AccessibilityInfo,
  AppState,
  Image,
  ActivityIndicator,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { demoOtp, sendOtp, verifyOtp } from '../../services/auth';
import { getBackendUserId, getProfile, loginAs } from '../../services/userProfile';
import { clearLastAccount, saveLastAccount } from '../../services/authStorage';
import { colors } from '../../theme/colors';

type Props = NativeStackScreenProps<RootStackParamList, 'Otp'>;

export default function OtpScreen({ navigation, route }: Props) {
  const { activateUser } = useAppTheme();
  const { method, value, welcomeBack = false } = route.params;
  const inputRef = useRef<ElementRef<typeof TextInput>>(null);
  const verifying = useRef(false);
  const resendLock = useRef(false);
  const [verified, setVerified] = useState(false);
  const initialMotionPreference = useReducedMotion();
  const [reduced, setReduced] = useState(initialMotionPreference);
  const [shake] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => listener.remove();
  }, []);
  const focusTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reopenGraceTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reopeningKeyboard = useRef(false);
  const appState = useRef(AppState.currentState);
  const cursorOpacity = useMemo(() => new Animated.Value(1), []);
  const [code, setCode] = useState('');
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const codeRef = useRef(code);
  const [error, setError] = useState('');
  const [codeError, setCodeError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [seconds, setSeconds] = useState(30);

  const scrollRef = useRef<ElementRef<typeof ScrollView>>(null);
  const [viewport, setViewport] = useState(0);
  const [card, setCard] = useState({ y: 0, height: 0 });

  useEffect(() => {
    if (!viewport || !card.height) return;
    // Keep the form in view without hiding more of the header than necessary.
    const offset = Math.min(card.y, Math.max(0, card.y + card.height + 8 - viewport));
    scrollRef.current?.scrollTo({ y: keyboardVisible ? offset : 0, animated: false });
  }, [keyboardVisible, viewport, card.y, card.height]);

  const isEmail = method === 'email';
  const isComplete = code.length === 6;
  const disabled = !isComplete || loading || resending || verified;
  const target = isEmail ? value : '+91 ' + value;
  const maskedPhone = value.length > 4
    ? `${value.slice(0, 2)}${'X'.repeat(value.length - 4)}${value.slice(-2)}`
    : value;

  const updateCode = (nextCode: string) => {
    codeRef.current = nextCode;
    setCode(nextCode);
  };

  const focusOtpInput = useCallback(() => {
    const cursorPosition = codeRef.current.length;
    setSelection({ start: cursorPosition, end: cursorPosition });
    if (inputRef.current?.isFocused() && Keyboard.isVisible()) return;
    reopeningKeyboard.current = true;
    if (focusTimeout.current) clearTimeout(focusTimeout.current);
    if (reopenGraceTimeout.current) clearTimeout(reopenGraceTimeout.current);
    inputRef.current?.blur();
    focusTimeout.current = setTimeout(() => {
      inputRef.current?.focus();
      focusTimeout.current = null;
      reopenGraceTimeout.current = setTimeout(() => {
        reopeningKeyboard.current = false;
        reopenGraceTimeout.current = null;
      }, 500);
    }, 75);
  }, []);

  useFocusEffect(useCallback(() => {
    const timer = setTimeout(() => {
      if (!inputRef.current?.isFocused()) focusOtpInput();
    }, 100);
    return () => {
      clearTimeout(timer);
      if (focusTimeout.current) clearTimeout(focusTimeout.current);
      reopeningKeyboard.current = false;
    };
  }, [focusOtpInput]));

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboardVisible(true);
      reopeningKeyboard.current = false;
      if (reopenGraceTimeout.current) {
        clearTimeout(reopenGraceTimeout.current);
        reopenGraceTimeout.current = null;
      }
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false);
      if (!reopeningKeyboard.current && !Keyboard.isVisible()) inputRef.current?.blur();
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const previousState = appState.current;
      const returningToApp =
        (previousState === 'inactive' || previousState === 'background') && nextState === 'active';
      appState.current = nextState;
      if (returningToApp && navigation.isFocused()) {
        if (focusTimeout.current) clearTimeout(focusTimeout.current);
        focusTimeout.current = setTimeout(focusOtpInput, 150);
      }
    });
    return () => {
      subscription.remove();
      if (focusTimeout.current) clearTimeout(focusTimeout.current);
      if (reopenGraceTimeout.current) clearTimeout(reopenGraceTimeout.current);
    };
  }, [focusOtpInput, navigation]);

  useEffect(() => {
    if (reduced || loading || isComplete) {
      cursorOpacity.setValue(1);
      return;
    }
    const blink = Animated.loop(Animated.sequence([
      Animated.timing(cursorOpacity, { toValue: 0, duration: 500, useNativeDriver: true }),
      Animated.timing(cursorOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
    ]));
    blink.start();
    return () => blink.stop();
  }, [cursorOpacity, isComplete, loading, reduced]);

  useEffect(() => {
    if (!codeError || reduced) {
      shake.setValue(0);
      return;
    }
    const animation = Animated.sequence([-5, 5, -3, 3, 0].map(toValue =>
      Animated.timing(shake, { toValue, duration: 55, useNativeDriver: true })
    ));
    animation.start();
    return () => animation.stop();
  }, [codeError, reduced, shake]);

  useEffect(() => {
    if (seconds === 0) return;
    const timer = setTimeout(() => setSeconds((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  useEffect(() => {
    if (!error || inputRef.current?.isFocused()) return;
    const timer = setTimeout(focusOtpInput, 75);
    return () => clearTimeout(timer);
  }, [error, focusOtpInput]);

  const onVerify = async (digits: string) => {
    if (digits.length !== 6 || verified || verifying.current || resendLock.current) return;
    verifying.current = true;
    setLoading(true);
    setError('');
    setCodeError(false);
    try {
      const result = await verifyOtp(value, digits, method);
      if (!result.success) {
        setError('Incorrect code');
        setCodeError(true);
        updateCode('');
        setSelection({ start: 0, end: 0 });
        return;
      }

      setVerified(true);
      const { hasProfile, accountId } = await loginAs(value);
      await activateUser(accountId);

      if (welcomeBack && hasProfile) {
        const profile = await getProfile();
        await saveLastAccount(profile, await getBackendUserId(accountId));
      } else if (welcomeBack) {
        await clearLastAccount();
        localizedAlert(
          'Account not available',
          'We could not find the saved profile. Create an account to continue.',
          [{ text: 'Continue', onPress: () => navigation.reset({ index: 0, routes: [{ name: 'ProfileSetup' }] }) }]
        );
        return;
      }

      navigation.reset({
        index: 0,
        routes: [{ name: hasProfile ? await resumePermissions(accountId) : 'ProfileSetup' }],
      });
    } catch {
      setVerified(false);
      setError('Could not verify your number. Please check your connection and try again.');
      updateCode('');
      setSelection({ start: 0, end: 0 });
    } finally {
      setLoading(false);
      verifying.current = false;
    }
  };

  const onResend = async () => {
    if (seconds > 0 || verifying.current || verified || resendLock.current) return;
    resendLock.current = true;
    setResending(true);
    try {
      const result = await sendOtp(value, method);
      if (!result.success) {
        setError('Could not resend the OTP. Check your connection and try again.');
        return;
      }
      setSeconds(30);
      updateCode('');
      setSelection({ start: 0, end: 0 });
      setCodeError(false);
      setError('');
      focusOtpInput();
    } catch {
      setError('Could not resend the OTP. Check your connection and try again.');
    } finally {
      resendLock.current = false;
      setResending(false);
    }
  };

  const onCodeChange = (nextValue: string) => {
    if (verifying.current || verified || resendLock.current) return;
    const raw = nextValue.replace(/\D/g, '');
    // A pasted code can be inserted at the current selection in a partial code.
    const previous = codeRef.current;
    const pasted = raw.length === previous.length + 6 && raw.startsWith(previous.slice(0, selection.start));
    const digits = pasted ? raw.slice(selection.start, selection.start + 6) : raw.slice(0, 6);
    if (digits === codeRef.current) return;
    updateCode(digits);
    setSelection({ start: digits.length, end: digits.length });
    setCodeError(false);
    setError('');
    if (digits.length === 6) void onVerify(digits);
  };

  return (
    <LinearGradient colors={[colors.primarySoft, '#FFFFFF']} style={styles().fill}>
      <SafeAreaView style={styles().fill}>
        <KeyboardAvoidingView
          style={styles().fill}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            ref={scrollRef}
            removeClippedSubviews={false}
            style={styles().fill}
            onLayout={event => setViewport(event.nativeEvent.layout.height)}
            contentContainerStyle={styles().content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles().topBar}>
              <Pressable
                style={styles().backButton}
                onPress={() => navigation.goBack()}
                accessibilityRole="button"
                accessibilityLabel="Go back"
                hitSlop={8}
              >
                <Ionicons name="arrow-back" size={25} color={navy} />
              </Pressable>
              <YellaRideLogo onLightBackground />
            </View>
            <Image
              source={require('../../../assets/login/otp.webp')}
              accessible={false}
              resizeMode="contain"
              fadeDuration={0}
              style={[styles().hero, keyboardVisible && styles().compactHero]}
            />
            <Text style={styles().title}>{isEmail ? 'Verify your email' : 'Verify your number'}</Text>
            <Text style={styles().subtitle}>Enter the 6-digit code sent to</Text>

            <View style={styles().contactRow}>
              <View style={styles().contactPill} accessibilityLabel={isEmail ? value : `+91 ${maskedPhone}`}>
                <Ionicons
                  name={isEmail ? 'mail-outline' : 'call'}
                  size={20}
                  color={muted}
                />
                <Text style={styles().contactText} translate={false}>
                  {isEmail ? target : `+91 ${maskedPhone}`}
                </Text>
              </View>
              {!welcomeBack ? (
                <Pressable
                  style={styles().editButton}
                  onPress={() => navigation.goBack()}
                  accessibilityRole="button"
                  accessibilityLabel={isEmail ? 'Edit email address' : 'Edit phone number'}
                  hitSlop={8}
                >
                  <Ionicons name="create-outline" size={19} color={colors.primary} />
                  <Text style={styles().editText}>{'Edit'}</Text>
                </Pressable>
              ) : null}
            </View>

            <View
              collapsable={false}
              style={[styles().card, keyboardVisible && styles().compactCard]}
              onLayout={({ nativeEvent: { layout } }) => setCard({ y: layout.y, height: layout.height })}
            >
              <Animated.View style={[styles().otpRow, { transform: [{ translateX: shake }] }]} collapsable={false}>
                <View style={styles().boxes} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <View
                      key={index}
                      style={[
                        styles().box,
                        index < code.length && styles().boxFilled,
                        code.length === index && styles().boxActive,
                        codeError && styles().boxError,
                        verified && styles().boxVerified,
                      ]}
                    >
                      <Text translate={false} style={styles().boxText} adjustsFontSizeToFit numberOfLines={1}>{code[index] ?? ''}</Text>
                      {code.length === index && !loading ? (
                        <Animated.View style={[styles().cursor, { opacity: cursorOpacity }]} />
                      ) : null}
                    </View>
                  ))}
                </View>
                <TextInput
                  keyboardAppearance={colors.scheme}
                  ref={inputRef}
                  style={styles().hiddenInput}
                  value={code}
                  selection={selection}
                  onSelectionChange={({ nativeEvent }) => {
                    if (!verifying.current) setSelection(nativeEvent.selection);
                  }}
                  onChangeText={onCodeChange}
                  keyboardType="number-pad"
                  autoFocus
                  importantForAutofill="yes"
                  underlineColorAndroid="transparent"
                  caretHidden
                  cursorColor="transparent"
                  selectionColor="transparent"
                  autoCorrect={false}
                  spellCheck={false}
                  textContentType="oneTimeCode"
                  autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
                  accessibilityLabel={`Verification code, ${code.length} of 6 digits entered`}
                  accessibilityHint="Tap to enter the six-digit verification code"
                />
              </Animated.View>

              {!!error && <Text style={styles().errorText} accessibilityRole="alert">{error}</Text>}
              {demoOtp && <Text style={styles().debugHint}>Demo OTP 123456 {'\u00B7'} No message sent</Text>}

              <View style={styles().resendRow}>
                <Text style={styles().prompt}>Didn&apos;t receive the code?</Text>
                {seconds > 0 ? (
                  <View style={styles().countdown} accessible accessibilityLabel={`Resend OTP in ${seconds} seconds`}>
                    <Svg width={34} height={34} viewBox="0 0 34 34">
                      <Circle cx={17} cy={17} r={15} fill="none" stroke={colors.primarySoft} strokeWidth={2.5} />
                      <Circle cx={17} cy={17} r={15} fill="none" stroke={colors.primary} strokeWidth={2.5}
                        strokeDasharray={[30 * Math.PI, 30 * Math.PI]}
                        strokeDashoffset={(30 - seconds) * Math.PI} transform="rotate(-90 17 17)" />
                    </Svg>
                    <Text style={styles().seconds} allowFontScaling={false}>{seconds}</Text>
                  </View>
                ) : (
                  <Pressable onPress={onResend} disabled={resending || loading || verified}
                    accessibilityRole="button" accessibilityLabel="Resend verification code" hitSlop={6}>
                    <Text style={styles().link}>{resending ? 'Sending...' : 'Resend OTP'}</Text>
                  </Pressable>
                )}
              </View>

              <Pressable
                style={styles().verifyButton}
                onPress={() => { void onVerify(codeRef.current); }}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel={verified ? 'Verified' : 'Verify and continue'}
                accessibilityState={{ disabled, busy: loading }}
              >
                <LinearGradient
                  colors={verified ? ['#138653', '#09704A'] : isComplete ? colors.primaryGradient : [colors.primaryDisabled, colors.primaryDisabled]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles().gradient}>
                  {verified ? (
                    <>
                      <Ionicons name="checkmark-circle" size={22} color="#FFFFFF" />
                      <Text style={styles().verifyText}>Verified</Text>
                    </>
                  ) : loading && !reduced ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={[styles().verifyText, !isComplete && styles().disabledText]}>
                      {loading ? 'Verifying...' : 'Verify & Continue'}
                    </Text>
                  )}
                </LinearGradient>
              </Pressable>
            </View>

            <View style={styles().bottom}>
              <View style={styles().securityNote}>
                <Ionicons name="lock-closed-outline" size={17} color={muted} />
                <Text style={styles().securityText}>Your code is private. Never share it with anyone.</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Help')} style={styles().support}>
                <Text style={styles().prompt}>Need help?</Text>
                <Text style={styles().link}>Contact Support</Text>
              </Pressable>
            </View>
          </ScrollView>

        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const navy = '#0B1F3A';
const muted = '#596879';
const danger = '#BB263B';
const shadow = {
  shadowColor: '#163C78', shadowOpacity: 0.1, shadowRadius: 14,
  shadowOffset: { width: 0, height: 5 }, elevation: 4,
};

const styles = themedStyles(() => StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 },
  topBar: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  backButton: {
    ...shadow, position: 'absolute', left: 0, width: 44, height: 44, borderRadius: 22,
    backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
  },
  hero: { height: 200, width: '100%', marginVertical: 8 },
  compactHero: { height: 76, marginVertical: 2 },
  title: { fontSize: 28, fontWeight: '800', color: navy, textAlign: 'center' },
  subtitle: { fontSize: 15, color: muted, textAlign: 'center', marginTop: 8 },
  contactRow: {
    alignSelf: 'center', maxWidth: '100%', flexDirection: 'row', alignItems: 'center',
    marginTop: 12, paddingHorizontal: 16, minHeight: 44, borderRadius: 24, backgroundColor: '#FFFFFF',
  },
  contactPill: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  contactText: { flexShrink: 1, color: navy, fontWeight: '600', fontSize: 15 },
  editButton: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 12,
    marginLeft: 12, borderLeftWidth: 1, borderLeftColor: '#D6DFED', minHeight: 24,
  },
  editText: { color: colors.primary, fontWeight: '600', fontSize: 15 },
  card: { ...cards.surface, marginTop: 20, padding: 16 },
  compactCard: { marginTop: 12, paddingVertical: 14 },
  otpRow: { height: 56 },
  boxes: { flex: 1, flexDirection: 'row', gap: 8 },
  box: {
    flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center',
    borderRadius: 14, borderWidth: 1, borderColor: '#C7D4E6',
  },
  boxFilled: { borderColor: colors.primaryDisabled, backgroundColor: colors.primarySoft },
  boxActive: { borderColor: colors.primary, borderWidth: 2, boxShadow: '0 0 0 3px ' + colors.primary + '1A' },
  boxError: { borderColor: danger, borderWidth: 2, backgroundColor: '#FFF5F6', boxShadow: 'none' },
  boxVerified: { borderColor: '#12864D', borderWidth: 2, backgroundColor: '#EDFFF6' },
  boxText: { width: '100%', textAlign: 'center', fontSize: 25, fontWeight: '800', color: navy },
  cursor: { position: 'absolute', width: 2, height: 26, borderRadius: 1, backgroundColor: colors.primary },
  // Hide the native Android text layer too, including autofill and composing text.
  hiddenInput: {
    position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 2,
    opacity: 0.001, padding: 0, borderWidth: 0, color: 'transparent', backgroundColor: 'transparent',
  },
  errorText: { marginTop: 8, fontSize: 13, color: danger, textAlign: 'center' },
  resendRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap',
    gap: 10, minHeight: 44, marginVertical: 8,
  },
  prompt: { color: muted, fontSize: 14, textAlign: 'center' },
  countdown: { alignItems: 'center', justifyContent: 'center' },
  seconds: { position: 'absolute', fontWeight: '700', fontSize: 13, color: colors.primary },
  link: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  verifyButton: { borderRadius: 16, overflow: 'hidden' },
  gradient: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  verifyText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  disabledText: { color: '#425979' },
  bottom: { marginTop: 'auto', paddingTop: 20 },
  securityNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  securityText: { flexShrink: 1, fontSize: 13, color: muted, textAlign: 'center' },
  support: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 4 },
  debugHint: { marginTop: 10, fontSize: 13, color: muted, textAlign: 'center' },
}));
